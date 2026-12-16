"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import type { Car } from "@/types";
import { formatters } from "../activeFilters";
import {
  colorSwatches,
  FEATURE_GROUP_ORDER,
  featureGroupOf,
  MakeModelVersionFields,
  type FeatureGroupId,
} from "../filterFields";
import { facetCounts, featureCounts, getInventory } from "./facets";
import { LocationField } from "./LocationField";
import { MakeModelDialog } from "./MakeModelDialog";
import {
  Pills,
  RangeInputs,
  Segmented,
  Switch,
  inputClass,
  type Choice,
} from "./RefineControls";
import { setParam, toggleParam, type RefineUpdate } from "./useRefineState";

const BODY_TYPES = ["Berline", "VUS", "Coupé", "Cabriolet", "Pick-up", "Familiale", "Compacte", "Minifourgonnette"];
const FUELS = ["Essence", "Diesel", "Hybride", "Hybride rechargeable", "Électrique", "Autre"];
const TRANSMISSIONS = ["Automatique", "Manuelle"];
const DRIVETRAINS = ["Traction avant", "Propulsion", "Intégral", "4x4"];
const ENGINES = ["inline", "V"];
const LISTED = ["1", "7", "14", "30"];

/** Paramètres réglés seulement sur la page « Tous les filtres » */
export const MORE_KEYS = [
  "engine", "displacementMin", "displacementMax", "cyl", "color", "interior", "doors", "seats",
  "feature", "sellerType", "q", "listedWithinDays",
];

export function moreFiltersCount(params: URLSearchParams) {
  return (
    MORE_KEYS.reduce((sum, k) => sum + params.getAll(k).filter(Boolean).length, 0) +
    (params.get("excludeDamaged") === "0" ? 1 : 0)
  );
}

/**
 * Tous les blocs de filtres, partagés entre la barre latérale et la page
 * « Tous les filtres ». Chaque bloc lit et modifie la même adresse.
 */
