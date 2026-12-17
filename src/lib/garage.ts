"use client";

import { useCallback, useSyncExternalStore } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { BASE_PATH } from "@/lib/basePath";

/**
 * Favoris et sélection à comparer, enregistrés dans le navigateur
 * (localStorage) et partagés entre onglets. Les favoris exigent un compte :
 * hors connexion, le cœur ouvre une fenêtre d'authentification et le véhicule
 * choisi est ajouté juste après la connexion (lib/account/sync.tsx branche
 * `favoritesRemote` et appelle `addPendingFavorite`). La base vérifie le
 * compte (RLS) et la clé primaire empêche les doublons.
 */

export type ListRemote = {
  add: (id: string) => void;
  remove: (id: string) => void;
};

let favoritesRemote: ListRemote | null = null;

/** Branche (ou débranche) l'enregistrement des favoris dans le compte. */
export function setFavoritesRemote(remote: ListRemote | null) {
  favoritesRemote = remote;
}

/** Remplace la liste locale (synchronisation avec le compte, déconnexion). */
export function replaceList(key: ListKey, ids: string[]) {
  write(key, ids);
}

export function readList(key: ListKey): string[] {
  return read(key);
}

export type ListKey = "favorites" | "compare";

const STORAGE_KEYS: Record<ListKey, string> = {
  favorites: "autiva-favorites",
  compare: "autiva-compare",
};

/** Nombre maximum de véhicules dans le comparateur */
export const COMPARE_MAX = 4;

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

/* ------------------------------------------------------------------ */
/* Favoris hors connexion : fenêtre d'authentification                 */
/* ------------------------------------------------------------------ */

const PENDING_FAVORITE = "autiva-pending-favorite";
const RETURN_POSITION = "autiva-return-position";
/** Un favori en attente expire après une journée (inscription non terminée). */
const PENDING_TTL = 24 * 60 * 60 * 1000;

type GateEvent = { type: "open"; id: string } | { type: "added"; id: string };
const gateListeners = new Set<(event: GateEvent) => void>();

/** Fenêtre d'authentification et notification « ajouté » (voir FavoriteGate). */
export function onFavoriteGate(listener: (event: GateEvent) => void) {
  gateListeners.add(listener);
  return () => {
    gateListeners.delete(listener);
  };
}

function emit(event: GateEvent) {
  gateListeners.forEach((l) => l(event));
}

/**
 * Le véhicule choisi est conservé (localStorage) pendant la connexion ou
 * l'inscription, même si la confirmation du courriel s'ouvre dans un autre onglet.
 */
function setPending(id: string | null) {
  try {
    if (id) window.localStorage.setItem(PENDING_FAVORITE, JSON.stringify({ id, at: Date.now() }));
    else window.localStorage.removeItem(PENDING_FAVORITE);
  } catch {
    /* ignore */
  }
}

function takePending(): string | null {
  try {
    const raw = window.localStorage.getItem(PENDING_FAVORITE);
    window.localStorage.removeItem(PENDING_FAVORITE);
    const parsed = raw ? (JSON.parse(raw) as { id?: unknown; at?: unknown }) : null;
    if (!parsed || typeof parsed.id !== "string" || typeof parsed.at !== "number") return null;
    return Date.now() - parsed.at < PENDING_TTL ? parsed.id : null;
  } catch {
    return null;
  }
}

/** « Continuer sans compte » : le véhicule n'est pas ajouté. */
export function cancelPendingFavorite() {
  setPending(null);
}

/** Après la connexion : ajoute le favori demandé (sans doublon) et l'annonce. */
export function addPendingFavorite() {
  const id = takePending();
  if (!id) return;
  const current = read("favorites");
  if (!current.includes(id)) {
    write("favorites", [...current, id]);
    favoritesRemote?.add(id);
  }
  emit({ type: "added", id });
  // Ajouté ailleurs (confirmation du courriel) : la notification se répète au retour.
  try {
    const raw = window.localStorage.getItem(RETURN_POSITION);
    if (raw) window.localStorage.setItem(RETURN_POSITION, JSON.stringify({ ...JSON.parse(raw), added: true }));
  } catch {
    /* ignore */
  }
}

/** Chemin actuel (sans le basePath), filtres compris. */
export function currentPath() {
  const path = window.location.pathname.slice(BASE_PATH.length) || "/";
  return `${path}${window.location.search}`;
}

/** Avant de quitter la page pour s'inscrire : mémorise la position de défilement. */
export function rememberReturnPosition() {
  try {
    window.localStorage.setItem(RETURN_POSITION, JSON.stringify({ path: currentPath(), y: window.scrollY }));
  } catch {
    /* ignore */
  }
}

/**
 * Page quittée pour s'inscrire (lue par la confirmation du courriel). Le lien
 * du courriel ne peut pas porter ce chemin : le modèle y ajoute ses propres
 * paramètres.
 */
export function peekReturnPath(): string | null {
  try {
    const raw = window.localStorage.getItem(RETURN_POSITION);
    const saved = raw ? (JSON.parse(raw) as { path?: unknown }) : null;
    return typeof saved?.path === "string" && saved.path.startsWith("/") && !saved.path.startsWith("//") ? saved.path : null;
  } catch {
    return null;
  }
}

/** Au retour sur la même page : position de défilement à restaurer, s'il y en a une. */
export function takeReturnPosition(): { y: number; added: boolean } | null {
  try {
    const raw = window.localStorage.getItem(RETURN_POSITION);
    if (!raw) return null;
    const saved = JSON.parse(raw) as { path?: unknown; y?: unknown; added?: unknown };
    if (saved.path !== currentPath() || typeof saved.y !== "number") return null;
    window.localStorage.removeItem(RETURN_POSITION);
    return { y: saved.y, added: saved.added === true };
  } catch {
    return null;
  }
}

export function useFavorites() {
  const stored = useList("favorites");
  const auth = useAuth();
  const signedIn = auth.status === "signedIn";
  // Hors connexion, aucun favori n'est affiché.
  const ids = signedIn ? stored : EMPTY;
  const toggle = useCallback(
    (id: string) => {
      if (!signedIn) {
        if (auth.status === "loading") return;
        // Aucune redirection : la fenêtre d'authentification s'ouvre sur la page.
        setPending(id);
        emit({ type: "open", id });
        return;
      }
      const current = read("favorites");
      const had = current.includes(id);
      write("favorites", had ? current.filter((x) => x !== id) : [...current, id]);
      if (had) favoritesRemote?.remove(id);
      else favoritesRemote?.add(id);
    },
    [signedIn, auth.status],
  );
  return { ids, signedIn, has: (id: string) => ids.includes(id), toggle };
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
  /** Remplace la sélection (ouvrir une comparaison sauvegardée) */
  const set = useCallback(
    (next: string[]) => write("compare", next.slice(0, COMPARE_MAX)),
    [],
  );
  return {
    ids,
    has: (id: string) => ids.includes(id),
    full: ids.length >= COMPARE_MAX,
    toggle,
    clear,
    set,
  };
}
