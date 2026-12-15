/**
 * Calculateur de financement : estimation, aucune offre de crédit.
 *
 * Intérêts : taux nominal annuel composé à chaque période de paiement,
 * versement = P·r / (1 − (1 + r)^−n), arrondi au cent. Les intérêts de
 * chaque période sont arrondis au cent et le dernier versement solde le prêt,
 * comme sur un tableau d'amortissement de prêteur.
 */

import { computeTaxes, type TaxAmount, type TaxLine } from "./taxes";

export type Frequency = "weekly" | "biweekly" | "monthly";
export const PERIODS_PER_YEAR: Record<Frequency, number> = { weekly: 52, biweekly: 26, monthly: 12 };

/** Durées proposées, de 12 à 96 mois */
export const TERMS = [12, 24, 36, 48, 60, 72, 84, 96] as const;
export const TERM_MIN = 12;
export const TERM_MAX = 96;

/** Frais ou produit optionnel (administration, garantie prolongée…) */
export interface FeeItem {
  amount: number;
  taxable: boolean;
  /** Frais liés au crédit (inscription au registre, frais de dossier du prêteur) : comptés dans le coût du financement */
  financeCharge?: boolean;
}

export interface FinancingInput {
  price: number;
  downPayment: number;
  tradeValue: number;
  tradeBalance: number;
  /** Taux annuel en % */
  annualRate: number;
  termMonths: number;
  frequency: Frequency;
  fees: FeeItem[];
  taxes: TaxLine[];
}

export interface AmortizationRow {
  n: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
}

export interface FinancingResult {
  /** Prix + frais et produits, avant taxes */
  priceBeforeTax: number;
  /** Prix avant taxes + taxes */
  totalAfterTax: number;
  fees: number;
  taxableFees: number;
  taxLines: TaxAmount[];
  taxes: number;
  /** Valeur d'échange moins le solde : négatif = solde reporté sur le nouveau prêt */
  equity: number;
  /** Équité négative ajoutée au montant financé */
  negativeEquity: number;
  /** Mise de fonds et équité qui dépassent le coût : rien à financer, surplus remboursé */
  surplus: number;
  amountFinanced: number;
  periods: number;
  perYear: number;
  payment: number;
  /** Paiement exprimé par mois, pour comparer les fréquences */
  monthlyEquivalent: number;
  totalInterest: number;
  /** Intérêts + frais liés au crédit : ce que coûte l'emprunt lui-même */
  costOfCredit: number;
  totalPayments: number;
  /** Prix + frais + taxes + intérêts */
  acquisitionCost: number;
  schedule: AmortizationRow[];
}

const cents = (n: number) => Math.round(n * 100) / 100;
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function clampTerm(months: number) {
  if (!Number.isFinite(months)) return TERM_MIN;
  return Math.min(TERM_MAX, Math.max(TERM_MIN, Math.round(months)));
}

export function periodicPayment(principal: number, annualRate: number, periods: number, perYear: number) {
  if (principal <= 0 || periods <= 0) return 0;
  const r = annualRate / 100 / perYear;
  if (r === 0) return principal / periods;
  return (principal * r) / (1 - Math.pow(1 + r, -periods));
}

export function amortize(principal: number, annualRate: number, periods: number, perYear: number): AmortizationRow[] {
  const rows: AmortizationRow[] = [];
  if (principal <= 0 || periods <= 0) return rows;
  const r = pos(annualRate) / 100 / perYear;
  const payment = cents(periodicPayment(principal, pos(annualRate), periods, perYear));
  let balance = cents(principal);
  for (let n = 1; n <= periods && balance > 0; n++) {
    const interest = cents(balance * r);
    const last = n === periods || payment >= balance + interest;
    const pay = last ? cents(balance + interest) : payment;
    const principalPart = cents(pay - interest);
    balance = cents(balance - principalPart);
    rows.push({ n, payment: pay, interest, principal: principalPart, balance });
  }
  return rows;
}

export function computeFinancing(input: FinancingInput): FinancingResult {
  const price = pos(input.price);
  const down = pos(input.downPayment);
  const tradeValue = pos(input.tradeValue);
  const tradeBalance = pos(input.tradeBalance);
  const fees = cents(input.fees.reduce((s, f) => s + pos(f.amount), 0));
  const taxableFees = cents(input.fees.reduce((s, f) => s + (f.taxable ? pos(f.amount) : 0), 0));

  const taxLines = computeTaxes(input.taxes, price + taxableFees, tradeValue);
  const taxes = cents(taxLines.reduce((s, t) => s + t.amount, 0));

  const equity = cents(tradeValue - tradeBalance);
  const due = cents(price + fees + taxes - equity - down);
  const amountFinanced = pos(due);
  const surplus = pos(-due);

  const perYear = PERIODS_PER_YEAR[input.frequency];
  const periods = Math.round((clampTerm(input.termMonths) * perYear) / 12);
  const schedule = amortize(amountFinanced, input.annualRate, periods, perYear);
  const payment = schedule[0]?.payment ?? 0;
  const totalPayments = cents(schedule.reduce((s, r) => s + r.payment, 0));
  const totalInterest = cents(schedule.reduce((s, r) => s + r.interest, 0));

  const financeCharges = cents(input.fees.reduce((s, f) => s + (f.financeCharge ? pos(f.amount) : 0), 0));
  return {
    priceBeforeTax: cents(price + fees),
    totalAfterTax: cents(price + fees + taxes),
    fees,
    taxableFees,
    taxLines,
    taxes,
    equity,
    negativeEquity: pos(-equity),
    surplus,
    amountFinanced,
    periods,
    perYear,
    payment,
    monthlyEquivalent: cents((payment * perYear) / 12),
    totalInterest,
    costOfCredit: cents(totalInterest + financeCharges),
    totalPayments,
    acquisitionCost: cents(price + fees + taxes + totalInterest),
    schedule,
  };
}

/** Regroupe le tableau d'amortissement par année de prêt */
export function yearlySummary(schedule: AmortizationRow[], perYear: number) {
  const years: { year: number; payments: number; interest: number; principal: number; balance: number }[] = [];
  for (const row of schedule) {
    const year = Math.ceil(row.n / perYear);
    let y = years[year - 1];
    if (!y) {
      y = { year, payments: 0, interest: 0, principal: 0, balance: 0 };
      years.push(y);
    }
    y.payments = cents(y.payments + row.payment);
    y.interest = cents(y.interest + row.interest);
    y.principal = cents(y.principal + row.principal);
    y.balance = row.balance;
  }
  return years;
}

/** Même financement sur plusieurs durées : montre l'effet d'un paiement plus faible sur les intérêts */
export function compareTerms(input: FinancingInput, terms: readonly number[] = [36, 48, 60, 72, 84, 96]) {
  return [...new Set([...terms, clampTerm(input.termMonths)])]
    .sort((a, b) => a - b)
    .map((termMonths) => {
      const r = computeFinancing({ ...input, termMonths });
      return { termMonths, payment: r.payment, periods: r.periods, totalInterest: r.totalInterest, totalPayments: r.totalPayments };
    });
}
