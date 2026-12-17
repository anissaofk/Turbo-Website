/** Tests de la capacité d'achat : `npm test`. */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { PRICE_STEP, capacityByTerm, financingAt, maxPayment, maxPrice, type CapacityInput } from "./capacity";

const base: CapacityInput = {
  mode: "payment",
  payment: 500,
  budget: 0,
  running: 0,
  downPayment: 3_000,
  tradeValue: 0,
  tradeBalance: 0,
  fees: 0,
  province: "QC",
  saleType: "dealer",
  annualRate: 6.99,
  termMonths: 72,
};

describe("paiement maximal", () => {
  it("mode paiement : le montant saisi", () => assert.equal(maxPayment(base), 500));
  it("mode budget : budget moins dépenses courantes, jamais négatif", () => {
    assert.equal(maxPayment({ ...base, mode: "budget", budget: 900, running: 350 }), 550);
    assert.equal(maxPayment({ ...base, mode: "budget", budget: 300, running: 350 }), 0);
  });
});

describe("prix maximal", () => {
  it("le paiement au prix trouvé tient dans le budget, 100 $ de plus le dépasse", () => {
    const r = maxPrice(base)!;
    assert.ok(r.financing.payment <= 500);
    assert.ok(financingAt(base, r.price + PRICE_STEP).payment > 500);
    assert.equal(r.price % PRICE_STEP, 0);
  });
  it("à 0 % : (prix × taxes − mise de fonds) ÷ durée", () => {
    const r = maxPrice({ ...base, annualRate: 0, payment: 400 })!;
    // QC : TPS 5 % + TVQ 9,975 % ; 400 × 72 + 3 000 = 31 800 → 31 800 / 1,14975 ≈ 27 658
    assert.equal(r.price, 27_600);
  });
  it("la mise de fonds et la reprise augmentent la capacité ; l'équité négative la réduit", () => {
    const p = maxPrice(base)!.price;
    assert.ok(maxPrice({ ...base, downPayment: 8_000 })!.price > p);
    assert.ok(maxPrice({ ...base, tradeValue: 6_000 })!.price > p);
    assert.ok(maxPrice({ ...base, tradeValue: 6_000, tradeBalance: 10_000 })!.price < p);
  });
  it("chez un commerçant, une reprise vaut plus qu'une mise de fonds égale (crédit de taxe)", () => {
    const trade = maxPrice({ ...base, downPayment: 0, tradeValue: 10_000 })!.price;
    const cash = maxPrice({ ...base, downPayment: 10_000 })!.price;
    assert.ok(trade > cash, `${trade} ≤ ${cash}`);
    // Entre particuliers, pas de crédit : reprise et mise de fonds se valent
    const pTrade = maxPrice({ ...base, saleType: "private", downPayment: 0, tradeValue: 10_000 })!.price;
    const pCash = maxPrice({ ...base, saleType: "private", downPayment: 10_000 })!.price;
    assert.equal(pTrade, pCash);
  });
  it("sans paiement : seulement ce que couvre la mise de fonds", () => {
    const r = maxPrice({ ...base, payment: 0, downPayment: 11_500 })!;
    assert.equal(r.financing.payment, 0);
    assert.ok(r.financing.totalAfterTax <= 11_500);
    assert.equal(maxPrice({ ...base, payment: 0, downPayment: 0 }), null);
  });
  it("une durée plus longue : prix plus élevé, intérêts plus élevés", () => {
    const rows = capacityByTerm(base);
    for (let i = 1; i < rows.length; i++) {
      assert.ok(rows[i].price! > rows[i - 1].price!);
      assert.ok(rows[i].totalInterest! > rows[i - 1].totalInterest!);
    }
  });
});
