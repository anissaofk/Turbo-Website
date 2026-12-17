/** Tests du coût réel de possession : `npm test`. */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { computeOwnership, economicBreakdown, energyPerYear, resaleAt, type OwnershipInput } from "./ownership";
import { defaultTaxes } from "./taxes";

const base: OwnershipInput = {
  price: 35_000,
  fees: 0,
  taxes: defaultTaxes("QC", "dealer", 35_000),
  financed: true,
  downPayment: 3_000,
  annualRate: 6.99,
  termMonths: 60,
  kmPerYear: 20_000,
  energy: { electricShare: 0, fuelL100: 8, fuelPrice: 1.6, kwh100: 0, kwhPrice: 0 },
  yearly: { insurance: 1_500, maintenance: 600, repairs: 300, tires: 250, registration: 400, parking: 0, other: 0 },
  depreciation: { mode: "rate", ratePerYear: 15 },
};

const near = (a: number, b: number, tol = 0.02) => Math.abs(a - b) <= tol;

describe("énergie", () => {
  it("essence : km × L/100 km × prix", () => {
    const e = energyPerYear(20_000, base.energy);
    assert.equal(e.litres, 1_600);
    assert.equal(e.fuel, 2_560);
    assert.equal(e.electricity, 0);
  });
  it("électrique et hybride rechargeable", () => {
    const ev = energyPerYear(20_000, { electricShare: 100, fuelL100: 0, fuelPrice: 0, kwh100: 18, kwhPrice: 0.08 });
    assert.equal(ev.kwh, 3_600);
    assert.equal(ev.electricity, 288);
    const phev = energyPerYear(20_000, { electricShare: 50, fuelL100: 6, fuelPrice: 1.5, kwh100: 20, kwhPrice: 0.1 });
    assert.equal(phev.fuel, 900);
    assert.equal(phev.electricity, 200);
  });
});

describe("dépréciation et revente", () => {
  it("taux annuel composé sur le prix", () => {
    assert.equal(resaleAt(base, 3), Math.round(35_000 * 0.85 ** 3 * 100) / 100);
  });
  it("valeurs saisies : seulement les horizons renseignés", () => {
    const input: OwnershipInput = { ...base, depreciation: { mode: "values", resale: { 5: 17_000 } } };
    assert.equal(resaleAt(input, 5), 17_000);
    assert.equal(resaleAt(input, 3), null);
    assert.equal(computeOwnership(input).horizons[0].economic, null);
  });
  it("aucune dépréciation renseignée : pas de coût économique inventé", () => {
    const r = computeOwnership({ ...base, depreciation: { mode: "rate", ratePerYear: 0 } });
    for (const h of r.horizons) assert.equal(h.economic, null);
  });
});

describe("budget et coût économique", () => {
  it("budget mensuel = paiement + dépenses courantes / 12", () => {
    const r = computeOwnership(base);
    assert.equal(r.operatingYear, 2_560 + 1_500 + 600 + 300 + 250 + 400);
    assert.ok(near(r.monthlyBudget, r.monthlyPayment + r.operatingYear / 12));
    assert.equal(r.monthlyAfterLoan, Math.round((r.operatingYear / 12) * 100) / 100);
  });
  for (const financed of [true, false]) {
    it(`aucun double comptage (${financed ? "financé" : "comptant"}) : économique = sorties + solde du prêt − revente`, () => {
      const r = computeOwnership({ ...base, financed, termMonths: 84 });
      for (const h of r.horizons) {
        assert.ok(near(h.economic!, h.cashOut + h.loanBalance - h.resale!), `${h.years} ans`);
        // Le capital remboursé n'entre pas dans le coût économique
        assert.ok(near(h.economic!, h.depreciation! + h.interest + h.operating));
      }
    });
  }
  it("payé comptant : aucun intérêt, aucun paiement, prix taxé versé au départ", () => {
    const r = computeOwnership({ ...base, financed: false });
    assert.equal(r.monthlyPayment, 0);
    assert.equal(r.upfront, r.acquisition);
    for (const h of r.horizons) assert.equal(h.interest, 0);
  });
  it("prêt de 60 mois : solde nul après 5 ans, plus aucun paiement entre 5 et 7 ans", () => {
    const r = computeOwnership(base);
    const [, five, seven] = r.horizons;
    assert.equal(five.loanBalance, 0);
    assert.equal(seven.payments, five.payments);
    assert.ok(r.horizons[0].loanBalance > 0);
  });
  it("coût par kilomètre", () => {
    const h = computeOwnership(base).horizons[1];
    assert.ok(near(h.perKm!, h.economic! / 100_000, 0.001));
  });
  it("taux nul : intérêts nuls, la dépréciation et les dépenses restent", () => {
    const h = computeOwnership({ ...base, annualRate: 0 }).horizons[1];
    assert.equal(h.interest, 0);
    assert.ok(near(h.economic!, h.depreciation! + h.operating));
  });
  it("répartition : catégories positives, triées, somme = coût économique", () => {
    const r = computeOwnership(base);
    const items = economicBreakdown(r, 5);
    const total = items.reduce((s, i) => s + i.amount, 0);
    assert.ok(near(total, r.horizons[1].economic!, 0.05));
    for (let i = 1; i < items.length; i++) assert.ok(items[i].amount <= items[i - 1].amount);
    assert.ok(!items.some((i) => i.id === "parking"));
  });
});
