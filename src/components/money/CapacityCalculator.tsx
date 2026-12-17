"use client";

import Link from "next/link";
import { useState } from "react";
import { IconChart, IconSearch } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { DEFAULT_ASSUMPTIONS } from "@/lib/finance";
import { CAPACITY_TERMS, capacityByTerm, maxPayment, maxPrice, type CapacityInput } from "@/lib/transparency/capacity";
import { PROVINCES, type Province, type SaleType } from "@/lib/transparency/taxes";
import { cn } from "@/lib/utils";
import { EquityNote, MobileSummary, TermField } from "./FinanceParts";
import { AmountField, Panel, ResultRow, Segmented, SelectField, ToolHeader, readAmount, useMoney } from "./MoneyUi";
import { SaveSimulation, ToolActions, ToolFromUrl, type ToolContext } from "./SaveSimulation";
import { mergeForm, savedPart } from "@/lib/transparency/forms";
import { clampTerm } from "@/lib/transparency/financing";

interface Form {
  mode: CapacityInput["mode"];
  payment: string;
  budget: string;
  running: string;
  down: string;
  tradeValue: string;
  tradeBalance: string;
  fees: string;
  province: Province;
  saleType: SaleType;
  rate: string;
  term: number;
}

const initialForm = (format: (n: number) => string): Form => ({
  mode: "payment",
  payment: "",
  budget: "",
  running: "",
  down: "",
  tradeValue: "",
  tradeBalance: "",
  fees: "",
  province: "QC",
  saleType: "dealer",
  rate: format(DEFAULT_ASSUMPTIONS.annualRate),
  term: DEFAULT_ASSUMPTIONS.termMonths,
});

function restoreForm(inputs: unknown, format: (n: number) => string): Form {
  const form = mergeForm(initialForm(format), savedPart(inputs, "form"));
  return { ...form, term: clampTerm(form.term) };
}

export function CapacityPage() {
  return <ToolFromUrl tool="capacity" render={(ctx) => <CapacityCalculator saved={ctx.saved} />} />;
}