export function useRefineBlocks({
  params,
  draft,
  update,
  results,
}: {
  params: URLSearchParams;
  draft: string;
  update: RefineUpdate;
  results: Car[];
}) {
  const t = useT();
  const r = t.search.refine;
  const p = t.search.panel;
  const { locale } = useLanguage();
  const fmt = useMemo(() => formatters(locale), [locale]);
  const decimal = useMemo(
    () => new Intl.NumberFormat(locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA", { maximumFractionDigits: 1 }),
    [locale],
  );
  const inv = getInventory();

  /* Compteurs réels, recalculés quand la recherche change */
  const counts = useMemo(() => {
    const of = (f: Parameters<typeof facetCounts>[1]) => facetCounts(params, f);
    return {
      body: of("body"), fuel: of("fuel"), transmission: of("transmission"), drivetrain: of("drivetrain"),
      engine: of("engine"), cylinders: of("cylinders"), color: of("color"), interior: of("interior"),
      doors: of("doors"), seats: of("seats"), seller: of("seller"),
    };
    // `draft` résume `params`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);
  const featureMap = useMemo(() => featureCounts(results), [results]);

  const all = (key: string) => params.getAll(key);
  const has = (...keys: string[]) => keys.filter((k) => params.get(k)).length;
  const n = (map: Map<string, number>, v: string) => map.get(v) ?? 0;
  const toggle = (key: string) => (v: string) => update((q) => toggleParam(q, key, v));
  const choices = (values: string[], map: Map<string, number>, label: (v: string) => string): Choice[] =>
    values.map((v) => ({ value: v, label: label(v), count: n(map, v) }));
  const pills = (key: string, label: string, options: Choice[]) => (
    <Pills label={label} unavailable={r.unavailable} options={options} selected={all(key)} onToggle={toggle(key)} />
  );
  const commitRange = (minKey: string, maxKey: string) => (min: string, max: string) =>
    update((q) => {
      setParam(q, minKey, min);
      setParam(q, maxKey, max);
    }, 600);
  const range = (minKey: string, maxKey: string, labels: [string, string], suffix: string, isDecimal = false) => (
    <RangeInputs
      min={params.get(minKey) ?? ""}
      max={params.get(maxKey) ?? ""}
      onCommit={commitRange(minKey, maxKey)}
      labels={{ min: labels[0], max: labels[1], placeholderMin: r.min, placeholderMax: r.max }}
      format={isDecimal ? decimal : fmt.number}
      suffix={suffix}
      error={r.rangeError}
      decimal={isDecimal}
    />
  );

  /* État */
  const category = params.get("category");
  const showCondition = !category || category === "buy" || category === "neuf" || category === "usage";
  const condition = category === "neuf" || category === "usage" ? category : "buy";

  /* Marque, modèle, version : les menus liés d'origine, un choix chacun */
  const mmv = { make: params.get("make") ?? "", model: params.get("model") ?? "", version: params.get("version") ?? "" };
  const applyMmv = (v: Record<string, string>) =>
    update((q) => {
      setParam(q, "make", v.make);
      setParam(q, "model", v.model);
      setParam(q, "version", v.version);
    });

  /* Années : de l'année prochaine (millésimes) aux véhicules de collection */
  const nextYear = new Date().getFullYear() + 1;
  const years = Array.from({ length: nextYear - 1900 + 1 }, (_, i) => nextYear - i);
  const yearMin = params.get("yearMin") ?? "";
  const yearMax = params.get("yearMax") ?? "";

  const features = all("feature");

  const blocks = {
    location: <LocationField params={params} update={update} />,
    condition: showCondition ? (
      <Segmented
        label={r.condition}
        value={condition}
        onChange={(v) => update((q) => q.set("category", v))}
        options={[
          { value: "buy", label: r.all },
          { value: "neuf", label: r.new },
          { value: "usage", label: r.used },
        ]}
      />
    ) : null,
    budget: range("priceMin", "priceMax", [r.priceMin, r.priceMax], "$"),
    makeDialog: <MakeModelDialog values={mmv} onApply={applyMmv} />,
    makeInline: (
      <MakeModelVersionFields
        values={mmv}
        layout="row"
        set={(name, value) =>
          update((q) => {
            setParam(q, name, value);
            // Changer la marque efface modèle et version, changer le modèle efface la version
            if (name === "make") ["model", "version"].forEach((k) => q.delete(k));
            if (name === "model") q.delete("version");
          })
        }
      />
    ),
    year: (
      <div className="grid grid-cols-2 gap-2">
        {([
          ["yearMin", yearMin, r.yearMin, r.min],
          ["yearMax", yearMax, r.yearMax, r.max],
        ] as const).map(([key, value, label, placeholder]) => (
          <select
            key={key}
            aria-label={label}
            value={value}
            onChange={(e) => update((q) => setParam(q, key, e.target.value))}
            className={cn(inputClass, "tabular cursor-pointer", !value && "text-slate-500")}
          >
            <option value="">{placeholder}</option>
            {years.map((y) => (
              <option
                key={y}
                value={y}
                // Pas d'intervalle incohérent : le minimum ne dépasse jamais le maximum
                disabled={key === "yearMin" ? !!yearMax && y > Number(yearMax) : !!yearMin && y < Number(yearMin)}
              >
                {y}
              </option>
            ))}
          </select>
        ))}
      </div>
    ),
    mileage: range("mileageMin", "mileageMax", [r.mileageMin, r.mileageMax], "km"),
    body: pills("bodyType", r.bodyType, choices(BODY_TYPES, counts.body, (v) => (r.bodies as Record<string, string>)[v])),
    fuel: pills("fuel", r.fuel, choices(FUELS, counts.fuel, (v) => (r.fuels as Record<string, string>)[v])),
    transmission: pills("transmission", r.transmission, choices(TRANSMISSIONS, counts.transmission, (v) => (r.transmissions as Record<string, string>)[v])),
    drivetrain: pills("drivetrain", r.drivetrain, choices(DRIVETRAINS, counts.drivetrain, (v) => (r.drivetrains as Record<string, string>)[v])),
    certified: (
      <Switch
        label={r.certifiedOnly}
        checked={params.get("certified") === "1"}
        onChange={(on) => update((q) => setParam(q, "certified", on ? "1" : null))}
      />
    ),
    engine: pills("engine", r.engine, choices(ENGINES, counts.engine, (v) => (r.engines as Record<string, string>)[v])),
    displacement: range("displacementMin", "displacementMax", [r.displacementMin, r.displacementMax], "L", true),
    cylinders: pills("cyl", r.cylinders, choices(inv.cylinders, counts.cylinders, (v) => r.cylShort.replace("{n}", v))),
    exterior: (
      <Swatches values={inv.colors} counts={counts.color} selected={all("color")} onToggle={toggle("color")} label={r.exterior} unavailable={r.unavailable} names={p.colors} />
    ),
    interior: (
      <Swatches values={inv.interiors} counts={counts.interior} selected={all("interior")} onToggle={toggle("interior")} label={r.interior} unavailable={r.unavailable} names={p.colors} />
    ),
    doors: pills("doors", r.doors, choices(inv.doors, counts.doors, (v) => t.results.chips.doors.replace("{n}", v))),
    seats: pills("seats", r.seats, choices(inv.seats, counts.seats, (v) => t.results.chips.seats.replace("{n}", v))),
    published: <p className="text-[11.5px] leading-snug text-muted">{r.published}</p>,
    equipment: (
      <FeatureChecklist
        features={inv.features}
        counts={featureMap}
        selected={features}
        onToggle={toggle("feature")}
        onClear={() => update((q) => q.delete("feature"))}
      />
    ),
    seller: pills(
      "sellerType",
      r.seller,
      choices([...new Set(["Particulier", "Concessionnaire", ...inv.sellers])], counts.seller, (v) => (r.sellers as Record<string, string>)[v] ?? v),
    ),
    accident: (
      <Switch
        label={r.includeDamaged}
        checked={params.get("excludeDamaged") === "0"}
        onChange={(on) => update((q) => setParam(q, "excludeDamaged", on ? "0" : null))}
      />
    ),
    keyword: (
      <KeywordInput
        value={params.get("q") ?? ""}
        label={r.keyword}
        placeholder={r.keywordPlaceholder}
        onCommit={(v) => update((q) => setParam(q, "q", v.trim()), 600)}
      />
    ),
    listed: (
      <Pills
        label={r.listed}
        unavailable={r.unavailable}
        options={LISTED.map((d) => ({ value: d, label: d === "1" ? r.listed24 : r.listedDays.replace("{n}", d) }))}
        selected={all("listedWithinDays")}
        onToggle={(d) => update((q) => setParam(q, "listedWithinDays", q.get("listedWithinDays") === d ? null : d))}
      />
    ),
  };

  /** Nombre de critères actifs par bloc (pastille des sections) */
  const active = {
    location: has("postalCode", "location", "province"),
    condition: condition === "buy" ? 0 : 1,
    budget: has("priceMin", "priceMax"),
    make: has("make", "model", "version"),
    year: has("yearMin", "yearMax"),
    mileage: has("mileageMin", "mileageMax"),
    body: all("bodyType").length,
    fuel: all("fuel").length,
    essentials: all("transmission").length + all("drivetrain").length + (params.get("certified") === "1" ? 1 : 0),
    more: moreFiltersCount(params),
  };

  return { blocks, active };
}

/* ------------------------------------------------------------------ */

export function Sub({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-semibold text-blue-navy">{title}</p>
      {children}
    </div>
  );
}

function KeywordInput({
  value,
  label,
  placeholder,
  onCommit,
}: {
  value: string;
  label: string;
  placeholder: string;
  onCommit: (v: string) => void;
}) {
  const [text, setText] = useState(value);
  return (
    <input
      type="search"
      aria-label={label}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onCommit(e.target.value);
      }}
      className={inputClass}
    />
  );
}

/** Couleurs à choix multiples : pastille et nom */
function Swatches({
  values,
  counts,
  selected,
  onToggle,
  label,
  unavailable,
  names,
}: {
  values: string[];
  counts: Map<string, number>;
  selected: string[];
  onToggle: (v: string) => void;
  label: string;
  unavailable: string;
  names: Record<string, string>;
}) {
  const order = colorSwatches.map((s) => s.value as string);
  const sorted = [...new Set([...values, ...selected])].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {sorted.map((v) => {
        const on = selected.includes(v);
        const c = counts.get(v) ?? 0;
        const empty = !on && c === 0;
        const swatch = colorSwatches.find((s) => s.value === v)?.swatch ?? "#e2e8f0";
        const name = names[v] ?? v;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            disabled={empty}
            aria-label={`${name} (${c})`}
            title={empty ? `${name} · ${unavailable}` : `${name} · ${c}`}
            onClick={() => onToggle(v)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border bg-white pr-2.5 pl-1 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue/40",
              on ? "border-blue text-blue-navy ring-1 ring-blue" : "border-line text-ink-soft hover:border-blue/50",
              empty && "cursor-not-allowed opacity-45 hover:border-line",
            )}
          >
            <span aria-hidden style={{ background: swatch }} className="h-6 w-6 rounded-full border border-black/10" />
            {name}
            <span className="tabular text-[11px] text-muted">{c}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Équipements : recherche, puis cases groupées avec le nombre d'annonces de chacun */
function FeatureChecklist({
  features,
  counts,
  selected,
  onToggle,
  onClear,
}: {
  features: string[];
  counts: Map<string, number>;
  selected: string[];
  onToggle: (v: string) => void;
  onClear: () => void;
}) {
  const t = useT();
  const r = t.search.refine;
  const p = t.search.panel;
  const [query, setQuery] = useState("");
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<FeatureGroupId, string[]>();
    for (const f of features) {
      if (!counts.has(f) && !selected.includes(f)) continue;
      if (q && !f.toLowerCase().includes(q)) continue;
      const g = featureGroupOf(f);
      map.set(g, [...(map.get(g) ?? []), f]);
    }
    for (const list of map.values()) list.sort((a, b) => a.localeCompare(b, "fr"));
    return FEATURE_GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({ id: g, items: map.get(g)! }));
  }, [features, counts, selected, query]);

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={r.equipmentSearch}
          aria-label={r.equipmentSearch}
          className={cn(inputClass, "sm:max-w-sm")}
        />
        {selected.length > 0 && (
          <button type="button" onClick={onClear} className="text-sm font-semibold text-blue hover:text-blue-deep">
            {r.clear} ({selected.length})
          </button>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{r.equipmentHint}</p>
      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{r.noMatch}</p>
      ) : (
        <div className="mt-4 space-y-5">
          {groups.map(({ id, items }) => (
            <fieldset key={id}>
              <legend className="mb-2 text-xs font-semibold tracking-[0.08em] text-muted uppercase">{p[id]}</legend>
              <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((f) => (
                  <label key={f} className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-soft hover:text-ink">
                    <input
                      type="checkbox"
                      checked={selected.includes(f)}
                      onChange={() => onToggle(f)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--blue)]"
                    />
                    <span className="min-w-0 flex-1">{f}</span>
                    <span className="tabular text-xs text-muted">{counts.get(f) ?? 0}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      )}
    </div>
  );
}
