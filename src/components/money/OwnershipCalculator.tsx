"use client";

import { useState } from "react";
import { IconWallet } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { DEFAULT_ASSUMPTIONS } from "@/lib/finance";
import {
  EXPENSES,
  HORIZONS,
  computeOwnership,
  economicBreakdown,
  type Expense,
  type Horizon,
  type OwnershipInput,
  type OwnershipResult,
} from "@/lib/transparency/ownership";
import type { ListingPrefill } from "@/lib/transparency/listing";
import { PROVINCES, defaultTaxes, type Province, type SaleType } from "@/lib/transparency/taxes";
import { cn } from "@/lib/utils";
import { MobileSummary, TermField } from "./FinanceParts";
import { ListingBanner } from "./ListingPrefill";
import { SaveSimulation, ToolActions, ToolFromUrl, type ToolContext } from "./SaveSimulation";
import { mergeForm, oneOf, savedPart } from "@/lib/transparency/forms";
import { clampTerm } from "@/lib/transparency/financing";
import { AmountField, InfoTip, Panel, ResultRow, Segmented, SelectField, ToolHeader, readAmount, useMoney } from "./MoneyUi";

type Energy = "gas" | "phev" | "ev";
const SHARE: Record<Energy, string> = { gas: "0", phev: "50", ev: "100" };

interface Form {
  price: string;
  province: Province;
  saleType: SaleType;
  financed: boolean;
  down: string;
  fees: string;
  rate: string;
  term: number;
  km: string;
  energy: Energy;
  electricShare: string;
  fuelL100: string;
  fuelPrice: string;
  kwh100: string;
  kwhPrice: string;
  yearly: Record<Expense, string>;
  depMode: "rate" | "values";
  depRate: string;
  resale: Record<Horizon, string>;
}

const initialForm = (format: (n: number) => string, listing: ListingPrefill | null = null): Form => ({
  price: listing ? String(listing.price) : "",
  province: listing?.province ?? "QC",
  saleType: listing?.saleType ?? "dealer",
  financed: true,
  down: "",
  fees: "",
  rate: format(DEFAULT_ASSUMPTIONS.annualRate),
  term: DEFAULT_ASSUMPTIONS.termMonths,
  km: "",
  energy: listing?.energy ?? "gas",
  electricShare: SHARE[listing?.energy ?? "gas"],
  fuelL100: "",
  fuelPrice: "",
  kwh100: "",
  kwhPrice: "",
  yearly: Object.fromEntries(EXPENSES.map((k) => [k, ""])) as Record<Expense, string>,
  depMode: "rate",
  depRate: "",
  resale: { 3: "", 5: "", 7: "" },
});

export function OwnershipPage() {
  return <ToolFromUrl tool="ownership" render={(ctx) => <OwnershipCalculator {...ctx} />} />;
}

/** Saisie enregistrée → formulaire (clés et valeurs vérifiées) */
function restoreForm(inputs: unknown, format: (n: number) => string): Form {
  const form = mergeForm(initialForm(format), savedPart(inputs, "form"));
  return { ...form, term: clampTerm(form.term) };
}

