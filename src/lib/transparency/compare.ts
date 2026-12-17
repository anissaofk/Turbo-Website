/**
 * Comparateur financier : jusqu'à trois véhicules évalués avec le même moteur
 * que le coût réel de possession, sur un même horizon.
 *
 * Pour chaque catégorie, on repère le ou les véhicules les plus avantageux
 * (le plus bas, sauf la valeur de revente : la plus haute) et l'écart entre
 * le meilleur et le moins bon. Une catégorie où la valeur d'un véhicule est
 * inconnue n'a pas de gagnant : on ne compare pas à une donnée absente.
 */

import { computeOwnership, type Horizon, type OwnershipInput, type OwnershipResult } from "./ownership";

export const MAX_VEHICLES = 3;

export const METRICS = [
  "monthlyPayment",
  "monthlyBudget",
  "upfront",
  "interest",
  "energyYear",
  "operatingYear",
  "cashOut",
  "resale",
  "depreciation",
  "economic",
  "perKm",
] as const;
export type Metric = (typeof METRICS)[number];

/** Catégories où une valeur plus élevée est meilleure */
const HIGHER_IS_BETTER: ReadonlySet<Metric> = new Set(["resale"]);

export interface MetricRow {
  id: Metric;
  values: (number | null)[];
  /** Index des véhicules les plus avantageux (vide si une valeur manque, s'il y en a moins de deux ou si toutes sont égales) */
  best: number[];
  /** Écart entre le meilleur et le moins bon (null si pas de comparaison possible) */
  gap: number | null;
}

export const SEGMENTS = ["depreciation", "interest", "energy", "running"] as const;
export type Segment = (typeof SEGMENTS)[number];

const cents = (n: number) => Math.round(n * 100) / 100;

function metricValue(r: OwnershipResult, id: Metric, horizon: Horizon): number | null {
  const h = r.horizons.find((x) => x.years === horizon)!;
  switch (id) {
    case "monthlyPayment":
      return r.monthlyPayment;
    case "monthlyBudget":
      return r.monthlyBudget;
    case "upfront":
      return r.upfront;
    case "interest":
      return h.interest;
    case "energyYear":
      return r.operatingByCategory.energy;
    case "operatingYear":
      return r.operatingYear;
    case "cashOut":
      return h.cashOut;
    case "resale":
      return h.resale;
    case "depreciation":
      return h.depreciation;
    case "economic":
      return h.economic;
    case "perKm":
      return h.perKm;
  }
}

export function rankRow(id: Metric, values: (number | null)[]): MetricRow {
  const known = values.map((v, i) => ({ v, i })).filter((x): x is { v: number; i: number } => x.v !== null);
  if (known.length < 2 || known.length < values.length) return { id, values, best: [], gap: null };
  const nums = known.map((x) => x.v);
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const gap = cents(hi - lo);
  if (gap === 0) return { id, values, best: [], gap: 0 };
  const target = HIGHER_IS_BETTER.has(id) ? hi : lo;
  return { id, values, best: known.filter((x) => x.v === target).map((x) => x.i), gap };
}

export function compareVehicles(inputs: OwnershipInput[], horizon: Horizon) {
  const results = inputs.slice(0, MAX_VEHICLES).map(computeOwnership);
  const rows = METRICS.map((id) => rankRow(id, results.map((r) => metricValue(r, id, horizon))));
  const economic = rows.find((r) => r.id === "economic")!;

  /** Composantes du coût économique, par véhicule (null si la dépréciation manque) */
  const segments = results.map((r) => {
    const h = r.horizons.find((x) => x.years === horizon)!;
    if (h.depreciation === null) return null;
    const energy = cents(r.operatingByCategory.energy * horizon);
    return {
      depreciation: h.depreciation,
      interest: h.interest,
      energy,
      running: cents(h.operating - energy),
    } satisfies Record<Segment, number>;
  });

  return {
    results,
    rows,
    segments,
    /** Véhicule le moins cher au total (coût économique), si comparable */
    cheapest: economic.best.length === 1 ? economic.best[0] : null,
    /** Écart total de coût économique entre le plus cher et le moins cher */
    totalGap: economic.gap,
  };
}

export type Comparison = ReturnType<typeof compareVehicles>;
