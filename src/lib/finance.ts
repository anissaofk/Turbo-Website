/**
 * Calculateur de financement Autiva — estimations seulement.
 *
 * Règles fiscales du Québec (2026) :
 * - Achat chez un commerçant : TPS 5 % + TVQ 9,975 %, calculées sur le prix
 *   (et les frais taxables) moins la valeur du véhicule d'échange, l'échange
 *   d'un véhicule d'occasion à un inscrit réduisant la base des deux taxes.
 * - Achat entre particuliers : pas de TPS ; la TVQ (9,975 %) est payée à la
 *   SAAQ lors du transfert, sur le prix payé — ou sur une valeur estimée plus
 *   élevée selon les règles de Revenu Québec. Pas de crédit d'échange.
 *
 * Amortissement : taux nominal annuel composé à chaque période de paiement,
 * paiement = P·r / (1 − (1 + r)^−n).
 */

export const GST_RATE = 0.05;
export const QST_RATE = 0.09975;

export const TERMS_MONTHS = [24, 36, 48, 60, 72, 84, 96] as const;
export type Frequency = "weekly" | "biweekly" | "monthly";
export const PERIODS_PER_YEAR: Record<Frequency, number> = {
  weekly: 52,
  biweekly: 26,
  monthly: 12,
};

export type SaleType = "dealer" | "private";

export interface FinanceInput {
  price: number;
  downPayment: number;
  /** Taux annuel en % (ex. 7,99) */
  annualRate: number;
  termMonths: number;
  frequency: Frequency;
  tradeValue: number;
  tradeBalance: number;
  includeTaxes: boolean;
  /** Frais supplémentaires (administration, préparation…) */
  fees: number;
  saleType: SaleType;
}

export interface FinanceResult {
  payment: number;
  paymentsCount: number;
  amountFinanced: number;
  taxableBase: number;
  gst: number;
  qst: number;
  taxes: number;
  netTrade: number;
  totalInterest: number;
  totalPayments: number;
  /** Prix + frais + taxes + intérêts : ce que coûte le véhicule au total */
  totalCost: number;
}

/** Hypothèses par défaut, toujours affichées et modifiables */
export const DEFAULT_ASSUMPTIONS = {
  annualRate: 7.99,
  termMonths: 72,
  frequency: "monthly" as Frequency,
};

const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
const cents = (n: number) => Math.round(n * 100) / 100;

export function periodicPayment(principal: number, annualRate: number, periods: number, perYear: number) {
  if (principal <= 0 || periods <= 0) return 0;
  const r = annualRate / 100 / perYear;
  if (r === 0) return principal / periods;
  return (principal * r) / (1 - Math.pow(1 + r, -periods));
}

export function computeFinance(input: FinanceInput): FinanceResult {
  const price = pos(input.price);
  const fees = pos(input.fees);
  const tradeValue = pos(input.tradeValue);
  const tradeBalance = pos(input.tradeBalance);
  const down = pos(input.downPayment);
  const dealer = input.saleType === "dealer";

  // Base taxable : crédit d'échange seulement chez un commerçant
  const taxableBase = dealer ? pos(price + fees - tradeValue) : price;
  const gst = input.includeTaxes && dealer ? cents(taxableBase * GST_RATE) : 0;
  const qst = input.includeTaxes ? cents(taxableBase * QST_RATE) : 0;
  const taxes = gst + qst;

  const netTrade = tradeValue - tradeBalance; // négatif = solde à refinancer
  const amountFinanced = pos(cents(price + fees + taxes - netTrade - down));

  const perYear = PERIODS_PER_YEAR[input.frequency];
  const paymentsCount = Math.round((input.termMonths * perYear) / 12);
  const exact = periodicPayment(amountFinanced, pos(input.annualRate), paymentsCount, perYear);
  const payment = cents(exact);
  const totalPayments = cents(exact * paymentsCount);
  const totalInterest = pos(cents(totalPayments - amountFinanced));

  return {
    payment,
    paymentsCount,
    amountFinanced,
    taxableBase,
    gst,
    qst,
    taxes,
    netTrade,
    totalInterest,
    totalPayments,
    totalCost: cents(price + fees + taxes + totalInterest),
  };
}

/** Paiement mensuel avec les hypothèses par défaut (comparateur, panneau) */
export function defaultMonthlyPayment(price: number, saleType: SaleType) {
  return computeFinance({
    price,
    downPayment: 0,
    tradeValue: 0,
    tradeBalance: 0,
    fees: 0,
    includeTaxes: true,
    saleType,
    ...DEFAULT_ASSUMPTIONS,
  }).payment;
}
