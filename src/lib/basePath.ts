/**
 * Préfixe de déploiement (GitHub Pages). Utilisé par next.config.ts et pour
 * les images locales : next/image n'ajoute pas le basePath tout seul.
 */
export const BASE_PATH = "/Turbo-Website";

/** Chemin d'un fichier de /public, préfixé du basePath. */
export function publicAsset(path: string): string {
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}
