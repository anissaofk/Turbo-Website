/**
 * Coût réel de possession : estimation sur 3, 5 et 7 ans.
 *
 * Deux mesures distinctes, jamais additionnées :
 * - Sorties d'argent (budget) : mise de fonds (ou prix comptant), versements
 *   du prêt et dépenses courantes. Le remboursement du capital y figure.
 * - Coût économique : dépréciation (prix, frais et taxes moins la valeur de
 *   revente) + intérêts + dépenses courantes. Le capital remboursé n'y figure
 *   PAS : il est déjà compté dans la dépréciation.
 *
 * Lien entre les deux, sur un même horizon :
 *   coût économique = sorties d'argent + solde du prêt restant − valeur de revente
 */

import { computeFinancing, type FinancingResult } from "./financing";
import type { TaxLine } from "./taxes";

export const HORIZONS = [3, 5, 7] as const;
export type Horizon = (typeof HORIZONS)[number];

export const EXPENSES = ["insurance", "maintenance", "repairs", "tires", "registration", "parking", "other"] as const;
export type Expense = (typeof EXPENSES)[number];

export interface OwnershipInput {
  price: number;
  fees: number;
  taxes: TaxLine[];
  /** Financé ; sinon payé comptant */
  financed: boolean;
  downPayment: number;
  annualRate: number;
  termMonths: number;
  kmPerYear: number;
  energy: {
    /** Part des kilomètres roulés à l'électricité, en % (0 = essence, 100 = électrique) */
    electricShare: number;
    fuelL100: number;
    fuelPrice: number;
    kwh100: number;
    kwhPrice: number;
  };
  /** Dépenses courantes par année */
  yearly: Record<Expense, number>;
  depreciation: { mode: "rate"; ratePerYear: number } | { mode: "values"; resale: Partial<Record<Horizon, number>> };
}

const cents = (n: number) => Math.round(n * 100) / 100;
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

export function energyPerYear(km: number, e: OwnershipInput["energy"]) {
  const share = Math.min(pos(e.electricShare), 100) / 100;
  const litres = (pos(km) * (1 - share) * pos(e.fuelL100)) / 100;
  const kwh = (pos(km) * share * pos(e.kwh100)) / 100;
  return {
    litres: Math.round(litres),
    kwh: Math.round(kwh),
    fuel: cents(litres * pos(e.fuelPrice)),
    electricity: cents(kwh * pos(e.kwhPrice)),
  };
}

export function resaleAt(input: OwnershipInput, years: number): number | null {
  const d = input.depreciation;
  if (d.mode === "rate") {
    if (!(d.ratePerYear > 0)) return null;
    return cents(pos(input.price) * Math.pow(1 - Math.min(d.ratePerYear, 100) / 100, years));
  }
  const v = d.resale[years as Horizon];
  return v !== undefined && v > 0 ? cents(v) : null;
}

export function computeOwnership(input: OwnershipInput) {
  const price = pos(input.price);
  const financing: FinancingResult = computeFinancing({
    price,
    downPayment: input.financed ? input.downPayment : Number.MAX_SAFE_INTEGER,
    tradeValue: 0,
    tradeBalance: 0,
    annualRate: input.annualRate,
    termMonths: input.termMonths,
    frequency: "monthly",
    fees: [{ amount: pos(input.fees), taxable: true }],
    taxes: input.taxes,
  });
  const acquisition = financing.totalAfterTax; // prix + frais + taxes
  const upfront = input.financed ? Math.min(pos(input.downPayment), acquisition) : acquisition;
  const monthlyPayment = input.financed ? financing.payment : 0;

  const energy = energyPerYear(input.kmPerYear, input.energy);
  const operatingByCategory = {
    energy: cents(energy.fuel + energy.electricity),
    ...Object.fromEntries(EXPENSES.map((k) => [k, cents(pos(input.yearly[k]))])),
  } as Record<"energy" | Expense, number>;
  const operatingYear = cents(Object.values(operatingByCategory).reduce((s, v) => s + v, 0));

  const horizons = HORIZONS.map((years) => {
    const months = years * 12;
    const rows = financing.schedule.slice(0, months);
    const payments = cents(rows.reduce((s, r) => s + r.payment, 0));
    const interest = cents(rows.reduce((s, r) => s + r.interest, 0));
    const loanBalance = financing.schedule.length > months ? financing.schedule[months - 1].balance : 0;
    const operating = cents(operatingYear * years);
    const cashOut = cents(upfront + payments + operating);
    const resale = resaleAt(input, years);
    const depreciation = resale === null ? null : cents(acquisition - resale);
    const economic = depreciation === null ? null : cents(depreciation + interest + operating);
    const km = pos(input.kmPerYear) * years;
    return {
      years,
      cashOut,
      payments,
      interest,
      loanBalance,
      operating,
      resale,
      depreciation,
      economic,
      economicPerMonth: economic === null ? null : cents(economic / months),
      perKm: economic === null || km === 0 ? null : Math.round((economic / km) * 1000) / 1000,
    };
  });

  return {
    financing,
    acquisition,
    upfront,
    monthlyPayment,
    energy,
    operatingByCategory,
    operatingYear,
    /** Ce que vous déboursez chaque mois pendant le prêt : paiement + dépenses courantes */
    monthlyBudget: cents(monthlyPayment + operatingYear / 12),
    /** Après la fin du prêt : dépenses courantes seulement */
    monthlyAfterLoan: cents(operatingYear / 12),
    annualBudget: cents(monthlyPayment * 12 + operatingYear),
    horizons,
  };
}

export type OwnershipResult = ReturnType<typeof computeOwnership>;

/** Répartition du coût économique sur un horizon (pour le graphique) */
export function economicBreakdown(result: OwnershipResult, years: Horizon) {
  const h = result.horizons.find((x) => x.years === years)!;
  const items: { id: "depreciation" | "interest" | "energy" | Expense; amount: number }[] = [
    { id: "depreciation", amount: h.depreciation ?? 0 },
    { id: "interest", amount: h.interest },
    { id: "energy", amount: cents(result.operatingByCategory.energy * years) },
    ...EXPENSES.map((k) => ({ id: k, amount: cents(result.operatingByCategory[k] * years) })),
  ];
  return items.filter((i) => i.amount > 0).sort((a, b) => b.amount - a.amount);
}
