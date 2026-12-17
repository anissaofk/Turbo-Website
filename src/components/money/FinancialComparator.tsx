"use client";

import { useId, useMemo, useState } from "react";
import { IconCheck, IconCompare, IconPlus, IconSearch, IconTrash } from "@/components/icons";
import { cars, getCarById } from "@/data";
import { useT } from "@/i18n/LanguageProvider";
import { DEFAULT_ASSUMPTIONS } from "@/lib/finance";
import { MAX_VEHICLES, SEGMENTS, compareVehicles, type Comparison, type Metric, type Segment } from "@/lib/transparency/compare";
import { listingPrefill, purchasable, type EnergyKind, type ListingPrefill } from "@/lib/transparency/listing";
import { HORIZONS, type Horizon, type OwnershipInput } from "@/lib/transparency/ownership";
import { PROVINCES, defaultTaxes, type Province, type SaleType } from "@/lib/transparency/taxes";
import { cn } from "@/lib/utils";
import { MobileSummary, TermField } from "./FinanceParts";
import { ListingBanner } from "./ListingPrefill";
import { SaveSimulation, ToolActions, ToolFromUrl, type ToolContext } from "./SaveSimulation";
import { mergeForm, oneOf, savedPart } from "@/lib/transparency/forms";
import { clampTerm } from "@/lib/transparency/financing";
import { INTEREST_COLOR, PRINCIPAL_COLOR } from "./FinanceCharts";
import { AmountField, Panel, Segmented, SelectField, ToolHeader, readAmount, useMoney } from "./MoneyUi";

/** Couleurs validées (daltonisme, séparation) ; contraste faible compensé par la légende et le tableau */
const SEGMENT_COLORS: Record<Segment, string> = {
  depreciation: PRINCIPAL_COLOR,
  interest: INTEREST_COLOR,
  energy: "#00b894",
  running: "#f2a600",
};

const SHARE: Record<EnergyKind, string> = { gas: "0", phev: "50", ev: "100" };

interface VehicleForm {
  key: number;
  listing: ListingPrefill | null;
  name: string;
  price: string;
  province: Province;
  saleType: SaleType;
  fees: string;
  energy: EnergyKind;
  electricShare: string;
  fuelL100: string;
  kwh100: string;
  insurance: string;
  maintenance: string;
  other: string;
  depRate: string;
}

interface SharedForm {
  km: string;
  fuelPrice: string;
  kwhPrice: string;
  financed: boolean;
  down: string;
  rate: string;
  term: number;
}

let nextKey = 0;
const emptyVehicle = (): VehicleForm => ({
  key: nextKey++,
  listing: null,
  name: "",
  price: "",
  province: "QC",
  saleType: "dealer",
  fees: "",
  energy: "gas",
  electricShare: SHARE.gas,
  fuelL100: "",
  kwh100: "",
  insurance: "",
  maintenance: "",
  other: "",
  depRate: "",
});

/** Ce que l'annonce publie ; le reste (consommation…) est laissé vide */
const fromListing = (p: ListingPrefill): Partial<VehicleForm> => ({
  listing: p,
  name: p.name,
  price: String(p.price),
  ...(p.province ? { province: p.province } : {}),
  saleType: p.saleType,
  energy: p.energy,
  electricShare: SHARE[p.energy],
  fuelL100: "",
  kwh100: "",
});

const initialVehicles = (listing: ListingPrefill | null): VehicleForm[] => [
  listing ? { ...emptyVehicle(), ...fromListing(listing) } : emptyVehicle(),
  emptyVehicle(),
];

const initialShared = (format: (n: number) => string): SharedForm => ({
  km: "",
  fuelPrice: "",
  kwhPrice: "",
  financed: true,
  down: "",
  rate: format(DEFAULT_ASSUMPTIONS.annualRate),
  term: DEFAULT_ASSUMPTIONS.termMonths,
});

