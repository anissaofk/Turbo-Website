import { cars } from "@/data/cars";
import { distanceKm, getCityPoint, resolvePostalPoint } from "@/data/geo";
import type { Car } from "@/types";

/**
 * « Vous pourriez également aimer » : annonces réellement en inventaire,
 * classées par proximité de budget, carrosserie, segment, motorisation,
 * année, kilométrage et distance. Aucune annonce n'est inventée.
 */

function pointOf(car: Car) {
  return resolvePostalPoint(car.postalCode) ?? getCityPoint(car.location);
}

/** Segment simple : carrosserie + tranche de prix */
function priceBand(price: number) {
  if (price < 15000) return 0;
  if (price < 30000) return 1;
  if (price < 50000) return 2;
  if (price < 80000) return 3;
  return 4;
}

function score(base: Car, c: Car): number {
  let s = 0;
  // Budget (essentiel)
  const priceGap = Math.abs(c.price - base.price) / base.price;
  if (priceGap <= 0.1) s += 3;
  else if (priceGap <= 0.2) s += 2;
  else if (priceGap <= 0.35) s += 1;
  else s -= 2;
  // Carrosserie et segment
  if (c.bodyType === base.bodyType) s += 3;
  if (c.bodyType === base.bodyType && priceBand(c.price) === priceBand(base.price)) s += 1;
  // Motorisation comparable
  if (c.fuel === base.fuel) s += 1.5;
  if (c.drivetrain === base.drivetrain) s += 0.5;
  // Année et kilométrage proches
  const yearGap = Math.abs(c.year - base.year);
  s += yearGap <= 1 ? 1.5 : yearGap <= 3 ? 0.75 : 0;
  const kmGap = Math.abs(c.mileage - base.mileage);
  s += kmGap <= 20000 ? 1 : kmGap <= 50000 ? 0.5 : 0;
  // Proximité géographique
  const a = pointOf(base);
  const b = pointOf(c);
  if (a && b) {
    const km = distanceKm(a, b);
    s += km <= 25 ? 0.75 : km <= 100 ? 0.25 : 0;
  }
  return s;
}

export function similarCars(base: Car, limit = 8): Car[] {
  if (base.price <= 0) return [];
  return cars
    .filter((c) => c.id !== base.id && c.price > 0 && c.category === base.category)
    .map((c) => ({ c, s: score(base, c) }))
    .filter(({ s }) => s >= 4)
    .sort((x, y) => y.s - x.s || Math.abs(x.c.price - base.price) - Math.abs(y.c.price - base.price))
    .slice(0, limit)
    .map(({ c }) => c);
}
