import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { BASE_PATH } from "@/lib/basePath";

/*
 * Client Supabase côté navigateur. Seule la clé PUBLIQUE est utilisée ici :
 * toutes les permissions sont appliquées par la base (RLS). Aucune clé
 * secrète ne doit jamais apparaître dans le code du site.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** Les comptes ne s'affichent que si un vrai projet Supabase est configuré. */
export const AUTH_ENABLED = URL !== "" && KEY !== "";

/** Fournisseurs externes activés (« google,apple »), seulement s'ils sont configurés. */
export const OAUTH_PROVIDERS = (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "")
  .split(",")
  .map((p) => p.trim())
  .filter((p): p is "google" | "apple" => p === "google" || p === "apple");

const REMEMBER_KEY = "autiva-auth-remember";

/** « Se souvenir de moi » : session conservée (localStorage) ou limitée à l'onglet. */
export function setRememberMe(remember: boolean) {
  try {
    window.localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
  } catch {
    /* ignore */
  }
}

function remembered() {
  try {
    return window.localStorage.getItem(REMEMBER_KEY) !== "0";
  } catch {
    return true;
  }
}

const storage = {
  getItem(key: string) {
    try {
      return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string) {
    try {
      const [keep, drop] = remembered()
        ? [window.localStorage, window.sessionStorage]
        : [window.sessionStorage, window.localStorage];
      keep.setItem(key, value);
      drop.removeItem(key);
    } catch {
      /* ignore */
    }
  },
  removeItem(key: string) {
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      /* ignore */
    }
  },
};

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!AUTH_ENABLED || typeof window === "undefined") return null;
  client ??= createClient(URL, KEY, {
    auth: {
      storage,
      storageKey: "autiva-auth",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  });
  return client;
}

/** URL absolue d'une page du site (liens des courriels, retours OAuth). */
export function siteUrl(path: string) {
  return `${window.location.origin}${BASE_PATH}${path}`;
}

/** Destination de retour sûre : chemin interne uniquement. */
export function safeNext(next: string | null | undefined, fallback = "/compte") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
