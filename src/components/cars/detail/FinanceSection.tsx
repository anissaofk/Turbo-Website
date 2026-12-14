"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import {
  computeFinance,
  DEFAULT_ASSUMPTIONS,
  TERMS_MONTHS,
  type FinanceInput,
  type Frequency,
  type SaleType,
} from "@/lib/finance";
import { cn } from "@/lib/utils";
import type { Car } from "@/types";

/* ------------------------------------------------------------------ */
/* État du formulaire (partagé avec le panneau de prix)                */
/* ------------------------------------------------------------------ */

type NumField = "price" | "downPayment" | "annualRate" | "tradeValue" | "tradeBalance" | "fees";

export interface FinanceForm {
  values: Record<NumField, string>;
  termMonths: number;
  frequency: Frequency;
  saleType: SaleType;
  includeTaxes: boolean;
}

function initialForm(car: Car): FinanceForm {
  return {
    values: {
      price: String(car.price),
      downPayment: "0",
      annualRate: String(DEFAULT_ASSUMPTIONS.annualRate),
      tradeValue: "0",
      tradeBalance: "0",
      fees: "0",
    },
    termMonths: DEFAULT_ASSUMPTIONS.termMonths,
    frequency: DEFAULT_ASSUMPTIONS.frequency,
    saleType: car.seller.type === "Particulier" ? "private" : "dealer",
    includeTaxes: true,
  };
}

