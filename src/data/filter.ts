import { carDetails } from "./car-details";
import { cars } from "./cars";
import {
  distanceKm,
  getCityPoint,
  resolvePostalPoint,
} from "./geo";
import { splitModel } from "@/lib/listing";
import { MAKES_BY_ORIGIN, parseSmartIntent } from "@/lib/smartSearch";
import { provinceFromPostal } from "@/lib/transparency/listing";
import type {
  Car,
  CarFilters,
  ColorFamily,
  Drivetrain,
  SellerType,
} from "@/types";

function first(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

function last(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[value.length - 1];
  return value;
}

const PICKUP_MODELS =
  /\b(tundra|tacoma|f-?150|f-?250|f-?350|silverado|sierra|ram 1500|1500|2500|3500|frontier|titan|ranger|colorado|canyon|gladiator|ridgeline|maverick|santa cruz|cybertruck|r1t|lightning)\b/i;
const MINIVAN_MODELS =
  /\b(sienna|odyssey|pacifica|carnival|sedona|grand caravan|caravan|quest|voyager|transit connect)\b/i;

/**
 * Catégorie de carrosserie affichée dans la recherche. Les inventaires
 * classent les pick-up en VUS et les minifourgonnettes en familiales :
 * on les distingue ici d'après le modèle, sans toucher aux données.
 */
export function bodyCategoryOf(car: Pick<Car, "bodyType" | "model" | "make">) {
  const name = `${car.make} ${car.model}`;
  if (PICKUP_MODELS.test(name)) return "Pick-up" as const;
  if (MINIVAN_MODELS.test(name)) return "Minifourgonnette" as const;
  return car.bodyType;
}

export function colorFamilyOf(color: string): ColorFamily {
  const c = color.toLowerCase();
  // L'ordre compte : les nuances précises avant les familles larges.
  if (/bordeaux|burgundy|bourgogne|grenat|maroon|wine/.test(c)) {
    return "Bordeaux";
  }
  if (/argent|silver|chrome|platine|platinum/.test(c)) return "Argent";
  if (/\bor\b|gold|doré|dore/.test(c)) return "Or";
  if (/beige|sable|sand|champagne|crème|creme|cream|ivoire|ivory/.test(c)) {
    return "Beige";
  }
  if (/brun|brown|marron|chocolat|bronze|cuivre|copper|moka|mocha/.test(c)) {
    return "Brun";
  }
  if (/orange/.test(c)) return "Orange";
  if (/jaune|yellow/.test(c)) return "Jaune";
  if (/violet|purple|mauve|pourpre|lilas/.test(c)) return "Violet";
  if (/rose|pink/.test(c)) return "Rose";
  if (/blanc|white|nacré|championship/.test(c)) return "Blanc";
  if (/noir|black|cristal/.test(c)) return "Noir";
  if (/rouge|red|race|âme|ame|tornado/.test(c)) return "Rouge";
  if (/bleu|blue|gravity|rally/.test(c)) return "Bleu";
  if (/gris|gray|grey|mineral|intense|charcoal|anthracite|graphite/.test(c)) {
    return "Gris";
  }
  if (/vert|green|forêt|foret/.test(c)) return "Vert";
  return "Autre";
}

const PLUG_IN = /\b(plug-?in|prime|4xe|phev|rechargeable)\b/i;

/**
 * Carburant affiché dans la recherche. Les inventaires classent les
 * hybrides rechargeables en « Hybride » : on les reconnaît au nom publié
 * du modèle (Prime, Plug-In, 4xe…), sans toucher aux données.
 */
export function fuelCategoryOf(car: Pick<Car, "fuel" | "model">): string {
  if (car.fuel === "Hybride") {
    return PLUG_IN.test(car.model) ? "Hybride rechargeable" : "Hybride";
  }
  if (car.fuel === "Essence" || car.fuel === "Diesel" || car.fuel === "Électrique") {
    return car.fuel;
  }
  return "Autre";
}

/** Catégories de carrosserie proposées dans les filtres (Sportive → Coupé) */
export function bodyGroupOf(car: Pick<Car, "bodyType" | "model" | "make">): string {
  const body = bodyCategoryOf(car);
  return body === "Sportive" ? "Coupé" : body;
}

function matchesBody(car: Car, value: string): boolean {
  const body = bodyCategoryOf(car);
  if (value === "Coupé") return body === "Coupé" || body === "Sportive";
  return body === value;
}

/** Modèle de base et version, calculés une fois par annonce */
const splitCache = new Map<string, { model: string; trim: string }>();
export function modelPartsOf(car: Car) {
  let parts = splitCache.get(car.id);
  if (!parts) {
    parts = splitModel(car);
    splitCache.set(car.id, parts);
  }
  return parts;
}

/** Modèle et version : recherche dans le nom publié du modèle (comportement d'origine) */
function nameIncludes(car: Car, selected: string[]): boolean {
  const name = car.model.toLowerCase();
  return selected.some((v) => name.includes(v.toLowerCase()));
}

/**
 * Valeur d'une annonce pour un filtre à choix multiples (null : inconnue).
 * Sert au moteur et aux compteurs affichés à côté de chaque choix.
 */
export function facetValueOf(car: Car, facet: Facet): string | null {
  const d = carDetails[car.id];
  switch (facet) {
    case "make":
      return car.make;
    case "model":
      return modelPartsOf(car).model;
    case "version":
      return modelPartsOf(car).trim || null;
    case "body":
      return bodyGroupOf(car);
    case "fuel":
      return fuelCategoryOf(car);
    case "transmission":
      return car.transmission;
    case "drivetrain":
      return car.drivetrain;
    case "color":
      return colorFamilyOf(car.color);
    case "interior":
      return d?.interiorColor ? colorFamilyOf(d.interiorColor) : null;
    case "doors":
      return d?.doors ? String(d.doors) : null;
    case "seats":
      return d?.seats ? String(d.seats) : null;
    case "cylinders":
      return d?.cylinders ? String(d.cylinders.count) : null;
    case "engine":
      return d?.cylinders?.layout ?? null;
    case "seller":
      return car.seller.type;
  }
}

export type Facet =
  | "make"
  | "model"
  | "version"
  | "body"
  | "fuel"
  | "transmission"
  | "drivetrain"
  | "color"
  | "interior"
  | "doors"
  | "seats"
  | "cylinders"
  | "engine"
  | "seller";

/** Paramètre d'adresse de chaque filtre à choix multiples */
export const FACET_PARAM: Record<Facet, string> = {
  make: "make",
  model: "model",
  version: "version",
  body: "bodyType",
  fuel: "fuel",
  transmission: "transmission",
  drivetrain: "drivetrain",
  color: "color",
  interior: "interior",
  doors: "doors",
  seats: "seats",
  cylinders: "cyl",
  engine: "engine",
  seller: "sellerType",
};

function inList(value: string | null, list: string[]): boolean {
  if (value == null) return false;
  const v = value.toLowerCase();
  return list.some((x) => x.toLowerCase() === v);
}

export function parseFilters(
  searchParams: Record<string, string | string[] | undefined>,
): CarFilters {
  const intentRaw = first(searchParams.intent);
  const fromIntent = intentRaw ? parseSmartIntent(intentRaw) : null;

  const priceMin = first(searchParams.priceMin);
  const priceMax = first(searchParams.priceMax);
  const monthlyMax = first(searchParams.monthlyMax);
  const downPaymentMax = first(searchParams.downPaymentMax);
  const yearMin = first(searchParams.yearMin);
  const yearMax = first(searchParams.yearMax);
  const mileageMin = first(searchParams.mileageMin);
  const mileageMax = first(searchParams.mileageMax);
  const ev = first(searchParams.ev);
  const radiusKm = first(searchParams.radiusKm);
  const postalCode = first(searchParams.postalCode);
  const doors = first(searchParams.doors);
  const seats = first(searchParams.seats);
  const powerMin = first(searchParams.powerMin);
  const powerMax = first(searchParams.powerMax);
  const listedWithinDays = first(searchParams.listedWithinDays);
  const excludeDamagedRaw = last(searchParams.excludeDamaged);
  const displacementMin = first(searchParams.displacementMin);
  const displacementMax = first(searchParams.displacementMax);
  const province = first(searchParams.province);

  /** Toutes les valeurs d'un paramètre répété, sans doublon ni vide */
  const all = (key: string): string[] | undefined => {
    const raw = searchParams[key];
    const list = [...new Set((Array.isArray(raw) ? raw : raw ? [raw] : []).map((v) => v.trim()).filter(Boolean))];
    return list.length ? list : undefined;
  };
  const numbers = (key: string): number[] | undefined => {
    const list = all(key)?.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    return list?.length ? list : undefined;
  };
  const intentFuels =
    fromIntent?.fuel === "Hybride"
      ? ["Hybride", "Hybride rechargeable"]
      : fromIntent?.fuel
        ? [fromIntent.fuel]
        : undefined;

  return {
    category:
      (first(searchParams.category) as CarFilters["category"]) ||
      fromIntent?.category,
    make: first(searchParams.make) || fromIntent?.make || undefined,
    origin:
      (first(searchParams.origin) as CarFilters["origin"]) ||
      (fromIntent?.make ? undefined : fromIntent?.origin),
    model: first(searchParams.model) || undefined,
    version: first(searchParams.version) || undefined,
    priceMin: priceMin ? Number(priceMin) : undefined,
    priceMax: priceMax ? Number(priceMax) : fromIntent?.priceMax,
    monthlyMax: monthlyMax ? Number(monthlyMax) : fromIntent?.monthlyMax,
    downPaymentMax: downPaymentMax
      ? Number(downPaymentMax)
      : fromIntent?.downPaymentMax,
    yearMin: yearMin ? Number(yearMin) : fromIntent?.yearMin,
    yearMax: yearMax ? Number(yearMax) : undefined,
    mileageMin: mileageMin ? Number(mileageMin) : undefined,
    mileageMax: mileageMax ? Number(mileageMax) : fromIntent?.mileageMax,
    ev:
      ev === "electric" || ev === "hybrid" || ev === "electrified"
        ? ev
        : undefined,
    fuel:
      (first(searchParams.fuel) as CarFilters["fuel"]) || fromIntent?.fuel,
    transmission: first(
      searchParams.transmission,
    ) as CarFilters["transmission"],
    bodyType:
      (first(searchParams.bodyType) as CarFilters["bodyType"]) ||
      fromIntent?.bodyType,
    drivetrain: first(searchParams.drivetrain) as Drivetrain | undefined,
    color: first(searchParams.color) as ColorFamily | undefined,
    sellerType: first(searchParams.sellerType) as SellerType | undefined,
    doors: doors ? Number(doors) : undefined,
    seats: seats ? Number(seats) : undefined,
    powerMin: powerMin ? Number(powerMin) : fromIntent?.powerMin,
    powerMax: powerMax ? Number(powerMax) : undefined,
    features: (() => {
      const raw = searchParams.feature;
      const list = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter(
        Boolean,
      );
      return list.length ? list : undefined;
    })(),
    excludeDamaged:
      excludeDamagedRaw == null ? true : excludeDamagedRaw !== "0",
    certified: first(searchParams.certified) === "1" || undefined,
    listedWithinDays: listedWithinDays
      ? Number(listedWithinDays)
      : undefined,
    location: first(searchParams.location) || undefined,
    postalCode: postalCode || undefined,
    radiusKm: radiusKm ? Number(radiusKm) : postalCode ? 100 : undefined,
    offer: first(searchParams.offer) === "1" || undefined,
    reliable:
      first(searchParams.reliable) === "1" || fromIntent?.reliable || undefined,
    sporty:
      first(searchParams.sporty) === "1" || fromIntent?.sporty || undefined,
    q: first(searchParams.q) || undefined,
    intent: intentRaw || undefined,
    sort: (first(searchParams.sort) as CarFilters["sort"]) || "newest",
    makes: all("make") ?? (fromIntent?.make ? [fromIntent.make] : undefined),
    models: all("model"),
    versions: all("version"),
    bodyTypes: all("bodyType") ?? (fromIntent?.bodyType ? [fromIntent.bodyType] : undefined),
    fuels: all("fuel") ?? intentFuels,
    transmissions: all("transmission"),
    drivetrains: all("drivetrain"),
    colors: all("color"),
    interiors: all("interior"),
    doorsList: numbers("doors"),
    seatsList: numbers("seats"),
    cylinders: numbers("cyl"),
    engines: all("engine"),
    sellerTypes: all("sellerType"),
    dealers: all("dealer"),
    displacementMin: displacementMin ? Number(displacementMin) : undefined,
    displacementMax: displacementMax ? Number(displacementMax) : undefined,
    province: province ? province.toUpperCase() : undefined,
  };
}

export function filterCars(
  filters: CarFilters,
  source: Car[] = cars,
): Car[] {
  const radius = filters.radiusKm ?? 100;
  const origin =
    radius > 0 &&
    filters.postalCode != null &&
    filters.postalCode.trim() !== ""
      ? resolvePostalPoint(filters.postalCode)
      : null;
  const now = Date.now();
  const list = <T,>(many: T[] | undefined, one: T | undefined): T[] =>
    many?.length ? many : one != null && one !== "" ? [one] : [];
  const makes = list(filters.makes, filters.make);
  const models = list(filters.models, filters.model);
  const versions = list(filters.versions, filters.version);
  const bodies = list<string>(filters.bodyTypes, filters.bodyType);
  const fuels = list<string>(filters.fuels, filters.fuel);
  const transmissionsSel = list<string>(filters.transmissions, filters.transmission);
  const drivetrainsSel = list<string>(filters.drivetrains, filters.drivetrain);
  const colorsSel = list<string>(filters.colors, filters.color);
  const sellersSel = list<string>(filters.sellerTypes, filters.sellerType);
  const dealersSel = filters.dealers ?? [];
  const doorsSel = list(filters.doorsList, filters.doors).map(String);
  const seatsSel = list(filters.seatsList, filters.seats).map(String);
  const cylSel = (filters.cylinders ?? []).map(String);
  // Rayon autour d'une ville connue, seulement s'il est demandé explicitement
  const cityOrigin =
    !origin && filters.location && filters.radiusKm != null && filters.radiusKm > 0
      ? getCityPoint(filters.location)
      : null;

  let results = source.filter((car) => {
    if (filters.category === "buy") {
      if (car.category !== "neuf" && car.category !== "usage") return false;
    } else if (filters.category && car.category !== filters.category) {
      return false;
    }
    if (makes.length && !inList(car.make, makes)) return false;
    if (models.length && !nameIncludes(car, models)) return false;
    if (
      filters.origin &&
      !(MAKES_BY_ORIGIN[filters.origin] ?? []).includes(car.make)
    ) {
      return false;
    }
    if (versions.length && !nameIncludes(car, versions)) return false;
    if (filters.priceMin != null && car.price < filters.priceMin) return false;
    if (
      filters.priceMax != null &&
      car.price > 0 &&
      car.price > filters.priceMax
    ) {
      return false;
    }
    if (
      filters.monthlyMax != null &&
      (car.monthlyPayment == null || car.monthlyPayment > filters.monthlyMax)
    ) {
      return false;
    }
    if (filters.downPaymentMax != null) {
      const down = car.downPayment ?? 0;
      if (down > filters.downPaymentMax) return false;
    }
    if (filters.yearMin != null && car.year < filters.yearMin) return false;
    if (filters.yearMax != null && car.year > filters.yearMax) return false;
    if (filters.mileageMin != null && car.mileage < filters.mileageMin) {
      return false;
    }
    if (filters.ev === "electric" && car.fuel !== "Électrique") return false;
    if (filters.ev === "hybrid" && car.fuel !== "Hybride") return false;
    if (
      filters.ev === "electrified" &&
      car.fuel !== "Électrique" &&
      car.fuel !== "Hybride"
    ) {
      return false;
    }
    if (filters.mileageMax != null && car.mileage > filters.mileageMax) {
      return false;
    }
    if (fuels.length && !inList(fuelCategoryOf(car), fuels)) return false;
    if (transmissionsSel.length && !inList(car.transmission, transmissionsSel)) {
      return false;
    }
    if (bodies.length && !bodies.some((b) => matchesBody(car, b))) return false;
    if (drivetrainsSel.length && !inList(car.drivetrain, drivetrainsSel)) {
      return false;
    }
    if (colorsSel.length && !inList(colorFamilyOf(car.color), colorsSel)) {
      return false;
    }
    if (filters.interiors?.length && !inList(facetValueOf(car, "interior"), filters.interiors)) {
      return false;
    }
    if (sellersSel.length && !inList(car.seller.type, sellersSel)) return false;
    if (dealersSel.length && !dealersSel.includes(car.seller.name)) return false;
    // Portes, places, cylindres : seulement les valeurs publiées
    if (doorsSel.length && !inList(facetValueOf(car, "doors"), doorsSel)) return false;
    if (seatsSel.length && !inList(facetValueOf(car, "seats"), seatsSel)) return false;
    if (cylSel.length && !inList(facetValueOf(car, "cylinders"), cylSel)) return false;
    if (filters.engines?.length && !inList(facetValueOf(car, "engine"), filters.engines)) {
      return false;
    }
    if (filters.displacementMin != null || filters.displacementMax != null) {
      const litres = carDetails[car.id]?.displacementL;
      if (litres == null) return false;
      if (filters.displacementMin != null && litres < filters.displacementMin) return false;
      if (filters.displacementMax != null && litres > filters.displacementMax) return false;
    }
    if (filters.powerMin != null && car.powerHp < filters.powerMin) {
      return false;
    }
    if (filters.powerMax != null && car.powerHp > filters.powerMax) {
      return false;
    }
    if (filters.features?.length) {
      const owned = new Set(car.features.map((f) => f.toLowerCase()));
      if (!filters.features.every((f) => owned.has(f.toLowerCase()))) {
        return false;
      }
    }
    if (filters.excludeDamaged !== false && car.damaged) return false;
    if (filters.certified && !car.certified) return false;
    if (filters.listedWithinDays != null) {
      const created = new Date(car.createdAt).getTime();
      const maxAgeMs = filters.listedWithinDays * 24 * 60 * 60 * 1000;
      if (Number.isNaN(created) || now - created > maxAgeMs) return false;
    }

    if (origin) {
      const carPoint = getCityPoint(car.location);
      if (!carPoint) return false;
      if (distanceKm(origin, carPoint) > radius) return false;
    } else if (cityOrigin) {
      const carPoint = getCityPoint(car.location);
      if (!carPoint) return false;
      if (distanceKm(cityOrigin, carPoint) > (filters.radiusKm ?? 0)) return false;
    } else if (
      filters.location &&
      car.location.toLowerCase() !== filters.location.toLowerCase()
    ) {
      return false;
    }
    if (filters.province && provinceFromPostal(car.postalCode) !== filters.province) {
      return false;
    }

    if (filters.offer && !car.offer) return false;
    if (filters.reliable && car.reliability < 4.4) return false;
    if (filters.sporty) {
      // Caractère sportif : carrosserie, version performance ou puissance
      const sporty =
        car.bodyType === "Sportive" ||
        car.bodyType === "Coupé" ||
        car.powerHp >= 300 ||
        car.tags.some((t) => /sport/i.test(t)) ||
        /sport|\bgt\b|gti|amg|\bc43\b|\brs ?\d|\bs\d\b|\bsq\d|\bm\d\b|type r|mustang|cayman|trd|nismo/i.test(
          `${car.model} ${car.make}`,
        );
      if (!sporty) return false;
    }
    if (filters.q) {
      const haystack =
        `${car.make} ${car.model} ${car.location} ${car.postalCode} ${car.fuel} ${car.bodyType} ${car.color} ${car.drivetrain} ${car.tags.join(" ")} ${car.features.join(" ")} ${car.description}`.toLowerCase();
      if (!haystack.includes(filters.q.toLowerCase())) return false;
    }
    return true;
  });

  const newest = (a: Car, b: Car) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  /** Les valeurs inconnues (prix sur demande, km non indiqué) vont en fin de liste */
  const known = (a: number, b: number) => Number(b > 0) - Number(a > 0);

  switch (filters.sort) {
    case "relevance": {
      // Mots-clés trouvés dans le titre d'abord, puis annonces complètes
      // (prix affiché, plusieurs photos), puis les plus récentes.
      const q = filters.q?.trim().toLowerCase();
      const score = (car: Car) =>
        (q && `${car.year} ${car.make} ${car.model}`.toLowerCase().includes(q) ? 4 : 0) +
        (car.price > 0 ? 2 : 0) +
        (car.images.length > 1 ? 1 : 0);
      results = [...results].sort((a, b) => score(b) - score(a) || newest(a, b));
      break;
    }
    case "price-asc":
      results = [...results].sort((a, b) => known(a.price, b.price) || a.price - b.price);
      break;
    case "price-desc":
      results = [...results].sort((a, b) => known(a.price, b.price) || b.price - a.price);
      break;
    case "monthly-asc":
      results = [...results].sort(
        (a, b) => (a.monthlyPayment ?? 99999) - (b.monthlyPayment ?? 99999),
      );
      break;
    case "mileage-asc":
      results = [...results].sort((a, b) => known(a.mileage, b.mileage) || a.mileage - b.mileage);
      break;
    case "mileage-desc":
      results = [...results].sort((a, b) => known(a.mileage, b.mileage) || b.mileage - a.mileage);
      break;
    case "year-desc":
      results = [...results].sort((a, b) => b.year - a.year || newest(a, b));
      break;
    case "year-asc":
      results = [...results].sort((a, b) => a.year - b.year || newest(a, b));
      break;
    case "distance": {
      // Distance au code postal indiqué (sans code postal : plus récentes)
      const from = filters.postalCode ? resolvePostalPoint(filters.postalCode) : null;
      if (!from) {
        results = [...results].sort(newest);
        break;
      }
      const dist = (car: Car) => {
        const point = getCityPoint(car.location);
        return point ? distanceKm(from, point) : Infinity;
      };
      results = [...results].sort((a, b) => dist(a) - dist(b) || newest(a, b));
      break;
    }
    case "oldest":
      results = [...results].sort((a, b) => newest(b, a));
      break;
    case "newest":
    default:
      results = [...results].sort(newest);
  }

  return results;
}

export function formatPrice(price: number): string {
  if (price <= 0) return "—";
  return new Intl.NumberFormat("fr-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(price);
}

export function formatMonthly(amount?: number): string | null {
  if (amount == null) return null;
  return `${new Intl.NumberFormat("fr-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(amount)}/mois`;
}

export function formatMileage(mileage: number): string {
  if (mileage <= 0) return "—";
  return `${new Intl.NumberFormat("fr-CA").format(mileage)} km`;
}
