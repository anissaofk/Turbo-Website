/*
 * Liens vers des sites externes (concessionnaires, annonces d'origine).
 * Une adresse n'est affichée que si elle a été fournie telle quelle : on ne
 * la devine jamais et on ne la reconstruit pas.
 */

const MAX_LENGTH = 1000;

/**
 * Adresse externe sûre, ou null : protocole http ou https seulement, nom de
 * domaine complet, sans identifiants intégrés (« https://user:pass@… »).
 */
export function safeExternalUrl(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value || value.length > MAX_LENGTH) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;
  const host = url.hostname;
  if (!host.includes(".") || host.startsWith(".") || host.endsWith(".")) return null;
  return url.href;
}

/**
 * Adresse saisie par un professionnel : « https:// » ajouté s'il manque un
 * protocole, puis mêmes règles que pour l'affichage.
 */
export function normalizeExternalUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return null;
  return safeExternalUrl(/^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`);
}

/** Attributs d'un lien qui s'ouvre dans un nouvel onglet, sans accès à cette page. */
export const NEW_TAB = { target: "_blank", rel: "noopener noreferrer nofollow" } as const;
