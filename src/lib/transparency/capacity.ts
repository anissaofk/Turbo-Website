/**
 * Capacité d'achat : prix maximal d'un véhicule pour un paiement mensuel donné.
 *
 * Calcul inverse du financement : on cherche le prix le plus élevé dont le
 * paiement (taxes, frais, mise de fonds et reprise compris) reste sous le
 * paiement maximal. C'est une estimation, jamais une approbation de crédit :
 * le prêteur décide selon le dossier.
 */

import { computeFinancing, type FinancingResult } from "./financing";
import { LIMITS } from "./limits";
import { defaultTaxes, type Province, type SaleType } from "./taxes";

export const CAPACITY_TERMS = [48, 60, 72, 84] as const;
/** Le prix maximal est arrondi à la centaine inférieure : c'est un ordre de grandeur */
export const PRICE_STEP = 100;

export interface CapacityInput {
  /** "payment" : paiement maximal connu ; "budget" : budget auto total moins les dépenses courantes */
  mode: "payment" | "budget";
  payment: number;
  budget: number;
  /** Dépenses courantes mensuelles (assurance, énergie, entretien…) en mode budget */
  running: number;
  downPayment: number;
  tradeValue: number;
  tradeBalance: number;
  fees: number;
  province: Province;
  saleType: SaleType;
  annualRate: number;
  termMonths: number;
}

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function maxPayment(input: CapacityInput): number {
  const p = input.mode === "payment" ? pos(input.payment) : pos(input.budget) - pos(input.running);
  return Math.max(0, Math.round(p * 100) / 100);
}

export function financingAt(input: CapacityInput, price: number, termMonths = input.termMonths): FinancingResult {
  return computeFinancing({
    price,
    downPayment: pos(input.downPayment),
    tradeValue: pos(input.tradeValue),
    tradeBalance: pos(input.tradeBalance),
    annualRate: input.annualRate,
    termMonths,
    frequency: "monthly",
    fees: [{ amount: pos(input.fees), taxable: true }],
    taxes: defaultTaxes(input.province, input.saleType, price),
  });
}

/**
 * Prix maximal avant taxes (arrondi à la centaine inférieure) et le financement
 * correspondant. null si rien n'est finançable ni payable comptant.
 */
export function maxPrice(input: CapacityInput, termMonths = input.termMonths) {
  const limit = maxPayment(input);
  const fits = (price: number) => financingAt(input, price, termMonths).payment <= limit + 0.005;
  if (!fits(PRICE_STEP)) return null;
  // Le paiement croît avec le prix : recherche dichotomique par pas de 100 $
  let lo = 1; // en centaines
  let hi = Math.floor(LIMITS.amount / PRICE_STEP);
  if (fits(hi * PRICE_STEP)) lo = hi;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid * PRICE_STEP)) lo = mid;
    else hi = mid;
  }
  const price = lo * PRICE_STEP;
  return { price, financing: financingAt(input, price, termMonths) };
}

/** Prix maximal selon plusieurs durées : une durée plus longue augmente le prix… et les intérêts */
export function capacityByTerm(input: CapacityInput, terms: readonly number[] = CAPACITY_TERMS) {
  return terms.map((termMonths) => {
    const r = maxPrice(input, termMonths);
    return { termMonths, price: r?.price ?? null, totalInterest: r?.financing.totalInterest ?? null };
  });
}