function toInput(v: VehicleForm, s: SharedForm): OwnershipInput {
  const price = readAmount(v.price);
  return {
    price,
    fees: readAmount(v.fees),
    taxes: defaultTaxes(v.province, v.saleType, price),
    financed: s.financed,
    downPayment: readAmount(s.down),
    annualRate: readAmount(s.rate, "annualRate"),
    termMonths: s.term,
    kmPerYear: readAmount(s.km, "kmPerYear"),
    energy: {
      electricShare: readAmount(v.electricShare, "percent"),
      fuelL100: v.energy === "ev" ? 0 : readAmount(v.fuelL100),
      fuelPrice: v.energy === "ev" ? 0 : readAmount(s.fuelPrice),
      kwh100: v.energy === "gas" ? 0 : readAmount(v.kwh100),
      kwhPrice: v.energy === "gas" ? 0 : readAmount(s.kwhPrice),
    },
    yearly: {
      insurance: readAmount(v.insurance),
      maintenance: readAmount(v.maintenance),
      repairs: 0,
      tires: 0,
      registration: 0,
      parking: 0,
      other: readAmount(v.other),
    },
    depreciation: { mode: "rate", ratePerYear: readAmount(v.depRate, "percent") },
  };
}

export function ComparatorPage() {
  return <ToolFromUrl tool="compare" render={(ctx) => <FinancialComparator {...ctx} />} />;
}

/** Saisie enregistrée → véhicules et hypothèses (clés et valeurs vérifiées ; annonces relues dans le catalogue) */
function restoreVehicles(inputs: unknown): VehicleForm[] | null {
  const raw = savedPart(inputs, "vehicles");
  if (!Array.isArray(raw) || raw.length < 2) return null;
  return raw.slice(0, MAX_VEHICLES).map((v) => {
    const base = emptyVehicle();
    const { key, listing, ...defaults } = base;
    const merged = mergeForm(defaults, v);
    const id = savedPart(v, "listingId");
    const car = typeof id === "string" ? getCarById(id) : undefined;
    return { key, listing: car && purchasable(car) ? listingPrefill(car) : listing, ...merged };
  });
}

function restoreShared(inputs: unknown, format: (n: number) => string): SharedForm {
  const shared = mergeForm(initialShared(format), savedPart(inputs, "shared"));
  return { ...shared, term: clampTerm(shared.term) };
}

const vehiclesToSave = (vs: VehicleForm[]) =>
  vs.map((v) => {
    const rest: Partial<VehicleForm> = { ...v };
    delete rest.key;
    delete rest.listing;
    return { ...rest, listingId: v.listing?.id ?? null };
  });

