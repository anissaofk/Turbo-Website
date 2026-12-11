import { MAKES } from "@/data/makes";
import type {
  FuelType,
  ListingCategory,
  MakeOrigin,
  SmartIntent,
} from "@/types";

/** Constructeurs par pays d'origine */
export const MAKES_BY_ORIGIN: Record<MakeOrigin, string[]> = {
  allemande: ["Audi", "BMW", "Mercedes-Benz", "Porsche", "Volkswagen", "Smart"],
  japonaise: [
    "Acura", "Honda", "Infiniti", "Lexus", "Mazda", "Mitsubishi", "Nissan",
    "Subaru", "Suzuki", "Toyota",
  ],
  americaine: [
    "Buick", "Cadillac", "Chevrolet", "Chrysler", "Dodge", "Ford", "GMC",
    "Jeep", "Lincoln", "RAM", "Tesla", "Rivian", "Lucid",
  ],
  coreenne: ["Genesis", "Hyundai", "Kia"],
  italienne: ["Alfa Romeo", "Ferrari", "Fiat", "Lamborghini", "Maserati"],
  britannique: [
    "Aston Martin", "Bentley", "Jaguar", "Land Rover", "Lotus", "McLaren",
    "MINI", "Rolls-Royce",
  ],
  suedoise: ["Polestar", "Volvo"],
};

const ORIGIN_WORDS: [MakeOrigin, RegExp][] = [
  ["allemande", /allemand|german/],
  ["japonaise", /japonais|japanese/],
  ["americaine", /américain|americain|american/],
  ["coreenne", /coréen|coreen|korean/],
  ["italienne", /italien|italian/],
  ["britannique", /britannique|anglais|british/],
  ["suedoise", /suédois|suedois|swedish/],
];

/** « 40 000 », « 40,000 » ou « 40k » → 40000 */
function toNumber(raw: string): number {
  const k = /k$/i.test(raw.trim());
  const n = Number(raw.replace(/k$/i, "").replace(/[\s,.]/g, ""));
  return k ? n * 1000 : n;
}

/** Alias → nom affiché (AutoHebdo) */
const MAKE_ALIASES: Record<string, string> = {
  vw: "Volkswagen",
  chevy: "Chevrolet",
  mercedes: "Mercedes-Benz",
  benz: "Mercedes-Benz",
  "mercedes benz": "Mercedes-Benz",
  landrover: "Land Rover",
  "land rover": "Land Rover",
  alfa: "Alfa Romeo",
  "alfa romeo": "Alfa Romeo",
  mini: "MINI",
  ram: "RAM",
  gm: "GMC",
  lambo: "Lamborghini",
  rolls: "Rolls-Royce",
  "rolls royce": "Rolls-Royce",
  aston: "Aston Martin",
  "aston martin": "Aston Martin",
  citroen: "Citroën",
  "ds automobiles": "DS Automobiles",
  ds: "DS Automobiles",
};

/**
 * Parse une intention en langage naturel (FR).
 * Ex. : « Je veux une sportive fiable à moins de 700 $ par mois, sans mise de fonds »
 */
