import { tBodyType, tDrivetrain, tFuel, tSellerType, tTransmission } from "@/i18n/format";
import type { Dictionary } from "@/i18n/dictionaries";
import type { ColorFamily, MakeOrigin } from "@/types";

/**
 * Filtres actifs lus dans l'adresse de la recherche, sous forme d'étiquettes
 * supprimables une à une. Seuls les paramètres réellement présents dans
 * l'URL deviennent des étiquettes (pas les critères déduits d'une phrase).
 */

export type ActiveFilter = {
  id: string;
  label: string;
  /** Adresse de la recherche sans ce filtre */
  params: URLSearchParams;
};

type Fmt = { money: Intl.NumberFormat; number: Intl.NumberFormat };

export function localeTag(locale: string) {
  return locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA";
}

export function formatters(locale: string): Fmt {
  const tag = localeTag(locale);
  return {
    money: new Intl.NumberFormat(tag, {
      style: "currency",
      currency: "CAD",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 0,
    }),
    number: new Intl.NumberFormat(tag),
  };
}

function range(min: string | null, max: string | null, format: (n: number) => string) {
  if (min && max) return `${format(Number(min))} – ${format(Number(max))}`;
  if (min) return `≥ ${format(Number(min))}`;
  return `≤ ${format(Number(max))}`;
}

function without(source: URLSearchParams, keys: string[], value?: string) {
  const next = new URLSearchParams(source.toString());
  for (const key of keys) {
    if (value != null) {
      const kept = next.getAll(key).filter((v) => v !== value);
      next.delete(key);
      kept.forEach((v) => next.append(key, v));
    } else {
      next.delete(key);
    }
  }
  return next;
}