export function FinancialComparator({ listing = null, saved = null }: Partial<ToolContext>) {
  const m = useT().money;
  const c = m.compare;
  const d = m.fin;
  const o = m.own;
  const money = useMoney();
  const [vehicles, setVehicles] = useState<VehicleForm[]>(() => (saved && restoreVehicles(saved.inputs)) || initialVehicles(listing));
  const [shared, setShared] = useState<SharedForm>(() => (saved ? restoreShared(saved.inputs, money.number) : initialShared(money.number)));
  const [horizon, setHorizon] = useState<Horizon>(() => oneOf(savedPart(saved?.inputs, "horizon"), HORIZONS, 5));
  const setS =
    <K extends keyof SharedForm>(key: K) =>
    (value: SharedForm[K]) =>
      setShared((f) => ({ ...f, [key]: value }));
  const update = (key: number, patch: Partial<VehicleForm>) =>
    setVehicles((vs) => vs.map((v) => (v.key === key ? { ...v, ...patch } : v)));

  const nameOf = (v: VehicleForm, i: number) => v.name.trim() || c.vehicle.replace("{n}", String(i + 1));
  const active = vehicles.map((v, i) => ({ v, i, name: nameOf(v, i) })).filter((x) => readAmount(x.v.price) > 0);
  const ready = active.length >= 2;
  const cmp = compareVehicles(
    active.map((x) => toInput(x.v, shared)),
    horizon,
  );
  const anyFuel = vehicles.some((v) => v.energy !== "ev");
  const anyElectric = vehicles.some((v) => v.energy !== "gas");

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-10 pb-28 sm:px-6 lg:px-8 lg:pb-10">
      <ToolHeader
        icon={<IconCompare className="h-5 w-5" />}
        title={c.title}
        subtitle={c.subtitle}
        action={
          <ToolActions
            onReset={() => {
              setVehicles(initialVehicles(listing));
              setShared(initialShared(money.number));
            }}
          >
            <SaveSimulation
              tool="compare"
              defaultName={active.length >= 2 ? active.map((x) => x.name).join(" · ").slice(0, 120) : c.title}
              inputs={{ shared, horizon, vehicles: vehiclesToSave(vehicles) }}
              summary={{ metric: "gap", amount: ready ? cmp.totalGap : null }}
              listingIds={vehicles.flatMap((v) => (v.listing ? [v.listing.id] : []))}
              saved={saved}
              onRestore={(inputs) => {
                const vs = restoreVehicles(inputs);
                if (vs) setVehicles(vs);
                setShared(restoreShared(inputs, money.number));
                setHorizon(oneOf(savedPart(inputs, "horizon"), HORIZONS, 5));
              }}
            />
          </ToolActions>
        }
      />

      <div className="mt-8 space-y-5">
        <Panel title={c.shared} hint={c.sharedHint}>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AmountField label={o.km} suffix="km" value={shared.km} onChange={setS("km")} limit="kmPerYear" slider={{ max: 50_000, step: 500 }} />
            {anyFuel && <AmountField label={o.fuelPrice} suffix="$/L" value={shared.fuelPrice} onChange={setS("fuelPrice")} />}
            {anyElectric && <AmountField label={o.kwhPrice} suffix="$/kWh" value={shared.kwhPrice} onChange={setS("kwhPrice")} />}
          </div>
          <div className="mt-4">
            <Segmented
              label={o.payMode}
              value={shared.financed ? "financed" : "cash"}
              onChange={(v) => setS("financed")(v === "financed")}
              options={[
                { value: "financed", label: o.financed },
                { value: "cash", label: o.cash },
              ]}
            />
          </div>
          {shared.financed && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <AmountField label={d.down} suffix="$" value={shared.down} onChange={setS("down")} />
              <AmountField
                label={d.annualRate}
                suffix="%"
                value={shared.rate}
                onChange={setS("rate")}
                badge={m.assumption}
                hint={d.rateHint}
                tip={m.tips.rate}
                limit="annualRate"
              />
              <TermField value={shared.term} onChange={setS("term")} />
            </div>
          )}
        </Panel>

        <div className={cn("grid items-start gap-5", vehicles.length === 3 ? "lg:grid-cols-3" : "md:grid-cols-2")}>
          {vehicles.map((v, i) => (
            <VehiclePanel
              key={v.key}
              index={i}
              vehicle={v}
              onChange={(patch) => update(v.key, patch)}
              onRemove={vehicles.length > 2 ? () => setVehicles((vs) => vs.filter((x) => x.key !== v.key)) : undefined}
            />
          ))}
        </div>
        {vehicles.length < MAX_VEHICLES ? (
          <button
            type="button"
            onClick={() => setVehicles((vs) => [...vs, emptyVehicle()])}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-line py-4 text-sm font-semibold text-blue transition-colors duration-200 hover:border-blue hover:bg-blue-tint"
          >
            <IconPlus className="h-4 w-4" /> {c.add}
          </button>
        ) : (
          <p className="text-center text-xs text-muted">{c.max}</p>
        )}
      </div>

      <section id="resultats" className="mt-8 scroll-mt-24 space-y-5" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold text-blue-navy">{c.res.title.replace("{n}", String(horizon))}</h2>
          <Segmented
            label={c.res.horizon}
            value={horizon}
            onChange={setHorizon}
            options={HORIZONS.map((n) => ({ value: n, label: o.res.years.replace("{n}", String(n)) }))}
          />
        </div>
        {!ready ? (
          <p className="rounded-2xl bg-white p-6 text-center text-sm text-ink-soft ring-1 ring-line">{c.res.needTwo}</p>
        ) : (
          <>
            <Verdict cmp={cmp} names={active.map((x) => x.name)} horizon={horizon} />
            <ComparisonTable cmp={cmp} names={active.map((x) => x.name)} horizon={horizon} />
            <CostChart cmp={cmp} names={active.map((x) => x.name)} horizon={horizon} />
          </>
        )}
      </section>

      <p className="mt-6 max-w-3xl text-xs leading-relaxed text-muted">{d.disclaimer}</p>

      {ready && cmp.cheapest !== null && cmp.totalGap !== null && (
        <MobileSummary
          target="resultats"
          label={`${c.res.cheapestShort} · ${o.res.years.replace("{n}", String(horizon))}`}
          value={active[cmp.cheapest].name}
          secondLabel={c.res.totalGap}
          secondValue={money.whole(cmp.totalGap)}
        />
      )}
    </div>
  );
}

