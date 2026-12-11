"use client";

import { Suspense, useCallback, useMemo, useState, type ReactNode } from "react";
import Form from "next/form";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconPin } from "@/components/icons";
import { getCommonFeatures } from "@/data/cars";
import { filterCars, parseFilters } from "@/data/filter";
import { formatPostalInput, RADIUS_OPTIONS_KM } from "@/data/geo";
import {
  tBodyType,
  tDrivetrain,
  tFuel,
  tSellerType,
  tTransmission,
} from "@/i18n/format";
import { useT } from "@/i18n/LanguageProvider";
import { useGeolocatePostal } from "@/lib/useGeolocatePostal";
import type { CarFilters, SiteCaseId } from "@/types";
import {
  ApplyButton,
  bodyTypes,
  ChoiceList,
  ColorPalette,
  conditionOptions,
  doorOptions,
  drivetrains,
  FEATURE_GROUP_ORDER,
  featureGroupOf,
  fuels,
  initialFlags,
  initialValues,
  km,
  listedOptions,
  MakeModelVersionFields,
  mileageOptions,
  money,
  powerOptions,
  priceOptions,
  RangePair,
  seatOptions,
  sellerTypes,
  toSearchParams,
  transmissions,
  yearOptions,
  type Flags,
  type Setter,
  type Values,
} from "./filterFields";

function searchParamsToRecord(params: URLSearchParams) {
  const raw: Record<string, string | string[] | undefined> = {};
  params.forEach((value, key) => {
    const existing = raw[key];
    if (existing == null) raw[key] = value;
    else if (Array.isArray(existing)) existing.push(value);
    else raw[key] = [existing, value];
  });
  return raw;
}

