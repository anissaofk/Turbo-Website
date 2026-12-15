"use client";

import { clampTerm } from "@/lib/transparency/financing";
import { useState } from "react";
import { IconSwap } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { DEFAULT_ASSUMPTIONS } from "@/lib/finance";
import type { Frequency } from "@/lib/transparency/financing";
import { PROVINCES, defaultTaxes, taxNeedsCheck, type Province, type SaleType } from "@/lib/transparency/taxes";
import { computeTradeIn, type TradeInResult } from "@/lib/transparency/tradein";
import { cn } from "@/lib/utils";
import { EquityNote, LoanPanel, MobileSummary, TaxRow } from "./FinanceParts";
import { AmountField, InfoTip, Panel, ResultRow, Segmented, SelectField, ToolHeader, readAmount, useMoney } from "./MoneyUi";
import { SaveSimulation, ToolActions, ToolFromUrl, type ToolContext } from "./SaveSimulation";
import { mergeForm, savedPart } from "@/lib/transparency/forms";

interface Form {
  marketValue: string;
  offer: string;
  balance: string;
  nextPrice: string;
  extraDown: string;
  province: Province;
  saleType: SaleType;
  rate: string;
  term: number;
  frequency: Frequency;
}

const initialForm = (format: (n: number) => string): Form => ({
  marketValue: "",
  offer: "",
  balance: "",
  nextPrice: "",
  extraDown: "",
  province: "QC",
  saleType: "dealer",
  rate: format(DEFAULT_ASSUMPTIONS.annualRate),
  term: DEFAULT_ASSUMPTIONS.termMonths,
  frequency: DEFAULT_ASSUMPTIONS.frequency,
});

function restoreForm(inputs: unknown, format: (n: number) => string): Form {
  const form = mergeForm(initialForm(format), savedPart(inputs, "form"));
  return { ...form, term: clampTerm(form.term) };
}

export function TradeInPage() {
  return <ToolFromUrl tool="tradein" render={(ctx) => <TradeInCalculator saved={ctx.saved} />} />;
}

export function TradeInCalculator({ saved = null }: Partial<ToolContext>) {
  const m = useT().money;
  const d = m.fin;
  const t = m.tradein;
  const money = useMoney();
  const [form, setForm] = useState<Form>(() => (saved ? restoreForm(saved.inputs, money.number) : initialForm(money.number)));
  const set =
    <K extends keyof Form>(key: K) =>
    (value: Form[K]) =>
      setForm((f) => ({ ...f, [key]: value }));

  const nextPrice = readAmount(form.nextPrice);
  const offer = readAmount(form.offer);
  const taxes = defaultTaxes(form.province, form.saleType, nextPrice);
  const result = computeTradeIn({
    marketValue: readAmount(form.marketValue),
    offer,
    balance: readAmount(form.balance),
    nextPrice,
    extraDown: readAmount(form.extraDown),
    annualRate: readAmount(form.rate, "annualRate"),
    termMonths: form.term,
    frequency: form.frequency,
    taxes,
  });
  const ready = nextPrice > 0 && (offer > 0 || readAmount(form.balance) > 0);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pt-10 pb-28 sm:px-6 lg:px-8 lg:pb-10">
      <ToolHeader
        icon={<IconSwap className="h-5 w-5" />}
        title={t.title}
        subtitle={t.subtitle}
        action={
          <ToolActions onReset={() => setForm(initialForm(money.number))}>
            <SaveSimulation
              tool="tradein"
              defaultName={t.title}
              inputs={{ form }}
              summary={{ metric: "equity", amount: ready ? result.equity : null }}
              saved={saved}
              onRestore={(inputs) => setForm(restoreForm(inputs, money.number))}
            />
          </ToolActions>
        }
      />

      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(320px,400px)]">
        <div className="space-y-5">
          <Panel title={t.current}>
            <div className="grid gap-4 sm:grid-cols-3">
              <AmountField
                label={t.offer}
                suffix="$"
                value={form.offer}
                onChange={set("offer")}
                slider={{ max: 80_000, step: 250 }}
                tip={m.tips.equity}
              />
              <AmountField label={t.balance} suffix="$" value={form.balance} onChange={set("balance")} slider={{ max: 80_000, step: 250 }} />
              <AmountField
                label={t.marketValue}
                suffix="$"
                value={form.marketValue}
                onChange={set("marketValue")}
                hint={t.marketHint}
                tip={m.tips.marketValue}
              />
            </div>
            {(offer > 0 || readAmount(form.balance) > 0) && <EquityNote equity={result.equity} />}
          </Panel>

          <Panel title={t.next}>
            <div className="grid gap-4 sm:grid-cols-2">
              <AmountField label={t.nextPrice} suffix="$" value={form.nextPrice} onChange={set("nextPrice")} slider={{ max: 150_000, step: 500 }} />
              <AmountField label={t.extraDown} suffix="$" value={form.extraDown} onChange={set("extraDown")} slider={{ max: 50_000, step: 250 }} />
              <SelectField
                label={d.province}
                value={form.province}
                onChange={set("province")}
                options={PROVINCES.map((p) => ({ value: p, label: d.provinces[p] }))}
              />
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
            {taxes.length > 0 && (
              <ul className="mt-4 divide-y divide-line rounded-xl ring-1 ring-line">
                {result.financing.taxLines.map((line) => (
                  <TaxRow key={line.kind} line={{ ...line, rate: money.number(line.rate) }} base={line.base} amount={line.amount} />
                ))}
              </ul>
            )}
            <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-muted">
              <p>{t.taxesUsed}</p>
              {form.saleType === "private" && <p>{t.privateNoTrade}</p>}
              {form.saleType === "dealer" && taxNeedsCheck(form.province) && <p className="text-amber-700">{d.verifyNote}</p>}
            </div>
          </Panel>

          <LoanPanel
            title={t.loan}
            rate={form.rate}
            onRate={set("rate")}
            term={form.term}
            onTerm={set("term")}
            frequency={form.frequency}
            onFrequency={set("frequency")}
          />
        </div>

        <TradeResults result={result} ready={ready} frequency={form.frequency} hasMarket={readAmount(form.marketValue) > 0} />
      </div>

      {ready && result.transferredDebt > 0 && (
        <div role="note" className="mt-6 rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-200 sm:p-5">
          <p className="font-display text-[15px] font-bold">{t.warningTitle}</p>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed">
            {t.warning
              .replace("{debt}", money.exact(result.transferredDebt))
              .replace("{payment}", `${money.exact(result.paymentImpact)} ${d.res.per[form.frequency]}`)
              .replace("{interest}", money.exact(result.extraInterest))}
          </p>
        </div>
      )}

      <p className="mt-6 max-w-3xl text-xs leading-relaxed text-muted">{d.disclaimer}</p>

      {ready && (
        <MobileSummary
          target="resultats"
          label={result.equity >= 0 ? t.equityPos : t.equityNeg}
          value={money.exact(result.equity)}
          secondLabel={t.payment}
          secondValue={`${money.exact(result.financing.payment)} ${d.res.per[form.frequency]}`}
        />
      )}
    </div>
  );
}