export function CapacityCalculator({ saved = null }: Partial<ToolContext>) {
  const m = useT().money;
  const k = m.capacity;
  const d = m.fin;
  const o = m.own;
  const money = useMoney();
  const [form, setForm] = useState<Form>(() => (saved ? restoreForm(saved.inputs, money.number) : initialForm(money.number)));
  const set =
    <K extends keyof Form>(key: K) =>
    (value: Form[K]) =>
      setForm((f) => ({ ...f, [key]: value }));

  const input: CapacityInput = {
    mode: form.mode,
    payment: readAmount(form.payment),
    budget: readAmount(form.budget),
    running: readAmount(form.running),
    downPayment: readAmount(form.down),
    tradeValue: readAmount(form.tradeValue),
    tradeBalance: readAmount(form.tradeBalance),
    fees: readAmount(form.fees),
    province: form.province,
    saleType: form.saleType,
    annualRate: readAmount(form.rate, "annualRate"),
    termMonths: form.term,
  };
  const limit = maxPayment(input);
  const started = limit > 0 || input.downPayment > 0 || input.tradeValue > 0;
  const result = started ? maxPrice(input) : null;
  const byTerm = result ? capacityByTerm(input) : [];
  const equity = input.tradeValue - input.tradeBalance;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-10 pb-28 sm:px-6 lg:px-8 lg:pb-10">
      <ToolHeader
        icon={<IconChart className="h-5 w-5" />}
        title={k.title}
        subtitle={k.subtitle}
        action={
          <ToolActions onReset={() => setForm(initialForm(money.number))}>
            <SaveSimulation
              tool="capacity"
              defaultName={k.title}
              inputs={{ form }}
              summary={{ metric: "price", amount: result?.price ?? null }}
              saved={saved}
              onRestore={(inputs) => setForm(restoreForm(inputs, money.number))}
            />
          </ToolActions>
        }
      />

      <p className="mt-6 max-w-3xl rounded-xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900 ring-1 ring-amber-200">
        {k.notApproval}
      </p>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="space-y-5">
          <Panel title={k.budgetTitle}>
            <Segmented
              label={k.mode}
              value={form.mode}
              onChange={set("mode")}
              options={[
                { value: "payment", label: k.modePayment },
                { value: "budget", label: k.modeBudget },
              ]}
            />
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {form.mode === "payment" ? (
                <AmountField label={k.payment} suffix="$" value={form.payment} onChange={set("payment")} slider={{ max: 2_000, step: 25 }} />
              ) : (
                <>
                  <AmountField label={k.budget} suffix="$" value={form.budget} onChange={set("budget")} hint={k.budgetHint} />
                  <div>
                    <AmountField label={k.running} suffix="$" value={form.running} onChange={set("running")} hint={k.runningHint} />
                    <Link
                      href="/transparence-financiere/possession"
                      className="mt-1.5 inline-block text-xs font-semibold text-blue hover:text-blue-deep"
                    >
                      {k.runningLink}
                    </Link>
                  </div>
                </>
              )}
            </div>
            {form.mode === "budget" && input.budget > 0 && (
              <p className="mt-3 text-sm text-ink-soft">{k.available.replace("{amount}", money.exact(limit))}</p>
            )}
          </Panel>

          <Panel title={k.cashTitle}>
            <div className="grid gap-4 sm:grid-cols-3">
              <AmountField label={d.down} suffix="$" value={form.down} onChange={set("down")} />
              <AmountField label={k.tradeValue} suffix="$" value={form.tradeValue} onChange={set("tradeValue")} tip={m.tips.marketValue} />
              <AmountField label={k.tradeBalance} suffix="$" value={form.tradeBalance} onChange={set("tradeBalance")} />
            </div>
            {input.tradeValue > 0 && (
              <div className="mt-3">
                <EquityNote equity={equity} />
              </div>
            )}
          </Panel>

          <Panel title={k.loanTitle}>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label={d.province}
                value={form.province}
                onChange={set("province")}
                options={PROVINCES.map((p) => ({ value: p, label: d.provinces[p] }))}
              />
              <AmountField label={o.fees} suffix="$" value={form.fees} onChange={set("fees")} />
            </div>
            <div className="mt-4">
              <Segmented
                label={d.saleType}
                value={form.saleType}
                onChange={set("saleType")}
                options={[
                  { value: "dealer", label: d.dealer },
                  { value: "private", label: d.private },
                ]}
              />
            </div>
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
          </Panel>
        </div>

        <aside id="resultats" className="scroll-mt-24 space-y-4 lg:sticky lg:top-24" aria-live="polite">
          <div className="rounded-2xl bg-blue-navy p-5 text-white">
            {!started ? (
              <p className="py-10 text-center text-sm text-white/70">{k.res.empty}</p>
            ) : !result ? (
              <p className="py-10 text-center text-sm text-white/80">{k.res.none}</p>
            ) : (
              <>
                <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">{k.res.title}</p>
                <p className="tabular mt-1 font-display text-[2.4rem] leading-none font-bold tracking-tight">
                  {money.whole(result.price)}
                  <span className="ml-1.5 text-base font-semibold text-white/60">{k.res.beforeTax}</span>
                </p>
                <p className="mt-1.5 text-xs text-white/60">{k.res.hint}</p>
                <dl className="mt-4 divide-y divide-white/10 border-t border-white/10">
                  <ResultRow label={k.res.payment} value={`${money.exact(result.financing.payment)} ${d.res.per.monthly}`} />
                  <ResultRow
                    label={k.res.taxes}
                    value={money.exact(result.financing.taxes)}
                    hint={result.financing.taxLines.map((l) => `${d.taxNames[l.kind]} ${money.exact(l.amount)}`).join(" · ")}
                  />
                  <ResultRow label={k.res.totalAfterTax} value={money.exact(result.financing.totalAfterTax)} />
                  <ResultRow label={k.res.financed} value={money.exact(result.financing.amountFinanced)} />
                  <ResultRow label={k.res.interest} value={money.exact(result.financing.totalInterest)} />
                </dl>
                <Link
                  href={`/search?${new URLSearchParams({ category: "buy", priceMax: String(result.price) }).toString()}`}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold text-blue-navy transition-colors duration-200 hover:bg-blue-tint"
                >
                  <IconSearch className="h-4 w-4" /> {k.res.search}
                </Link>
                <p className="mt-2 text-center text-[11px] text-white/60">{k.res.searchHint.replace("{amount}", money.whole(result.price))}</p>
              </>
            )}
          </div>
        </aside>
      </div>

      {result && (
        <section className="mt-8 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
          <h2 className="font-display text-[16px] font-bold text-blue-navy">{k.terms.title}</h2>
          <p className="mt-0.5 text-xs text-muted">{k.terms.subtitle}</p>
          <div className="relative mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-[11px] font-bold tracking-wide text-ink-soft uppercase">
                  <th className="py-2 pr-3 text-left">{k.terms.colTerm}</th>
                  <th className="px-3 py-2 text-right">{k.terms.colPrice}</th>
                  <th className="py-2 pl-3 text-right">{k.terms.colInterest}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(CAPACITY_TERMS.includes(form.term as (typeof CAPACITY_TERMS)[number])
                  ? byTerm
                  : [...byTerm, ...capacityByTerm(input, [form.term])].sort((a, b) => a.termMonths - b.termMonths)
                ).map((row) => {
                  const current = row.termMonths === form.term;
                  return (
                    <tr key={row.termMonths} className={cn(current && "bg-blue-tint")}>
                      <th scope="row" className="py-2 pr-3 text-left font-normal text-ink">
                        <button
                          type="button"
                          onClick={() => set("term")(row.termMonths)}
                          className={cn("font-semibold hover:text-blue", current ? "text-blue-navy" : "text-ink")}
                        >
                          {k.terms.months.replace("{n}", String(row.termMonths))}
                        </button>
                        {current && <span className="ml-2 text-[11px] font-semibold text-blue">{k.terms.current}</span>}
                      </th>
                      <td className="tabular px-3 py-2 text-right font-semibold text-ink">{row.price === null ? "—" : money.whole(row.price)}</td>
                      <td className="tabular py-2 pl-3 text-right text-ink-soft">
                        {row.totalInterest === null ? "—" : money.whole(row.totalInterest)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <p className="mt-6 max-w-3xl text-xs leading-relaxed text-muted">{d.disclaimer}</p>

      {result && (
        <MobileSummary
          target="resultats"
          label={k.res.title}
          value={money.whole(result.price)}
          secondLabel={k.res.payment}
          secondValue={`${money.whole(result.financing.payment)} ${d.res.per.monthly}`}
        />
      )}
    </div>
  );
}