/** « 7,99 » ou « 12 500 » → nombre */
function num(s: string) {
  const n = parseFloat(s.replace(/\s| | /g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

export function useFinance(car: Car) {
  const [form, setForm] = useState<FinanceForm>(() => initialForm(car));
  const result = useMemo(() => {
    const input: FinanceInput = {
      price: num(form.values.price),
      downPayment: num(form.values.downPayment),
      annualRate: Math.min(num(form.values.annualRate), 40),
      tradeValue: num(form.values.tradeValue),
      tradeBalance: num(form.values.tradeBalance),
      fees: num(form.values.fees),
      termMonths: form.termMonths,
      frequency: form.frequency,
      saleType: form.saleType,
      includeTaxes: form.includeTaxes,
    };
    return computeFinance(input);
  }, [form]);
  const reset = () => setForm(initialForm(car));
  return { form, setForm, result, reset };
}

export type FinanceState = ReturnType<typeof useFinance>;

/* ------------------------------------------------------------------ */
/* Mise en forme                                                       */
/* ------------------------------------------------------------------ */

function useMoney() {
  const { locale } = useLanguage();
  const tag = locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA";
  return useMemo(() => {
    const whole = new Intl.NumberFormat(tag, { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
    const exact = new Intl.NumberFormat(tag, { style: "currency", currency: "CAD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const plain = new Intl.NumberFormat(tag, { maximumFractionDigits: 3 });
    return {
      whole: (n: number) => whole.format(n),
      exact: (n: number) => exact.format(n),
      number: (n: number) => plain.format(n),
    };
  }, [tag]);
}

function perLabel(f: FinanceForm["frequency"], d: ReturnType<typeof useT>["detail"]["fin"]) {
  return f === "weekly" ? d.perWeekly : f === "biweekly" ? d.perBiweekly : d.perMonthly;
}

/** Estimation compacte dans le panneau de prix (lien vers le calculateur) */
export function PanelEstimate({ finance }: { finance: FinanceState }) {
  const d = useT().detail.fin;
  const money = useMoney();
  const { form, result } = finance;
  if (result.payment <= 0) return null;
  return (
    <a
      href="#financement"
      onClick={(e) => {
        const el = document.getElementById("financement");
        if (!el) return;
        e.preventDefault();
        window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 128, behavior: "smooth" });
      }}
      className="group mt-4 flex items-center justify-between gap-3 rounded-xl bg-blue-tint px-3.5 py-2.5 ring-1 ring-blue/10 transition-colors duration-200 hover:bg-blue-soft"
    >
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold text-blue-deep">{d.estimatedPayment}</span>
        <span className="tabular block font-display text-lg leading-tight font-bold text-blue-navy">
          {money.whole(result.payment)}{" "}
          <span className="text-sm font-semibold text-muted">{perLabel(form.frequency, d)}</span>
        </span>
        <span className="block truncate text-[11px] text-muted">
          {d.months.replace("{n}", String(form.termMonths))} · {money.number(num(form.values.annualRate))} % ·{" "}
          {d.customize}
        </span>
      </span>
      <span aria-hidden className="text-blue transition-transform duration-200 group-hover:translate-x-0.5">
        →
      </span>
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Champs                                                              */
/* ------------------------------------------------------------------ */

function NumberField({
  label,
  hint,
  suffix,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  suffix: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-semibold text-ink-soft">
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s]/g, ""))}
          onFocus={(e) => e.target.select()}
          className="field tabular min-h-[2.6rem] py-2 pr-9"
        />
        <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted">
          {suffix}
        </span>
      </div>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-xs font-semibold text-ink-soft">{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className={cn(
              "tabular rounded-lg px-3 py-2 text-sm font-semibold transition-colors duration-200",
              o.value === value
                ? "bg-blue text-white shadow-xs"
                : "bg-paper-deep text-ink-soft hover:bg-blue-soft hover:text-blue-deep",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Row({ label, value, hint, strong }: { label: string; value: ReactNode; hint?: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2.5", strong && "pt-3")}>
      <dt className="min-w-0 text-sm text-white/70">
        {label}
        {hint && <span className="block text-[11px] text-white/45">{hint}</span>}
      </dt>
      <dd className={cn("tabular shrink-0 text-right text-sm font-semibold text-white", strong && "text-base")}>
        {value}
      </dd>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Section                                                             */
/* ------------------------------------------------------------------ */

export function FinanceSection({ finance }: { finance: FinanceState }) {
  const d = useT().detail.fin;
  const money = useMoney();
  const { form, setForm, result, reset } = finance;

  const setValue = (key: NumField) => (v: string) =>
    setForm((f) => ({ ...f, values: { ...f.values, [key]: v } }));

  return (
    <section id="financement" data-section="financing" className="scroll-mt-[136px]">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="title-block">{d.title}</h2>
          <p className="mt-0.5 text-sm text-muted">{d.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-deep"
        >
          {d.reset}
        </button>
      </div>

      <div className="grid overflow-hidden rounded-2xl bg-white ring-1 ring-line md:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]">
        {/* Hypothèses */}
        <div className="space-y-4 p-4 sm:p-5">
          <Segmented
            label={d.saleType}
            value={form.saleType}
            onChange={(saleType) => setForm((f) => ({ ...f, saleType }))}
            options={[
              { value: "dealer", label: d.dealer },
              { value: "private", label: d.private },
            ]}
          />
          <div className="grid grid-cols-2 gap-3">
            <NumberField label={d.price} suffix="$" value={form.values.price} onChange={setValue("price")} />
            <NumberField label={d.down} suffix="$" value={form.values.downPayment} onChange={setValue("downPayment")} />
            <NumberField label={d.rate} suffix="%" value={form.values.annualRate} onChange={setValue("annualRate")} />
            <NumberField label={d.fees} hint={d.feesHint} suffix="$" value={form.values.fees} onChange={setValue("fees")} />
            <NumberField label={d.tradeValue} suffix="$" value={form.values.tradeValue} onChange={setValue("tradeValue")} />
            <NumberField label={d.tradeBalance} suffix="$" value={form.values.tradeBalance} onChange={setValue("tradeBalance")} />
          </div>
          <Segmented
            label={d.term}
            value={form.termMonths}
            onChange={(termMonths) => setForm((f) => ({ ...f, termMonths }))}
            options={TERMS_MONTHS.map((m) => ({ value: m, label: String(m) }))}
          />
          <Segmented
            label={d.frequency}
            value={form.frequency}
            onChange={(frequency) => setForm((f) => ({ ...f, frequency }))}
            options={[
              { value: "weekly", label: d.weekly },
              { value: "biweekly", label: d.biweekly },
              { value: "monthly", label: d.monthly },
            ]}
          />
          <label className="flex items-start gap-2.5 text-sm text-ink-soft">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={form.includeTaxes}
              onChange={(e) => setForm((f) => ({ ...f, includeTaxes: e.target.checked }))}
            />
            <span>
              <span className="font-semibold text-ink">{d.includeTaxes}</span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                {form.saleType === "dealer" ? d.dealerTaxNote : d.privateTaxNote}
              </span>
            </span>
          </label>
        </div>

        {/* Résultats */}
        <div className="bg-blue-navy p-4 text-white sm:p-5" aria-live="polite">
          <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">{d.estimatedPayment}</p>
          <p className="tabular mt-1 font-display text-[2.4rem] leading-none font-bold tracking-tight">
            {money.exact(result.payment)}
            <span className="ml-1.5 text-base font-semibold text-white/60">{perLabel(form.frequency, d)}</span>
          </p>
          <p className="mt-1.5 text-xs text-white/55">
            {d.paymentsCount.replace("{n}", String(result.paymentsCount))} ·{" "}
            {d.months.replace("{n}", String(form.termMonths))}
          </p>

          <dl className="mt-4 divide-y divide-white/10 border-t border-white/10">
            <Row label={d.financed} value={money.exact(result.amountFinanced)} />
            <Row
              label={d.taxes}
              hint={
                result.taxes > 0
                  ? [result.gst > 0 && `${d.gst} ${money.exact(result.gst)}`, `${d.qst} ${money.exact(result.qst)}`]
                      .filter(Boolean)
                      .join(" · ")
                  : undefined
              }
              value={money.exact(result.taxes)}
            />
            <Row label={d.netTrade} value={money.exact(result.netTrade)} />
            <Row label={d.interest} value={money.exact(result.totalInterest)} />
            <Row label={d.totalCost} hint={d.totalCostHint} value={money.exact(result.totalCost)} strong />
          </dl>
        </div>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted">{d.disclaimer}</p>
    </section>
  );
}
