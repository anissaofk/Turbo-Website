/**
 * Données complémentaires des fiches (cylindrée, cylindres, portes, places,
 * NIV, n° de stock, couleur intérieure), lues telles que publiées par chaque concessionnaire
 * dans les inventaires bruts de scripts/*-inventory.json.
 *
 * Écrit src/data/car-details.ts, indexé par identifiant d'annonce.
 * Rien n'est estimé : une valeur absente ou illisible est omise.
 *
 * Usage : node scripts/import-details.js
 */
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "src", "data", "car-details.ts");

function load(name) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, `${name}-inventory.json`), "utf8"),
  );
}

/** Même formule que les scripts d'import (identifiants d'annonce). */
function slugify(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function clean(s) {
  const v = String(s ?? "").replace(/\s+/g, " ").trim();
  return v || undefined;
}

/** « 2.5 L », « 2.0L DOHC… » → 2.5 ; sinon undefined */
function displacement(...sources) {
  for (const s of sources) {
    const m = String(s ?? "").match(/(\d{1,2}[.,]\d)\s*L\b/i);
    if (m) {
      const liters = parseFloat(m[1].replace(",", "."));
      if (liters >= 0.6 && liters <= 8.5) return liters;
    }
  }
  return undefined;
}

/** « I4 », « Moteur V6 », « Moteur à 6 cylindres droits » → { count, layout } */
function cylinders(...sources) {
  for (const raw of sources) {
    const s = String(raw ?? "");
    if (!s.trim()) continue;
    let m = s.match(/\bV-?(6|8|10|12)\b/i);
    if (m) return { count: Number(m[1]), layout: "V" };
    m = s.match(/\b[IL]-?(3|4|5|6)\b/);
    if (m) return { count: Number(m[1]), layout: "inline" };
    m = s.match(/\b(3|4|5|6|8|10|12)[\s-]*(?:cyl|cylindres|cylinder)/i);
    if (m) {
      const inline = /en ligne|in-line|inline|droits/i.test(s);
      return { count: Number(m[1]), ...(inline ? { layout: "inline" } : {}) };
    }
    if (/^\s*(3|4|5|6|8)\s*$/.test(s)) return { count: Number(s.trim()) };
  }
  return undefined;
}

/** Couleurs publiées en anglais par certaines sources → français */
const COLOR_FR = {
  black: "Noir", white: "Blanc", gray: "Gris", grey: "Gris", silver: "Argent",
  beige: "Beige", brown: "Brun", red: "Rouge", blue: "Bleu", tan: "Beige",
};

function colorFr(s) {
  const v = clean(s);
  return v ? COLOR_FR[v.toLowerCase()] ?? v : undefined;
}

/** Entier publié par la source, sinon undefined (pas de valeur par défaut). */
function count(n, min, max) {
  const v = Number(n);
  return Number.isInteger(v) && v >= min && v <= max ? v : undefined;
}

function compact(obj) {
  return Object.fromEntries(
    Object.entries(obj).filter(([, v]) => v !== undefined && v !== ""),
  );
}

const details = {};

// Alix Toyota — id : make-model-year-stock
for (const v of load("alix")) {
  const id = slugify(`${v.make}-${v.model}-${v.year}-${v.stock || v.id}`);
  details[id] = compact({
    displacementL: displacement(v.engine),
    cylinders: cylinders(v.cylinders, v.engine),
    doors: count(v.doors, 2, 5),
    vin: clean(v.vin),
    stockNumber: clean(v.stock),
  });
}

// Courtier Auto Laval — id : make-model-year-adid
for (const v of load("autolaval")) {
  const id = slugify(`${v.make}-${v.model}-${v.year}-${v.adid}`);
  details[id] = compact({
    displacementL: displacement(v.engine, v.title),
    cylinders: cylinders(v.engine),
    doors: count(v.doors, 2, 5),
    seats: count(v.seats, 2, 9),
    vin: clean(v.vin),
    stockNumber: clean(v.stock),
  });
}

// Financement Auto HM — id : make-model-year-stock (suffixe si doublon)
{
  const used = new Set();
  load("autohm").forEach((v, i) => {
    let id = slugify(
      `${v.make}-${v.model}-${v.year}-${v.stocknumber || v._id.slice(-8)}`,
    );
    if (used.has(id)) id = `${id}-${i + 1}`;
    used.add(id);
    details[id] = compact({
      displacementL: displacement(v.engine, v.engine_size && `${v.engine_size} L`),
      cylinders: cylinders(v.cylinders, v.engine),
      doors: count(v.doors, 2, 5),
      seats: count(v.passengers, 2, 9),
      vin: v.hide_vin ? undefined : clean(v.serialnumber),
      stockNumber: clean(v.stocknumber),
      interiorColor: colorFr(v.base_int_color),
    });
  });
}

for (const id of Object.keys(details)) {
  if (!Object.keys(details[id]).length) delete details[id];
}

fs.writeFileSync(
  OUT,
  `import type { CarDetails } from "@/types";

/**
 * Données complémentaires publiées par les concessionnaires.
 * Généré par scripts/import-details.js — ne pas modifier à la main.
 */
export const carDetails: Record<string, CarDetails> = ${JSON.stringify(details, null, 2)};
`,
  "utf8",
);
console.log(`écrit ${Object.keys(details).length} fiches dans ${OUT}`);
