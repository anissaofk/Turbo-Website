"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";

export function SearchResultsCount({ count }: { count: number }) {
  const t = useT();
  return (
    <p className="text-sm text-muted">
      <span className="tabular font-semibold text-ink">{count}</span> {t.search.resultsFound}
    </p>
  );
}

export function SearchEmptyState() {
  const t = useT();
  return (
    <div className="rounded-[1.25rem] border border-dashed border-line-strong bg-white/70 px-6 py-16 text-center">
      <h2 className="title-section">
        {t.search.noResultsTitle}
      </h2>
      <p className="mt-2 text-muted">{t.search.noResultsCopy}</p>
      <Link href="/search" className="btn-primary mt-6 inline-flex">
        {t.search.reset}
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