function TradeResults({
  result,
  ready,
  frequency,
  hasMarket,
}: {
  result: TradeInResult;
  ready: boolean;
  frequency: Frequency;
  hasMarket: boolean;
}) {
  const m = useT().money;
  const t = m.tradein;
  const per = m.fin.res.per[frequency];
  const money = useMoney();
  const gap = result.privateSaleGap;
  return (
    <aside id="resultats" className="scroll-mt-24 rounded-2xl bg-blue-navy p-5 text-white lg:sticky lg:top-24" aria-live="polite">
      {!ready ? (
        <p className="py-10 text-center text-sm text-white/70">{t.empty}</p>
      ) : (
        <>
          <p className="flex items-center gap-2 text-xs font-semibold tracking-wide text-white/60 uppercase">
            {result.equity > 0 ? t.equityPos : result.equity < 0 ? t.equityNeg : t.equityZero}
            <InfoTip term={t.equityPos} text={result.equity < 0 ? m.tips.negativeEquity : m.tips.equity} />
          </p>
          <p
            className={cn(
              "tabular mt-1 font-display text-[2.4rem] leading-none font-bold tracking-tight",
              result.equity < 0 && "text-amber-300",
            )}
          >
            {money.exact(result.equity)}
          </p>

          <dl className="mt-4 divide-y divide-white/10 border-t border-white/10">
            <ResultRow label={t.available} value={money.exact(result.available)} />
            <ResultRow label={t.transferred} value={money.exact(result.transferredDebt)} />
            <ResultRow label={t.taxSaving} tip={m.tips.taxSaving} value={money.exact(result.taxSaving)} />
            <ResultRow label={t.tradeWorth} hint={t.tradeWorthHint} value={money.exact(result.tradeWorth)} />
            <ResultRow label={t.newFinanced} tip={m.tips.financed} value={money.exact(result.financing.amountFinanced)} />
            <ResultRow label={t.payment} value={`${money.exact(result.financing.payment)} ${per}`} strong />
            {result.transferredDebt > 0 && (
              <>
                <ResultRow label={t.paymentImpact} value={`+ ${money.exact(result.paymentImpact)} ${per}`} />
                <ResultRow label={t.extraInterest} value={`+ ${money.exact(result.extraInterest)}`} />
              </>
            )}
          </dl>

          {hasMarket && gap !== null && (
            <p className="mt-4 rounded-xl bg-white/10 px-3.5 py-3 text-sm leading-relaxed text-white/85">
              {Math.abs(gap) < 100
                ? t.privateSame
                : (gap > 0 ? t.privateMore : t.privateLess).replace("{amount}", money.whole(Math.abs(gap)))}
            </p>
          )}
        </>
      )}
    </aside>
  );
}
