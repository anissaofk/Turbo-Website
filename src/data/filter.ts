import { cars } from "./cars";
import {
  distanceKm,
  getCityPoint,
  resolvePostalPoint,
} from "./geo";
import { MAKES_BY_ORIGIN, parseSmartIntent } from "@/lib/smartSearch";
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

  let results = source.filter((car) => {
    if (filters.category === "buy") {
      if (car.category !== "neuf" && car.category !== "usage") return false;
    } else if (filters.category && car.category !== filters.category) {
      return false;
    }
    if (
      filters.make &&
      car.make.toLowerCase() !== filters.make.toLowerCase()
    ) {
      return false;
    }
    if (
      filters.model &&
      !car.model.toLowerCase().includes(filters.model.toLowerCase())
    ) {
      return false;
    }
    if (
      filters.origin &&
      !(MAKES_BY_ORIGIN[filters.origin] ?? []).includes(car.make)
    ) {
      return false;
    }
    if (
      filters.version &&
      !car.model.toLowerCase().includes(filters.version.toLowerCase())
    ) {
      return false;
    }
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
    if (filters.fuel && car.fuel !== filters.fuel) return false;
    if (filters.transmission && car.transmission !== filters.transmission) {
      return false;
    }
    if (filters.bodyType && bodyCategoryOf(car) !== filters.bodyType) {
      return false;
    }
    if (filters.drivetrain && car.drivetrain !== filters.drivetrain) {
      return false;
    }
    if (filters.color && colorFamilyOf(car.color) !== filters.color) {
      return false;
    }
    if (filters.sellerType && car.seller.type !== filters.sellerType) {
      return false;
    }
    if (filters.doors != null && car.doors > 0 && car.doors !== filters.doors) {
      return false;
    }
    if (filters.seats != null && car.seats > 0 && car.seats !== filters.seats) {
      return false;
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
    } else if (
      filters.location &&
      car.location.toLowerCase() !== filters.location.toLowerCase()
    ) {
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
