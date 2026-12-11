"use client";

import {
  useCallback,
  useEffect,
  useId,
  useState,
  type ReactNode,
} from "react";
import Form from "next/form";
import Link from "next/link";
import { IconPin } from "@/components/icons";
import { formatPostalInput, RADIUS_OPTIONS_KM } from "@/data/geo";
import { tBodyType, tFuel, tTransmission } from "@/i18n/format";
import { useT } from "@/i18n/LanguageProvider";
import { useGeolocatePostal } from "@/lib/useGeolocatePostal";
import type { CarFilters, SiteCaseId } from "@/types";
import {
  ApplyButton,
  bodyTypes,
  ChoiceList,
  conditionOptions,
  EXTRA_KEYS,
  fuels,
  initialFlags,
  initialValues,
  km,
  MakeModelVersionFields,
  mileageOptions,
  money,
  powerOptions,
  priceOptions,
  RangePair,
  toSearchParams,
  transmissions,
  yearOptions,
  type Setter,
  type Values,
} from "./filterFields";

function rangeSummary(
  min: string,
  max: string,
  format: (n: number) => string,
  any: string,
): string {
  if (!min && !max) return any;
  if (min && max) return `${format(Number(min))} – ${format(Number(max))}`;
  return min ? `≥ ${format(Number(min))}` : `≤ ${format(Number(max))}`;
}

/* ------------------------------------------------------------------ */
/* Briques d'interface                                                 */
/* ------------------------------------------------------------------ */

/** Bloc séparé par un filet. */
function Group({ children }: { children: ReactNode }) {
  return <div className="space-y-3 border-t border-line py-4">{children}</div>;
}

/**
 * Ligne résumé « Libellé / valeur … changer ».
 * Sans `onOpen`, « changer » déplie l'éditeur sous la ligne ; il reste dans
 * le DOM quand il est replié pour que ses champs soient soumis.
 */
