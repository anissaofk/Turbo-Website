"use client";

import { useState } from "react";
import { IconCalculator } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { DEFAULT_ASSUMPTIONS } from "@/lib/finance";
import { clampTerm, compareTerms, computeFinancing, type FinancingInput, type FinancingResult, type Frequency } from "@/lib/transparency/financing";
import { PROVINCES, defaultTaxes, taxNeedsCheck, type Province, type SaleType } from "@/lib/transparency/taxes";
import { CapitalInterestChart, TermComparison } from "./FinanceCharts";
import { Amortization, EquityNote, LoanPanel, MobileSummary, TaxRow, type TaxDraft } from "./FinanceParts";
import { AmountField, Panel, ResultRow, Segmented, SelectField, ToolHeader, readAmount, useMoney } from "./MoneyUi";
import { SaveSimulation, ToolActions, ToolFromUrl, type ToolContext } from "./SaveSimulation";
import { mergeForm, restoreTaxDrafts, savedPart } from "@/lib/transparency/forms";
import type { ListingPrefill } from "@/lib/transparency/listing";

/* ------------------------------------------------------------------ */
/* État du formulaire                                                  */
/* ------------------------------------------------------------------ */

const FEE_GROUPS = {
  fees: ["admin", "financing", "other"],
  protections: ["warranty", "protection", "insurance"],
} as const;
const FEE_IDS = [...FEE_GROUPS.fees, ...FEE_GROUPS.protections];
type FeeId = (typeof FEE_IDS)[number];

/**
 * Taxable par défaut, sauf les primes d'assurance et les frais liés au crédit.
 * Les frais liés au crédit comptent dans le coût du financement.
 */
const FEE_TAXABLE: Record<FeeId, boolean> = {
  admin: true,
  financing: false,
  other: true,
  warranty: true,
  protection: true,
  insurance: false,
};

type Condition = "new" | "used";

interface Form {
  price: string;
  condition: Condition;
  saleType: SaleType;
  province: Province;
  down: string;
  tradeValue: string;
  tradeBalance: string;
  rate: string;
  term: number;
  frequency: Frequency;
  fees: Record<FeeId, { amount: string; taxable: boolean }>;
  /** Taux modifiés à la main ; null = valeurs par défaut de la province */
  taxes: TaxDraft[] | null;
}

function initialForm(format: (n: number) => string, listing: ListingPrefill | null = null): Form {
  return {
    price: listing ? String(listing.price) : "",
    condition: listing?.isNew ? "new" : "used",
    saleType: listing?.saleType ?? "dealer",
    province: listing?.province ?? "QC",
    down: "",
    tradeValue: "",
    tradeBalance: "",
    rate: format(DEFAULT_ASSUMPTIONS.annualRate),
    term: DEFAULT_ASSUMPTIONS.termMonths,
    frequency: DEFAULT_ASSUMPTIONS.frequency,
    fees: Object.fromEntries(FEE_IDS.map((id) => [id, { amount: "", taxable: FEE_TAXABLE[id] }])) as Form["fees"],
    taxes: null,
  };
}

/* ------------------------------------------------------------------ */
/* Calculateur                                                         */
/* ------------------------------------------------------------------ */

/** Saisie enregistrée → formulaire (clés et valeurs vérifiées) */
function restoreForm(inputs: unknown, format: (n: number) => string): Form {
  const raw = savedPart(inputs, "form");
  const form = mergeForm(initialForm(format), raw);
  return { ...form, term: clampTerm(form.term), taxes: restoreTaxDrafts(savedPart(raw, "taxes")) };
}

export function FinancingPage() {
  return <ToolFromUrl tool="financing" render={(ctx) => <FinancingCalculator {...ctx} />} />;
}