export function OwnershipCalculator({ listing = null, saved = null }: Partial<ToolContext>) {
  const m = useT().money;
  const d = m.fin;
  const o = m.own;
  const money = useMoney();
  const [form, setForm] = useState<Form>(() => (saved ? restoreForm(saved.inputs, money.number) : initialForm(money.number, listing)));
  const [horizon, setHorizon] = useState<Horizon>(() => oneOf(savedPart(saved?.inputs, "horizon"), HORIZONS, 5));
  const set =
    <K extends keyof Form>(key: K) =>
    (value: Form[K]) =>
      setForm((f) => ({ ...f, [key]: value }));

  const price = readAmount(form.price);
  const input: OwnershipInput = {
    price,
    fees: readAmount(form.fees),
    taxes: defaultTaxes(form.province, form.saleType, price),
    financed: form.financed,
    downPayment: readAmount(form.down),
    annualRate: readAmount(form.rate, "annualRate"),
    termMonths: form.term,
    kmPerYear: readAmount(form.km, "kmPerYear"),
    energy: {
      electricShare: readAmount(form.electricShare, "percent"),
      fuelL100: form.energy === "ev" ? 0 : readAmount(form.fuelL100),
      fuelPrice: form.energy === "ev" ? 0 : readAmount(form.fuelPrice),
      kwh100: form.energy === "gas" ? 0 : readAmount(form.kwh100),
      kwhPrice: form.energy === "gas" ? 0 : readAmount(form.kwhPrice),
    },
    yearly: Object.fromEntries(EXPENSES.map((k) => [k, readAmount(form.yearly[k])])) as Record<Expense, number>,
    depreciation:
      form.depMode === "rate"
        ? { mode: "rate", ratePerYear: readAmount(form.depRate, "percent") }
        : { mode: "values", resale: Object.fromEntries(HORIZONS.map((h) => [h, readAmount(form.resale[h])])) },
  };
  const result = computeOwnership(input);
  const ready = price > 0;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-10 pb-28 sm:px-6 lg:px-8 lg:pb-10">
      <ToolHeader
        icon={<IconWallet className="h-5 w-5" />}
        title={o.title}
        subtitle={o.subtitle}
        action={
          <ToolActions onReset={() => setForm(initialForm(money.number, listing))}>
            <SaveSimulation
              tool="ownership"
              defaultName={listing?.name ?? (price > 0 ? `${o.title} · ${money.whole(price)}` : o.title)}
              inputs={{ form, horizon }}
              summary={{ metric: "monthlyBudget", amount: ready ? result.monthlyBudget : null }}
              listingIds={listing ? [listing.id] : (saved?.listing_ids ?? [])}
              saved={saved}
              onRestore={(inputs) => {
                setForm(restoreForm(inputs, money.number));
                setHorizon(oneOf(savedPart(inputs, "horizon"), HORIZONS, 5));
              }}
            />
          </ToolActions>
        }
      />

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="space-y-5">
          {/* Achat */}
          <Panel title={o.purchase}>
            {listing && (
              <div className="mb-4">
                <ListingBanner listing={listing} />
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <AmountField label={d.price} suffix="$" value={form.price} onChange={set("price")} slider={{ max: 150_000, step: 500 }} />
              <SelectField
                label={d.province}
                value={form.province}
                onChange={set("province")}
                options={PROVINCES.map((p) => ({ value: p, label: d.provinces[p] }))}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
              <Segmented
                label={d.saleType}
                value={form.saleType}
                onChange={set("saleType")}
                options={[
                  { value: "dealer", label: d.dealer },
                  { value: "private", label: d.private },
                ]}
              />
              <Segmented
                label={o.payMode}
                value={form.financed ? "financed" : "cash"}
                onChange={(v) => set("financed")(v === "financed")}
                options={[
                  { value: "financed", label: o.financed },
                  { value: "cash", label: o.cash },
                ]}
              />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {form.financed && <AmountField label={d.down} suffix="$" value={form.down} onChange={set("down")} />}
              <AmountField label={o.fees} suffix="$" value={form.fees} onChange={set("fees")} />
            </div>
            {form.financed && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <AmountField
                  label={d.annualRate}
                  suffix="%"
                  value={form.rate}
                  onChange={set("rate")}
                  badge={m.assumption}
                  hint={d.rateHint}
                  tip={m.tips.rate}
                  limit="annualRate"
                />
                <TermField value={form.term} onChange={set("term")} />
              </div>
            )}
          </Panel>

          {/* Utilisation et énergie */}
          <Panel title={o.usage}>
            <div className="grid gap-4 sm:grid-cols-2">
              <AmountField
                label={o.km}
                suffix="km"
                value={form.km}
                onChange={set("km")}
                limit="kmPerYear"
                slider={{ max: 50_000, step: 500 }}
              />
              <Segmented
                label={o.energyType}
                value={form.energy}
                onChange={(energy) => setForm((f) => ({ ...f, energy, electricShare: SHARE[energy] }))}
                options={[
                  { value: "gas", label: o.gas },
                  { value: "phev", label: o.phev },
                  { value: "ev", label: o.ev },
                ]}
              />
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {form.energy !== "ev" && (
                <>
                  <AmountField label={o.fuelL100} suffix="L/100 km" value={form.fuelL100} onChange={set("fuelL100")} />
                  <AmountField label={o.fuelPrice} suffix="$/L" value={form.fuelPrice} onChange={set("fuelPrice")} />
                </>
              )}
              {form.energy !== "gas" && (
                <>
                  <AmountField label={o.kwh100} suffix="kWh/100 km" value={form.kwh100} onChange={set("kwh100")} />
                  <AmountField label={o.kwhPrice} suffix="$/kWh" value={form.kwhPrice} onChange={set("kwhPrice")} />
                </>
              )}
              {form.energy === "phev" && (
                <AmountField
                  label={o.electricShare}
                  suffix="%"
                  value={form.electricShare}
                  onChange={set("electricShare")}
                  limit="percent"
                  slider={{ max: 100, step: 5 }}
                />
              )}
            </div>
            {result.operatingByCategory.energy > 0 && (
              <p className="mt-3 text-sm text-ink-soft">
                {o.energyResult
                  .replace(
                    "{qty}",
                    [
                      result.energy.litres > 0 && `${money.number(result.energy.litres)} L`,
                      result.energy.kwh > 0 && `${money.number(result.energy.kwh)} kWh`,
                    ]
                      .filter(Boolean)
                      .join(o.energyAnd),
                  )
                  .replace("{amount}", `${money.whole(result.operatingByCategory.energy)} ${o.perYear}`)}
              </p>
            )}
          </Panel>

          {/* Dépenses courantes */}
          <Panel title={o.expensesTitle} hint={o.expensesHint}>
            <div className="grid gap-4 sm:grid-cols-2">
              {EXPENSES.map((k) => (
                <AmountField
                  key={k}
                  label={o.expenseNames[k]}
                  suffix={`$ ${o.perYear}`}
                  value={form.yearly[k]}
                  hint={k === "parking" ? o.parkingHint : undefined}
                  onChange={(v) => setForm((f) => ({ ...f, yearly: { ...f.yearly, [k]: v } }))}
                />
              ))}
            </div>
          </Panel>

          {/* Dépréciation */}
          <Panel title={o.depTitle}>
            <Segmented
              label={o.depMode}
              value={form.depMode}
              onChange={set("depMode")}
              options={[
                { value: "rate", label: o.depRate },
                { value: "values", label: o.depValues },
              ]}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              {form.depMode === "rate" ? (
                <div className="sm:col-span-2">
                  <AmountField
                    label={o.ratePerYear}
                    suffix="%"
                    value={form.depRate}
                    onChange={set("depRate")}
                    hint={o.rateHint}
                    tip={o.tips.depreciation}
                    limit="percent"
                    slider={{ max: 40, step: 0.5 }}
                  />
                </div>
              ) : (
                HORIZONS.map((h) => (
                  <AmountField
                    key={h}
                    label={o.resaleAfter.replace("{n}", String(h))}
                    suffix="$"
                    value={form.resale[h]}
                    onChange={(v) => setForm((f) => ({ ...f, resale: { ...f.resale, [h]: v } }))}
                  />
                ))
              )}
            </div>
          </Panel>
        </div>

        <OwnershipResults result={result} ready={ready} financed={form.financed} horizon={horizon} onHorizon={setHorizon} />
      </div>

      {ready && (
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          <Breakdown result={result} horizon={horizon} />
          <Projection result={result} horizon={horizon} />
        </div>
      )}

      <p className="mt-6 max-w-3xl text-xs leading-relaxed text-muted">{d.disclaimer}</p>

      {ready && (
        <MobileSummary
          target="resultats"
          label={o.res.monthly}
          value={`${money.whole(result.monthlyBudget)} ${d.res.per.monthly}`}
          secondLabel={`${o.res.economic} · ${o.res.years.replace("{n}", String(horizon))}`}
          secondValue={(() => {
            const h = result.horizons.find((x) => x.years === horizon)!;
            return h.economic === null ? "—" : money.whole(h.economic);
          })()}
        />
      )}
    </div>
  );
}

