/** Tests de la reprise, de la comparaison des durées et de la validation : `npm test`. */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { compareTerms, computeFinancing, type FinancingInput } from "./financing";
import { LIMITS, clampTo, exceeds } from "./limits";
import { PROVINCES, TAX_CONFIG, defaultTaxes } from "./taxes";
import { computeTradeIn, type TradeInInput } from "./tradein";

const qc = defaultTaxes("QC", "dealer", 40_000);
const base: TradeInInput = {
  marketValue: 0,
  offer: 15_000,
  balance: 10_000,
  nextPrice: 40_000,
  extraDown: 0,
  annualRate: 7.99,
  termMonths: 72,
  frequency: "monthly",
  taxes: qc,
};

describe("reprise et équité", () => {
  it("équité positive : disponible pour l'achat, aucune dette transférée", () => {
    const r = computeTradeIn(base);
    assert.equal(r.equity, 5_000);
    assert.equal(r.available, 5_000);
    assert.equal(r.transferredDebt, 0);
    assert.equal(r.paymentImpact, 0);
    assert.equal(r.extraInterest, 0);
  });
  it("économie fiscale au Québec : 14,975 % de la valeur de reprise", () => {
    const r = computeTradeIn(base);
    assert.equal(r.taxSaving, 750 + 1_496.25);
    assert.equal(r.tradeWorth, 15_000 + 2_246.25);
  });
  it("équité négative : dette transférée, paiement et intérêts plus élevés", () => {
    const r = computeTradeIn({ ...base, offer: 12_000, balance: 18_000 });
    assert.equal(r.equity, -6_000);
    assert.equal(r.transferredDebt, 6_000);
    assert.equal(r.available, 0);
    assert.equal(Math.round((r.financing.amountFinanced - r.withoutDebt.amountFinanced) * 100) / 100, 6_000);
    assert.ok(r.paymentImpact > 0);
    assert.ok(r.extraInterest > 0);
    // 6 000 $ sur 72 mois à 7,99 % : environ 105 $ par mois et 1 580 $ d'intérêts
    assert.ok(Math.abs(r.paymentImpact - 105.17) < 0.05, String(r.paymentImpact));
    assert.ok(Math.abs(r.extraInterest - 1_572) < 15, String(r.extraInterest));
  });
  it("taux nul : la dette transférée ne coûte aucun intérêt", () => {
    const r = computeTradeIn({ ...base, offer: 12_000, balance: 18_000, annualRate: 0 });
    assert.equal(r.extraInterest, 0);
    // Écart entre deux paiements arrondis chacun au cent : ±0,01 $
    assert.ok(Math.abs(r.paymentImpact - 6_000 / 72) <= 0.011, String(r.paymentImpact));
  });
  it("vente entre particuliers : aucune économie fiscale", () => {
    const r = computeTradeIn({ ...base, taxes: defaultTaxes("QC", "private", 40_000) });
    assert.equal(r.taxSaving, 0);
  });
  it("Alberta : économie de TPS seulement", () => {
    const r = computeTradeIn({ ...base, taxes: defaultTaxes("AB", "dealer", 40_000) });
    assert.equal(r.taxSaving, 750);
  });
  it("comparaison avec une vente entre particuliers", () => {
    const more = computeTradeIn({ ...base, marketValue: 19_000 });
    assert.equal(more.privateSaleGap, 19_000 - 17_246.25);
    const less = computeTradeIn({ ...base, marketValue: 16_500 });
    assert.ok(less.privateSaleGap! < 0);
    assert.equal(computeTradeIn(base).privateSaleGap, null);
  });
  it("reprise plus élevée que le prix : la taxe ne descend pas sous zéro", () => {
    const r = computeTradeIn({ ...base, offer: 50_000, balance: 0 });
    assert.equal(r.financing.taxes, 0);
    assert.equal(r.taxSaving, Math.round(40_000 * 0.14975 * 100) / 100);
    assert.equal(r.financing.amountFinanced, 0);
  });
});

describe("comparaison des durées", () => {
  const input: FinancingInput = {
    price: 30_000, downPayment: 0, tradeValue: 0, tradeBalance: 0,
    annualRate: 6.99, termMonths: 75, frequency: "monthly", fees: [], taxes: [],
  };
  it("inclut la durée choisie et trie les durées", () => {
    const rows = compareTerms(input);
    assert.deepEqual(rows.map((r) => r.termMonths), [36, 48, 60, 72, 75, 84, 96]);
  });
  it("plus la durée est longue, plus le paiement baisse et les intérêts montent", () => {
    const rows = compareTerms(input);
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i].payment < rows[i - 1].payment);
      assert.ok(rows[i].totalInterest > rows[i - 1].totalInterest);
    }
  });
  it("taux nul : aucun intérêt, quelle que soit la durée", () => {
    for (const r of compareTerms({ ...input, annualRate: 0 })) assert.equal(r.totalInterest, 0);
  });
});

describe("résultats détaillés du financement", () => {
  it("prix avant et après taxes, coût du crédit avec frais liés au prêt", () => {
    const r = computeFinancing({
      price: 20_000, downPayment: 0, tradeValue: 0, tradeBalance: 0, annualRate: 5, termMonths: 60, frequency: "monthly",
      fees: [{ amount: 400, taxable: true }, { amount: 100, taxable: false, financeCharge: true }],
      taxes: [{ kind: "hst", rate: 13, tradeCredit: true }],
    });
    assert.equal(r.priceBeforeTax, 20_500);
    assert.equal(r.taxes, 2_652);
    assert.equal(r.totalAfterTax, 23_152);
    assert.equal(r.costOfCredit, Math.round((r.totalInterest + 100) * 100) / 100);
  });
});

describe("validation et configuration", () => {
  it("bornes des saisies", () => {
    assert.equal(clampTo(-5, "amount"), 0);
    assert.equal(clampTo(Number.NaN, "annualRate"), 0);
    assert.equal(clampTo(99, "annualRate"), LIMITS.annualRate);
    assert.ok(exceeds(3_000_000, "amount"));
    assert.ok(!exceeds(30_000, "amount"));
  });
  it("chaque province a une configuration complète et des taux plausibles", () => {
    for (const p of PROVINCES) {
      const rule = TAX_CONFIG.provinces[p];
      assert.ok(rule.dealer.length > 0, p);
      for (const line of [...defaultTaxes(p, "dealer", 30_000), ...defaultTaxes(p, "private", 30_000)]) {
        assert.ok(line.rate > 0 && line.rate <= 20, `${p} ${line.kind} ${line.rate}`);
      }
      // TPS ou TVH toujours présente chez un commerçant, jamais en vente privée
      assert.ok(defaultTaxes(p, "dealer", 1).some((l) => l.kind === "gst" || l.kind === "hst"), p);
      assert.ok(!defaultTaxes(p, "private", 1).some((l) => l.kind === "gst"), p);
    }
  });
});
