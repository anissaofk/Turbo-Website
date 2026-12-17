/** Tests du calculateur de location : `npm test`. */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { clampLeaseTerm, compareLeaseFinance, computeLease, leasePayment, residualValue, type LeaseInput } from "./lease";
import { defaultTaxes } from "./taxes";

const base: LeaseInput = {
  price: 40_000,
  fees: 0,
  downPayment: 0,
  tradeValue: 0,
  tradeBalance: 0,
  residual: { mode: "percent", value: 55 },
  annualRate: 5.99,
  termMonths: 36,
  frequency: "monthly",
  taxes: [],
  kmAllowed: 20_000,
  kmExpected: 0,
  excessKmCharge: 0,
  buyoutFee: 0,
};

/** Valeur actuelle des versements en début de période + résiduelle actualisée */
function presentValue(payment: number, residual: number, annualRate: number, periods: number, perYear: number) {
  const r = annualRate / 100 / perYear;
  let pv = 0;
  for (let k = 0; k < periods; k++) pv += payment / Math.pow(1 + r, k);
  return pv + residual / Math.pow(1 + r, periods);
}

describe("versement de location", () => {
  it("la valeur actuelle des versements et de la résiduelle égale le coût capitalisé", () => {
    for (const [cap, res, rate, n, py] of [
      [30_000, 15_000, 6, 36, 12],
      [52_000, 26_500, 4.49, 48, 12],
      [41_000, 18_000, 7.25, 104, 26],
      [25_000, 9_000, 3.9, 260, 52],
    ] as const) {
      const p = leasePayment(cap, res, rate, n, py);
      assert.ok(Math.abs(presentValue(p, res, rate, n, py) - cap) < 0.01, `${cap} ${res} ${rate} ${n}`);
    }
  });
  it("exemple de référence : 30 000 $, résiduelle 15 000 $, 6 %, 36 mois → 528,69 $", () => {
    assert.equal(Math.round(leasePayment(30_000, 15_000, 6, 36, 12) * 100) / 100, 528.69);
  });
  it("proche de l'approximation par « facteur locatif » des locateurs", () => {
    const cap = 30_000, res = 15_000, n = 36, mf = 6 / 2400;
    const approx = (cap - res) / n + (cap + res) * mf;
    const exact = leasePayment(cap, res, 6, n, 12);
    assert.ok(Math.abs(exact - approx) / approx < 0.01, `${exact} vs ${approx}`);
  });
  it("taux nul : (coût capitalisé − résiduelle) / n", () => {
    assert.equal(leasePayment(30_000, 12_000, 0, 36, 12), 500);
  });
  it("durée bornée de 12 à 60 mois", () => {
    assert.equal(clampLeaseTerm(6), 12);
    assert.equal(clampLeaseTerm(84), 60);
  });
});

describe("contrat de location", () => {
  it("résiduelle en pourcentage ou en dollars", () => {
    assert.equal(residualValue(40_000, { mode: "percent", value: 55 }), 22_000);
    assert.equal(residualValue(40_000, { mode: "amount", value: 21_500 }), 21_500);
    assert.equal(residualValue(40_000, { mode: "percent", value: 150 }), 40_000);
  });
  it("taxes du Québec sur chaque versement et sur la mise de fonds", () => {
    const r = computeLease({ ...base, downPayment: 2_000, taxes: defaultTaxes("QC", "dealer", 40_000) });
    assert.equal(r.paymentTax, Math.round(r.paymentBeforeTax * 0.14975 * 100) / 100);
    assert.equal(r.downTax, 299.5);
    assert.equal(r.dueAtSigning, Math.round((2_000 + 299.5 + r.paymentAfterTax) * 100) / 100);
    assert.equal(r.capCost, 38_000);
  });
  it("équité négative ajoutée au coût capitalisé, équité positive déduite", () => {
    assert.equal(computeLease({ ...base, tradeValue: 5_000, tradeBalance: 8_000 }).capCost, 43_000);
    assert.equal(computeLease({ ...base, tradeValue: 8_000, tradeBalance: 3_000 }).capCost, 35_000);
  });
  it("dépréciation + frais de location = somme des versements avant taxes", () => {
    const r = computeLease(base);
    assert.equal(r.depreciation, 18_000);
    assert.ok(Math.abs(r.depreciation + r.rentCharge - r.paymentBeforeTax * 36) < 0.01);
  });
  it("kilométrage excédentaire estimé sur la durée du contrat", () => {
    const r = computeLease({ ...base, kmAllowed: 20_000, kmExpected: 24_000, excessKmCharge: 0.16 });
    assert.equal(r.excessKm, 12_000);
    assert.equal(r.excessKmCost, 1_920);
    assert.equal(computeLease({ ...base, kmExpected: 15_000, excessKmCharge: 0.16 }).excessKmCost, 0);
  });
  it("rachat : résiduelle + frais d'option, taxés comme un achat", () => {
    const r = computeLease({ ...base, buyoutFee: 300, taxes: [{ kind: "hst", rate: 13, tradeCredit: true }] });
    assert.equal(r.buyoutPrice, 22_300);
    assert.equal(r.buyoutTaxes, 2_899);
    assert.equal(r.totalIfBuyout, Math.round((r.totalLeaseCost + 22_300 + 2_899) * 100) / 100);
  });
  it("résiduelle supérieure au coût capitalisé : signalée", () => {
    assert.ok(computeLease({ ...base, downPayment: 25_000 }).invalidResidual);
    assert.ok(!computeLease(base).invalidResidual);
  });
  it("paiements aux deux semaines : 78 versements sur 36 mois", () => {
    assert.equal(computeLease({ ...base, frequency: "biweekly" }).periods, 78);
  });
});

describe("location ou financement", () => {
  it("même durée et même taux : coûts nets cohérents", () => {
    const input = { ...base, taxes: defaultTaxes("ON", "dealer", 40_000) };
    const c = compareLeaseFinance(input);
    assert.equal(c.finance.periods, 36);
    // Financer sur 36 mois : paiement plus élevé que la location
    assert.ok(c.financing.payment > c.lease.payment);
    // Racheter en fin de contrat coûte plus que financer dès le départ (taxes et frais de location)
    assert.ok(c.buyout.outlay > c.financing.outlay);
    // Coût net = sorties d'argent − valeur du véhicule en fin de terme
    assert.equal(c.financing.netCost, Math.round((c.financing.outlay - 22_000) * 100) / 100);
    assert.equal(c.lease.valueAtEnd, 0);
  });
});
