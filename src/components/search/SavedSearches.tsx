"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { filterCars, parseFilters } from "@/data/filter";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { normalizeQuery, useSavedSearches } from "@/lib/savedSearches";
import { cn } from "@/lib/utils";
import { countLabel, formatters, getActiveFilters, searchTitle, toRecord } from "./activeFilters";

function BookmarkIcon({ filled, className }: { filled?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <path d="M6 4h12v16l-6-4.5L6 20z" />
    </svg>
  );
}

/** « Sauvegarder la recherche » et menu « Mes recherches » */
export function SavedSearchControls({ params }: { params: URLSearchParams }) {
  const s = useT().results.saved;
  const saved = useSavedSearches();
  const query = normalizeQuery(params);
  const isSaved = saved.has(query);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <button
        type="button"
        onClick={() => saved.toggle(query)}
        aria-pressed={isSaved}
        title={isSaved ? s.unsave : undefined}
        className={cn(
          "inline-flex items-center gap-1.5 text-[13px] font-semibold transition-colors duration-150",
          isSaved ? "text-blue-deep" : "text-blue hover:text-blue-deep",
        )}
      >
        <BookmarkIcon filled={isSaved} className={cn("h-4 w-4", isSaved && "heart-pop")} />
        {isSaved ? s.saved : s.save}
      </button>
      <SavedMenu />
    </div>
  );
}

function SavedMenu() {
  const t = useT();
  const s = t.results.saved;
  const { locale } = useLanguage();
  const saved = useSavedSearches();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (e.target instanceof Node && !root.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Calculé à l'ouverture : nombre actuel d'annonces et nouveautés depuis la sauvegarde
  const items = useMemo(() => {
    if (!open) return [];
    const fmt = formatters(locale);
    return saved.list.map((entry) => {
      const params = new URLSearchParams(entry.query);
      const results = filterCars(parseFilters(toRecord(params)));
      const since = Date.parse(entry.savedAt);
      const fresh = results.filter((car) => Date.parse(car.createdAt) > since).length;
      const title = searchTitle(params, t);
      return {
        query: entry.query,
        title,
        summary: getActiveFilters(params, t, locale)
          .map((f) => f.label)
          .join(" · "),
        date: s.savedOn.replace("{date}", formatLocaleDate(entry.savedAt, locale)),
        count: countLabel(results.length, t, fmt),
        fresh: fresh === 0 ? null : fresh === 1 ? s.newOne : s.newOther.replace("{n}", fmt.number.format(fresh)),
      };
    });
  }, [open, saved.list, t, locale, s]);

  return (
    // Sur téléphone, le menu s'aligne sur le bloc de titre (voir ResultsToolbar)
    <div ref={root} className="sm:relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink-soft transition-colors duration-150 hover:text-blue-navy"
      >
        {s.menu}
        {saved.list.length > 0 && (
          <span className="tabular rounded-full bg-blue-tint px-1.5 text-[11px] leading-5 text-blue-deep">
            {saved.list.length}
          </span>
        )}
        <svg viewBox="0 0 24 24" aria-hidden className={cn("h-3.5 w-3.5 fill-none stroke-current stroke-2 transition-transform duration-150", open && "rotate-180")}>
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={s.title}
          className="animate-fade absolute top-full left-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-2 shadow-lg"
        >
          <div className="px-3 pt-2 pb-1.5">
            <p className="font-display text-sm font-semibold text-blue-navy">{s.title}</p>
            <p className="text-[11px] text-muted">{s.note}</p>
          </div>
          {items.length === 0 ? (
            <p className="px-3 pt-1 pb-3 text-sm text-muted">{s.empty}</p>
          ) : (
            <ul className="scroll-thin max-h-[min(24rem,60vh)] overflow-y-auto">
              {items.map((item) => (
                <li key={item.query} className="group/item relative rounded-xl transition-colors duration-150 hover:bg-paper">
                  <Link
                    href={`/search?${item.query}`}
                    onClick={() => setOpen(false)}
                    className="block py-2.5 pr-10 pl-3"
                  >
                    <span className="block text-sm font-semibold text-blue-navy">{item.title}</span>
                    {item.summary && (
                      <span className="mt-0.5 line-clamp-2 block text-xs text-ink-soft">{item.summary}</span>
                    )}
                    <span className="tabular mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
                      <span>{item.count}</span>
                      <span aria-hidden>·</span>
                      <span>{item.date}</span>
                      {item.fresh && (
                        <span className="rounded-full bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-700">
                          {item.fresh}
                        </span>
                      )}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => saved.remove(item.query)}
                    aria-label={s.delete.replace("{title}", item.title)}
                    title={s.delete.replace("{title}", item.title)}
                    className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-white hover:text-rose-600"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden className="h-3.5 w-3.5 fill-none stroke-current stroke-[2.5]">
                      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