export function FinancingCalculator({ listing = null, saved = null }: Partial<ToolContext>) {
  const m = useT().money;
  const d = m.fin;
  const money = useMoney();
  const [form, setForm] = useState<Form>(() => (saved ? restoreForm(saved.inputs, money.number) : initialForm(money.number, listing)));

  const price = readAmount(form.price);
  const taxDrafts: TaxDraft[] =
    form.taxes ?? defaultTaxes(form.province, form.saleType, price).map((l) => ({ ...l, rate: money.number(l.rate) }));

  const input: FinancingInput = {
    price,
    downPayment: readAmount(form.down),
    tradeValue: readAmount(form.tradeValue),
    tradeBalance: readAmount(form.tradeBalance),
    annualRate: readAmount(form.rate, "annualRate"),
    termMonths: form.term,
    frequency: form.frequency,
    fees: FEE_IDS.map((id) => ({
      amount: readAmount(form.fees[id].amount),
      taxable: form.fees[id].taxable,
      financeCharge: id === "financing",
    })),
    taxes: taxDrafts.map((l) => ({ kind: l.kind, rate: readAmount(l.rate, "taxRate"), tradeCredit: l.tradeCredit })),
  };
  const result = computeFinancing(input);
  const terms = price > 0 && result.amountFinanced > 0 ? compareTerms(input) : [];

  const set =
    <K extends keyof Form>(key: K) =>
    (value: Form[K]) =>
      setForm((f) => ({ ...f, [key]: value }));
  const setTax = (i: number, patch: Partial<TaxDraft>) =>
    setForm((f) => ({ ...f, taxes: taxDrafts.map((l, j) => (j === i ? { ...l, ...patch } : l)) }));
  const setFee = (id: FeeId, patch: Partial<Form["fees"][FeeId]>) =>
    setForm((f) => ({ ...f, fees: { ...f.fees, [id]: { ...f.fees[id], ...patch } } }));

  const feeList = (ids: readonly FeeId[]) => (
    <ul className="space-y-3">
      {ids.map((id) => (
        <li key={id} className="grid items-end gap-x-4 gap-y-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <AmountField
            label={d.feeNames[id]}
            suffix="$"
            value={form.fees[id].amount}
            onChange={(amount) => setFee(id, { amount })}
            tip={id === "financing" ? m.tips.costOfCredit : undefined}
          />
          <label className="flex min-h-[2.6rem] items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={form.fees[id].taxable} onChange={(e) => setFee(id, { taxable: e.target.checked })} />
            {d.taxable}
          </label>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-10 pb-28 sm:px-6 lg:px-8 lg:pb-10">
      <ToolHeader
        icon={<IconCalculator className="h-5 w-5" />}
        title={d.title}
        subtitle={d.subtitle}
        action={
          <ToolActions onReset={() => setForm(initialForm(money.number, listing))}>
            <SaveSimulation
              tool="financing"
              defaultName={listing?.name ?? (price > 0 ? `${d.title} · ${money.whole(price)}` : d.title)}
              inputs={{ form }}
              summary={{ metric: "payment", amount: price > 0 ? result.monthlyEquivalent : null }}
              listingIds={listing ? [listing.id] : (saved?.listing_ids ?? [])}
              saved={saved}
              onRestore={(inputs) => setForm(restoreForm(inputs, money.number))}
            />
          </ToolActions>
        }
      />

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="space-y-5">
          {/* Véhicule */}
          <Panel title={d.vehicle}>
            <div className="grid gap-4 sm:grid-cols-2">
              <AmountField label={d.price} suffix="$" value={form.price} onChange={set("price")} slider={{ max: 150_000, step: 500 }} />
              <SelectField
                label={d.province}
                value={form.province}
                onChange={(province) => setForm((f) => ({ ...f, province, taxes: null }))}
                options={PROVINCES.map((p) => ({ value: p, label: d.provinces[p] }))}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
              <Segmented
                label={d.condition}
                value={form.condition}
                onChange={(condition) =>
                  setForm((f) => ({ ...f, condition, saleType: condition === "new" ? "dealer" : f.saleType, taxes: null }))
                }
                options={[
                  { value: "used", label: d.used },
                  { value: "new", label: d.new },
                ]}
              />
              <Segmented
                label={d.saleType}
                value={form.saleType}
                onChange={(saleType) => setForm((f) => ({ ...f, saleType, taxes: null }))}
                options={[
                  { value: "dealer", label: d.dealer },
                  { value: "private", label: d.private, disabled: form.condition === "new" },
                ]}
              />
            </div>
            {form.condition === "new" && <p className="mt-2 text-xs text-muted">{d.newDealerOnly}</p>}
          </Panel>

          {/* Taxes */}
          <Panel
            title={d.taxesTitle}
            hint={d.taxSource}
            aside={
              form.taxes && (
                <button type="button" onClick={() => set("taxes")(null)} className="text-xs font-semibold text-blue hover:text-blue-deep">
                  {d.restore}
                </button>
              )
            }
          >
            {taxDrafts.length === 0 ? (
              <p className="rounded-xl bg-paper px-3.5 py-3 text-sm text-ink-soft">{d.noTax}</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl ring-1 ring-line">
                {taxDrafts.map((line, i) => (
                  <TaxRow
                    key={line.kind}
                    line={line}
                    base={result.taxLines[i]?.base ?? 0}
                    amount={result.taxLines[i]?.amount ?? 0}
                    onRate={(rate) => setTax(i, { rate })}
                    onCredit={(tradeCredit) => setTax(i, { tradeCredit })}
                  />
                ))}
              </ul>
            )}
            {form.taxes && <p className="mt-2 text-xs font-semibold text-amber-700">{d.customized}</p>}
            <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-muted">
              {form.saleType === "private" && taxDrafts.length > 0 && <p>{d.privateNote}</p>}
              {form.province === "BC" && <p>{d.bcNote}</p>}
              {form.saleType === "dealer" && taxNeedsCheck(form.province) && <p className="text-amber-700">{d.verifyNote}</p>}
            </div>
          </Panel>

          {/* Mise de fonds et échange */}
          <Panel title={d.tradeTitle}>
            <div className="grid gap-4 sm:grid-cols-3">
              <AmountField label={d.down} suffix="$" value={form.down} onChange={set("down")} slider={{ max: 50_000, step: 250 }} />
              <AmountField label={d.tradeValue} suffix="$" value={form.tradeValue} onChange={set("tradeValue")} slider={{ max: 80_000, step: 250 }} />
              <AmountField
                label={d.tradeBalance}
                suffix="$"
                value={form.tradeBalance}
                onChange={set("tradeBalance")}
                slider={{ max: 80_000, step: 250 }}
              />
            </div>
            {(input.tradeValue > 0 || input.tradeBalance > 0) && <EquityNote equity={result.equity} />}
          </Panel>

          <LoanPanel
            title={d.loanTitle}
            rate={form.rate}
            onRate={set("rate")}
            term={form.term}
            onTerm={set("term")}
            frequency={form.frequency}
            onFrequency={set("frequency")}
          />

          <Panel title={d.feesTitle} hint={d.feesHint}>
            {feeList(FEE_GROUPS.fees)}
          </Panel>
          <Panel title={d.protTitle} hint={d.feesHint}>
            {feeList(FEE_GROUPS.protections)}
          </Panel>
        </div>

        <Results result={result} frequency={form.frequency} term={form.term} hasPrice={price > 0} />
      </div>

      {price > 0 && result.schedule.length > 0 && (
        <>
          <div className="mt-8 grid gap-5 lg:grid-cols-2">
            <CapitalInterestChart result={result} />
            <TermComparison rows={terms} current={form.term} frequency={form.frequency} onChoose={set("term")} />
          </div>
          <Amortization result={result} />
        </>
      )}

      <p className="mt-6 max-w-3xl text-xs leading-relaxed text-muted">{d.disclaimer}</p>

      {price > 0 && (
        <MobileSummary
          target="resultats"
          label={d.res.payment}
          value={`${money.exact(result.payment)} ${d.res.per[form.frequency]}`}
          secondLabel={d.res.acquisition}
          secondValue={money.whole(result.acquisitionCost)}
        />
      )}
    </div>
  );
}

function Results({ result, frequency, term, hasPrice }: { result: FinancingResult; frequency: Frequency; term: number; hasPrice: boolean }) {
  const m = useT().money;
  const d = m.fin;
  const r = d.res;
  const money = useMoney();
  return (
    <aside id="resultats" className="scroll-mt-24 rounded-2xl bg-blue-navy p-5 text-white lg:sticky lg:top-24" aria-live="polite">
      {!hasPrice ? (
        <p className="py-10 text-center text-sm text-white/70">{r.empty}</p>
      ) : (
        <>
          <p className="text-xs font-semibold tracking-wide text-white/60 uppercase">{r.payment}</p>
          {result.amountFinanced > 0 ? (
            <>
              <p className="tabular mt-1 font-display text-[2.4rem] leading-none font-bold tracking-tight">
                {money.exact(result.payment)}
                <span className="ml-1.5 text-base font-semibold text-white/60">{r.per[frequency]}</span>
              </p>
              <p className="mt-1.5 text-xs text-white/60">
                {r.count.replace("{n}", String(result.periods)).replace("{months}", String(term))}
                {frequency !== "monthly" && <> · {r.monthlyEq.replace("{amount}", money.exact(result.monthlyEquivalent))}</>}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-white/80">{r.surplus.replace("{amount}", money.exact(result.surplus))}</p>
          )}

          <dl className="mt-4 divide-y divide-white/10 border-t border-white/10">
            <ResultRow label={r.priceBeforeTax} value={money.exact(result.priceBeforeTax)} />
            <ResultRow
              label={r.taxes}
              value={money.exact(result.taxes)}
              hint={
                result.taxLines.length > 1
                  ? result.taxLines.map((l) => `${d.taxNames[l.kind]} ${money.exact(l.amount)}`).join(" · ")
                  : undefined
              }
            />
            <ResultRow label={r.totalAfterTax} value={money.exact(result.totalAfterTax)} />
            {result.equity !== 0 && <ResultRow label={r.equity} value={money.exact(result.equity)} />}
            <ResultRow
              label={r.financed}
              tip={m.tips.financed}
              value={money.exact(result.amountFinanced)}
              hint={result.negativeEquity > 0 ? r.rolled.replace("{amount}", money.exact(result.negativeEquity)) : undefined}
            />
            <ResultRow label={r.interest} value={money.exact(result.totalInterest)} />
            <ResultRow label={r.costOfCredit} hint={r.costOfCreditHint} tip={m.tips.costOfCredit} value={money.exact(result.costOfCredit)} />
            {result.amountFinanced > 0 && <ResultRow label={r.totalPayments} value={money.exact(result.totalPayments)} />}
            <ResultRow
              label={r.acquisition}
              hint={r.acquisitionHint}
              tip={m.tips.acquisition}
              value={money.exact(result.acquisitionCost)}
              strong
            />
          </dl>
        </>
      )}
    </aside>
  );
}
