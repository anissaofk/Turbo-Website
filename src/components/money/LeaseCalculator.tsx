"use client";

import { clampLeaseTerm } from "@/lib/transparency/lease";
import { useState } from "react";
import { IconCalendar } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { DEFAULT_ASSUMPTIONS } from "@/lib/finance";
import type { Frequency } from "@/lib/transparency/financing";
import {
  LEASE_TERM_MAX,
  LEASE_TERM_MIN,
  LEASE_TERMS,
  compareLeaseFinance,
  computeLease,
  type LeaseInput,
  type LeaseResult,
} from "@/lib/transparency/lease";
import { PROVINCES, defaultTaxes, taxNeedsCheck, type Province } from "@/lib/transparency/taxes";
import { cn } from "@/lib/utils";
import { EquityNote, MobileSummary, TaxRow, TermField } from "./FinanceParts";
import { AmountField, InfoTip, Panel, ResultRow, Segmented, SelectField, ToolHeader, readAmount, useMoney } from "./MoneyUi";
import { SaveSimulation, ToolActions, ToolFromUrl, type ToolContext } from "./SaveSimulation";
import { mergeForm, savedPart } from "@/lib/transparency/forms";

interface Form {
  price: string;
  province: Province;
  residualMode: "amount" | "percent";
  residual: string;
  down: string;
  tradeValue: string;
  tradeBalance: string;
  rate: string;
  term: number;
  frequency: Frequency;
  kmAllowed: string;
  kmExpected: string;
  excessKm: string;
  fees: string;
  buyoutFee: string;
}

const initialForm = (format: (n: number) => string): Form => ({
  price: "",
  province: "QC",
  residualMode: "percent",
  residual: "",
  down: "",
  tradeValue: "",
  tradeBalance: "",
  rate: format(DEFAULT_ASSUMPTIONS.annualRate),
  term: 48,
  frequency: "monthly",
  // Sans séparateur de milliers : Node et le navigateur n'utilisent pas la même espace (hydratation)
  kmAllowed: "20000",
  kmExpected: "",
  excessKm: "",
  fees: "",
  buyoutFee: "",
});

function restoreForm(inputs: unknown, format: (n: number) => string): Form {
  const form = mergeForm(initialForm(format), savedPart(inputs, "form"));
  return { ...form, term: clampLeaseTerm(form.term) };
}

export function LeasePage() {
  return <ToolFromUrl tool="lease" render={(ctx) => <LeaseCalculator saved={ctx.saved} />} />;
}