/* ------------------------------------------------------------------ */
/* Mise en page                                                        */
/* ------------------------------------------------------------------ */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card-soft p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-blue-navy">
        {title}
      </h2>
      <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({
  label,
  wide,
  children,
}: {
  label: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "md:col-span-2" : undefined}>
      <p className="mb-2 text-sm font-bold text-ink">{label}</p>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Équipements (cases à cocher)                                        */
/* ------------------------------------------------------------------ */

function FeatureChecklist({
  selected,
  onToggle,
}: {
  selected: string[];
  onToggle: (feature: string) => void;
}) {
  const p = useT().search.panel;
  const [query, setQuery] = useState("");
  const all = useMemo(() => getCommonFeatures(), []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, string[]>();
    for (const feature of all) {
      if (q && !feature.toLowerCase().includes(q)) continue;
      const group = featureGroupOf(feature);
      map.set(group, [...(map.get(group) ?? []), feature]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.localeCompare(b, "fr"));
    }
    return FEATURE_GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({
      id: g,
      items: map.get(g)!,
    }));
  }, [all, query]);

  const selectedSet = new Set(selected);

  return (
    <div className="md:col-span-2">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={p.searchFeatures}
          aria-label={p.searchFeatures}
          className="field sm:max-w-sm"
        />
        {selected.length > 0 && (
          <p className="text-sm font-semibold text-blue-navy">
            {selected.length} {p.selected}
          </p>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{p.noFeatureMatch}</p>
      ) : (
        <div className="mt-5 space-y-6">
          {groups.map(({ id, items }) => (
            <fieldset key={id}>
              <legend className="mb-2.5 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
                {p[id]}
              </legend>
              <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((feature) => (
                  <label
                    key={feature}
                    className="flex cursor-pointer items-start gap-2.5 text-sm text-ink-soft hover:text-ink"
                  >
                    <input
                      type="checkbox"
                      checked={selectedSet.has(feature)}
                      onChange={() => onToggle(feature)}
                      className="mt-0.5"
                    />
                    {feature}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      )}

      {/* Les cases filtrées par la recherche restent soumises */}
      {selected.map((f) => (
        <input key={f} type="hidden" name="feature" value={f} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Formulaire                                                          */
/* ------------------------------------------------------------------ */

function AllFiltersInner({ filters }: { filters: CarFilters }) {
  const t = useT();
  const p = t.search.panel;

  const [values, setValues] = useState<Values>(() => initialValues(filters));
  const [features, setFeatures] = useState<string[]>(
    () => filters.features ?? [],
  );
  const [flags, setFlags] = useState<Flags>(() => initialFlags(filters));

  const set = useCallback<Setter>((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  }, []);
  const setPostal = useCallback(
    (value: string) => set("postalCode", value),
    [set],
  );
  const geo = useGeolocatePostal(setPostal);

  const toggleFeature = useCallback((feature: string) => {
    setFeatures((prev) =>
      prev.includes(feature)
        ? prev.filter((f) => f !== feature)
        : [...prev, feature],
    );
  }, []);

  const params = toSearchParams(values, features, flags, {
    intent: filters.intent,
    sort: filters.sort,
  });
  const query = params.toString();

  /** Nombre d'annonces correspondant à la sélection en cours */
  const count = useMemo(
    () =>
      filterCars(parseFilters(searchParamsToRecord(new URLSearchParams(query))))
        .length,
    [query],
  );

  const conditionLabel = (id: string) =>
    t.categories[id as SiteCaseId | "neuf" | "usage"] ?? id;

  const any = { value: "", label: p.any };

  return (
    <Form action="/search" className="mt-8 space-y-6 pb-28">
      {filters.intent && (
        <input type="hidden" name="intent" value={filters.intent} />
      )}
      <input type="hidden" name="sort" value={filters.sort ?? "newest"} />
      {!conditionOptions.some((id) => id === values.category) &&
        values.category && (
          <input type="hidden" name="category" value={values.category} />
        )}

      <Section title={p.locationLabel}>
        <Field label={t.search.postalCode}>
          <div className="grid grid-cols-[1.3fr_1fr] gap-2">
            <input
              name="postalCode"
              aria-label={t.search.postalCode}
              value={values.postalCode}
              onChange={(e) =>
                set("postalCode", formatPostalInput(e.target.value))
              }
              placeholder={t.search.postalPlaceholder}
              className="field uppercase"
              maxLength={7}
              autoComplete="postal-code"
            />
            <select
              name="radiusKm"
              aria-label={t.search.radius}
              value={values.radiusKm}
              onChange={(e) => set("radiusKm", e.target.value)}
              className="field"
            >
              {RADIUS_OPTIONS_KM.map((r) => (
                <option key={r} value={r}>
                  {r === 0 ? t.search.nationwide : `${r} km`}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={geo.locate}
            disabled={geo.locating}
            className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-navy transition hover:underline disabled:opacity-60"
          >
            <IconPin
              className={`h-3.5 w-3.5 ${geo.locating ? "animate-pulse" : ""}`}
            />
            {geo.locating ? t.search.locating : t.search.locateMe}
          </button>
          {geo.error && (
            <p className="mt-1 text-xs text-red-500">{t.search.locateError}</p>
          )}
        </Field>
      </Section>

      <Section title={p.basics}>
        <Field label={t.search.condition} wide>
          <ChoiceList
            name="category"
            value={values.category}
            onChange={(v) => set("category", v)}
            deselectValue="buy"
            options={conditionOptions.map((id) => ({
              value: id,
              label: conditionLabel(id),
            }))}
          />
        </Field>
        <div className="md:col-span-2">
          <MakeModelVersionFields values={values} set={set} layout="row" />
        </div>
        <Field label={p.price}>
          <RangePair
            label={p.price}
            nameMin="priceMin"
            nameMax="priceMax"
            values={values}
            set={set}
            options={priceOptions}
            format={money}
          />
        </Field>
        <Field label={p.firstRegistration}>
          <RangePair
            label={p.firstRegistration}
            nameMin="yearMin"
            nameMax="yearMax"
            values={values}
            set={set}
            options={yearOptions}
            format={String}
          />
        </Field>
        <Field label={p.mileage}>
          <RangePair
            label={p.mileage}
            nameMin="mileageMin"
            nameMax="mileageMax"
            values={values}
            set={set}
            options={mileageOptions}
            format={km}
          />
        </Field>
        <Field label={p.power}>
          <RangePair
            label={p.power}
            nameMin="powerMin"
            nameMax="powerMax"
            values={values}
            set={set}
            options={powerOptions}
            format={(n) => `${n} ${t.listing.hp}`}
          />
        </Field>
        <Field label={p.vehicleType} wide>
          <ChoiceList
            name="bodyType"
            value={values.bodyType}
            onChange={(v) => set("bodyType", v)}
            options={[
              any,
              ...bodyTypes.map((b) => ({ value: b, label: tBodyType(t, b) })),
            ]}
          />
        </Field>
        <Field label={t.search.fuel}>
          <ChoiceList
            name="fuel"
            value={values.fuel}
            onChange={(v) => set("fuel", v)}
            options={[
              any,
              ...fuels.map((f) => ({ value: f, label: tFuel(t, f) })),
            ]}
          />
        </Field>
        <Field label={p.ev}>
          <ChoiceList
            name="ev"
            value={values.ev}
            onChange={(v) => set("ev", v)}
            options={[
              any,
              { value: "electric", label: p.evElectric },
              { value: "hybrid", label: p.evHybrid },
              { value: "electrified", label: p.evElectrified },
            ]}
          />
        </Field>
        <Field label={t.search.transmission}>
          <ChoiceList
            name="transmission"
            value={values.transmission}
            onChange={(v) => set("transmission", v)}
            options={[
              any,
              ...transmissions.map((x) => ({
                value: x,
                label: tTransmission(t, x),
              })),
            ]}
          />
        </Field>
        <Field label={t.search.drivetrain}>
          <ChoiceList
            name="drivetrain"
            value={values.drivetrain}
            onChange={(v) => set("drivetrain", v)}
            options={[
              any,
              ...drivetrains.map((d) => ({
                value: d,
                label: tDrivetrain(t, d),
              })),
            ]}
          />
        </Field>
      </Section>

      <Section title={p.exterior}>
        <Field label={t.search.color} wide>
          <ColorPalette
            value={values.color}
            onChange={(v) => set("color", v)}
          />
        </Field>
        <Field label={t.search.doors}>
          <ChoiceList
            name="doors"
            value={values.doors}
            onChange={(v) => set("doors", v)}
            options={[
              any,
              ...doorOptions.map((n) => ({
                value: String(n),
                label: String(n),
              })),
            ]}
          />
        </Field>
        <Field label={t.search.seats}>
          <ChoiceList
            name="seats"
            value={values.seats}
            onChange={(v) => set("seats", v)}
            options={[
              any,
              ...seatOptions.map((n) => ({
                value: String(n),
                label: String(n),
              })),
            ]}
          />
        </Field>
      </Section>

      <Section title={p.equipment}>
        <FeatureChecklist selected={features} onToggle={toggleFeature} />
      </Section>

      <Section title={p.offerSection}>
        <Field label={t.search.seller}>
          <ChoiceList
            name="sellerType"
            value={values.sellerType}
            onChange={(v) => set("sellerType", v)}
            options={[
              any,
              ...sellerTypes.map((s) => ({
                value: s,
                label: tSellerType(t, s),
              })),
            ]}
          />
        </Field>
        <Field label={t.search.listedWithin}>
          <ChoiceList
            name="listedWithinDays"
            value={values.listedWithinDays}
            onChange={(v) => set("listedWithinDays", v)}
            options={[{ value: "", label: t.search.listedAny }, ...listedOptions]}
          />
        </Field>
        <Field label={t.search.keywords} wide>
          <input
            name="q"
            value={values.q}
            onChange={(e) => set("q", e.target.value)}
            placeholder={t.search.keywordsPlaceholder}
            className="field"
          />
        </Field>
        <Field label={p.options} wide>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <input
              type="hidden"
              name="excludeDamaged"
              value={flags.excludeDamaged ? "1" : "0"}
            />
            {(
              [
                ["excludeDamaged", t.search.excludeDamagedFull],
                ["certified", t.search.certified],
                ["sporty", t.search.sporty],
                ["reliable", t.search.reliableFull],
                ["offer", t.search.offersOnly],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft"
              >
                <input
                  type="checkbox"
                  name={key === "excludeDamaged" ? undefined : key}
                  value="1"
                  checked={flags[key]}
                  onChange={(e) =>
                    setFlags((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                />
                {label}
              </label>
            ))}
          </div>
        </Field>
      </Section>

      {/* Barre d'action collante */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/90 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-3 sm:px-6">
          <Link
            href="/search/filters"
            className="btn-secondary px-4 text-sm"
          >
            {t.search.reset}
          </Link>
          <ApplyButton
            label={`${p.show} ${count.toLocaleString("fr-CA")} ${p.listings}`}
            className="btn-primary flex-1 text-sm"
          />
        </div>
      </div>
    </Form>
  );
}

function AllFiltersFromUrl() {
  const searchParams = useSearchParams();
  const filters = useMemo(
    () => parseFilters(searchParamsToRecord(searchParams)),
    [searchParams],
  );
  return <AllFiltersInner key={searchParams.toString()} filters={filters} />;
}

export function AllFiltersForm() {
  return (
    <Suspense
      fallback={
        <div className="mt-8 h-[40rem] animate-pulse rounded-[1.25rem] border border-line bg-white/60" />
      }
    >
      <AllFiltersFromUrl />
    </Suspense>
  );
}

/** En-tête de la page, avec lien de retour qui garde les filtres actuels. */
export function AllFiltersHeader() {
  return (
    <Suspense fallback={null}>
      <AllFiltersHeaderInner />
    </Suspense>
  );
}

function AllFiltersHeaderInner() {
  const t = useT();
  const p = t.search.panel;
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  return (
    <div className="animate-rise">
      <Link
        href={`/search${query ? `?${query}` : ""}`}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-navy hover:underline"
      >
        <span aria-hidden>←</span>
        {p.back}
      </Link>
      <h1 className="mt-3 title-page">{p.allFilters}</h1>
      <p className="mt-2 text-base text-muted">{p.allFiltersSubtitle}</p>
    </div>
  );
}
