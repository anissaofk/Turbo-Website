/**
 * Location automobile : estimation selon la méthode actuarielle utilisée par
 * les locateurs canadiens, versements payables en début de période (le
 * premier versement est dû à la signature).
 *
 *   coût capitalisé = prix + frais capitalisés + équité négative
 *                     − mise de fonds − équité positive de l'échange
 *   P · ä(n) + résiduelle · vⁿ = coût capitalisé,  ä(n) = (1 − vⁿ)/r · (1 + r)
 *   → P = (coût capitalisé − résiduelle · vⁿ) · r / ((1 − vⁿ)(1 + r))
 *   taux nul : P = (coût capitalisé − résiduelle) / n
 *
 * Taxes (hypothèses affichées) : la taxe de vente s'applique à chaque
 * versement et à la mise de fonds comptant ; l'équité de l'échange appliquée
 * au contrat n'est pas taxée ; le rachat en fin de contrat est taxé comme un
 * achat (sans échange).
 */

import { computeFinancing, PERIODS_PER_YEAR, type FeeItem, type FinancingResult, type Frequency } from "./financing";
import { computeTaxes, type TaxLine } from "./taxes";

export const LEASE_TERM_MIN = 12;
export const LEASE_TERM_MAX = 60;
export const LEASE_TERMS = [24, 36, 48, 60] as const;

export interface LeaseInput {
  price: number;
  /** Frais capitalisés (acquisition, administration…) */
  fees: number;
  downPayment: number;
  tradeValue: number;
  tradeBalance: number;
  residual: { mode: "amount" | "percent"; value: number };
  annualRate: number;
  termMonths: number;
  frequency: Frequency;
  taxes: TaxLine[];
  /** Kilométrage annuel autorisé par le contrat */
  kmAllowed: number;
  /** Kilométrage annuel prévu ; 0 = non renseigné */
  kmExpected: number;
  /** Coût par kilomètre excédentaire, selon le contrat */
  excessKmCharge: number;
  /** Frais d'option d'achat payés au rachat */
  buyoutFee: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function clampLeaseTerm(months: number) {
  if (!Number.isFinite(months)) return LEASE_TERM_MIN;
  return Math.min(LEASE_TERM_MAX, Math.max(LEASE_TERM_MIN, Math.round(months)));
}

/** Versement de location payable en début de période */
export function leasePayment(capCost: number, residual: number, annualRate: number, periods: number, perYear: number) {
  if (periods <= 0 || capCost <= 0) return 0;
  const r = pos(annualRate) / 100 / perYear;
  if (r === 0) return pos((capCost - residual) / periods);
  const v = Math.pow(1 + r, -periods);
  return pos(((capCost - residual * v) * r) / ((1 - v) * (1 + r)));
}

export function residualValue(price: number, residual: LeaseInput["residual"]) {
  return cents(residual.mode === "percent" ? (pos(price) * Math.min(pos(residual.value), 100)) / 100 : pos(residual.value));
}

export function computeLease(input: LeaseInput) {
  const price = pos(input.price);
  const fees = pos(input.fees);
  const down = pos(input.downPayment);
  const equity = cents(pos(input.tradeValue) - pos(input.tradeBalance));
  const residual = residualValue(price, input.residual);
  const capCost = pos(cents(price + fees - down - equity));

  const perYear = PERIODS_PER_YEAR[input.frequency];
  const termMonths = clampLeaseTerm(input.termMonths);
  const periods = Math.round((termMonths * perYear) / 12);
  const paymentBeforeTax = cents(leasePayment(capCost, residual, input.annualRate, periods, perYear));

  const rate = input.taxes.reduce((s, l) => s + pos(l.rate), 0) / 100;
  const paymentTax = cents(paymentBeforeTax * rate);
  const paymentAfterTax = cents(paymentBeforeTax + paymentTax);
  const downTax = cents(down * rate);
  const totalPayments = cents(paymentAfterTax * periods);

  // Ce que la location coûte en loyer : dépréciation et frais de financement
  const depreciation = pos(cents(capCost - residual));
  const rentCharge = pos(cents(paymentBeforeTax * periods - depreciation));

  const years = termMonths / 12;
  const excessKm = input.kmExpected > 0 ? Math.round(pos(input.kmExpected - input.kmAllowed) * years) : 0;
  const excessKmCost = cents(excessKm * pos(input.excessKmCharge));

  const equityApplied = pos(equity);
  const totalLeaseCost = cents(down + downTax + equityApplied + totalPayments + excessKmCost);

  const buyoutPrice = cents(residual + pos(input.buyoutFee));
  const buyoutTaxes = cents(computeTaxes(input.taxes, buyoutPrice, 0).reduce((s, t) => s + t.amount, 0));
  const totalIfBuyout = cents(totalLeaseCost + buyoutPrice + buyoutTaxes);

  return {
    capCost,
    residual,
    residualPercent: price > 0 ? Math.round((residual / price) * 1000) / 10 : 0,
    /** La résiduelle dépasse le coût capitalisé : le contrat n'a pas de sens */
    invalidResidual: residual > 0 && residual >= capCost,
    periods,
    perYear,
    termMonths,
    paymentBeforeTax,
    paymentTax,
    paymentAfterTax,
    monthlyEquivalent: cents((paymentAfterTax * perYear) / 12),
    downTax,
    /** Mise de fonds, ses taxes et le premier versement */
    dueAtSigning: cents(down + downTax + (periods > 0 ? paymentAfterTax : 0)),
    totalPayments,
    depreciation,
    rentCharge,
    equity,
    excessKm,
    excessKmCost,
    totalLeaseCost,
    buyoutPrice,
    buyoutTaxes,
    totalIfBuyout,
  };
}

export type LeaseResult = ReturnType<typeof computeLease>;

/**
 * Location ou financement sur la même durée, au même taux et avec la même
 * mise de fonds. Hypothèse : en fin de terme, le véhicule financé vaut la
 * valeur résiduelle du contrat de location.
 */
export function compareLeaseFinance(input: LeaseInput, lease: LeaseResult = computeLease(input)) {
  const fees: FeeItem[] = [{ amount: pos(input.fees), taxable: true }];
  const finance: FinancingResult = computeFinancing({
    price: input.price,
    downPayment: input.downPayment,
    tradeValue: input.tradeValue,
    tradeBalance: input.tradeBalance,
    annualRate: input.annualRate,
    termMonths: lease.termMonths,
    frequency: input.frequency,
    fees,
    taxes: input.taxes,
  });
  const equityApplied = pos(lease.equity);
  const financeOutlay = cents(pos(input.downPayment) + equityApplied + finance.totalPayments);
  return {
    finance,
    lease: { payment: lease.paymentAfterTax, outlay: lease.totalLeaseCost, valueAtEnd: 0, netCost: lease.totalLeaseCost },
    buyout: {
      payment: lease.paymentAfterTax,
      outlay: lease.totalIfBuyout,
      valueAtEnd: lease.residual,
      netCost: cents(lease.totalIfBuyout - lease.residual),
    },
    financing: {
      payment: finance.payment,
      outlay: financeOutlay,
      valueAtEnd: lease.residual,
      netCost: cents(financeOutlay - lease.residual),
    },
  };
}
