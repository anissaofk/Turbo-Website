"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Recherches sauvegardées, enregistrées dans le navigateur (localStorage),
 * comme les favoris. On garde les critères (paramètres d'URL, sans le tri)
 * et la date de sauvegarde, qui sert à compter les annonces ajoutées depuis.
 */

export type SavedSearch = {
  /** Critères normalisés (clés triées, sans `sort`) : sert aussi d'identifiant */
  query: string;
  savedAt: string;
  /** Nom choisi dans l'espace personnel (sinon titre calculé) */
  name?: string | null;
  /** Alertes « nouvelles annonces » activées (espace personnel) */
  alerts?: boolean;
};

export type SearchPatch = Partial<Pick<SavedSearch, "query" | "name" | "alerts">>;

export type SearchRemote = {
  add: (entry: SavedSearch) => void;
  remove: (query: string) => void;
  update: (query: string, patch: SearchPatch) => void;
};

let remote: SearchRemote | null = null;

/** Branche (ou débranche) l'enregistrement dans le compte (lib/account/sync.ts). */
export function setSavedSearchesRemote(next: SearchRemote | null) {
  remote = next;
}

export function readSavedSearches(): SavedSearch[] {
  return read();
}

export function replaceSavedSearches(list: SavedSearch[]) {
  write(list);
}

const KEY = "autiva-saved-searches";
const MAX = 20;
const EMPTY: SavedSearch[] = [];
let cache: SavedSearch[] | null = null;
const listeners = new Set<() => void>();

/** Mêmes critères dans un autre ordre ou avec un autre tri = même recherche */
export function normalizeQuery(params: URLSearchParams): string {
  const entries = [...params.entries()]
    .filter(([key, value]) => key !== "sort" && value !== "")
    .sort(([a, x], [b, y]) => a.localeCompare(b) || x.localeCompare(y));
  return new URLSearchParams(entries).toString();
}

function read(): SavedSearch[] {
  if (typeof window === "undefined") return EMPTY;
  if (cache) return cache;
  try {
    const parsed = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed)
      ? parsed.filter(
          (s): s is SavedSearch =>
            s && typeof s.query === "string" && typeof s.savedAt === "string",
        )
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(list: SavedSearch[]) {
  cache = list;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // stockage indisponible : la liste reste en mémoire pour la session
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useSavedSearches() {
  const list = useSyncExternalStore(subscribe, read, () => EMPTY);
  const has = (query: string) => list.some((s) => s.query === query);
  /** Ajoute la recherche (en tête) ou la retire si elle est déjà sauvegardée */
  const toggle = useCallback((query: string) => {
    const current = read();
    if (current.some((s) => s.query === query)) {
      write(current.filter((s) => s.query !== query));
      remote?.remove(query);
    } else {
      const entry: SavedSearch = { query, savedAt: new Date().toISOString() };
      write([entry, ...current].slice(0, MAX));
      remote?.add(entry);
    }
  }, []);
  const remove = useCallback((query: string) => {
    write(read().filter((s) => s.query !== query));
    remote?.remove(query);
  }, []);
  /**
   * Modifie une recherche (nom, alertes ou critères). Si les nouveaux
   * critères existent déjà, les deux recherches sont fusionnées.
   */
  const update = useCallback((query: string, patch: SearchPatch) => {
    const current = read();
    const target = patch.query;
    if (target !== undefined && target !== query && current.some((s) => s.query === target)) {
      write(current.filter((s) => s.query !== query));
      remote?.remove(query);
      return;
    }
    write(current.map((s) => (s.query === query ? { ...s, ...patch } : s)));
    remote?.update(query, patch);
  }, []);
  return { list, has, toggle, remove, update };
}