function VehiclePanel({
  index,
  vehicle: v,
  onChange,
  onRemove,
}: {
  index: number;
  vehicle: VehicleForm;
  onChange: (patch: Partial<VehicleForm>) => void;
  onRemove?: () => void;
}) {
  const m = useT().money;
  const c = m.compare;
  const d = m.fin;
  const o = m.own;
  const nameId = useId();
  const set =
    <K extends keyof VehicleForm>(key: K) =>
    (value: VehicleForm[K]) =>
      onChange({ [key]: value } as Partial<VehicleForm>);

  const pick = (p: ListingPrefill) => onChange(fromListing(p));

  return (
    <Panel
      title={c.vehicle.replace("{n}", String(index + 1))}
      aside={
        onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={c.remove}
            title={c.remove}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors duration-200 hover:bg-red-50 hover:text-red-700"
          >
            <IconTrash className="h-4 w-4" />
          </button>
        )
      }
    >
      {v.listing ? (
        <ListingBanner listing={v.listing} onClear={() => onChange({ listing: null })} />
      ) : (
        <ListingPicker onPick={pick} />
      )}

      <div className="mt-4 grid gap-4">
        <div className="min-w-0">
          <label htmlFor={nameId} className="text-xs font-semibold text-ink-soft">
            {c.name}
          </label>
          <input
            id={nameId}
            type="text"
            value={v.name}
            placeholder={c.vehicle.replace("{n}", String(index + 1))}
            onChange={(e) => set("name")(e.target.value.slice(0, 80))}
            className="field mt-1.5 min-h-[2.6rem] py-2"
          />
        </div>
        <AmountField label={d.price} suffix="$" value={v.price} onChange={set("price")} />
        <SelectField
          label={d.province}
          value={v.province}
          onChange={set("province")}
          options={PROVINCES.map((p) => ({ value: p, label: d.provinces[p] }))}
        />
        <Segmented
          label={d.saleType}
          value={v.saleType}
          onChange={set("saleType")}
          options={[
            { value: "dealer", label: d.dealer },
            { value: "private", label: d.private },
          ]}
        />
        <AmountField label={o.fees} suffix="$" value={v.fees} onChange={set("fees")} />
        <Segmented
          label={o.energyType}
          value={v.energy}
          onChange={(energy) => onChange({ energy, electricShare: SHARE[energy] })}
          options={[
            { value: "gas", label: o.gas },
            { value: "phev", label: o.phev },
            { value: "ev", label: o.ev },
          ]}
        />
        {v.energy !== "ev" && <AmountField label={o.fuelL100} suffix="L/100 km" value={v.fuelL100} onChange={set("fuelL100")} />}
        {v.energy !== "gas" && <AmountField label={o.kwh100} suffix="kWh/100 km" value={v.kwh100} onChange={set("kwh100")} />}
        {v.energy === "phev" && (
          <AmountField label={o.electricShare} suffix="%" value={v.electricShare} onChange={set("electricShare")} limit="percent" />
        )}
        <AmountField label={c.insurance} suffix={`$ ${o.perYear}`} value={v.insurance} onChange={set("insurance")} />
        <AmountField label={c.maintenance} suffix={`$ ${o.perYear}`} value={v.maintenance} onChange={set("maintenance")} />
        <AmountField label={c.other} suffix={`$ ${o.perYear}`} value={v.other} onChange={set("other")} />
        <AmountField
          label={c.depRate}
          suffix="%"
          value={v.depRate}
          onChange={set("depRate")}
          hint={o.rateHint}
          tip={o.tips.depreciation}
          limit="percent"
        />
      </div>
    </Panel>
  );
}

