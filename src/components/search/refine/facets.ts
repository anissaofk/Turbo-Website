import { carDetails } from "@/data/car-details";
import { cars, getCommonFeatures } from "@/data/cars";
import {
  colorFamilyOf,
  facetValueOf,
  FACET_PARAM,
  filterCars,
  parseFilters,
  type Facet,
} from "@/data/filter";
import type { Car } from "@/types";
import { toRecord } from "../activeFilters";

/**
 * Compteurs réels des filtres : pour chaque choix, le nombre d'annonces
 * qu'on obtiendrait avec les autres critères en cours. Rien n'est estimé.
 */

export function resultsFor(params: URLSearchParams): Car[] {
  return filterCars(parseFilters(toRecord(params)));
}

export function facetCounts(params: URLSearchParams, facet: Facet): Map<string, number> {
  const base = new URLSearchParams(params.toString());
  base.delete(FACET_PARAM[facet]);
  const counts = new Map<string, number>();
  for (const car of resultsFor(base)) {
    const value = facetValueOf(car, facet);
    if (value != null) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/** Équipements : tous doivent être présents, on compte dans les résultats en cours */
export function featureCounts(results: Car[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const car of results) {
    for (const f of new Set(car.features)) counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  return counts;
}

/* Choix proposés : seulement ce qui existe dans l'inventaire ------------- */

let inventory: ReturnType<typeof buildInventory> | null = null;

function buildInventory() {
  const present = (values: (string | number | null | undefined)[]) =>
    [...new Set(values.filter((v) => v != null && v !== "").map(String))];
  const numeric = (values: string[]) => values.sort((a, b) => Number(a) - Number(b));

  const details = cars.map((c) => carDetails[c.id]);
  return {
    colors: present(cars.map((c) => colorFamilyOf(c.color))),
    interiors: present(details.map((d) => (d?.interiorColor ? colorFamilyOf(d.interiorColor) : null))),
    doors: numeric(present(details.map((d) => d?.doors))),
    seats: numeric(present(details.map((d) => d?.seats))),
    cylinders: numeric(present(details.map((d) => d?.cylinders?.count))),
    sellers: present(cars.map((c) => c.seller.type)),
    cities: present(cars.map((c) => c.location)),
    features: getCommonFeatures(),
    minYear: Math.min(...cars.map((c) => c.year)),
  };
}

export function getInventory() {
  inventory ??= buildInventory();
  return inventory;
}

export const sortFr = (a: string, b: string) => a.localeCompare(b, "fr");
