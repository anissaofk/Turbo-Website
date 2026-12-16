"use client";

import { Suspense, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { formatters, getActiveFilters, resetParams } from "../activeFilters";
import { resultsFor } from "./facets";
import { useRefineBlocks } from "./refineBlocks";
import { useRefineState } from "./useRefineState";

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card-soft p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-blue-navy">{title}</h2>
      <div className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({ label, wide, children }: { label?: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={wide ? "md:col-span-2" : undefined}>
      {label && <p className="mb-2 text-sm font-semibold text-ink">{label}</p>}
      {children}
    </div>
  );
}

/**
 * Page « Tous les filtres » : tous les critères, y compris ceux qui ne
 * tiennent pas dans la barre latérale. Même adresse, même moteur : les choix
 * faits ici se retrouvent dans la barre latérale, et inversement.
 */
function AllFiltersInner() {
  const t = useT();
  const r = t.search.refine;
  const p = t.search.panel;
  const { locale } = useLanguage();
  const fmt = useMemo(() => formatters(locale), [locale]);
  const { params, draft, epoch, update, replace } = useRefineState();
  const results = useMemo(() => resultsFor(params), [params]);
  const active = useMemo(() => getActiveFilters(params, t, locale), [params, t, locale]);
  const count = results.length;
  const showLabel =
    count === 0 ? r.showNone : count === 1 ? r.showOne : r.showOther.replace("{n}", fmt.number.format(count));
  const resultsHref = `/search${draft ? `?${draft}` : ""}`;

  return (
    <>
      <div className="animate-rise">
        <Link href={resultsHref} className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-navy hover:underline">
          <span aria-hidden>←</span>
          {p.back}
        </Link>
        <h1 className="mt-3 title-page">{p.allFilters}</h1>
        <p className="mt-2 text-base text-muted">{p.allFiltersSubtitle}</p>
      </div>

      {active.length > 0 && (
        <ul aria-label={r.activeFilters} className="mt-6 flex flex-wrap gap-2">
          {active.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => replace(f.params)}
                aria-label={t.results.removeFilter.replace("{label}", f.label)}
                className="group/chip inline-flex items-center gap-1.5 rounded-full border border-blue/15 bg-blue-tint py-1 pr-2 pl-3 text-[13px] font-medium text-blue-deep transition hover:border-blue/40 hover:bg-white"
              >
                {f.label}
                <svg viewBox="0 0 24 24" aria-hidden className="h-3.5 w-3.5 fill-none stroke-current stroke-[2.5] opacity-60 group-hover/chip:opacity-100">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <AllFiltersCards key={epoch} params={params} draft={draft} update={update} results={results} />

      {/* Barre d'action collante */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/90 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 pt-3 sm:px-6">
          <button
            type="button"
            onClick={() => replace(resetParams(params))}
            disabled={active.length === 0}
            className="btn-secondary px-4 text-sm disabled:opacity-50"
          >
            {r.reset}
          </button>
          <Link href={resultsHref} className="btn-primary tabular flex-1 text-sm">
            {showLabel}
          </Link>
        </div>
      </div>
    </>
  );
}

function AllFiltersCards(props: Parameters<typeof useRefineBlocks>[0]) {
  const t = useT();
  const r = t.search.refine;
  const p = t.search.panel;
  const { blocks } = useRefineBlocks(props);

  return (
    <div className="mt-8 space-y-6 pb-28">
      <Card title={r.location}>
        <Field wide>{blocks.location}</Field>
      </Card>

      <Card title={p.basics}>
        {blocks.condition && <Field label={r.condition} wide>{blocks.condition}</Field>}
        <Field wide>{blocks.makeInline}</Field>
        <Field label={r.budget}>{blocks.budget}</Field>
        <Field label={r.year}>{blocks.year}</Field>
        <Field label={r.mileage}>{blocks.mileage}</Field>
        <Field label={r.bodyType} wide>{blocks.body}</Field>
        <Field label={r.fuel} wide>{blocks.fuel}</Field>
      </Card>

      <Card title={r.mechanics}>
        <Field label={r.transmission}>{blocks.transmission}</Field>
        <Field label={r.drivetrain}>{blocks.drivetrain}</Field>
        <Field label={r.engine}>{blocks.engine}</Field>
        <Field label={r.cylinders}>{blocks.cylinders}</Field>
        <Field label={r.displacement}>{blocks.displacement}</Field>
      </Card>

      <Card title={r.looks}>
        <Field label={r.exterior} wide>{blocks.exterior}</Field>
        <Field label={r.interior} wide>{blocks.interior}</Field>
        <Field label={r.doors}>{blocks.doors}</Field>
        <Field label={r.seats}>{blocks.seats}</Field>
        <Field wide>{blocks.published}</Field>
      </Card>

      <Card title={r.equipment}>
        <Field wide>{blocks.equipment}</Field>
      </Card>

      <Card title={r.listingSection}>
        <Field label={r.seller}>{blocks.seller}</Field>
        <Field label={r.listed}>{blocks.listed}</Field>
        <Field label={r.certified}>{blocks.certified}</Field>
        <Field label={r.accident}>{blocks.accident}</Field>
        <Field label={r.keyword} wide>{blocks.keyword}</Field>
      </Card>
    </div>
  );
}

export function AllFiltersView() {
  return (
    <Suspense fallback={<div className="mt-8 h-[40rem] animate-pulse rounded-[1.25rem] border border-line bg-white/60" />}>
      <AllFiltersInner />
    </Suspense>
  );
}
