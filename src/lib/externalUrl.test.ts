import { strict as assert } from "node:assert";
import { test } from "node:test";
import { normalizeExternalUrl, safeExternalUrl } from "./externalUrl";

test("seuls http et https sont acceptés", () => {
  assert.equal(safeExternalUrl("https://www.alixtoyota.com/occasion/Honda-Civic-2025-id14619150.html"), "https://www.alixtoyota.com/occasion/Honda-Civic-2025-id14619150.html");
  assert.equal(safeExternalUrl("http://exemple.ca"), "http://exemple.ca/");
  assert.equal(safeExternalUrl("javascript:alert(1)"), null);
  assert.equal(safeExternalUrl("data:text/html,<b>x</b>"), null);
  assert.equal(safeExternalUrl("ftp://exemple.ca/fichier"), null);
  assert.equal(safeExternalUrl("//exemple.ca"), null);
});

test("adresses incomplètes ou piégées refusées", () => {
  assert.equal(safeExternalUrl(""), null);
  assert.equal(safeExternalUrl(null), null);
  assert.equal(safeExternalUrl("https://localhost/x"), null);
  assert.equal(safeExternalUrl("https://user:pass@exemple.ca"), null);
  assert.equal(safeExternalUrl("pas une adresse"), null);
  assert.equal(safeExternalUrl(`https://exemple.ca/${"a".repeat(1200)}`), null);
});

test("saisie d'un professionnel : protocole ajouté seulement s'il manque", () => {
  assert.equal(normalizeExternalUrl("www.autolaval.com"), "https://www.autolaval.com/");
  assert.equal(normalizeExternalUrl("  https://exemple.ca/inventaire  "), "https://exemple.ca/inventaire");
  assert.equal(normalizeExternalUrl("javascript:alert(1)"), null);
  assert.equal(normalizeExternalUrl(""), null);
});
