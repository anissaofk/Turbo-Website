"use client";

import Link from "next/link";
import { useState } from "react";
import { IconPencil, IconSearch, IconTrash } from "@/components/icons";
import { countLabel, formatters, getActiveFilters, searchTitle, toRecord } from "@/components/search/activeFilters";
import { filterCars, parseFilters } from "@/data";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import { normalizeQuery, useSavedSearches, type SavedSearch } from "@/lib/savedSearches";
import { EmptyState, PageHead } from "./AccountShell";
import { Switch } from "./bits";

export function SearchesDash() {
  const { t } = useLanguage();
  const s = t.dash.searches;
  const saved = useSavedSearches();

  if (saved.list.length === 0) {
    return (
      <>
        <PageHead title={s.title} />
        <EmptyState
          icon={IconSearch}
          title={s.emptyTitle}
          copy={s.emptyCopy}
          action={
            <Link href="/search?category=buy" className="btn-primary">
              {t.dash.overview.browse}
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHead title={s.title} subtitle={s.subtitle} />
      <ul className="space-y-4">
        {saved.list.map((entry) => (
          <SearchCard key={entry.query} entry={entry} />
        ))}
      </ul>
    </>
  );
}

function SearchCard({ entry }: { entry: SavedSearch }) {
  const { t, locale } = useLanguage();
  const s = t.dash.searches;
  const saved = useSavedSearches();
  const fmt = formatters(locale);
  const params = new URLSearchParams(entry.query);
  const title = entry.name || searchTitle(params, t);
  const chips = getActiveFilters(params, t, locale);
  const results = filterCars(parseFilters(toRecord(params)));
  const since = Date.parse(entry.savedAt);
  const fresh = results.filter((c) => Date.parse(c.createdAt) > since).length;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(title);

  function saveName() {
    const trimmed = name.trim().slice(0, 120);
    saved.update(entry.query, { name: trimmed && trimmed !== searchTitle(params, t) ? trimmed : null });
    setEditing(false);
  }

  return (
    <li className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          {editing ? (
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                saveName();
              }}
            >
              <label className="sr-only" htmlFor={`name-${entry.query}`}>
                {s.rename}
              </label>
              <input
                id={`name-${entry.query}`}
                className="field h-10 min-h-0 max-w-sm flex-1 py-2"
                value={name}
                maxLength={120}
                autoFocus
                onChange={(e) => setName(e.target.value)}
              />
              <button type="submit" className="btn-primary h-10 min-h-0 px-4 text-[13.5px]">
                {s.saveName}
              </button>
              <button type="button" className="btn-secondary h-10 min-h-0 px-4 text-[13.5px]" onClick={() => setEditing(false)}>
                {s.cancel}
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="truncate font-display text-[1.05rem] font-bold text-ink">{title}</h2>
              <button
                type="button"
                onClick={() => {
                  setName(title);
                  setEditing(true);
                }}
                aria-label={s.rename}
                title={s.rename}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-paper-deep hover:text-ink"
              >
                <IconPencil className="h-4 w-4" />
              </button>
            </div>
          )}
          <p className="mt-1 text-[13.5px] text-muted">
            {countLabel(results.length, t, fmt)} · {t.results.saved.savedOn.replace("{date}", formatLocaleDate(entry.savedAt, locale))}
          </p>
          {fresh > 0 && (
            <p className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[12.5px] font-semibold text-emerald-700">
              {fresh === 1 ? t.results.saved.newOne : t.results.saved.newOther.replace("{n}", fmt.number.format(fresh))}
            </p>
          )}
        </div>
        <label className="flex items-center gap-3 text-[13.5px] font-medium text-ink-soft">
          {s.alerts}
          <Switch checked={Boolean(entry.alerts)} onChange={(v) => saved.update(entry.query, { alerts: v })} label={`${s.alerts} — ${title}`} />
        </label>
      </div>

      <div className="mt-4">
        <p className="mb-2 text-[12.5px] font-semibold tracking-wide text-muted uppercase">{s.criteria}</p>
        {chips.length === 0 ? (
          <p className="text-[14px] text-muted">{s.allListings}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {chips.map((chip) => (
              <li key={chip.id}>
                <button
                  type="button"
                  onClick={() => saved.update(entry.query, { query: normalizeQuery(new URLSearchParams(chip.params)) })}
                  aria-label={t.results.removeFilter.replace("{label}", chip.label)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1.5 text-[13px] font-medium text-ink-soft transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                >
                  {chip.label}
                  <span aria-hidden className="text-[15px] leading-none">×</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[12.5px] text-muted">{s.editHint}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <Link href={`/search?${entry.query}`} className="btn-primary h-10 min-h-0 px-4 text-[13.5px]">
          <IconSearch className="h-4 w-4" />
          {s.open}
        </Link>
        <button
          type="button"
          onClick={() => saved.remove(entry.query)}
          className="btn-secondary h-10 min-h-0 px-4 text-[13.5px] hover:border-red-200 hover:text-red-700"
        >
          <IconTrash className="h-4 w-4" />
          {s.delete}
        </button>
      </div>
    </li>
  );
}
