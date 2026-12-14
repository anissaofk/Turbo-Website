"use client";

import Link from "next/link";
import { ResultsCompareBar } from "@/components/search/ResultsCompareBar";
import { ResultsList } from "@/components/search/ResultsList";
import { useT } from "@/i18n/LanguageProvider";
import type { Car, SiteCaseId } from "@/types";

export function CategoryPageView({
  slug,
  listings,
}: {
  slug: SiteCaseId;
  listings: Car[];
}) {
  const t = useT();
  const title = t.categories[slug];
  const description = t.categoryDesc[slug];

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/"
        className="text-sm font-semibold text-muted transition-colors hover:text-blue-deep"
      >
        {t.common.backHome}
      </Link>

      <div className="mt-6 animate-rise max-w-3xl">
        <p className="eyebrow">
          {t.common.caseEyebrow}
        </p>
        <h1 className="mt-2 title-page">
          {title}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">{description}</p>
      </div>

      <div className="mt-10 flex items-center justify-between border-b border-line pb-4">
        <p className="text-sm text-muted">
          <span className="tabular font-semibold text-ink">{listings.length}</span>{" "}
          {t.common.listings}
        </p>
        <Link
          href={`/search?category=${slug}`}
          className="text-sm font-semibold text-accent transition-colors hover:text-accent-deep"
        >
          {t.common.filterInSearch}
        </Link>
      </div>

      {listings.length === 0 ? (
        <p className="mt-10 rounded-[1.25rem] border border-dashed border-line-strong bg-white/70 px-6 py-14 text-center text-muted">{t.common.noListings}</p>
      ) : (
        <div className="mt-8">
          <ResultsList cars={listings} gridClassName="sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" />
        </div>
      )}
      <ResultsCompareBar />
    </div>
  );
}
