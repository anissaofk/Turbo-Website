"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { IconSliders } from "@/components/icons";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import type { Car } from "@/types";
import {
  formatters,
  getActiveFilters,
  resetParams,
} from "../activeFilters";
import { resultsFor } from "./facets";
import { Section } from "./RefineControls";
import { Sub, useRefineBlocks } from "./refineBlocks";
import { useRefineState } from "./useRefineState";

const DESKTOP = "(min-width: 1024px)";
function subscribeDesktop(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP).matches,
    () => true,
  );
}

/**
 * Barre latérale « Affiner ma recherche ». Sur ordinateur, à gauche des
 * annonces ; sur téléphone et tablette, un bouton « Filtres » ouvre le même
 * panneau en plein écran, sans perdre les choix à la fermeture.
 */
export function RefineSidebar() {
  const t = useT();
  const r = t.search.refine;
  const { locale } = useLanguage();
  const fmt = useMemo(() => formatters(locale), [locale]);
  const { params, draft, epoch, update, replace } = useRefineState();
  const isDesktop = useIsDesktop();
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const open = sheetOpen && !isDesktop;

  const active = useMemo(() => getActiveFilters(params, t, locale), [params, t, locale]);
  const results = useMemo(() => resultsFor(params), [params]);
  const count = results.length;

  // Panneau mobile : défilement de la page bloqué, Échap pour fermer
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const trigger = triggerRef.current;
    return () => {
      root.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [open]);

  const activeLabel = active.length === 1 ? r.activeOne : r.activeOther.replace("{n}", String(active.length));
  const showLabel =
    count === 0 ? r.showNone : count === 1 ? r.showOne : r.showOther.replace("{n}", fmt.number.format(count));
  const reset = () => replace(resetParams(params));

  return (
    <>
      {/* Téléphone et tablette : bouton d'ouverture */}
      <div className="sticky top-[78px] z-30 -mt-2 mb-1 flex lg:hidden">
        <button
          ref={triggerRef}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setSheetOpen(true)}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white/95 pr-4 pl-3.5 text-sm font-semibold text-blue-navy shadow-[0_6px_20px_-10px_rgba(10,31,68,0.35)] backdrop-blur transition hover:border-blue/40"
        >
          <IconSliders className="h-4 w-4 text-blue" />
          {r.openFilters}
          {active.length > 0 && (
            <span className="tabular rounded-full bg-blue px-1.5 text-[11px] leading-5 font-bold text-white" aria-label={activeLabel}>
              {active.length}
            </span>
          )}
        </button>
      </div>

      <aside
        className={cn(
          "lg:block lg:self-start",
          open ? "fixed inset-0 z-[80] flex flex-col bg-white" : "max-lg:hidden",
        )}
      >
        <div
          ref={sheetRef}
          role={open ? "dialog" : undefined}
          aria-modal={open || undefined}
          aria-label={open ? r.title : undefined}
          tabIndex={open ? -1 : undefined}
          className={cn(
            "flex min-h-0 flex-1 flex-col bg-white outline-none lg:rounded-[1.25rem] lg:border lg:border-line lg:shadow-[var(--shadow-sm)]",
          )}
        >
          {/* En-tête */}
          <div className="border-b border-line/70 px-4 pt-4 pb-3 lg:px-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex min-w-0 items-center gap-2 font-display text-[17px] font-semibold tracking-tight text-blue-navy">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-soft text-blue">
                  <IconSliders className="h-4 w-4" />
                </span>
                {r.title}
              </h2>
              {open && (
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  aria-label={r.close}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition hover:bg-paper-deep"
                >
                  <svg viewBox="0 0 24 24" aria-hidden className="h-5 w-5 fill-none stroke-current stroke-2">
                    <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
            <div className="mt-1.5 flex items-center justify-between gap-2 pl-9">
              <p className="tabular text-xs text-muted" aria-live="polite">
                {active.length > 0 ? activeLabel : r.activeOther.replace("{n}", "0")}
              </p>
              <button
                type="button"
                onClick={reset}
                disabled={active.length === 0}
                className="-my-1 rounded-lg px-2 py-1 text-xs font-semibold text-blue transition hover:bg-blue-tint hover:text-blue-deep disabled:cursor-default disabled:text-muted/50 disabled:hover:bg-transparent"
              >
                {r.reset}
              </button>
            </div>
            {active.length > 0 && (
              <ul aria-label={r.activeFilters} className="mt-2.5 flex flex-wrap gap-1.5">
                {active.map((f) => (
                  <li key={f.id} className="max-w-full">
                    <button
                      type="button"
                      onClick={() => replace(f.params)}
                      aria-label={t.results.removeFilter.replace("{label}", f.label)}
                      title={t.results.removeFilter.replace("{label}", f.label)}
                      className="group/chip inline-flex max-w-full items-center gap-1 rounded-full bg-blue-tint py-0.5 pr-1 pl-2.5 text-xs font-medium text-blue-deep ring-1 ring-blue/15 transition hover:bg-white hover:ring-blue/40"
                    >
                      <span className="truncate">{f.label}</span>
                      <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 shrink-0 rounded-full fill-none stroke-current stroke-[2.5] p-0.5 opacity-60 group-hover/chip:opacity-100">
                        <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Sections : un seul défilement (celui de la page sur ordinateur) */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4 lg:overflow-visible lg:px-5">
            <RefineSections key={epoch} params={params} draft={draft} update={update} results={results} />
          </div>

          {open && (
            <div className="flex gap-2 border-t border-line bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button type="button" onClick={reset} disabled={active.length === 0} className="btn-secondary flex-none px-4 text-sm disabled:opacity-50">
                {r.reset}
              </button>
              <button type="button" onClick={() => setSheetOpen(false)} className="btn-primary tabular flex-1 text-sm">
                {showLabel}
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Sections                                                            */
/* ------------------------------------------------------------------ */

function RefineSections({
  params,
  draft,
  update,
  results,
}: {
  params: URLSearchParams;
  draft: string;
  update: ReturnType<typeof useRefineState>["update"];
  results: Car[];
}) {
  const t = useT();
  const r = t.search.refine;
  const p = t.search.panel;
  const { blocks, active } = useRefineBlocks({ params, draft, update, results });
  const toggleLabels = { expand: r.expand, collapse: r.collapse };

  return (
    <div className="divide-y divide-line/60">
      <Section title={r.location} toggleLabels={toggleLabels} active={active.location}>
        {blocks.location}
      </Section>
      {blocks.condition && (
        <Section title={r.condition} toggleLabels={toggleLabels} active={active.condition}>
          {blocks.condition}
        </Section>
      )}
      <Section title={r.budget} toggleLabels={toggleLabels} active={active.budget}>
        {blocks.budget}
      </Section>
      <Section title={r.makeModel} toggleLabels={toggleLabels} active={active.make}>
        {blocks.makeDialog}
      </Section>
      <Section title={r.year} toggleLabels={toggleLabels} active={active.year}>
        {blocks.year}
      </Section>
      <Section title={r.mileage} toggleLabels={toggleLabels} active={active.mileage}>
        {blocks.mileage}
      </Section>
      <Section title={r.bodyType} toggleLabels={toggleLabels} active={active.body}>
        {blocks.body}
      </Section>
      <Section title={r.fuel} toggleLabels={toggleLabels} active={active.fuel}>
        {blocks.fuel}
      </Section>

      {/* Filtres avancés : l'essentiel ici, tout le reste sur la page « Tous les filtres » */}
      <Section title={r.advanced} toggleLabels={toggleLabels} active={active.essentials + active.more}>
        <div className="space-y-4">
          <Sub title={r.transmission}>{blocks.transmission}</Sub>
          <Sub title={r.drivetrain}>{blocks.drivetrain}</Sub>
          <Sub title={r.certified}>{blocks.certified}</Sub>
          <Link
            href={`/search/filters?${draft}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-blue-navy px-4 py-2.5 text-sm font-bold text-blue-navy transition hover:bg-blue-navy hover:text-white"
          >
            <IconSliders className="h-4 w-4" />
            {p.moreFilters}
            {active.more > 0 && (
              <span className="tabular rounded-full bg-blue px-1.5 text-[11px] leading-5 text-white">{active.more}</span>
            )}
          </Link>
        </div>
      </Section>
    </div>
  );
}
