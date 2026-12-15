/**
 * Tests des formules financières : `npm test`.
 * Valeurs de référence calculées à la main ou tirées de tables d'amortissement usuelles.
 */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { amortize, clampTerm, computeFinancing, periodicPayment, yearlySummary, type FinancingInput } from "./financing";
import { bcPstRate, computeTaxes, defaultTaxes } from "./taxes";

const base: FinancingInput = {
  price: 30_000,
  downPayment: 0,
  tradeValue: 0,
  tradeBalance: 0,
  annualRate: 0,
  termMonths: 60,
  frequency: "monthly",
  fees: [],
  taxes: [],
};

const sum = (xs: number[]) => Math.round(xs.reduce((s, x) => s + x, 0) * 100) / 100;

describe("versement périodique", () => {
  it("correspond aux tables usuelles", () => {
    assert.equal(Math.round(periodicPayment(10_000, 6, 12, 12) * 100) / 100, 860.66);
    assert.equal(Math.round(periodicPayment(20_000, 5, 60, 12) * 100) / 100, 377.42);
  });
  it("taux nul : capital divisé par le nombre de versements", () => {
    assert.equal(periodicPayment(12_000, 0, 24, 12), 500);
  });
  it("aucun montant ou aucune période : zéro", () => {
    assert.equal(periodicPayment(0, 7, 60, 12), 0);
    assert.equal(periodicPayment(1000, 7, 0, 12), 0);
  });
});

describe("tableau d'amortissement", () => {
  for (const [principal, rate, periods, perYear] of [
    [20_000, 5, 60, 12],
    [34_567.89, 7.99, 416, 52],
    [9_999.99, 12.5, 26, 26],
    [1_000, 0, 7, 12],
  ] as const) {
    it(`solde à zéro et capital remboursé en entier (${principal} $, ${rate} %, ${periods} versements)`, () => {
      const rows = amortize(principal, rate, periods, perYear);
      assert.equal(rows.length, periods);
      assert.equal(rows.at(-1)!.balance, 0);
      assert.equal(sum(rows.map((r) => r.principal)), principal);
      assert.equal(sum(rows.map((r) => r.payment)), sum(rows.map((r) => r.interest + r.principal)));
      // Le dernier versement absorbe seulement l'arrondi au cent des versements
      // (au plus 0,5 ¢ chacun, capitalisé jusqu'à la fin du prêt)
      const r = rate / 100 / perYear;
      const bound = 0.005 * periods * Math.pow(1 + r, periods) + 0.01;
      assert.ok(Math.abs(rows.at(-1)!.payment - rows[0].payment) <= bound);
    });
  }
  it("intérêts totaux de 20 000 $ à 5 % sur 60 mois", () => {
    const rows = amortize(20_000, 5, 60, 12);
    const interest = sum(rows.map((r) => r.interest));
    assert.ok(Math.abs(interest - (377.42 * 60 - 20_000)) < 1, String(interest));
  });
  it("résumé annuel cohérent", () => {
    const rows = amortize(20_000, 5, 60, 12);
    const years = yearlySummary(rows, 12);
    assert.equal(years.length, 5);
    assert.equal(sum(years.map((y) => y.principal)), 20_000);
    assert.equal(years.at(-1)!.balance, 0);
  });
});

describe("durée", () => {
  it("bornée de 12 à 96 mois", () => {
    assert.equal(clampTerm(6), 12);
    assert.equal(clampTerm(120), 96);
    assert.equal(clampTerm(Number.NaN), 12);
  });
  it("nombre de versements selon la fréquence", () => {
    assert.equal(computeFinancing({ ...base, termMonths: 96, frequency: "weekly" }).periods, 416);
    assert.equal(computeFinancing({ ...base, termMonths: 60, frequency: "biweekly" }).periods, 130);
  });
});

