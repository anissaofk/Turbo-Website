"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { CarCard } from "@/components/cars";
import { FiltersPanel } from "@/components/search/FiltersPanel";
import {
  IntentBanner,
  SearchEmptyState,
  SearchResultsCount,
} from "@/components/search/SearchResultsChrome";
import { SortSelect } from "@/components/search/SortSelect";
import { filterCars, parseFilters } from "@/data/filter";
import { describeIntent, parseSmartIntent } from "@/lib/smartSearch";

function SearchResultsInner() {
  const searchParams = useSearchParams();

  const { filters, results, chips } = useMemo(() => {
    const raw: Record<string, string | string[] | undefined> = {};
    searchParams.forEach((value, key) => {
      const existing = raw[key];
      if (existing == null) {
        raw[key] = value;
      } else if (Array.isArray(existing)) {
        existing.push(value);
      } else {
        raw[key] = [existing, value];
      }
    });

    const nextFilters = parseFilters(raw);
    return {
      filters: nextFilters,
      results: filterCars(nextFilters),
      chips: nextFilters.intent
        ? describeIntent(parseSmartIntent(nextFilters.intent))
        : [],
    };
  }, [searchParams]);

  return (
    <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
      {/* Quand une fenêtre de filtres est ouverte, la colonne passe au premier plan
          (sinon son contexte d'empilement « sticky » la laisse sous les annonces). */}
      <aside className="scroll-thin relative has-[[role=dialog]:not(.hidden)]:z-[60] lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:self-start lg:overflow-y-auto lg:rounded-[1.25rem]">
        <FiltersPanel key={searchParams.toString()} filters={filters} />
      </aside>

      <section>
        {filters.intent && (
          <IntentBanner intent={filters.intent} chips={chips} />
        )}

        <div className="mb-7 flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchResultsCount count={results.length} />
          <Suspense fallback={null}>
            <SortSelect />
          </Suspense>
        </div>

        {results.length === 0 ? (
          <SearchEmptyState />
        ) : (
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 min-[85rem]:grid-cols-3">
            {results.map((car) => (
              <CarCard key={car.id} car={car} />
            ))}
          </div>
        )}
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
          <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 min-[85rem]:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="animate-pulse space-y-3">
                <div className="aspect-[4/3] rounded-[1.25rem] bg-paper-deep" />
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
