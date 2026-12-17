/** Tests de relecture des simulations enregistrées : `npm test`. */
import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { mergeForm, oneOf } from "./forms";

const defaults = { price: "", term: 72, financed: true, yearly: { insurance: "", other: "" }, list: [] as string[] };

describe("relecture d'une saisie enregistrée", () => {
  it("reprend les clés connues du bon type", () => {
    const r = mergeForm(defaults, { price: "35000", term: 60, financed: false, yearly: { insurance: "1500" } });
    assert.deepEqual(r, { price: "35000", term: 60, financed: false, yearly: { insurance: "1500", other: "" }, list: [] });
  });
  it("ignore les clés inconnues et les types inattendus", () => {
    const r = mergeForm(defaults, { price: 35000, term: "60", evil: "<script>", yearly: "x", __proto__: { a: 1 } });
    assert.deepEqual(r, defaults);
    assert.equal((r as Record<string, unknown>).evil, undefined);
  });
  it("saisie absente ou invalide : valeurs par défaut", () => {
    assert.deepEqual(mergeForm(defaults, null), defaults);
    assert.deepEqual(mergeForm(defaults, [1, 2]), defaults);
    assert.deepEqual(mergeForm(defaults, "texte"), defaults);
  });
  it("les choix fermés doivent appartenir à leur liste", () => {
    const d = { province: "QC", saleType: "dealer", term: 72 };
    assert.deepEqual(mergeForm(d, { province: "ON", saleType: "x" }), { province: "ON", saleType: "dealer", term: 72 });
    assert.deepEqual(mergeForm(d, { province: "ZZ", term: Number.NaN }), d);
  });
  it("une valeur nulle par défaut n'accepte pas n'importe quel objet", () => {
    const d = { taxes: null as unknown };
    assert.deepEqual(mergeForm(d, { taxes: { evil: true } }), d);
  });
  it("tronque les textes trop longs", () => {
    assert.equal(mergeForm(defaults, { price: "9".repeat(500) }).price.length, 200);
  });
  it("valeur parmi une liste autorisée", () => {
    assert.equal(oneOf("QC", ["QC", "ON"] as const, "QC"), "QC");
    assert.equal(oneOf("XX", ["QC", "ON"] as const, "ON"), "ON");
  });
});
