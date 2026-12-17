/** Tests du comparateur financier : `npm test`. */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import type { Car } from "@/types";
import { compareVehicles, rankRow } from "./compare";
import { listingPrefill, provinceFromPostal, purchasable } from "./listing";
import { computeOwnership, type OwnershipInput } from "./ownership";
import { defaultTaxes } from "./taxes";

const vehicle = (price: number, fuelL100: number, rate: number | null): OwnershipInput => ({
  price,
  fees: 0,
  taxes: defaultTaxes("QC", "dealer", price),
  financed: true,
  downPayment: 3_000,
  annualRate: 6.99,
  termMonths: 60,
  kmPerYear: 20_000,
  energy: { electricShare: 0, fuelL100, fuelPrice: 1.6, kwh100: 0, kwhPrice: 0 },
  yearly: { insurance: 1_500, maintenance: 600, repairs: 0, tires: 0, registration: 400, parking: 0, other: 0 },
  depreciation: { mode: "rate", ratePerYear: rate ?? 0 },
});

describe("classement d'une catégorie", () => {
  it("le plus bas gagne, l'écart est max − min", () => {
    const r = rankRow("economic", [500, 300, 400]);
    assert.deepEqual(r.best, [1]);
    assert.equal(r.gap, 200);
  });
  it("la valeur de revente : la plus haute gagne", () => {
    assert.deepEqual(rankRow("resale", [10_000, 12_000]).best, [1]);
  });
  it("égalité parfaite : pas de gagnant, écart nul", () => {
    const r = rankRow("monthlyPayment", [450, 450]);
    assert.deepEqual(r.best, []);
    assert.equal(r.gap, 0);
  });
  it("ex æquo au meilleur : les deux sont mis en valeur", () => {
    assert.deepEqual(rankRow("upfront", [0, 0, 3_000]).best, [0, 1]);
  });
  it("une valeur inconnue : aucun gagnant, aucun écart", () => {
    for (const values of [[null, 300, 400], [null, 300, null]]) {
      const r = rankRow("economic", values);
      assert.deepEqual(r.best, []);
      assert.equal(r.gap, null);
    }
  });
});

describe("comparaison de véhicules", () => {
  const a = vehicle(35_000, 8, 15);
  const b = vehicle(30_000, 6, 15);
  const c = vehicle(42_000, 9, 12);

  it("reprend exactement les résultats du coût de possession", () => {
    const cmp = compareVehicles([a, b], 5);
    const own = computeOwnership(a).horizons.find((h) => h.years === 5)!;
    const row = cmp.rows.find((r) => r.id === "economic")!;
    assert.equal(row.values[0], own.economic);
  });
  it("le moins cher au total et l'écart total", () => {
    const cmp = compareVehicles([a, b, c], 5);
    const eco = cmp.results.map((r) => r.horizons.find((h) => h.years === 5)!.economic!);
    assert.equal(cmp.cheapest, eco.indexOf(Math.min(...eco)));
    assert.equal(cmp.cheapest, 1);
    assert.equal(cmp.totalGap, Math.round((Math.max(...eco) - Math.min(...eco)) * 100) / 100);
  });
  it("les composantes additionnées donnent le coût économique", () => {
    const cmp = compareVehicles([a, b, c], 7);
    cmp.segments.forEach((s, i) => {
      const eco = cmp.results[i].horizons.find((h) => h.years === 7)!.economic!;
      const sum = s!.depreciation + s!.interest + s!.energy + s!.running;
      assert.ok(Math.abs(sum - eco) < 0.02, `${sum} ≠ ${eco}`);
    });
  });
  it("dépréciation manquante : pas de coût économique, pas de gagnant inventé", () => {
    const cmp = compareVehicles([a, vehicle(30_000, 6, null)], 5);
    assert.equal(cmp.segments[1], null);
    assert.equal(cmp.cheapest, null);
    assert.equal(cmp.totalGap, null);
    // Trois véhicules dont un sans dépréciation : pas de gagnant parmi les deux autres
    const three = compareVehicles([a, vehicle(30_000, 6, 15), vehicle(42_000, 9, null)], 5);
    assert.equal(three.cheapest, null);
    assert.equal(three.totalGap, null);
    // Le budget mensuel reste comparable
    assert.deepEqual(cmp.rows.find((r) => r.id === "monthlyBudget")!.best, [1]);
  });
  it("au plus trois véhicules", () => {
    assert.equal(compareVehicles([a, b, c, a], 5).results.length, 3);
  });
});

describe("préremplissage depuis une annonce", () => {
  const car = {
    id: "x",
    make: "Toyota",
    model: "RAV4 Hybride",
    year: 2022,
    price: 31_990,
    mileage: 52_000,
    fuel: "Hybride",
    category: "usage",
    postalCode: "H3R 1A1",
    seller: { name: "Garage", type: "Concessionnaire", city: "Montréal", phone: "", rating: 0 },
  } as unknown as Car;

  it("reprend prix, véhicule, province et type de vendeur", () => {
    const p = listingPrefill(car);
    assert.equal(p.name, "2022 Toyota RAV4 Hybride");
    assert.equal(p.price, 31_990);
    assert.equal(p.mileage, 52_000);
    assert.equal(p.province, "QC");
    assert.equal(p.saleType, "dealer");
    assert.equal(p.isNew, false);
  });
  it("hybride : rechargeable ou non n'est pas inventé", () => {
    const p = listingPrefill(car);
    assert.equal(p.energy, "gas");
    assert.equal(p.hybridUnknown, true);
    assert.equal(listingPrefill({ ...car, fuel: "Électrique" } as Car).energy, "ev");
  });
  it("particulier → vente privée", () => {
    assert.equal(listingPrefill({ ...car, seller: { ...car.seller, type: "Particulier" } } as Car).saleType, "private");
  });
  it("province selon le code postal ; inconnue si ambiguë", () => {
    assert.equal(provinceFromPostal("M5V 2T6"), "ON");
    assert.equal(provinceFromPostal("V6B 1A1"), "BC");
    assert.equal(provinceFromPostal("X0A 0H0"), null);
    assert.equal(provinceFromPostal(""), null);
  });
  it("seules les annonces avec un prix d'achat sont comparables", () => {
    assert.equal(purchasable(car), true);
    assert.equal(purchasable({ ...car, price: 0 } as Car), false);
    assert.equal(purchasable({ ...car, category: "location" } as Car), false);
  });
});
