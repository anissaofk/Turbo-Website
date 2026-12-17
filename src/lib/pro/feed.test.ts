import { strict as assert } from "node:assert";
import { test } from "node:test";
import { feedLinks } from "./feed";

test("noms de champs usuels reconnus (CSV, XML ou API)", () => {
  const links = feedLinks({
    "VDP URL": "https://www.autolaval.com/fr/vehicles/2025/toyota/rav4-hybrid/montreal/qc/ad14174584/",
    dealer_website: "https://www.autolaval.com",
    "Inventory-URL": "https://www.autolaval.com/fr/vehicles/",
    Telephone: "(888) 550-6574",
  });
  assert.equal(links.sourceUrl, "https://www.autolaval.com/fr/vehicles/2025/toyota/rav4-hybrid/montreal/qc/ad14174584/");
  assert.equal(links.website, "https://www.autolaval.com/");
  assert.equal(links.inventoryUrl, "https://www.autolaval.com/fr/vehicles/");
  assert.equal(links.phone, "(888) 550-6574");
  assert.equal(links.logoUrl, null);
});

test("valeurs dangereuses ou absentes laissées vides, jamais reconstruites", () => {
  const links = feedLinks({ url: "javascript:alert(1)", website: "", logo: 42, phone: "appelez-nous" });
  assert.deepEqual(links, { sourceUrl: null, website: null, inventoryUrl: null, logoUrl: null, phone: null, address: null });
});
