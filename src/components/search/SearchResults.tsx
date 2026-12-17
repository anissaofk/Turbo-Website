"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { RefineSidebar } from "@/components/search/refine/RefinePanel";
import { ResultsCompareBar } from "@/components/search/ResultsCompareBar";
import { ResultsList } from "@/components/search/ResultsList";
import {
  IntentBanner,
  ResultsToolbar,
  SearchEmptyState,
} from "@/components/search/SearchResultsChrome";
import { filterCars, parseFilters } from "@/data/filter";
import { resolvePostalPoint } from "@/data/geo";
import { useResultsView } from "@/lib/resultsView";
import { describeIntent, parseSmartIntent } from "@/lib/smartSearch";
import { toRecord } from "./activeFilters";

function SearchResultsInner() {
  const searchParams = useSearchParams();
  const view = useResultsView();

  const { params, filters, results, chips } = useMemo(() => {
    // Copie stable : sert de base aux liens des filtres actifs
    const params = new URLSearchParams(searchParams.toString());
    const nextFilters = parseFilters(toRecord(params));
    return {
      params,
      filters: nextFilters,
      results: filterCars(nextFilters),
      chips: nextFilters.intent
        ? describeIntent(parseSmartIntent(nextFilters.intent))
        : [],
    };
  }, [searchParams]);

  // Distance affichée sur les cartes quand un code postal est indiqué
  const origin = filters.postalCode ? resolvePostalPoint(filters.postalCode) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      {/* Ordinateur : colonne de gauche ; téléphone : bouton « Filtres » */}
      <RefineSidebar />

      <section className="min-w-0">
        {filters.intent && (
          <IntentBanner intent={filters.intent} chips={chips} />
        )}

        <ResultsToolbar count={results.length} params={params} />

        {results.length === 0 ? (
          <SearchEmptyState params={params} />
        ) : (
          <ResultsList
            key={params.toString()}
            cars={results}
            view={view}
            origin={origin}
            gridClassName="sm:grid-cols-2 xl:grid-cols-3"
          />
        )}
        <ResultsCompareBar />
      </section>
    </div>
  );
}

export function SearchResults() {
  return (
    <Suspense
      fallback={
        <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
          <div className="h-[32rem] animate-pulse rounded-[1.25rem] border border-line bg-white/60" />
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="animate-pulse space-y-3">
                <div className="aspect-[16/10] rounded-2xl bg-paper-deep" />
                <div className="h-5 w-3/4 rounded-md bg-paper-deep" />
                <div className="h-4 w-1/2 rounded-md bg-paper-deep" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      <SearchResultsInner />
    </Suspense>
  );
}
