/**
 * Reprise et équité : situation du véhicule actuel et effet de l'échange sur
 * le prochain achat. Estimation seulement.
 */

import { computeFinancing, type FeeItem, type Frequency } from "./financing";
import { computeTaxes, type TaxLine } from "./taxes";

export interface TradeInInput {
  /** Valeur marchande estimée (vente entre particuliers) ; 0 = inconnue */
  marketValue: number;
  /** Montant offert par le commerçant pour la reprise */
  offer: number;
  /** Solde restant du financement du véhicule actuel */
  balance: number;
  nextPrice: number;
  extraDown: number;
  annualRate: number;
  termMonths: number;
  frequency: Frequency;
  taxes: TaxLine[];
  fees?: FeeItem[];
}

const cents = (n: number) => Math.round(n * 100) / 100;
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function computeTradeIn(input: TradeInInput) {
  const offer = pos(input.offer);
  const balance = pos(input.balance);
  const fees = input.fees ?? [];
  const equity = cents(offer - balance);

  // Économie fiscale : taxes sans la reprise moins taxes avec la reprise
  const taxable = pos(input.nextPrice) + fees.reduce((s, f) => s + (f.taxable ? pos(f.amount) : 0), 0);
  const taxesWithout = computeTaxes(input.taxes, taxable, 0).reduce((s, t) => s + t.amount, 0);
  const taxesWith = computeTaxes(input.taxes, taxable, offer).reduce((s, t) => s + t.amount, 0);
  const taxSaving = cents(taxesWithout - taxesWith);

  const common = {
    price: input.nextPrice,
    downPayment: input.extraDown,
    annualRate: input.annualRate,
    termMonths: input.termMonths,
    frequency: input.frequency,
    fees,
    taxes: input.taxes,
  };
  const financing = computeFinancing({ ...common, tradeValue: offer, tradeBalance: balance });
  // Même achat si la dette n'était pas reportée (équité ramenée à zéro)
  const withoutDebt = computeFinancing({ ...common, tradeValue: offer, tradeBalance: Math.min(balance, offer) });

  const marketValue = pos(input.marketValue);
  return {
    equity,
    available: pos(equity),
    transferredDebt: pos(-equity),
    taxSaving,
    /** Valeur réelle de la reprise : montant offert + économie fiscale */
    tradeWorth: cents(offer + taxSaving),
    /** Écart avec une vente entre particuliers (positif : vendre soi-même rapporterait plus) ; null si la valeur marchande est inconnue */
    privateSaleGap: marketValue > 0 ? cents(marketValue - offer - taxSaving) : null,
    financing,
    paymentImpact: cents(financing.payment - withoutDebt.payment),
    extraInterest: cents(financing.totalInterest - withoutDebt.totalInterest),
    withoutDebt,
  };
}

export type TradeInResult = ReturnType<typeof computeTradeIn>;
