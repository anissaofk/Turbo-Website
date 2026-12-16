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
  const r = t.search.refine;
  /** Une étiquette par valeur d'un paramètre répété */
  const each = (key: string, label: (v: string) => string) => {
    const values = [...new Set(params.getAll(key).filter(Boolean))];
    for (const v of values) add(`${key}:${v}`, label(v), [key], v);
  };
  const pick = (map: Record<string, string>, v: string) => map[v] ?? v;

  const makes = [...new Set(params.getAll("make").filter(Boolean))];
  for (const make of makes) {
    // Retirer une marque retire aussi ses modèles et versions
    const next = without(params, ["make"], make);
    if (next.getAll("make").length === 0) {
      next.delete("model");
      next.delete("version");
    }
    out.push({ id: `make:${make}`, label: make, params: next });
  }
  for (const model of [...new Set(params.getAll("model").filter(Boolean))]) {
    const next = without(params, ["model"], model);
    if (next.getAll("model").length === 0) next.delete("version");
    out.push({ id: `model:${model}`, label: model, params: next });
  }
  each("version", (v) => v);
  const origin = get("origin") as MakeOrigin | null;
  if (origin && c.origins[origin]) add("origin", c.origins[origin], ["origin"]);

  const radiusLabel = (radius: string | null) =>
    radius === "0" ? r.noLimit : `${fmt.number.format(Number(radius ?? 100))} km`;
  if (get("postalCode")) {
    add(
      "location",
      r.placeRadius.replace("{place}", get("postalCode")!).replace("{r}", radiusLabel(get("radiusKm"))),
      ["postalCode", "radiusKm"],
    );
  } else if (get("location")) {
    const radius = get("radiusKm");
    add(
      "city",
      radius ? r.placeRadius.replace("{place}", get("location")!).replace("{r}", radiusLabel(radius)) : get("location")!,
      ["location", "radiusKm"],
    );
  }
  const province = get("province")?.toUpperCase();
  if (province) {
    const names = t.money.fin.provinces as Record<string, string>;
    add("province", r.provinceChip.replace("{p}", names[province] ?? province), ["province"]);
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

  if (get("displacementMin") || get("displacementMax"))
    add(
      "displacement",
      r.displacementChip.replace(
        "{r}",
        range(get("displacementMin"), get("displacementMax"), (n) => `${fmt.number.format(n)} L`),
      ),
      ["displacementMin", "displacementMax"],
    );

  each("bodyType", (v) => (r.bodies as Record<string, string>)[v] ?? tBodyType(t, v));
  each("fuel", (v) => (r.fuels as Record<string, string>)[v] ?? tFuel(t, v));
  const ev = get("ev");
  if (ev === "electric" || ev === "hybrid" || ev === "electrified") {
    const label = { electric: p.evElectric, hybrid: p.evHybrid, electrified: p.evElectrified }[ev];
    add("ev", label, ["ev"]);
  }
  each("transmission", (v) => pick(r.transmissions, v) ?? tTransmission(t, v));
  each("drivetrain", (v) => (r.drivetrains as Record<string, string>)[v] ?? tDrivetrain(t, v));
  each("engine", (v) => pick(r.engines, v));
  each("cyl", (v) => r.cylindersChip.replace("{n}", v));
  each("color", (v) => p.colors[v as ColorFamily] ?? v);
  each("interior", (v) => r.interiorChip.replace("{c}", p.colors[v as ColorFamily] ?? v));
  each("doors", (v) => c.doors.replace("{n}", v));
  each("seats", (v) => c.seats.replace("{n}", v));
  each("sellerType", (v) => pick(r.sellers, v) ?? tSellerType(t, v));
  each("dealer", (v) => v);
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
  // Une marque : « Toyota RAV4 » ; plusieurs : « Toyota, Honda »
  const makes = [...new Set(params.getAll("make").filter(Boolean))];
  const models = [...new Set(params.getAll("model").filter(Boolean))];
  const name =
    makes.length > 1
      ? makes.length <= 3
        ? makes.join(", ")
        : ""
      : [makes[0], models.length === 1 ? models[0] : null].filter(Boolean).join(" ");
  const bodies = [...new Set(params.getAll("bodyType").filter(Boolean))];
  const body = bodies.length === 1 ? bodies[0] : null;
  const dealers = params.getAll("dealer").filter(Boolean);
  if (dealers.length === 1 && !name) return t.results.titleDealer.replace("{name}", dealers[0]);
  if (name) return t.results.titleNamed.replace("{name}", name);
  if (body)
    return t.results.titleNamed.replace(
      "{name}",
      (t.search.refine.bodies as Record<string, string>)[body] ?? tBodyType(t, body),
    );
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
