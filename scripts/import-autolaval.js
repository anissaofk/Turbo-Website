/**
 * Convertit scripts/autolaval-inventory.json (voir fetch-autolaval.js)
 * en src/data/cars-autolaval.ts.
 *
 * Usage : node scripts/import-autolaval.js
 */
const fs = require("fs");
const path = require("path");

const inventory = JSON.parse(
  fs.readFileSync(path.join(__dirname, "autolaval-inventory.json"), "utf8"),
);
const OUT = path.join(__dirname, "..", "src", "data", "cars-autolaval.ts");
const IMPORTED_ON = new Date().toISOString().slice(0, 10);

const DEALER = {
  name: "Courtier Auto Laval",
  type: "Concessionnaire",
  city: "Montréal",
  phone: "(888) 550-6574",
  rating: 4.6,
};

function slugify(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function mapFuel(f) {
  const x = (f || "").toLowerCase();
  if (x.includes("diesel")) return "Diesel";
  if (x.includes("hybride") || x.includes("hybrid")) return "Hybride";
  if (x.includes("électrique") || x.includes("electric")) return "Électrique";
  return "Essence";
}

function mapTransmission(t) {
  return /manuel/i.test(t || "") ? "Manuelle" : "Automatique";
}

function mapBody(body, make, model) {
  const x = (body || "").toLowerCase();
  if (make === "Ferrari") return "Sportive";
  if (x.includes("vus") || x.includes("suv")) return "VUS";
  if (x.includes("cabriolet") || x.includes("décapotable")) return "Cabriolet";
  if (x.includes("coupé") || x.includes("coupe")) return "Coupé";
  if (x.includes("familiale")) return "Familiale";
  if (x.includes("hayon")) {
    // Les « Sportback » sont des berlines à hayon
    return /sportback/i.test(model) ? "Berline" : "Compacte";
  }
  return "Berline";
}

function mapDrivetrain(d) {
  const x = (d || "").toLowerCase();
  if (x.includes("4x4")) return "4x4";
  if (x.includes("intégrale") || x.includes("awd")) return "Intégral";
  if (x.includes("arrière") || x.includes("propulsion")) return "Propulsion";
  return "Traction avant";
}

/** Puissance indicative d'après la motorisation (le site ne la donne pas). */
function estimateHp(v) {
  const known = {
    "Ferrari F8": 710,
    "Audi SQ8": 500,
    "Audi SQ5": 349,
    "Audi S5 Sportback": 349,
    "Mercedes-Benz C-Class Coupe": 385,
    "Mercedes-Benz C-Class Sedan": 385,
  };
  const key = `${v.make} ${v.model}`;
  if (known[key] && (v.make !== "Mercedes-Benz" || /C43/i.test(v.title))) {
    return known[key];
  }
  const e = (v.engine || "").toLowerCase();
  if (e.includes("8")) return 450;
  if (e.includes("6")) return 335;
  if (e.includes("4")) return mapFuel(v.fuel) === "Hybride" ? 219 : 245;
  return 250;
}

/** Les fiches mélangent parfois des codes anglais (« AlloyWheels ») : on les écarte. */
function cleanFeatures(list) {
  const seen = new Set();
  return list
    .filter((f) => !/^[A-Z][a-z0-9]+(?:[A-Z][a-z0-9]*)+$/.test(f))
    .filter((f) => f.length > 2 && !seen.has(f) && seen.add(f))
    .slice(0, 30);
}

const MARKETING =
  /owner|proprio|accident|mileage|kilom|ppf|mags|pkg|package|optics|catalogue|factory|sunroof|nav|cam|carplay|pano|calipers|heads|dash|int\.|bucket|exhaust|cuir|toit|jbl|carbon|b&o|hud|biturbo|supercharged|gray|grey/i;

/**
 * Le titre du site ressemble à « 2017 Mercedes-Benz GLE ONE OWNER | SUNROOF ».
 * On garde la vraie version (ex. « C43 AMG », « Highline ») et on range le
 * reste en points forts pour la description.
 */
function splitTitle(v) {
  const prefix = `${v.year} ${v.make} ${v.model}`;
  const rest = v.title.startsWith(prefix)
    ? v.title.slice(prefix.length)
    : v.title.replace(/^\d{4}\s+/, "");
  const parts = rest
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  // « IN LINE 6 CYL X-Dynamic SE » → « X-Dynamic SE »
  if (parts.length) parts[0] = parts[0].replace(/^IN LINE \d+ CYL\s*/i, "");
  let version = "";
  if (parts.length && parts[0].split(/\s+/).length <= 4 && !MARKETING.test(parts[0])) {
    version = parts.shift();
  }
  return { version, highlights: parts };
}

function titleCase(s) {
  return s
    .toLowerCase()
    .replace(/(^|\s)(\p{L})/gu, (m, sp, c) => sp + c.toUpperCase());
}

function reliabilityFromYearKm(year, km) {
  const age = Math.max(0, 2026 - year);
  let score = 4.6 - age * 0.08 - (km / 200000) * 0.8;
  score = Math.max(3.2, Math.min(4.9, score));
  return Math.round(score * 10) / 10;
}

const nf = new Intl.NumberFormat("fr-CA");
const money = new Intl.NumberFormat("fr-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});

const cars = inventory.map((v) => {
  const { version, highlights } = splitTitle(v);
  const model = [v.model, version].filter(Boolean).join(" ");
  const fuel = mapFuel(v.fuel);
  const priceLabel = v.price > 0 ? money.format(v.price) : "prix sur demande";
  const highlightText = highlights.length
    ? ` Points forts : ${highlights.map(titleCase).join(", ")}.`
    : "";

  const tags = ["usagé"];
  if (fuel === "Hybride") tags.push("hybride");
  if (v.km < 50000) tags.push("faible kilométrage");
  if (/one owner|1 proprio/i.test(v.title)) tags.push("un propriétaire");
  if (/no accident|aucun accident/i.test(v.title)) tags.push("sans accident");

  return {
    id: slugify(`${v.make}-${v.model}-${v.year}-${v.adid}`),
    make: v.make,
    model,
    year: v.year,
    price: v.price,
    mileage: v.km,
    fuel,
    transmission: mapTransmission(v.transmission),
    bodyType: mapBody(v.body, v.make, v.model),
    powerHp: estimateHp(v),
    color: v.extColor || "Non précisée",
    doors: v.doors || 4,
    seats: v.seats || 5,
    drivetrain: mapDrivetrain(v.drivetrain),
    description: `${v.year} ${v.make} ${model} d'occasion — ${nf.format(v.km)} km, ${priceLabel}. Chez Courtier Auto Laval, boulevard Marcel-Laurin à Montréal (Saint-Laurent).${highlightText}`,
    features: cleanFeatures(v.features),
    tags,
    images: v.photos.slice(0, 12),
    location: "Montréal",
    postalCode: "H4R 1J7",
    seller: DEALER,
    category: "usage",
    reliability: reliabilityFromYearKm(v.year, v.km),
    certified: false,
    offer: false,
    featured: false,
    createdAt: IMPORTED_ON,
    sourceUrl: v.url,
  };
});

cars.sort((a, b) => b.year - a.year || a.price - b.price);

function serialize(value, indent = 0) {
  const pad = "  ".repeat(indent);
  const padIn = "  ".repeat(indent + 1);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    if (value.every((x) => typeof x === "string")) {
      return `[\n${value.map((x) => `${padIn}${JSON.stringify(x)},`).join("\n")}\n${pad}]`;
    }
    return `[\n${value.map((x) => `${padIn}${serialize(x, indent + 1)},`).join("\n")}\n${pad}]`;
  }
  if (value && typeof value === "object") {
    return `{\n${Object.entries(value)
      .map(([k, v]) => `${padIn}${k}: ${serialize(v, indent + 1)},`)
      .join("\n")}\n${pad}}`;
  }
  return JSON.stringify(value);
}

fs.writeFileSync(
  OUT,
  `import type { Car } from "@/types";

/**
 * Inventaire Courtier Auto Laval (occasion) — autolaval.com/fr/vehicles
 * Généré par scripts/import-autolaval.js — ne pas modifier à la main.
 */
export const autoLavalCars: Car[] = ${serialize(cars)};
`,
  "utf8",
);
console.log(`écrit ${cars.length} véhicules dans ${OUT}`);
for (const c of cars) {
  console.log(
    `${c.year} ${c.make} ${c.model} | ${c.price} $ | ${c.bodyType} | ${c.fuel} | ${c.drivetrain} | ${c.powerHp} ch | ${c.features.length} éq. | ${c.images.length} photos`,
  );
}
