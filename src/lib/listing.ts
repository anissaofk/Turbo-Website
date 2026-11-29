import { cars } from "@/data/cars";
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

export type ListingBadge = "offer" | "goodPrice" | "new" | "lowMileage";

const DAY = 24 * 60 * 60 * 1000;
const NEW_WINDOW_DAYS = 14;
const GOOD_PRICE_RATIO = 0.88;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Date de l'annonce la plus récente (référence stable, identique serveur/client). */
const newestListing = Math.max(...cars.map((c) => Date.parse(c.createdAt)));

const badgeCache = new Map<string, ListingBadge | null>();

function isGoodPrice(car: Car): boolean {
  if (car.price <= 0) return false;
  const comparables = cars.filter(
    (c) =>
      c.id !== car.id &&
      c.price > 0 &&
      c.bodyType === car.bodyType &&
      Math.abs(c.year - car.year) <= 2,
  );
  if (comparables.length < 3) return false;
  return car.price <= median(comparables.map((c) => c.price)) * GOOD_PRICE_RATIO;
}

/** Un seul badge par annonce, par ordre de priorité. */
export function getListingBadge(car: Car): ListingBadge | null {
  const cached = badgeCache.get(car.id);
  if (cached !== undefined) return cached;

  let badge: ListingBadge | null = null;
  if (car.offer) badge = "offer";
  else if (isGoodPrice(car)) badge = "goodPrice";
  else if (newestListing - Date.parse(car.createdAt) <= NEW_WINDOW_DAYS * DAY)
    badge = "new";
  else if (car.tags.includes("faible kilométrage")) badge = "lowMileage";

  badgeCache.set(car.id, badge);
  return badge;
}