describe("taxes par province", () => {
  it("Québec, commerçant : TPS et TVQ après déduction de l'échange", () => {
    const r = computeFinancing({
      ...base,
      tradeValue: 10_000,
      tradeBalance: 4_000,
      downPayment: 2_000,
      taxes: defaultTaxes("QC", "dealer", 30_000),
    });
    assert.deepEqual(
      r.taxLines.map((t) => [t.kind, t.base, t.amount]),
      [
        ["gst", 20_000, 1_000],
        ["qst", 20_000, 1_995],
      ],
    );
    assert.equal(r.equity, 6_000);
    assert.equal(r.amountFinanced, 30_000 + 2_995 - 6_000 - 2_000);
  });
  it("Québec, vente privée : TVQ seulement, sans crédit d'échange", () => {
    const r = computeFinancing({ ...base, tradeValue: 10_000, taxes: defaultTaxes("QC", "private", 30_000) });
    assert.deepEqual(r.taxLines.map((t) => [t.kind, t.amount]), [["qst", 2_992.5]]);
  });
  it("Ontario : TVH 13 % chez un commerçant, taxe de vente au détail en vente privée", () => {
    assert.deepEqual(defaultTaxes("ON", "dealer", 1), [{ kind: "hst", rate: 13, tradeCredit: true }]);
    assert.deepEqual(defaultTaxes("ON", "private", 1), [{ kind: "rst", rate: 13, tradeCredit: false }]);
  });
  it("Nouvelle-Écosse : TVH 14 %", () => {
    assert.equal(defaultTaxes("NS", "dealer", 1)[0].rate, 14);
  });
  it("Alberta et territoires : TPS seulement, rien en vente privée", () => {
    for (const p of ["AB", "YT", "NT", "NU"] as const) {
      assert.deepEqual(defaultTaxes(p, "dealer", 1), [{ kind: "gst", rate: 5, tradeCredit: true }]);
      assert.deepEqual(defaultTaxes(p, "private", 1), []);
    }
  });
  it("Colombie-Britannique : taux selon le prix avant échange", () => {
    assert.equal(bcPstRate(54_999, "dealer"), 7);
    assert.equal(bcPstRate(55_000, "dealer"), 8);
    assert.equal(bcPstRate(56_500, "dealer"), 9);
    assert.equal(bcPstRate(57_000, "dealer"), 10);
    assert.equal(bcPstRate(125_000, "dealer"), 15);
    assert.equal(bcPstRate(150_000, "dealer"), 20);
    assert.equal(bcPstRate(60_000, "private"), 12);
    assert.equal(bcPstRate(130_000, "private"), 15);
    // L'échange réduit le montant taxable, pas le taux
    const [, pst] = computeTaxes(defaultTaxes("BC", "dealer", 60_000), 60_000, 10_000);
    assert.equal(pst.rate, 10);
    assert.equal(pst.amount, 5_000);
  });
  it("échange plus élevé que le prix : base nulle, jamais négative", () => {
    const r = computeFinancing({ ...base, price: 8_000, tradeValue: 12_000, taxes: defaultTaxes("QC", "dealer", 8_000) });
    assert.equal(r.taxes, 0);
  });
  it("frais taxables et non taxables", () => {
    const r = computeFinancing({
      ...base,
      price: 20_000,
      fees: [
        { amount: 500, taxable: true },
        { amount: 1_000, taxable: false },
      ],
      taxes: [{ kind: "hst", rate: 13, tradeCredit: true }],
    });
    assert.equal(r.fees, 1_500);
    assert.equal(r.taxes, 2_665);
    assert.equal(r.amountFinanced, 20_000 + 1_500 + 2_665);
  });
});

describe("équité du véhicule d'échange", () => {
  it("équité négative : le solde est ajouté au prêt, la valeur réduit quand même la taxe", () => {
    const r = computeFinancing({
      ...base,
      tradeValue: 5_000,
      tradeBalance: 8_000,
      taxes: [{ kind: "hst", rate: 13, tradeCredit: true }],
    });
    assert.equal(r.equity, -3_000);
    assert.equal(r.negativeEquity, 3_000);
    assert.equal(r.taxes, 3_250);
    assert.equal(r.amountFinanced, 30_000 + 3_250 + 3_000);
  });
  it("mise de fonds supérieure au coût : rien à financer, surplus", () => {
    const r = computeFinancing({ ...base, downPayment: 35_000, annualRate: 7 });
    assert.equal(r.amountFinanced, 0);
    assert.equal(r.surplus, 5_000);
    assert.equal(r.payment, 0);
    assert.equal(r.schedule.length, 0);
  });
  it("coût d'acquisition = prix + frais + taxes + intérêts", () => {
    const r = computeFinancing({ ...base, annualRate: 6.49, taxes: defaultTaxes("ON", "dealer", 30_000) });
    assert.equal(r.acquisitionCost, Math.round((30_000 + r.taxes + r.totalInterest) * 100) / 100);
    assert.equal(r.totalPayments, Math.round((r.amountFinanced + r.totalInterest) * 100) / 100);
  });
});
