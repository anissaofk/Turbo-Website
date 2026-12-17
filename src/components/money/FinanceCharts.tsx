"use client";

import { useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { yearlySummary, type FinancingResult } from "@/lib/transparency/financing";
import { cn } from "@/lib/utils";
import { useMoney } from "./MoneyUi";

/** Couleurs validées (contraste et daltonisme) : capital = bleu Autiva, intérêts = orange */
export const PRINCIPAL_COLOR = "var(--blue)";
export const INTEREST_COLOR = "#e8590c";

function Swatch({ color }: { color: string }) {
  return <span aria-hidden className="inline-block h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} />;
}

/** Répartition capital / intérêts : barre globale + versements par année (survol pour le détail) */
export function CapitalInterestChart({ result }: { result: FinancingResult }) {
  const c = useT().money.fin.chart;
  const a = useT().money.fin.amort;
  const money = useMoney();
  const [hover, setHover] = useState<number | null>(null);
  const years = yearlySummary(result.schedule, result.perYear);
  const total = result.totalPayments || 1;
  const interestShare = Math.round((result.totalInterest / total) * 1000) / 10;
  const max = Math.max(...years.map((y) => y.payments), 1);

  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <h2 className="font-display text-[16px] font-bold text-blue-navy">{c.title}</h2>

      {/* Répartition globale */}
      <div className="mt-4 flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
        <span className="rounded-l-full" style={{ width: `${100 - interestShare}%`, background: PRINCIPAL_COLOR }} />
        {interestShare > 0 && <span className="rounded-r-full" style={{ width: `${interestShare}%`, background: INTEREST_COLOR }} />}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1.5 text-sm">
        <div className="flex items-center gap-2">
          <Swatch color={PRINCIPAL_COLOR} />
          <dt className="text-ink-soft">{c.principal}</dt>
          <dd className="tabular font-semibold text-ink">{money.exact(result.amountFinanced)}</dd>
        </div>
        <div className="flex items-center gap-2">
          <Swatch color={INTEREST_COLOR} />
          <dt className="text-ink-soft">{c.interest}</dt>
          <dd className="tabular font-semibold text-ink">{money.exact(result.totalInterest)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-sm text-ink-soft">{c.share.replace("{p}", money.number(interestShare))}</p>

      {/* Par année */}
      {years.length > 1 && (
        <>
          <p className="mt-5 text-xs font-semibold text-ink-soft">{c.perYear}</p>
          <div className="relative mt-3">
            <div className="flex h-40 items-end gap-1.5 border-b border-line sm:gap-3" role="list">
              {years.map((y, i) => {
                const h = (y.payments / max) * 100;
                const ip = y.payments ? (y.interest / y.payments) * 100 : 0;
                return (
                  <button
                    key={y.year}
                    type="button"
                    role="listitem"
                    aria-label={`${a.year.replace("{n}", String(y.year))} : ${c.principal} ${money.exact(y.principal)}, ${c.interest} ${money.exact(y.interest)}`}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    className="group flex h-full min-w-0 flex-1 cursor-default items-end justify-center"
                  >
                    <span
                      className={cn("flex w-full max-w-12 flex-col gap-0.5 transition-opacity duration-150", hover !== null && hover !== i && "opacity-50")}
                      style={{ height: `${h}%` }}
                    >
                      <span className="rounded-t-[4px]" style={{ height: `${ip}%`, background: INTEREST_COLOR }} />
                      <span className="flex-1" style={{ background: PRINCIPAL_COLOR }} />
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex gap-1.5 sm:gap-3" aria-hidden>
              {years.map((y) => (
                <span key={y.year} className="tabular flex-1 text-center text-[11px] text-muted">
                  {y.year}
                </span>
              ))}
            </div>
            {hover !== null && years[hover] && (
              <div
                className="pointer-events-none absolute top-0 z-10 w-52 -translate-x-1/2 rounded-xl bg-blue-navy px-3 py-2.5 text-xs text-white shadow-lg"
                style={{ left: `${Math.min(85, Math.max(15, ((hover + 0.5) / years.length) * 100))}%` }}
              >
                <p className="font-semibold">{a.year.replace("{n}", String(years[hover].year))}</p>
                <p className="tabular mt-1 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <Swatch color={PRINCIPAL_COLOR} /> {c.principal}
                  </span>
                  {money.exact(years[hover].principal)}
                </p>
                <p className="tabular flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5">
                    <Swatch color={INTEREST_COLOR} /> {c.interest}
                  </span>
                  {money.exact(years[hover].interest)}
                </p>
                <p className="tabular mt-1 flex justify-between gap-2 border-t border-white/15 pt-1 text-white/70">
                  <span>{a.balance}</span>
                  {money.exact(years[hover].balance)}
                </p>
              </div>
            )}
          </div>
          <p className="mt-2 text-[11px] text-muted">{c.table}</p>
        </>
      )}
    </section>
  );
}

/** Même financement sur plusieurs durées */
export function TermComparison({
  rows,
  current,
  frequency,
  onChoose,
}: {
  rows: { termMonths: number; payment: number; totalInterest: number }[];
  current: number;
  frequency: "weekly" | "biweekly" | "monthly";
  onChoose: (term: number) => void;
}) {
  const fin = useT().money.fin;
  const t = fin.terms;
  const money = useMoney();
  const maxInterest = Math.max(...rows.map((r) => r.totalInterest), 1);
  const baseline = rows[0]?.totalInterest ?? 0;
  return (
    <section className="min-w-0 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <h2 className="font-display text-[16px] font-bold text-blue-navy">{t.title}</h2>
      <p className="mt-0.5 text-xs text-muted">{t.subtitle}</p>
      <div className="relative mt-4 overflow-x-auto">
        <table className="w-full min-w-[520px] border-collapse text-sm">
          <thead>
            <tr className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
              <th className="py-2 pr-3 text-left">{t.colTerm}</th>
              <th className="px-3 py-2 text-right">{t.colPayment}</th>
              <th className="px-3 py-2 text-left">{t.colInterest}</th>
              <th className="py-2 pl-3 text-right">{t.colExtra}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r, i) => {
              const selected = r.termMonths === current;
              return (
                <tr key={r.termMonths} className={cn(selected && "bg-blue-tint")}>
                  <td className="py-2 pr-3">
                    {selected ? (
                      <span className="inline-flex items-center gap-2 font-semibold text-blue-navy">
                        {fin.months.replace("{n}", String(r.termMonths))}
                        <span className="rounded-full bg-blue px-1.5 py-px text-[10px] font-bold text-white">{t.current}</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onChoose(r.termMonths)}
                        aria-label={t.choose.replace("{n}", String(r.termMonths))}
                        className="font-semibold text-blue underline-offset-2 hover:underline"
                      >
                        {fin.months.replace("{n}", String(r.termMonths))}
                      </button>
                    )}
                  </td>
                  <td className="tabular px-3 py-2 text-right font-semibold text-ink">
                    {money.exact(r.payment)} <span className="text-xs font-normal text-muted">{fin.res.per[frequency]}</span>
                  </td>
                  <td className="px-3 py-2">
                    <span className="flex items-center gap-2">
                      <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper-deep">
                        <span
                          className="block h-full rounded-full"
                          style={{ width: `${(r.totalInterest / maxInterest) * 100}%`, background: INTEREST_COLOR }}
                        />
                      </span>
                      <span className="tabular w-24 shrink-0 text-right text-ink">{money.whole(r.totalInterest)}</span>
                    </span>
                  </td>
                  <td className="tabular py-2 pl-3 text-right text-ink-soft">
                    {i === 0 ? <span className="text-xs text-muted">{t.base}</span> : `+ ${money.whole(r.totalInterest - baseline)}`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