function ListingPicker({ onPick }: { onPick: (p: ListingPrefill) => void }) {
  const c = useT().money.compare;
  const money = useMoney();
  const id = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const pool = useMemo(() => cars.filter(purchasable), []);
  const q = query.trim().toLowerCase();
  const matches = q
    ? pool.filter((car) => `${car.year} ${car.make} ${car.model}`.toLowerCase().includes(q)).slice(0, 8)
    : [];
  return (
    <div className="relative">
      <label htmlFor={id} className="text-xs font-semibold text-ink-soft">
        {c.fromListing}
      </label>
      <div className="relative mt-1.5">
        <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          id={id}
          type="search"
          role="combobox"
          aria-expanded={open && q.length > 0}
          aria-controls={`${id}-list`}
          autoComplete="off"
          value={query}
          placeholder={c.search}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
          className="field min-h-[2.6rem] py-2 pl-10"
        />
      </div>
      {open && q.length > 0 && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl bg-white p-1 shadow-lg ring-1 ring-line"
        >
          {matches.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-ink-soft">{c.noMatch}</li>
          ) : (
            matches.map((car) => (
              <li key={car.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onPick(listingPrefill(car));
                    setQuery("");
                    setOpen(false);
                  }}
                  className="flex w-full items-baseline justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-blue-tint"
                >
                  <span className="min-w-0 truncate text-ink">
                    {car.year} {car.make} {car.model}
                  </span>
                  <span className="tabular shrink-0 text-xs text-ink-soft">
                    {money.whole(car.price)} · {c.mileage.replace("{km}", money.number(car.mileage))}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

function Verdict({ cmp, names, horizon }: { cmp: Comparison; names: string[]; horizon: Horizon }) {
  const c = useT().money.compare;
  const money = useMoney();
  const n = String(horizon);
  if (cmp.totalGap === null) return <p className="rounded-2xl bg-white p-4 text-sm text-ink-soft ring-1 ring-line">{c.res.noEconomic}</p>;
  if (cmp.cheapest === null)
    return <p className="rounded-2xl bg-white p-4 text-sm text-ink-soft ring-1 ring-line">{c.res.tie.replace("{n}", n)}</p>;
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-blue-navy p-5 text-white">
      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15">
        <IconCheck className="h-4 w-4" />
      </span>
      <div>
        <p className="font-display text-lg font-bold">{c.res.cheapest.replace("{name}", names[cmp.cheapest]).replace("{n}", n)}</p>
        <p className="mt-1 text-sm text-white/75">
          {c.res.gapText
            .replace("{amount}", money.whole(cmp.totalGap))
            .replace("{perMonth}", money.whole(cmp.totalGap / (horizon * 12)))}
        </p>
      </div>
    </div>
  );
}

const TABLE_GROUPS: { id: "budget" | "horizon"; metrics: Metric[] }[] = [
  { id: "budget", metrics: ["monthlyPayment", "monthlyBudget", "upfront", "energyYear", "operatingYear"] },
  { id: "horizon", metrics: ["cashOut", "interest", "depreciation", "resale", "economic", "perKm"] },
];

function ComparisonTable({ cmp, names, horizon }: { cmp: Comparison; names: string[]; horizon: Horizon }) {
  const c = useT().money.compare;
  const money = useMoney();
  const fmt = (id: Metric, n: number | null) => (n === null ? "—" : id === "perKm" ? money.exact(n) : money.whole(n));
  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <div className="relative overflow-x-auto">
        <table className={cn("w-full border-collapse text-sm", names.length === 3 ? "min-w-[600px]" : "min-w-[460px]")}>
          <thead>
            <tr className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              <th className="sticky left-0 z-[1] bg-white py-2 pr-3 text-left">{c.res.category}</th>
              {names.map((n, i) => (
                <th key={i} className="max-w-[14rem] px-3 py-2 text-right normal-case">
                  <span className="line-clamp-2 text-[12.5px] tracking-normal text-ink">{n}</span>
                </th>
              ))}
              <th className="py-2 pl-3 text-right">{c.res.gap}</th>
            </tr>
          </thead>
          {TABLE_GROUPS.map((g) => (
            <tbody key={g.id} className="divide-y divide-line">
              <tr>
                <th colSpan={names.length + 2} scope="colgroup" className="sticky left-0 bg-white pt-4 pb-1.5 text-left text-xs font-bold text-blue-navy">
                  {c.groups[g.id].replace("{n}", String(horizon))}
                </th>
              </tr>
              {g.metrics.map((id) => {
                const row = cmp.rows.find((r) => r.id === id)!;
                const strong = id === "economic" || id === "monthlyBudget";
                return (
                  <tr key={id}>
                    <th
                      scope="row"
                      className={cn("sticky left-0 z-[1] bg-white py-2 pr-3 text-left font-normal text-ink-soft", strong && "font-semibold text-ink")}
                    >
                      {c.metrics[id]}
                    </th>
                    {row.values.map((v, i) => {
                      const best = row.best.includes(i);
                      return (
                        <td key={i} className={cn("tabular px-3 py-2 text-right text-ink", best && "bg-blue-tint", strong && "font-semibold")}>
                          <span className="inline-flex items-center justify-end gap-1.5">
                            {best && (
                              <>
                                <IconCheck className="h-3.5 w-3.5 text-blue" aria-hidden />
                                <span className="sr-only">{c.res.best} : </span>
                              </>
                            )}
                            <span className={cn(best && "font-bold text-blue-navy")}>{fmt(id, v)}</span>
                          </span>
                        </td>
                      );
                    })}
                    <td className="tabular py-2 pl-3 text-right text-ink-soft">{row.gap ? fmt(id, row.gap) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-muted">
        <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-blue-tint">
          <IconCheck className="h-3 w-3 text-blue" />
        </span>
        {c.res.best}
      </p>
    </section>
  );
}

function CostChart({ cmp, names, horizon }: { cmp: Comparison; names: string[]; horizon: Horizon }) {
  const m = useT().money;
  const ch = m.compare.chart;
  const money = useMoney();
  const [hover, setHover] = useState<{ v: number; s: Segment } | null>(null);
  const totals = cmp.segments.map((s) => (s ? SEGMENTS.reduce((t, k) => t + s[k], 0) : 0));
  const max = Math.max(...totals, 1);
  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <h3 className="font-display text-[16px] font-bold text-blue-navy">{ch.title.replace("{n}", String(horizon))}</h3>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-soft" aria-hidden>
        {SEGMENTS.map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: SEGMENT_COLORS[k] }} />
            {ch.segments[k]}
          </li>
        ))}
      </ul>
      <ul className="mt-4 space-y-2">
        {names.map((name, i) => {
          const s = cmp.segments[i];
          return (
            <li key={i}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-semibold text-ink">{name}</span>
                <span className="tabular shrink-0 font-semibold text-ink">{s ? money.whole(totals[i]) : "—"}</span>
              </div>
              {s ? (
                <div className="relative mt-1.5">
                  <div className="flex h-5 gap-0.5" style={{ width: `${(totals[i] / max) * 100}%` }}>
                    {SEGMENTS.filter((k) => s[k] > 0).map((k, j, arr) => (
                      <button
                        key={k}
                        type="button"
                        aria-label={`${name} — ${ch.segments[k]} : ${money.whole(s[k])}`}
                        onMouseEnter={() => setHover({ v: i, s: k })}
                        onMouseLeave={() => setHover(null)}
                        onFocus={() => setHover({ v: i, s: k })}
                        onBlur={() => setHover(null)}
                        className={cn(
                          "h-full min-w-[3px] cursor-default transition-opacity duration-150",
                          j === 0 && "rounded-l-[4px]",
                          j === arr.length - 1 && "rounded-r-[4px]",
                          hover && !(hover.v === i && hover.s === k) && "opacity-50",
                        )}
                        style={{ width: `${(s[k] / totals[i]) * 100}%`, background: SEGMENT_COLORS[k] }}
                      />
                    ))}
                  </div>
                  {/* Détail du segment survolé, sur une ligne réservée pour ne rien masquer */}
                  <p className="tabular mt-1 flex h-4 items-center gap-1.5 text-xs text-ink-soft" aria-hidden>
                    {hover?.v === i && (
                      <>
                        <span className="inline-block h-2.5 w-2.5 rounded-[3px]" style={{ background: SEGMENT_COLORS[hover.s] }} />
                        <span className="font-semibold text-ink">{ch.segments[hover.s]}</span>·{money.whole(s[hover.s])}·
                        {m.own.breakdown.share.replace("{p}", money.number(Math.round((s[hover.s] / totals[i]) * 1000) / 10))}
                      </>
                    )}
                  </p>
                </div>
              ) : (
                <p className="mt-1 text-xs text-muted">{ch.missing}</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