export function LeaseCalculator({ saved = null }: Partial<ToolContext>) {
  const m = useT().money;
  const d = m.fin;
  const l = m.lease;
  const money = useMoney();
  const [form, setForm] = useState<Form>(() => (saved ? restoreForm(saved.inputs, money.number) : initialForm(money.number)));
  const set =
    <K extends keyof Form>(key: K) =>
    (value: Form[K]) =>
      setForm((f) => ({ ...f, [key]: value }));

  const price = readAmount(form.price);
  const residualRaw = readAmount(form.residual, form.residualMode === "percent" ? "percent" : "amount");
  const taxes = defaultTaxes(form.province, "dealer", price);
  const input: LeaseInput = {
    price,
    fees: readAmount(form.fees),
    downPayment: readAmount(form.down),
    tradeValue: readAmount(form.tradeValue),
    tradeBalance: readAmount(form.tradeBalance),
    residual: { mode: form.residualMode, value: residualRaw },
    annualRate: readAmount(form.rate, "annualRate"),
    termMonths: form.term,
    frequency: form.frequency,
    taxes,
    kmAllowed: readAmount(form.kmAllowed, "kmPerYear"),
    kmExpected: readAmount(form.kmExpected, "kmPerYear"),
    excessKmCharge: readAmount(form.excessKm),
    buyoutFee: readAmount(form.buyoutFee),
  };
  const result = computeLease(input);
  const ready = price > 0 && residualRaw > 0 && !result.invalidResidual;
  const comparison = ready ? compareLeaseFinance(input, result) : null;

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-10 pb-28 sm:px-6 lg:px-8 lg:pb-10">
      <ToolHeader
        icon={<IconCalendar className="h-5 w-5" />}
        title={l.title}
        subtitle={l.subtitle}
        action={
          <ToolActions onReset={() => setForm(initialForm(money.number))}>
            <SaveSimulation
              tool="lease"
              defaultName={price > 0 ? `${l.title} · ${money.whole(price)}` : l.title}
              inputs={{ form }}
              summary={{ metric: "payment", amount: ready ? result.monthlyEquivalent : null }}
              saved={saved}
              onRestore={(inputs) => setForm(restoreForm(inputs, money.number))}
            />
          </ToolActions>
        }
      />

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="space-y-5">
          <Panel title={l.vehicle}>
            <div className="grid gap-4 sm:grid-cols-2">
              <AmountField label={d.price} suffix="$" value={form.price} onChange={set("price")} slider={{ max: 150_000, step: 500 }} />
              <SelectField
                label={d.province}
                value={form.province}
                onChange={set("province")}
                options={PROVINCES.map((p) => ({ value: p, label: d.provinces[p] }))}
              />
              <div className="sm:col-span-2">
                <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <AmountField
                    label={l.residual}
                    suffix={form.residualMode === "percent" ? "%" : "$"}
                    value={form.residual}
                    onChange={set("residual")}
                    hint={l.residualHint}
                    tip={l.tips.residual}
                    limit={form.residualMode === "percent" ? "percent" : "amount"}
                    slider={form.residualMode === "percent" ? { max: 80, step: 0.5 } : { max: 100_000, step: 250 }}
                  />
                  <Segmented
                    label={l.residualMode}
                    value={form.residualMode}
                    onChange={(residualMode) => setForm((f) => ({ ...f, residualMode, residual: "" }))}
                    options={[
                      { value: "percent", label: l.percent },
                      { value: "amount", label: l.dollars },
                    ]}
                  />
                </div>
                {price > 0 && residualRaw > 0 && (
                  <p className="mt-2 text-sm text-ink-soft">
                    {l.residualOf
                      .replace("{amount}", money.exact(result.residual))
                      .replace("{p}", money.number(result.residualPercent))}
                  </p>
                )}
              </div>
            </div>
          </Panel>

          <Panel title={d.tradeTitle}>
            <div className="grid gap-4 sm:grid-cols-3">
              <AmountField label={d.down} suffix="$" value={form.down} onChange={set("down")} slider={{ max: 30_000, step: 250 }} />
              <AmountField label={d.tradeValue} suffix="$" value={form.tradeValue} onChange={set("tradeValue")} />
              <AmountField label={d.tradeBalance} suffix="$" value={form.tradeBalance} onChange={set("tradeBalance")} />
            </div>
            {(input.tradeValue > 0 || input.tradeBalance > 0) && <EquityNote equity={result.equity} />}
          </Panel>

          <Panel title={l.contract}>
            <div className="grid gap-4 sm:grid-cols-2">
              <AmountField
                label={d.annualRate}
                suffix="%"
                value={form.rate}
                onChange={set("rate")}
                badge={m.assumption}
                hint={l.rateHint}
                tip={m.tips.rate}
                slider={{ max: 15, step: 0.05 }}
                limit="annualRate"
              />
              <TermField
                label={l.term}
                value={form.term}
                onChange={set("term")}
                min={LEASE_TERM_MIN}
                max={LEASE_TERM_MAX}
                chips={LEASE_TERMS}
              />
            </div>
            <div className="mt-4">
              <Segmented
                label={d.frequency}
                value={form.frequency}
                onChange={set("frequency")}
                options={[
                  { value: "weekly", label: d.weekly },
                  { value: "biweekly", label: d.biweekly },
                  { value: "monthly", label: d.monthly },
                ]}
              />
            </div>
          </Panel>

          <Panel title={l.km}>
            <div className="grid gap-4 sm:grid-cols-3">
              <AmountField label={l.kmAllowed} suffix="km" value={form.kmAllowed} onChange={set("kmAllowed")} limit="kmPerYear" />
              <AmountField
                label={l.kmExpected}
                suffix="km"
                value={form.kmExpected}
                onChange={set("kmExpected")}
                hint={l.kmExpectedHint}
                limit="kmPerYear"
              />
              <AmountField label={l.excessKm} suffix="$" value={form.excessKm} onChange={set("excessKm")} hint={l.excessKmHint} />
            </div>
          </Panel>

          <Panel title={l.fees}>
            <div className="grid gap-4 sm:grid-cols-2">
              <AmountField label={l.leaseFees} suffix="$" value={form.fees} onChange={set("fees")} />
              <AmountField label={l.buyoutFee} suffix="$" value={form.buyoutFee} onChange={set("buyoutFee")} hint={l.buyoutFeeHint} />
            </div>
          </Panel>

          <Panel title={d.taxesTitle} hint={d.taxSource}>
            {taxes.length > 0 && (
              <ul className="divide-y divide-line rounded-xl ring-1 ring-line">
                {taxes.map((line) => (
                  <TaxRow
                    key={line.kind}
                    line={{ ...line, rate: money.number(line.rate) }}
                    base={result.paymentBeforeTax}
                    amount={Math.round(((result.paymentBeforeTax * line.rate) / 100) * 100) / 100}
                    showCredit={false}
                  />
                ))}
              </ul>
            )}
            {taxNeedsCheck(form.province) && <p className="mt-3 text-xs text-amber-700">{d.verifyNote}</p>}
          </Panel>
        </div>

        <LeaseResults result={result} ready={ready} frequency={form.frequency} missingResidual={price > 0 && residualRaw <= 0} />
      </div>

      {comparison && <LeaseVsFinance comparison={comparison} months={result.termMonths} frequency={form.frequency} />}

      <section className="mt-6 rounded-2xl bg-paper p-4 ring-1 ring-line sm:p-5">
        <h2 className="text-sm font-bold text-ink">{l.hypotheses.title}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-ink-soft">
          {l.hypotheses.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      <p className="mt-4 max-w-3xl text-xs leading-relaxed text-muted">{d.disclaimer}</p>

      {ready && (
        <MobileSummary
          target="resultats"
          label={l.res.afterTax}
          value={`${money.exact(result.paymentAfterTax)} ${d.res.per[form.frequency]}`}
          secondLabel={l.res.total}
          secondValue={money.whole(result.totalLeaseCost)}
        />
      )}
    </div>
  );
}

