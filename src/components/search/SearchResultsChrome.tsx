"use client";

import Link from "next/link";
import { useMemo } from "react";
import { filterCars, parseFilters } from "@/data/filter";
import { RADIUS_OPTIONS_KM } from "@/data/geo";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { setResultsView, useResultsView } from "@/lib/resultsView";
import { cn } from "@/lib/utils";
import {
  countLabel,
  formatters,
  getActiveFilters,
  resetParams,
  searchTitle,
  toRecord,
} from "./activeFilters";
import { SavedSearchControls } from "./SavedSearches";
import { SortSelect } from "./SortSelect";

const href = (params: URLSearchParams) => `/search?${params.toString()}`;

/**
 * Barre au-dessus des résultats : titre, nombre réel d'annonces, tri,
 * grille ou liste, puis filtres actifs supprimables un à un.
 */
export function ResultsToolbar({
  count,
  params,
}: {
  count: number;
  params: URLSearchParams;
}) {
  const t = useT();
  const r = t.results;
  const { locale } = useLanguage();
  const fmt = useMemo(() => formatters(locale), [locale]);
  const active = useMemo(() => getActiveFilters(params, t, locale), [params, t, locale]);

  return (
    <div className="mb-6 border-b border-line pb-4">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
        <div className="relative min-w-0 max-sm:w-full">
          <h2 className="font-display text-xl leading-tight font-semibold tracking-tight text-blue-navy sm:text-2xl">
            {searchTitle(params, t)}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="tabular text-sm text-muted" aria-live="polite">
              {countLabel(count, t, fmt)}
            </p>
            <SavedSearchControls params={params} />
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <SortSelect />
          <ViewToggle />
        </div>
      </div>

      {active.length > 0 && (
        // Téléphone : une seule ligne qui défile ; au-delà, retour à la ligne
        <div
          className="no-scrollbar -mx-4 mt-4 flex items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 lg:hidden"
          aria-label={r.activeFilters}
          role="group"
        >
          {active.map((filter) => (
            <Link
              key={filter.id}
              href={href(filter.params)}
              scroll={false}
              aria-label={r.removeFilter.replace("{label}", filter.label)}
              title={r.removeFilter.replace("{label}", filter.label)}
              className="group/chip inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full border border-blue/15 bg-blue-tint py-1 pr-2 pl-3 text-[13px] font-medium text-blue-deep transition-colors duration-150 hover:border-blue/40 hover:bg-white"
            >
              <span className="truncate">{filter.label}</span>
              <svg viewBox="0 0 24 24" aria-hidden className="h-3.5 w-3.5 shrink-0 fill-none stroke-current stroke-[2.5] opacity-60 group-hover/chip:opacity-100">
                <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
              </svg>
            </Link>
          ))}
          <Link
            href={href(resetParams(params))}
            scroll={false}
            className="ml-1 shrink-0 text-[13px] font-semibold whitespace-nowrap text-blue underline-offset-4 hover:underline"
          >
            {r.clearAll}
          </Link>
        </div>
      )}
    </div>
  );
}

/** Grille ou liste (à partir de la tablette ; sur téléphone, une colonne suffit) */
function ViewToggle() {
  const r = useT().results;
  const view = useResultsView();
  const options = [
    { value: "grid" as const, label: r.grid, d: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
    { value: "list" as const, label: r.list, d: "M4 5h5v5H4zM12 6.5h8M4 14h5v5H4zM12 15.5h8" },
  ];
  return (
    <div role="group" aria-label={r.view} className="hidden shrink-0 rounded-xl border border-line bg-white p-0.5 md:flex">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => setResultsView(o.value)}
          aria-pressed={view === o.value}
          aria-label={o.label}
          title={o.label}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-[10px] transition-colors duration-150",
            view === o.value ? "bg-blue-navy text-white" : "text-muted hover:bg-paper-deep hover:text-blue-navy",
          )}
        >
          <svg viewBox="0 0 24 24" aria-hidden className="h-[18px] w-[18px] fill-none stroke-current stroke-2" strokeLinejoin="round" strokeLinecap="round">
            <path d={o.d} />
          </svg>
        </button>
      ))}
    </div>
  );
}

/**
 * Aucun résultat : on propose des modifications concrètes, avec le nombre
 * d'annonces que chacune donnerait réellement. Rien n'est affiché à la place
 * des résultats sans que l'utilisateur le demande.
 */
export function SearchEmptyState({ params }: { params: URLSearchParams }) {
  const t = useT();
  const e = t.results.empty;
  const { locale } = useLanguage();

  const suggestions = useMemo(() => {
    const fmt = formatters(locale);
    const count = (p: URLSearchParams) => filterCars(parseFilters(toRecord(p))).length;
    const items: { key: string; label: string; params: URLSearchParams; n: number }[] = [];

    // Élargir le rayon autour du code postal
    const radius = Number(params.get("radiusKm") ?? 100);
    if (params.get("postalCode") && radius > 0) {
      for (const next of RADIUS_OPTIONS_KM) {
        if (next !== 0 && next <= radius) continue;
        const p = new URLSearchParams(params.toString());
        p.set("radiusKm", String(next));
        const n = count(p);
        if (n > 0) {
          items.push({
            key: "radius",
            label: next === 0 ? e.widenAll : e.widen.replace("{n}", fmt.number.format(next)),
            params: p,
            n,
          });
          break;
        }
      }
    }

    // Retirer un filtre à la fois
    const removals = getActiveFilters(params, t, locale)
      .map((f) => ({ key: f.id, label: e.remove.replace("{label}", f.label), params: f.params, n: count(f.params) }))
      .filter((s) => s.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 4);

    return { list: [...items, ...removals], fmt };
  }, [params, t, locale, e]);

  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-white/70 px-6 py-12 text-center">
      <h2 className="font-display text-xl font-semibold tracking-tight text-blue-navy sm:text-2xl">{e.title}</h2>
      {suggestions.list.length > 0 && (
        <>
          <p className="mt-2 text-muted">{e.copy}</p>
          <ul className="mx-auto mt-5 flex max-w-xl flex-wrap justify-center gap-2">
            {suggestions.list.map((s) => (
              <li key={s.key}>
                <Link
                  href={href(s.params)}
                  scroll={false}
                  className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-2 text-sm font-medium text-blue-navy transition-colors duration-150 hover:border-blue/40 hover:text-blue-deep"
                >
                  {s.label}
                  <span className="tabular rounded-full bg-blue-tint px-2 py-0.5 text-xs font-semibold text-blue-deep">
                    {countLabel(s.n, t, suggestions.fmt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link href={href(resetParams(params))} scroll={false} className="btn-primary mt-7 inline-flex">
        {e.reset}
      </Link>
    </div>
  );
}

export function IntentBanner({
  intent,
  chips,
}: {
  intent: string;
  chips: string[];
}) {
  const t = useT();
  return (
    <div className="animate-rise mb-6 rounded-2xl border border-blue/15 bg-blue-tint p-4 sm:p-5">
      <p className="eyebrow">
        {t.search.intentUnderstood}
      </p>
      <p className="mt-2 text-sm text-ink-soft">&ldquo;{intent}&rdquo;</p>
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <span
              key={chip}
              className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-blue-deep ring-1 ring-blue/10"
            >
              {chip}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
