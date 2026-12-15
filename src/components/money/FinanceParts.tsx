"use client";

import { useId, useMemo, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import {
  TERM_MAX,
  TERM_MIN,
  TERMS,
  yearlySummary,
  type FinancingResult,
  type Frequency,
} from "@/lib/transparency/financing";
import type { TaxKind } from "@/lib/transparency/taxes";
import { cn } from "@/lib/utils";
import { AmountField, InfoTip, Panel, Segmented, useMoney } from "./MoneyUi";

/* Pièces partagées par les calculateurs (financement, reprise…) */

export interface TaxDraft {
  kind: TaxKind;
  rate: string;
  tradeCredit: boolean;
}

export function TaxRow({
  line,
  base,
  amount,
  onRate,
  onCredit,
  showCredit = true,
}: {
  line: TaxDraft;
  base: number;
  amount: number;
  onRate?: (v: string) => void;
  onCredit?: (v: boolean) => void;
  /** Masqué quand l'échange ne touche pas cette taxe (taxe sur un paiement de location) */
  showCredit?: boolean;
}) {
  const m = useT().money;
  const d = m.fin;
  const money = useMoney();
  const id = useId();
  const editable = Boolean(onRate);
  return (
    <li className="grid items-center gap-x-4 gap-y-2 px-3.5 py-3 sm:grid-cols-[minmax(0,1fr)_7.5rem_auto]">
      <div className="min-w-0">
        <p className="text-sm font-bold text-ink">
          {d.taxNames[line.kind]}{" "}
          <span className="font-normal text-muted">
            · {d.taxLong[line.kind]}
          </span>
        </p>
        <p className="tabular flex flex-wrap items-center gap-1 text-xs text-muted">
          {d.base.replace("{amount}", money.exact(base))}
          <InfoTip
            term={d.base.replace(/[:：]?\s*\{amount\}/, "")}
            text={m.tips.taxBase}
          />
          → <strong className="text-ink">{money.exact(amount)}</strong>
        </p>
      </div>
      {editable ? (
        <div className="relative">
          <label htmlFor={id} className="sr-only">
            {d.rate} {d.taxNames[line.kind]}
          </label>
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={line.rate}
            onChange={(e) => onRate?.(e.target.value.replace(/[^\d.,]/g, ""))}
            onFocus={(e) => e.target.select()}
            className="field tabular min-h-[2.4rem] py-1.5 pr-8"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted">
            %
          </span>
        </div>
      ) : (
        <p className="tabular text-sm font-semibold text-ink sm:text-right">
          {line.rate} %
        </p>
      )}
      {showCredit ? (
        <span className="flex items-center gap-2 text-xs text-ink-soft">
          {editable ? (
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={line.tradeCredit}
                onChange={(e) => onCredit?.(e.target.checked)}
              />
              {d.tradeCredit}
            </label>
          ) : (
            <span>{line.tradeCredit ? `✓ ${d.tradeCredit}` : "—"}</span>
          )}
          <InfoTip term={d.tradeCredit} text={m.tips.tradeCredit} />
        </span>
      ) : (
        <span />
      )}
    </li>
  );
}

export function TermField({
  value,
  onChange,
  min = TERM_MIN,
  max = TERM_MAX,
  chips = TERMS,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  chips?: readonly number[];
  label?: string;
}) {
  const d = useT().money.fin;
  const id = useId();
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-semibold text-ink-soft">
          {label ?? d.term}
        </label>
        <span className="tabular text-sm font-bold text-blue-navy">
          {d.months.replace("{n}", String(value))}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-3 w-full accent-[var(--blue)]"
      />
      <div className="mt-2 flex flex-wrap gap-1">
        {chips.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={n === value}
            onClick={() => onChange(n)}
            className={cn(
              "tabular rounded-md px-2 py-1 text-xs font-semibold transition-colors duration-200",
              n === value
                ? "bg-blue text-white"
                : "bg-paper-deep text-ink-soft hover:bg-blue-soft hover:text-blue-deep",
            )}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Taux, durée et fréquence */
export function LoanPanel({
  title,
  rate,
  onRate,
  term,
  onTerm,
  frequency,
  onFrequency,
}: {
  title: string;
  rate: string;
  onRate: (v: string) => void;
  term: number;
  onTerm: (n: number) => void;
  frequency: Frequency;
  onFrequency: (f: Frequency) => void;
}) {
  const m = useT().money;
  const d = m.fin;
  return (
    <Panel title={title}>
      <div className="grid gap-4 sm:grid-cols-2">
        <AmountField
          label={d.annualRate}
          suffix="%"
          value={rate}
          onChange={onRate}
          badge={m.assumption}
          hint={d.rateHint}
          tip={m.tips.rate}
          slider={{ max: 25, step: 0.05 }}
          limit="annualRate"
        />
        <TermField value={term} onChange={onTerm} />
      </div>
      <div className="mt-4 flex flex-wrap items-end gap-2">
        <Segmented
          label={d.frequency}
          value={frequency}
          onChange={onFrequency}
          options={[
            { value: "weekly", label: d.weekly },
            { value: "biweekly", label: d.biweekly },
            { value: "monthly", label: d.monthly },
          ]}
        />
        <span className="mb-2.5">
          <InfoTip term={d.frequency} text={m.tips.frequency} />
        </span>
      </div>
    </Panel>
  );
}

export function Amortization({ result }: { result: FinancingResult }) {
  const m = useT().money;
  const a = m.fin.amort;
  const money = useMoney();
  const [view, setView] = useState<"year" | "payment">("year");
  const years = useMemo(
    () => yearlySummary(result.schedule, result.perYear),
    [result],
  );
  const th =
    "px-3 py-2.5 text-right text-[11px] font-bold tracking-wide text-ink-soft uppercase first:text-left";
  const td = "tabular px-3 py-2 text-right first:text-left";

  return (
    <section className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="title-block flex items-center gap-2">
          {a.title} <InfoTip term={a.title} text={m.tips.amortization} />
        </h2>
        <Segmented
          label=""
          value={view}
          onChange={setView}
          options={[
            { value: "year", label: a.byYear },
            { value: "payment", label: a.byPayment },
          ]}
        />
      </div>
      <div className="max-h-[480px] overflow-auto rounded-2xl bg-white ring-1 ring-line">
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead className="sticky top-0 bg-paper">
            <tr>
              <th className={th}>{view === "year" ? a.colYear : a.colN}</th>
              <th className={th}>{a.payment}</th>
              <th className={th}>{a.interest}</th>
              <th className={th}>{a.principal}</th>
              <th className={th}>{a.balance}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {view === "year"
              ? years.map((y) => (
                  <tr key={y.year}>
                    <td className={td}>
                      {a.year.replace("{n}", String(y.year))}
                    </td>
                    <td className={td}>{money.exact(y.payments)}</td>
                    <td className={td}>{money.exact(y.interest)}</td>
                    <td className={td}>{money.exact(y.principal)}</td>
                    <td className={td}>{money.exact(y.balance)}</td>
                  </tr>
                ))
              : result.schedule.map((row) => (
                  <tr key={row.n}>
                    <td className={td}>{row.n}</td>
                    <td className={td}>{money.exact(row.payment)}</td>
                    <td className={td}>{money.exact(row.interest)}</td>
                    <td className={td}>{money.exact(row.principal)}</td>
                    <td className={td}>{money.exact(row.balance)}</td>
                  </tr>
                ))}
          </tbody>
          <tfoot className="sticky bottom-0 bg-paper font-semibold">
            <tr>
              <td className={td}>{a.total}</td>
              <td className={td}>{money.exact(result.totalPayments)}</td>
              <td className={td}>{money.exact(result.totalInterest)}</td>
              <td className={td}>{money.exact(result.amountFinanced)}</td>
              <td className={td} />
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}

/** Mobile et tablette : le résultat principal reste visible pendant la saisie */
export function MobileSummary({
  label,
  value,
  secondLabel,
  secondValue,
  target,
}: {
  label: string;
  value: string;
  secondLabel: string;
  secondValue: string;
  target: string;
}) {
  return (
    <a
      href={`#${target}`}
      className="fixed inset-x-3 bottom-3 z-30 flex items-center justify-between gap-3 rounded-2xl bg-blue-navy px-4 py-3 text-white shadow-lg ring-1 ring-white/10 lg:hidden"
    >
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold tracking-wide text-white/60 uppercase">
          {label}
        </span>
        <span className="tabular block font-display text-xl leading-tight font-bold">
          {value}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-[11px] text-white/60">{secondLabel}</span>
        <span className="tabular block text-sm font-semibold">
          {secondValue}
        </span>
      </span>
    </a>
  );
}

export const perLabel = (r: { per: Record<Frequency, string> }, f: Frequency) =>
  r.per[f];

export function EquityNote({ equity }: { equity: number }) {
  const m = useT().money;
  const money = useMoney();
  if (equity === 0) return null;
  const positive = equity > 0;
  return (
    <p
      className={cn(
        "mt-4 flex items-start gap-2 rounded-xl px-3.5 py-2.5 text-sm",
        positive
          ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
          : "bg-amber-50 text-amber-900 ring-1 ring-amber-200",
      )}
    >
      <span className="min-w-0 flex-1">
        {(positive ? m.fin.equityPositive : m.fin.equityNegative).replace(
          "{amount}",
          money.exact(Math.abs(equity)),
        )}
      </span>
      <InfoTip
        term={positive ? m.tradein.equityPos : m.tradein.equityNeg}
        text={positive ? m.tips.equity : m.tips.negativeEquity}
      />
    </p>
  );
}
