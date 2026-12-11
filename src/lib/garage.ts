"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Favoris et sélection à comparer, enregistrés dans le navigateur
 * (localStorage). Aucun compte requis ; partagés entre onglets.
 */

type ListKey = "favorites" | "compare";

const STORAGE_KEYS: Record<ListKey, string> = {
  favorites: "autiva-favorites",
  compare: "autiva-compare",
};

/** Nombre maximum de véhicules dans le comparateur */
export const COMPARE_MAX = 3;

const EMPTY: string[] = [];
const cache: Partial<Record<ListKey, string[]>> = {};
const listeners = new Set<() => void>();

function read(key: ListKey): string[] {
  if (typeof window === "undefined") return EMPTY;
  if (cache[key]) return cache[key]!;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS[key]);
    const parsed = raw ? JSON.parse(raw) : [];
    cache[key] = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    cache[key] = [];
  }
  return cache[key]!;
}

function write(key: ListKey, ids: string[]) {
  cache[key] = ids;
  try {
    window.localStorage.setItem(STORAGE_KEYS[key], JSON.stringify(ids));
  } catch {
    // stockage indisponible (navigation privée) : la liste reste en mémoire
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    const key = (Object.keys(STORAGE_KEYS) as ListKey[]).find(
      (k) => STORAGE_KEYS[k] === e.key,
    );
    if (key) {
      delete cache[key];
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function useList(key: ListKey) {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => EMPTY,
  );
}

export function useFavorites() {
  const ids = useList("favorites");
  const toggle = useCallback((id: string) => {
    const current = read("favorites");
    write(
      "favorites",
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );
  }, []);
  return { ids, has: (id: string) => ids.includes(id), toggle };
}

export function useCompare() {
  const ids = useList("compare");
  /** Ajoute ou retire ; renvoie false si la sélection est déjà pleine */
  const toggle = useCallback((id: string) => {
    const current = read("compare");
    if (current.includes(id)) {
      write(
        "compare",
        current.filter((x) => x !== id),
      );
      return true;
    }
    if (current.length >= COMPARE_MAX) return false;
    write("compare", [...current, id]);
    return true;
  }, []);
  const clear = useCallback(() => write("compare", []), []);
  return {
    ids,
    has: (id: string) => ids.includes(id),
    full: ids.length >= COMPARE_MAX,
    toggle,
    clear,
  };
}