function LeaseResults({
  result,
  ready,
  frequency,
  missingResidual,
}: {
  result: LeaseResult;
  ready: boolean;
  frequency: Frequency;
  missingResidual: boolean;
}) {
  const m = useT().money;
  const l = m.lease;
  const r = l.res;
  const per = m.fin.res.per[frequency];
  const money = useMoney();
  return (
    <aside id="resultats" className="scroll-mt-24 rounded-2xl bg-blue-navy p-5 text-white lg:sticky lg:top-24" aria-live="polite">
      {!ready ? (
        <p className="py-10 text-center text-sm text-white/70">
          {result.invalidResidual ? l.invalidResidual : missingResidual ? l.residualMissing : r.empty}
        </p>
      ) : (
        <>
          <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">{r.afterTax}</p>
          <p className="tabular mt-1 font-display text-[2.4rem] leading-none font-bold tracking-tight">
            {money.exact(result.paymentAfterTax)}
            <span className="ml-1.5 text-base font-semibold text-white/60">{per}</span>
          </p>
          <p className="mt-1.5 text-xs text-white/60">
            {m.fin.res.count.replace("{n}", String(result.periods)).replace("{months}", String(result.termMonths))}
          </p>
          <dl className="mt-4 divide-y divide-white/10 border-t border-white/10">
            <ResultRow label={r.beforeTax} value={money.exact(result.paymentBeforeTax)} />
            <ResultRow label={r.taxes} value={money.exact(result.paymentTax)} />
            <ResultRow label={r.atSigning} hint={r.atSigningHint} value={money.exact(result.dueAtSigning)} />
            <ResultRow label={r.capCost} tip={l.tips.capCost} value={money.exact(result.capCost)} />
            <ResultRow label={r.depreciation} value={money.exact(result.depreciation)} />
            <ResultRow label={r.rentCharge} tip={l.tips.rentCharge} value={money.exact(result.rentCharge)} />
            {result.excessKm > 0 && (
              <ResultRow
                label={r.excessKm}
                value={r.excessKmValue.replace("{km}", money.number(result.excessKm)).replace("{amount}", money.exact(result.excessKmCost))}
              />
            )}
            <ResultRow label={r.total} hint={r.totalHint} value={money.exact(result.totalLeaseCost)} strong />
            <ResultRow label={r.buyout} hint={r.buyoutHint} tip={l.tips.buyout} value={money.exact(result.buyoutPrice)} />
            <ResultRow label={r.totalBuyout} hint={r.totalBuyoutHint} value={money.exact(result.totalIfBuyout)} strong />
          </dl>
        </>
      )}
    </aside>
  );
}