function OwnershipResults({
  result,
  ready,
  financed,
  horizon,
  onHorizon,
}: {
  result: OwnershipResult;
  ready: boolean;
  financed: boolean;
  horizon: Horizon;
  onHorizon: (h: Horizon) => void;
}) {
  const m = useT().money;
  const o = m.own;
  const r = o.res;
  const per = m.fin.res.per.monthly;
  const money = useMoney();
  const h = result.horizons.find((x) => x.years === horizon)!;
  return (
    <aside id="resultats" className="scroll-mt-24 space-y-4 lg:sticky lg:top-24" aria-live="polite">
      <div className="rounded-2xl bg-blue-navy p-5 text-white">
        {!ready ? (
          <p className="py-10 text-center text-sm text-white/70">{r.empty}</p>
        ) : (
          <>
            <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-white/60 uppercase">
              {r.monthly} <InfoTip term={r.monthly} text={o.tips.budget} />
            </p>
            <p className="tabular mt-1 font-display text-[2.4rem] leading-none font-bold tracking-tight">
              {money.exact(result.monthlyBudget)}
              <span className="ml-1.5 text-base font-semibold text-white/60">{per}</span>
            </p>
            <p className="mt-1.5 text-xs text-white/60">{r.monthlyHint}</p>
            <dl className="mt-4 divide-y divide-white/10 border-t border-white/10">
              {financed && <ResultRow label={r.payment} value={`${money.exact(result.monthlyPayment)} ${per}`} />}
              <ResultRow label={r.operating} value={money.exact(result.operatingYear / 12)} />
              <ResultRow label={r.annual} value={money.exact(result.annualBudget)} />
              <ResultRow label={r.upfront} value={money.exact(result.upfront)} />
            </dl>
            {financed && result.monthlyPayment > 0 && (
              <p className="mt-3 text-xs text-white/60">{r.afterLoan.replace("{amount}", money.exact(result.monthlyAfterLoan))}</p>
            )}
          </>
        )}
      </div>

      {ready && (
        <div className="rounded-2xl bg-white p-5 ring-1 ring-line">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-ink-soft uppercase">
              {r.economicTitle} <InfoTip term={r.economicTitle} text={o.tips.economic} />
            </p>
            <Segmented
              label=""
              value={horizon}
              onChange={onHorizon}
              options={HORIZONS.map((n) => ({ value: n, label: r.years.replace("{n}", String(n)) }))}
            />
          </div>
          {h.economic === null ? (
            <p className="mt-3 text-sm text-ink-soft">{o.depMissing}</p>
          ) : (
            <>
              <p className="tabular mt-3 font-display text-[2rem] leading-none font-bold text-blue-navy">{money.whole(h.economic)}</p>
              <p className="mt-1 text-sm text-ink-soft">{r.perMonth.replace("{amount}", money.whole(h.economicPerMonth ?? 0))}</p>
              <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
                {h.perKm !== null && (
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-soft">{r.perKm}</dt>
                    <dd className="tabular font-semibold text-ink">{money.exact(h.perKm)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">{r.resale}</dt>
                  <dd className="tabular font-semibold text-ink">{money.whole(h.resale ?? 0)}</dd>
                </div>
              </dl>
            </>
          )}
          <div className="mt-4 rounded-xl bg-blue-tint p-3 text-xs leading-relaxed text-ink-soft">
            <p className="font-bold text-blue-navy">{o.why.title}</p>
            <p className="mt-1">{o.why.text}</p>
          </div>
        </div>
      )}
    </aside>
  );
}

function Breakdown({ result, horizon }: { result: OwnershipResult; horizon: Horizon }) {
  const b = useT().money.own.breakdown;
  const money = useMoney();
  const items = economicBreakdown(result, horizon);
  const total = items.reduce((s, i) => s + i.amount, 0);
  const max = Math.max(...items.map((i) => i.amount), 1);
  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <h2 className="font-display text-[16px] font-bold text-blue-navy">{b.title.replace("{n}", String(horizon))}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">{b.empty}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((i) => (
            <li key={i.id}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink">{b.names[i.id]}</span>
                <span className="tabular text-ink-soft">
                  <strong className="font-semibold text-ink">{money.whole(i.amount)}</strong> ·{" "}
                  {b.share.replace("{p}", money.number(Math.round((i.amount / total) * 1000) / 10))}
                </span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-paper-deep" aria-hidden>
                <span className="block h-full rounded-full bg-blue" style={{ width: `${(i.amount / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Projection({ result, horizon }: { result: OwnershipResult; horizon: Horizon }) {
  const o = useT().money.own;
  const p = o.projection;
  const money = useMoney();
  const cell = (n: number | null) => (n === null ? "—" : money.whole(n));
  const rows: { label: string; value: (h: OwnershipResult["horizons"][number]) => string; strong?: boolean }[] = [
    { label: p.cashOut, value: (h) => cell(h.cashOut) },
    { label: p.loanBalance, value: (h) => cell(h.loanBalance) },
    { label: p.resale, value: (h) => cell(h.resale) },
    { label: p.economic, value: (h) => cell(h.economic), strong: true },
    { label: p.perMonth, value: (h) => cell(h.economicPerMonth) },
    { label: p.perKm, value: (h) => (h.perKm === null ? "—" : money.exact(h.perKm)) },
  ];
  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <h2 className="font-display text-[16px] font-bold text-blue-navy">{p.title}</h2>
      <div className="relative mt-4 overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-sm">
          <thead>
            <tr className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              <th className="py-2 pr-3 text-left">{p.row}</th>
              {result.horizons.map((h) => (
                <th key={h.years} className={cn("px-3 py-2 text-right", h.years === horizon && "text-blue")}>
                  {o.res.years.replace("{n}", String(h.years))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((row) => (
              <tr key={row.label}>
                <th scope="row" className={cn("py-2 pr-3 text-left font-normal text-ink-soft", row.strong && "font-semibold text-ink")}>
                  {row.label}
                </th>
                {result.horizons.map((h) => (
                  <td
                    key={h.years}
                    className={cn("tabular px-3 py-2 text-right text-ink", row.strong && "font-bold text-blue-navy", h.years === horizon && "bg-blue-tint")}
                  >
                    {row.value(h)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
