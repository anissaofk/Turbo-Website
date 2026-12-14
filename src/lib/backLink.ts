import { BASE_PATH } from "@/lib/basePath";

/**
 * « Retour aux annonces » : mémorise la dernière liste consultée (avec ses
 * filtres) au moment où l'on ouvre une annonce, pour y revenir à l'identique.
 */

const KEY = "autiva-last-listings";
export const DEFAULT_LISTINGS_HREF = "/search?category=buy";

/** Pages de liste dont on garde l'adresse */
const LIST_PATH = /^\/(search|categories\/[^/]+)\/?$/;

export function rememberListingsUrl() {
  try {
    const { pathname, search } = window.location;
    const path = pathname.startsWith(BASE_PATH)
      ? pathname.slice(BASE_PATH.length) || "/"
      : pathname;
    if (LIST_PATH.test(path)) {
      window.sessionStorage.setItem(KEY, `${path}${search}`);
    }
  } catch {
    // stockage indisponible : on garde le lien par défaut
  }
}

export function readListingsUrl(): string {
  try {
    const stored = window.sessionStorage.getItem(KEY);
    if (stored && LIST_PATH.test(stored.split("?")[0])) return stored;
  } catch {
    // ignore
  }
  return DEFAULT_LISTINGS_HREF;
}