function LeaseVsFinance({
  comparison,
  months,
  frequency,
}: {
  comparison: ReturnType<typeof compareLeaseFinance>;
  months: number;
  frequency: Frequency;
}) {
  const m = useT().money;
  const c = m.lease.cmp;
  const per = m.fin.res.per[frequency];
  const money = useMoney();
  const options = [
    { id: "lease", label: c.lease, data: comparison.lease, own: false },
    { id: "buyout", label: c.buyout, data: comparison.buyout, own: true },
    { id: "financing", label: c.finance, data: comparison.financing, own: true },
  ] as const;
  const lowest = Math.min(...options.map((o) => o.data.netCost));
  const max = Math.max(...options.map((o) => o.data.netCost), 1);

  return (
    <section className="mt-8 rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <h2 className="title-block">{c.title}</h2>
      <p className="mt-0.5 text-sm text-muted">{c.subtitle.replace("{months}", String(months))}</p>
      <div className="mt-5 grid gap-4 md:grid-cols-3">
        {options.map((o) => {
          const best = o.data.netCost === lowest;
          return (
            <article key={o.id} className={cn("rounded-2xl p-4 ring-1", best ? "bg-blue-tint ring-blue/30" : "ring-line")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-[16px] font-bold text-blue-navy">{o.label}</h3>
                {best && <span className="rounded-full bg-blue px-2 py-0.5 text-[10px] font-bold text-white">{c.lowest}</span>}
              </div>
              <p className="mt-0.5 text-xs text-muted">{o.own ? c.own : c.notOwn}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">{c.payment}</dt>
                  <dd className="tabular font-semibold text-ink">
                    {money.exact(o.data.payment)} <span className="text-xs font-normal text-muted">{per}</span>
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">{c.outlay}</dt>
                  <dd className="tabular font-semibold text-ink">{money.whole(o.data.outlay)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-ink-soft">{c.valueAtEnd}</dt>
                  <dd className="tabular font-semibold text-ink">{o.own ? money.whole(o.data.valueAtEnd) : "—"}</dd>
                </div>
                <div className="flex justify-between gap-3 border-t border-line pt-2">
                  <dt className="flex items-center gap-1.5 font-semibold text-ink">
                    {c.netCost} <InfoTip term={c.netCost} text={c.netCostHint} />
                  </dt>
                  <dd className="tabular font-display text-base font-bold text-blue-navy">{money.whole(o.data.netCost)}</dd>
                </div>
              </dl>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-paper-deep" aria-hidden>
                <span className="block h-full rounded-full bg-blue" style={{ width: `${(o.data.netCost / max) * 100}%` }} />
              </div>
            </article>
          );
        })}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted">{c.assumption}</p>
    </section>
  );
}