export function parseSmartIntent(raw: string): SmartIntent {
  let text = raw.trim().toLowerCase().replace(/\u00a0|\u202f/g, " ");
  const intent: SmartIntent = { raw: raw.trim() };

  if (!text) return intent;

  const NUM = "(\\d[\\d\\s,.]*k?)";

  // Puissance : « plus de 300 chevaux », « 300 ch+ », « over 300 hp »
  const power = text.match(
    new RegExp(`(?:plus de|au moins|minimum|over|more than|at least|>)?\\s*${NUM}\\s*(?:chevaux|ch\\b|cv\\b|hp\\b)`),
  );
  if (power) {
    intent.powerMin = toNumber(power[1]);
    text = text.replace(power[0], " ");
  }

  // Kilométrage : « moins de 80 000 km », « under 80,000 km »
  const km = text.match(
    new RegExp(`(?:moins de|sous|max(?:imum)?|under|less than|<)?\\s*${NUM}\\s*(?:km|kilom[eè]tres?)`),
  );
  if (km) {
    intent.mileageMax = toNumber(km[1]);
    text = text.replace(km[0], " ");
  }

  // Année minimale : « 2020 ou plus récent », « après 2019 », « depuis 2021 »
  const yearAfter = text.match(/(?:après|apres|after|newer than)\s*((?:19|20)\d{2})/);
  const yearFrom = text.match(
    /(?:depuis|à partir de|a partir de|from)\s*((?:19|20)\d{2})|((?:19|20)\d{2})\s*(?:ou plus récent|ou plus recent|et plus|or newer|\+)/,
  );
  if (yearAfter) intent.yearMin = Number(yearAfter[1]) + 1;
  else if (yearFrom) intent.yearMin = Number(yearFrom[1] || yearFrom[2]);

  // Origine : « allemande », « japonaise »…
  for (const [origin, re] of ORIGIN_WORDS) {
    if (re.test(text)) {
      intent.origin = origin;
      break;
    }
  }

  // Paiement mensuel : 700$/mois, moins de 700, sous 700 par mois
  const monthly =
    text.match(
      /(?:moins de|sous|max(?:imum)?|jusqu['’]à|under|<)\s*(\d[\d\s]*)\s*\$?\s*(?:\/\s*)?(?:par\s+)?mois/,
    ) ||
    text.match(/(\d[\d\s]*)\s*\$?\s*(?:\/\s*)?(?:par\s+)?mois/) ||
    text.match(/(\d[\d\s]*)\s*\$\s*(?:mensuel(?:le)?|\/mo)/);

  if (monthly) {
    intent.monthlyMax = toNumber(monthly[1]);
  }

  // Prix d'achat plafond
  const price =
    text.match(
      /(?:moins de|sous|max(?:imum)?|jusqu['’]à|under|less than)\s*\$?\s*(\d[\d\s,.]*k?)\s*\$?(?!\s*(?:par\s+)?mois)/,
    ) || text.match(/budget\s*(?:de\s*|of\s*)?\$?\s*(\d[\d\s,.]*k?)/);

  if (price && !intent.monthlyMax) {
    const value = toNumber(price[1]);
    if (value >= 1000) intent.priceMax = value;
  }

  // Mise de fonds
  if (
    /sans mise de fonds|0\s*\$?\s*mise|aucune mise|pas de mise|no down/.test(
      text,
    )
  ) {
    intent.noDownPayment = true;
    intent.downPaymentMax = 0;
  } else {
    const down = text.match(
      /mise de fonds\s*(?:de\s*|max(?:imum)?\s*|<\s*)?(\d[\d\s]*)/,
    );
    if (down) intent.downPaymentMax = Number(down[1].replace(/\s/g, ""));
  }

  // Sportive
  if (/sportive|sport|coupé|coupe|gt|gti|mustang|cayman|performance/.test(text)) {
    intent.sporty = true;
  }

  // Fiable
  if (/fiable|fiabilit|reliable|solide|durable|serein/.test(text)) {
    intent.reliable = true;
  }

  // Carburant
  if (/électri|electric|tesla|ev\b/.test(text)) intent.fuel = "Électrique";
  else if (/hybride|hybrid/.test(text)) intent.fuel = "Hybride";
  else if (/diesel/.test(text)) intent.fuel = "Diesel";
  else if (/essence|petrol|gazoline|gas\b/.test(text)) intent.fuel = "Essence";

  // Carrosserie
  if (/pick-?up|camionnette|truck/.test(text)) intent.bodyType = "Pick-up";
  else if (/minifourgonnette|fourgonnette|minivan/.test(text)) {
    intent.bodyType = "Minifourgonnette";
  } else if (/vus|suv|crossover/.test(text)) intent.bodyType = "VUS";
  else if (/berline|sedan/.test(text)) intent.bodyType = "Berline";
  else if (/familiale|break|wagon/.test(text)) intent.bodyType = "Familiale";
  else if (/cabriolet|convertible/.test(text)) intent.bodyType = "Cabriolet";
  else if (/compacte|hatch/.test(text)) intent.bodyType = "Compacte";
  else if (/coupé|coupe/.test(text)) intent.bodyType = "Coupé";

  // Catégorie
  if (/reprise de bail|lease take|lease|bail/.test(text)) {
    intent.category = "lease-takeover";
  } else if (/location entre particulier|louer (?:chez |d['’])?un particulier|peer/.test(text)) {
    intent.category = "location-particulier";
  } else if (/location|louer|rental/.test(text)) {
    intent.category = "location";
  } else if (/inspection|garage|mécanicien|pré-?achat/.test(text)) {
    intent.category = "inspection";
  } else if (/acheter|buy a car|\bbuy\b/.test(text)) {
    intent.category = "buy";
  } else if (/neuf|new car|offre|promotion/.test(text)) {
    intent.category = "neuf";
  } else if (/usag[ée]|occasion|used/.test(text)) {
    intent.category = "usage";
  }

  // Marque (plus longues d'abord pour "Land Rover", "Mercedes-Benz"…)
  const makeCandidates = [
    ...MAKES.map((m) => m.toLowerCase()),
    ...Object.keys(MAKE_ALIASES),
  ].sort((a, b) => b.length - a.length);

  for (const make of makeCandidates) {
    if (text.includes(make)) {
      intent.make =
        MAKE_ALIASES[make] ??
        MAKES.find((m) => m.toLowerCase() === make) ??
        make;
      break;
    }
  }

  return intent;
}

export function intentToQuery(intent: SmartIntent): Record<string, string> {
  const q: Record<string, string> = {};
  if (intent.raw) q.intent = intent.raw;
  if (intent.monthlyMax != null) q.monthlyMax = String(intent.monthlyMax);
  if (intent.downPaymentMax != null) {
    q.downPaymentMax = String(intent.downPaymentMax);
  }
  if (intent.priceMax != null) q.priceMax = String(intent.priceMax);
  if (intent.sporty) q.sporty = "1";
  if (intent.reliable) q.reliable = "1";
  if (intent.fuel) q.fuel = intent.fuel;
  if (intent.bodyType) q.bodyType = intent.bodyType;
  if (intent.category) q.category = intent.category;
  if (intent.make) q.make = intent.make;
  if (intent.powerMin != null) q.powerMin = String(intent.powerMin);
  if (intent.mileageMax != null) q.mileageMax = String(intent.mileageMax);
  if (intent.yearMin != null) q.yearMin = String(intent.yearMin);
  if (intent.origin && !intent.make) q.origin = intent.origin;
  q.sort = intent.monthlyMax != null ? "monthly-asc" : "newest";
  return q;
}

export function describeIntent(intent: SmartIntent): string[] {
  const chips: string[] = [];
  if (intent.sporty) chips.push("Sportive");
  if (intent.reliable) chips.push("Fiable");
  if (intent.monthlyMax != null) {
    chips.push(`≤ ${intent.monthlyMax} $/mois`);
  }
  if (intent.noDownPayment || intent.downPaymentMax === 0) {
    chips.push("Sans mise de fonds");
  } else if (intent.downPaymentMax != null) {
    chips.push(`Mise de fonds ≤ ${intent.downPaymentMax} $`);
  }
  if (intent.category) chips.push(labelCategory(intent.category));
  if (intent.fuel) chips.push(intent.fuel);
  if (intent.bodyType && !intent.sporty) chips.push(intent.bodyType);
  if (intent.make) chips.push(intent.make);
  if (intent.origin && !intent.make) chips.push(ORIGIN_LABELS[intent.origin]);
  if (intent.priceMax != null) chips.push(`≤ ${fmt(intent.priceMax)} $`);
  if (intent.powerMin != null) chips.push(`≥ ${intent.powerMin} ch`);
  if (intent.mileageMax != null) chips.push(`≤ ${fmt(intent.mileageMax)} km`);
  if (intent.yearMin != null) chips.push(`${intent.yearMin} et +`);
  return chips;
}

const fmt = (n: number) => new Intl.NumberFormat("fr-CA").format(n);

const ORIGIN_LABELS: Record<MakeOrigin, string> = {
  allemande: "Marque allemande",
  japonaise: "Marque japonaise",
  americaine: "Marque américaine",
  coreenne: "Marque coréenne",
  italienne: "Marque italienne",
  britannique: "Marque britannique",
  suedoise: "Marque suédoise",
};

function labelCategory(category: ListingCategory | "buy"): string {
  const map: Record<ListingCategory | "buy", string> = {
    buy: "Achat",
    neuf: "Neuf",
    usage: "Occasion",
    location: "Offres de locations",
    "lease-takeover": "Reprise de bail",
    inspection: "Inspection & garage",
    "location-particulier": "Location particulier",
  };
  return map[category];
}

export function isFuelType(value: string): value is FuelType {
  return ["Essence", "Diesel", "Hybride", "Électrique"].includes(value);
}
