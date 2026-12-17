/**
 * Validation des saisies : bornes raisonnables pour un achat de véhicule
 * personnel. Une valeur hors bornes est signalée à l'utilisateur et ramenée
 * dans les bornes pour le calcul.
 */
export const LIMITS = {
  amount: 2_000_000,
  annualRate: 40,
  taxRate: 30,
  percent: 100,
  kmPerYear: 200_000,
} as const;

export type LimitKey = keyof typeof LIMITS;

export function clampTo(value: number, key: LimitKey) {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(value, LIMITS[key]);
}

export const exceeds = (value: number, key: LimitKey) => Number.isFinite(value) && value > LIMITS[key];
