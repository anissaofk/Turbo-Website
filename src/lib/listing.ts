import { MODELS_BY_MAKE } from "@/data/models";
import type { Car } from "@/types";

/**
 * Sépare le modèle de base de la version.
 * « Wrangler 4xe Unlimited Sahara » → { model: "Wrangler 4xe", trim: "Unlimited Sahara" }
 */
export function splitModel(car: Pick<Car, "make" | "model">): {
  model: string;
  trim: string;
} {
  const full = car.model.trim();
  const known = (MODELS_BY_MAKE[car.make] ?? [])
    .filter(
      (m) =>
        full.toLowerCase() === m.toLowerCase() ||
        full.toLowerCase().startsWith(`${m.toLowerCase()} `),
    )
    .sort((a, b) => b.length - a.length)[0];

  if (known) {
    return { model: full.slice(0, known.length), trim: full.slice(known.length).trim() };
  }

  // Modèles en deux mots (« Classe CLK », « Série 3 ») sinon premier mot
  const words = full.split(/\s+/);
  const take = /^(classe|class|série|series|range)$/i.test(words[0]) ? 2 : 1;
  return {
    model: words.slice(0, take).join(" "),
    trim: words.slice(take).join(" "),
  };
}

export type ListingBadge = "new" | "priceDrop" | "certified" | "recent";

const DAY = 24 * 60 * 60 * 1000;
/** « Récemment ajouté » : annonce ajoutée sur Autiva depuis 7 jours au plus */
export const RECENT_DAYS = 7;
/** Étiquettes visibles en même temps sur une photo */
export const MAX_BADGES = 2;

/**
 * Étiquettes d'une annonce, par ordre de priorité, chacune fondée sur une
 * donnée réelle : catégorie, ancien prix publié, certification annoncée,
 * date d'ajout. « Bonne affaire » attendra le moteur d'analyse du marché.
 * `today` (jour courant) n'est connu que dans le navigateur : sans lui,
 * l'étiquette « Récemment ajouté » n'est pas calculée.
 */
export function getListingBadges(car: Car, today: number | null): ListingBadge[] {
  const badges: ListingBadge[] = [];
  if (car.category === "neuf") badges.push("new");
  if (car.previousPrice != null && car.price > 0 && car.previousPrice > car.price)
    badges.push("priceDrop");
  if (car.certified) badges.push("certified");
  if (today != null) {
    const added = Date.parse(car.createdAt);
    if (Number.isFinite(added) && today * DAY - added <= RECENT_DAYS * DAY)
      badges.push("recent");
  }
  return badges.slice(0, MAX_BADGES);
}
