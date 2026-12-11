/**
 * Convertit scripts/alix-inventory.json (voir fetch-alix.js)
 * en src/data/cars-alix.ts.
 *
 * Usage : node scripts/import-alix.js
 */
const fs = require("fs");
const path = require("path");

const inventory = JSON.parse(
  fs.readFileSync(path.join(__dirname, "alix-inventory.json"), "utf8"),
);
const OUT = path.join(__dirname, "..", "src", "data", "cars-alix.ts");
const IMPORTED_ON = new Date().toISOString().slice(0, 10);

const DEALER = {
  name: "Alix Toyota",
  type: "Concessionnaire",
  city: "Montréal",
  phone: "514 376-9191",
  rating: 4.5,
};

function slugify(s) {
  return String(s)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function mapFuel(f, model = "") {
  if (/hybrid|prime|plug-in/i.test(model)) return "Hybride";
  const x = (f || "").toLowerCase();
  if (x.includes("diesel")) return "Diesel";
  if (x.includes("hybride") || x.includes("hybrid")) return "Hybride";
  if (x.includes("électrique") || x.includes("electrique")) return "Électrique";
  return "Essence";
}

function mapBody(v, model) {
  const cat = (v.category || "").toLowerCase();
  const m = `${model} ${v.trim}`.toLowerCase();
  if (cat.includes("vus") || cat.includes("camion")) return "VUS";
  if (cat.includes("fourgonnette")) return "Familiale";
  if (/matrix|familiale|wagon/.test(m)) return "Familiale";
  if (/coupé|coupe|86|gr86|brz|supra/.test(m)) return "Coupé";
  if (/hatchback|hayon|à hayon|5 portes|prius c|sport|mazda3 sport/.test(m)) {
    return "Compacte";
  }
  return "Berline";
}

function mapDrivetrain(d) {
  const x = (d || "").toLowerCase();
  if (x.includes("4x4") || x.includes("4 roues motrices")) return "4x4";
  if (x.includes("intégrale") || x.includes("integrale") || x.includes("awd")) {
    return "Intégral";
  }
  if (x.includes("propulsion") || x.includes("arrière")) return "Propulsion";
  return "Traction avant";
}

/** Puissance indicative d'après la cylindrée (le site ne la donne pas). */
function estimateHp(v, fuel) {
  const liters = parseFloat((v.engine || "").replace(",", "."));
  if (fuel === "Électrique") return 200;
  if (!liters) return 160;
  if (fuel === "Hybride") return liters >= 2.4 ? 219 : liters >= 1.8 ? 138 : 99;
  if (liters >= 5) return 380;
  if (liters >= 3.4) return 295;
  if (liters >= 2.4) return 200;
  if (liters >= 1.9) return 160;
  if (liters >= 1.6) return 140;
  return 106;
}

/**
 * Version : « XLE + Banc Chauffant + Toit Ouvrant » → version « XLE » et
 * points forts « Banc chauffant, Toit ouvrant » pour la description.
 */
function splitTrim(trim) {
  const parts = (trim || "")
    .split(/\s*\+\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const version = (parts.shift() || "")
    .replace(/\b(Automatique|Manuelle|Auto\.?)\b/gi, "")
    .replace(/\s+/g, " ")
    .replace(/[\s\-–,/]+$/, "")
    .trim();
  return { version, highlights: parts };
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
  const { version, highlights } = splitTrim(v.trim);
  const model = [v.model, version].filter(Boolean).join(" ");
  const fuel = mapFuel(v.fuel, `${v.model} ${v.trim}`);
  const onSale = v.wasPrice != null && v.wasPrice > v.price;

  const tags = ["usagé"];
  if (fuel === "Hybride") tags.push("hybride");
  if (v.km < 50000) tags.push("faible kilométrage");
  if (onSale) tags.push("offre");
  if (v.certified) tags.push("certifié");

  const highlightText = highlights.length
    ? ` Points forts : ${highlights.join(", ").toLowerCase()}.`
    : "";
  const saleText = onSale ? ` Prix réduit (était ${money.format(v.wasPrice)}).` : "";

  return {
    id: slugify(`${v.make}-${v.model}-${v.year}-${v.stock || v.id}`),
    make: v.make,
    model,
    year: v.year,
    price: v.price,
    ...(onSale ? { previousPrice: v.wasPrice } : {}),
    mileage: v.km,
    fuel,
    transmission: /manuel/i.test(v.transmission) ? "Manuelle" : "Automatique",
    bodyType: mapBody(v, model),
    powerHp: estimateHp(v, fuel),
    color: v.extColor || "Non précisée",
    doors: v.doors || 4,
    seats: /sienna|fourgonnette/i.test(`${v.model} ${v.category}`) ? 8 : 5,
    drivetrain: mapDrivetrain(v.drivetrain),
    description: `${v.year} ${v.make} ${model} d'occasion — ${nf.format(v.km)} km, ${money.format(v.price)}. Chez Alix Toyota, avenue Papineau à Montréal.${saleText}${highlightText}`,
    features: (v.features || []).slice(0, 30),
    tags,
    images: v.photos.slice(0, 12),
    location: "Montréal",
    postalCode: "H2M 2G2",
    seller: DEALER,
    category: "usage",
    reliability: reliabilityFromYearKm(v.year, v.km),
    certified: Boolean(v.certified),
    offer: onSale,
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
 * Inventaire Alix Toyota (occasion) — alixtoyota.com/occasion
 * Généré par scripts/import-alix.js — ne pas modifier à la main.
 */
export const alixCars: Car[] = ${serialize(cars)};
`,
  "utf8",
);
console.log(`écrit ${cars.length} véhicules dans ${OUT}`);
const counts = {};
for (const c of cars) counts[c.bodyType] = (counts[c.bodyType] || 0) + 1;
console.log("carrosseries", counts);
for (const c of cars.slice(0, 12)) {
  console.log(
    `${c.year} ${c.make} ${c.model} | ${c.price} $ | ${c.bodyType} | ${c.fuel} | ${c.drivetrain} | ${c.features.length} éq. | ${c.images.length} photos`,
  );
}