export function getActiveFilters(
  params: URLSearchParams,
  t: Dictionary,
  locale: string,
): ActiveFilter[] {
  const c = t.results.chips;
  const p = t.search.panel;
  const fmt = formatters(locale);
  const money = (n: number) => fmt.money.format(n);
  const km = (n: number) => `${fmt.number.format(n)} km`;
  const out: ActiveFilter[] = [];
  const get = (k: string) => params.get(k) || null;
  const add = (id: string, label: string, keys: string[], value?: string) =>
    out.push({ id, label, params: without(params, keys, value) });

  const category = get("category");
  if (category === "neuf" || category === "usage") {
    // Sans état choisi, on revient à « neuf et occasion »
    const next = without(params, ["category"]);
    next.set("category", "buy");
    out.push({ id: "category", label: t.categories[category], params: next });
  }
  if (get("make")) add("make", get("make")!, ["make", "model", "version"]);
  if (get("model")) add("model", get("model")!, ["model", "version"]);
  if (get("version")) add("version", get("version")!, ["version"]);
  const origin = get("origin") as MakeOrigin | null;
  if (origin && c.origins[origin]) add("origin", c.origins[origin], ["origin"]);

  if (get("postalCode")) {
    const radius = get("radiusKm");
    add(
      "location",
      `${get("postalCode")} · ${radius === "0" ? t.search.nationwide : `${radius ?? 100} km`}`,
      ["postalCode", "radiusKm"],
    );
  } else if (get("location")) {
    add("city", get("location")!, ["location"]);
  }

  if (get("priceMin") || get("priceMax"))
    add("price", `${c.price} ${range(get("priceMin"), get("priceMax"), money)}`, ["priceMin", "priceMax"]);
  if (get("yearMin") || get("yearMax"))
    add("year", `${c.year} ${range(get("yearMin"), get("yearMax"), String)}`, ["yearMin", "yearMax"]);
  if (get("mileageMin") || get("mileageMax"))
    add("mileage", `${c.mileage} ${range(get("mileageMin"), get("mileageMax"), km)}`, ["mileageMin", "mileageMax"]);
  if (get("powerMin") || get("powerMax"))
    add(
      "power",
      `${c.power} ${range(get("powerMin"), get("powerMax"), (n) => `${n} ${t.listing.hp}`)}`,
      ["powerMin", "powerMax"],
    );
  if (get("monthlyMax")) add("monthly", `${c.monthly} ${money(Number(get("monthlyMax")))}`, ["monthlyMax"]);
  if (get("downPaymentMax")) add("down", `${c.down} ${money(Number(get("downPaymentMax")))}`, ["downPaymentMax"]);

  if (get("bodyType")) add("bodyType", tBodyType(t, get("bodyType")!), ["bodyType"]);
  if (get("fuel")) add("fuel", tFuel(t, get("fuel")!), ["fuel"]);
  const ev = get("ev");
  if (ev === "electric" || ev === "hybrid" || ev === "electrified") {
    const label = { electric: p.evElectric, hybrid: p.evHybrid, electrified: p.evElectrified }[ev];
    add("ev", label, ["ev"]);
  }
  if (get("transmission")) add("transmission", tTransmission(t, get("transmission")!), ["transmission"]);
  if (get("drivetrain")) add("drivetrain", tDrivetrain(t, get("drivetrain")!), ["drivetrain"]);
  const color = get("color") as ColorFamily | null;
  if (color) add("color", p.colors[color] ?? color, ["color"]);
  if (get("doors")) add("doors", c.doors.replace("{n}", get("doors")!), ["doors"]);
  if (get("seats")) add("seats", c.seats.replace("{n}", get("seats")!), ["seats"]);
  if (get("sellerType")) add("sellerType", tSellerType(t, get("sellerType")!), ["sellerType"]);
  if (get("listedWithinDays"))
    add("listed", c.listed.replace("{n}", get("listedWithinDays")!), ["listedWithinDays"]);

  for (const feature of params.getAll("feature").filter(Boolean)) {
    add(`feature:${feature}`, feature, ["feature"], feature);
  }
  if (get("certified") === "1") add("certified", c.certified, ["certified"]);
  if (get("excludeDamaged") === "0") add("damaged", c.damaged, ["excludeDamaged"]);
  if (get("sporty") === "1") add("sporty", c.sporty, ["sporty"]);
  if (get("reliable") === "1") add("reliable", c.reliable, ["reliable"]);
  if (get("offer") === "1") add("offer", c.offer, ["offer"]);
  if (get("q")) add("q", c.quoted.replace("{q}", get("q")!), ["q"]);
  if (get("intent")) add("intent", c.quoted.replace("{q}", get("intent")!), ["intent"]);

  return out;
}

/** Réinitialisation : on garde la rubrique (achat, location…) et le tri */
export function resetParams(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams();
  const category = params.get("category");
  next.set("category", !category || category === "neuf" || category === "usage" ? "buy" : category);
  const sort = params.get("sort");
  if (sort) next.set("sort", sort);
  return next;
}

/** Titre de la recherche : marque/modèle, sinon carrosserie, sinon générique */
export function searchTitle(params: URLSearchParams, t: Dictionary): string {
  const name = [params.get("make"), params.get("model")].filter(Boolean).join(" ");
  const body = params.get("bodyType");
  if (name) return t.results.titleNamed.replace("{name}", name);
  if (body) return t.results.titleNamed.replace("{name}", tBodyType(t, body));
  return t.results.titleAll;
}

export function countLabel(n: number, t: Dictionary, fmt: Fmt) {
  return (n === 1 ? t.results.countOne : t.results.countOther).replace("{n}", fmt.number.format(n));
}

/** URLSearchParams → objet attendu par parseFilters (clés répétées en tableau) */
export function toRecord(params: URLSearchParams) {
  const raw: Record<string, string | string[] | undefined> = {};
  params.forEach((value, key) => {
    const existing = raw[key];
    if (existing == null) raw[key] = value;
    else if (Array.isArray(existing)) existing.push(value);
    else raw[key] = [existing, value];
  });
  return raw;
}