function SummaryRow({
  label,
  summary,
  changeLabel,
  onOpen,
  children,
}: {
  label: string;
  summary: string;
  changeLabel: string;
  /** Si défini, « changer » ouvre une fenêtre au lieu de déplier la ligne */
  onOpen?: () => void;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <p className="text-sm font-bold text-ink">{label}</p>
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-sm text-ink-soft" title={summary}>
          {summary}
        </p>
        <button
          type="button"
          onClick={onOpen ?? (() => setOpen((v) => !v))}
          aria-haspopup={onOpen ? "dialog" : undefined}
          aria-expanded={onOpen ? undefined : open}
          aria-controls={onOpen ? undefined : id}
          className="shrink-0 text-sm font-semibold text-blue underline underline-offset-2 transition hover:text-blue-deep"
        >
          {changeLabel}
        </button>
      </div>
      {!onOpen && (
        <div id={id} className={open ? "mt-2.5 space-y-2" : "hidden"}>
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Fenêtre modale. Reste dans le DOM (masquée) quand elle est fermée,
 * pour que ses champs soient soumis avec le formulaire parent.
 */
function Modal({
  open,
  onClose,
  title,
  closeLabel,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div
      className={
        open
          ? "fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
          : "hidden"
      }
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={closeLabel}
        onClick={onClose}
        className="absolute inset-0 bg-blue-navy/40 backdrop-blur-sm"
      />
      <div className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-lg sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <p className="font-display text-lg font-semibold text-blue-navy">
            {title}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-full p-1.5 text-muted transition hover:bg-paper-deep hover:text-ink"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden
              className="h-5 w-5 fill-none stroke-current stroke-2"
            >
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {children}
        <div className="flex gap-2 border-t border-line px-5 py-4">
          {footer}
        </div>
      </div>
    </div>
  );
}

function RangeRow(props: Parameters<typeof RangePair>[0]) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-bold text-ink">{props.label}</p>
      <RangePair {...props} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Panneau                                                             */
/* ------------------------------------------------------------------ */

export function FiltersPanel({ filters }: { filters: CarFilters }) {
  const t = useT();
  const p = t.search.panel;

  const [values, setValues] = useState<Values>(() => initialValues(filters));
  const [makeOpen, setMakeOpen] = useState(false);
  const closeMake = useCallback(() => setMakeOpen(false), []);

  const set = useCallback<Setter>((name, value) => {
    setValues((prev) => ({ ...prev, [name]: value }));
  }, []);
  const setPostal = useCallback(
    (value: string) => set("postalCode", value),
    [set],
  );
  const geo = useGeolocatePostal(setPostal);

  const features = filters.features ?? [];
  const flags = initialFlags(filters);

  /** Lien vers « Tous les filtres », avec la sélection en cours du panneau */
  const allFiltersHref = `/search/filters?${toSearchParams(
    values,
    features,
    flags,
    { intent: filters.intent, sort: filters.sort },
  ).toString()}`;

  const conditionLabel = (id: string) =>
    t.categories[id as SiteCaseId | "neuf" | "usage"] ?? id;

  const evOptions = [
    { value: "", label: p.any },
    { value: "electric", label: p.evElectric },
    { value: "hybrid", label: p.evHybrid },
    { value: "electrified", label: p.evElectrified },
  ];

  const makeSummary =
    [values.make, values.model, values.version].filter(Boolean).join(" ") ||
    p.any;
  const locationSummary = values.postalCode
    ? `${values.postalCode} · ${
        values.radiusKm === "0" ? t.search.nationwide : `${values.radiusKm} km`
      }`
    : p.any;

  const extraCount =
    EXTRA_KEYS.filter((k) => values[k]).length +
    features.length +
    [
      !flags.excludeDamaged,
      flags.certified,
      flags.sporty,
      flags.reliable,
      flags.offer,
    ].filter(Boolean).length;

  return (
    <Form action="/search" className="card-soft px-5 pt-5 pb-5">
      {filters.intent && (
        <input type="hidden" name="intent" value={filters.intent} />
      )}
      <input type="hidden" name="sort" value={filters.sort ?? "newest"} />

      {/* Filtres réglés sur la page « Tous les filtres » : conservés tels quels */}
      {EXTRA_KEYS.map(
        (k) =>
          values[k] && (
            <input key={k} type="hidden" name={k} value={values[k]} />
          ),
      )}
      {features.map((f) => (
        <input key={f} type="hidden" name="feature" value={f} />
      ))}
      <input
        type="hidden"
        name="excludeDamaged"
        value={flags.excludeDamaged ? "1" : "0"}
      />
      {(["certified", "sporty", "reliable", "offer"] as const).map(
        (k) => flags[k] && <input key={k} type="hidden" name={k} value="1" />,
      )}

      <Link
        href={allFiltersHref}
        className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-navy px-4 py-2.5 text-sm font-bold text-blue-navy transition hover:bg-blue-navy hover:text-white"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden
          className="h-4 w-4 fill-none stroke-current stroke-2"
        >
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
        {p.moreFilters}
        {extraCount > 0 && (
          <span className="rounded-full bg-blue px-1.5 text-[11px] leading-5 text-white">
            {extraCount}
          </span>
        )}
      </Link>

      <Group>
        <SummaryRow
          label={p.locationLabel}
          summary={locationSummary}
          changeLabel={p.change}
        >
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
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-navy transition hover:underline disabled:opacity-60"
          >
            <IconPin
              className={`h-3.5 w-3.5 ${geo.locating ? "animate-pulse" : ""}`}
            />
            {geo.locating ? t.search.locating : t.search.locateMe}
          </button>
          {geo.error && (
            <p className="text-xs text-red-500">{t.search.locateError}</p>
          )}
        </SummaryRow>
      </Group>

      <Group>
        <SummaryRow
          label={t.search.condition}
          summary={
            !values.category || values.category === "buy"
              ? t.search.allConditions
              : conditionLabel(values.category)
          }
          changeLabel={p.change}
        >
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
          {!conditionOptions.some((id) => id === values.category) && (
            <input type="hidden" name="category" value={values.category} />
          )}
        </SummaryRow>
      </Group>

      <Group>
        <SummaryRow
          label={p.makeModelVersion}
          summary={makeSummary}
          changeLabel={p.change}
          onOpen={() => setMakeOpen(true)}
        />
      </Group>

      <Group>
        <RangeRow
          label={p.price}
          nameMin="priceMin"
          nameMax="priceMax"
          values={values}
          set={set}
          options={priceOptions}
          format={money}
        />
      </Group>

      <Group>
        <RangeRow
          label={p.firstRegistration}
          nameMin="yearMin"
          nameMax="yearMax"
          values={values}
          set={set}
          options={yearOptions}
          format={String}
        />
        <RangeRow
          label={p.mileage}
          nameMin="mileageMin"
          nameMax="mileageMax"
          values={values}
          set={set}
          options={mileageOptions}
          format={km}
        />
      </Group>

      <Group>
        <SummaryRow
          label={p.vehicleType}
          summary={values.bodyType ? tBodyType(t, values.bodyType) : p.any}
          changeLabel={p.change}
        >
          <ChoiceList
            name="bodyType"
            value={values.bodyType}
            onChange={(v) => set("bodyType", v)}
            options={[
              { value: "", label: p.any },
              ...bodyTypes.map((b) => ({ value: b, label: tBodyType(t, b) })),
            ]}
          />
        </SummaryRow>
        <SummaryRow
          label={t.search.fuel}
          summary={values.fuel ? tFuel(t, values.fuel) : p.any}
          changeLabel={p.change}
        >
          <ChoiceList
            name="fuel"
            value={values.fuel}
            onChange={(v) => set("fuel", v)}
            options={[
              { value: "", label: p.any },
              ...fuels.map((f) => ({ value: f, label: tFuel(t, f) })),
            ]}
          />
        </SummaryRow>
        <SummaryRow
          label={p.power}
          summary={rangeSummary(
            values.powerMin,
            values.powerMax,
            (n) => `${n} ${t.listing.hp}`,
            p.any,
          )}
          changeLabel={p.change}
        >
          <RangePair
            label={p.power}
            nameMin="powerMin"
            nameMax="powerMax"
            values={values}
            set={set}
            options={powerOptions}
            format={(n) => `${n} ${t.listing.hp}`}
          />
        </SummaryRow>
        <SummaryRow
          label={p.ev}
          summary={evOptions.find((o) => o.value === values.ev)?.label ?? p.any}
          changeLabel={p.change}
        >
          <ChoiceList
            name="ev"
            value={values.ev}
            onChange={(v) => set("ev", v)}
            options={evOptions}
          />
        </SummaryRow>
        <SummaryRow
          label={t.search.transmission}
          summary={
            values.transmission ? tTransmission(t, values.transmission) : p.any
          }
          changeLabel={p.change}
        >
          <ChoiceList
            name="transmission"
            value={values.transmission}
            onChange={(v) => set("transmission", v)}
            options={[
              { value: "", label: p.any },
              ...transmissions.map((x) => ({
                value: x,
                label: tTransmission(t, x),
              })),
            ]}
          />
        </SummaryRow>
      </Group>

      <div className="flex gap-2 border-t border-line pt-4">
        <ApplyButton label={t.search.apply} />
        <Link href="/search" className="btn-secondary flex-1 px-3 text-sm">
          {t.search.reset}
        </Link>
      </div>

      {/* Marque, modèle, version : mini-fenêtre */}
      <Modal
        open={makeOpen}
        onClose={closeMake}
        title={p.makeModelVersion}
        closeLabel={p.close}
        footer={
          <>
            <ApplyButton label={p.showResults} />
            <button
              type="button"
              onClick={() => {
                set("make", "");
                set("model", "");
                set("version", "");
              }}
              className="btn-secondary flex-1 px-3 text-sm"
            >
              {p.clear}
            </button>
          </>
        }
      >
        <div className="p-5">
          <MakeModelVersionFields values={values} set={set} />
        </div>
      </Modal>
    </Form>
  );
}
