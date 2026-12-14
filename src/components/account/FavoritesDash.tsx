"use client";

import Link from "next/link";
import { useState } from "react";
import { IconCompare, IconHeart, IconTrash } from "@/components/icons";
import { formatters } from "@/components/search/activeFilters";
import { getCarById } from "@/data";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useFavoriteRows } from "@/lib/account/alerts";
import { COMPARE_MAX, useCompare, useFavorites } from "@/lib/garage";
import { cn } from "@/lib/utils";
import { EmptyState, PageHead } from "./AccountShell";
import { CarThumb, carTitle } from "./bits";

export function FavoritesDash() {
  const { t, locale } = useLanguage();
  const f = t.dash.favorites;
  const favorites = useFavorites();
  const compare = useCompare();
  const rows = useFavoriteRows();
  const fmt = formatters(locale);
  const [notice, setNotice] = useState<string | null>(null);

  // Ordre du compte (plus récents d'abord) ; ajouts encore en cours d'envoi en tête.
  const known = new Set((rows.data ?? []).map((r) => r.listing_id));
  const pending = favorites.ids.filter((id) => !known.has(id)).reverse();
  const items = [
    ...pending.map((id) => ({ id, row: null })),
    ...(rows.data ?? []).filter((r) => favorites.has(r.listing_id)).map((r) => ({ id: r.listing_id, row: r })),
  ];

  if (!rows.loading && items.length === 0) {
    return (
      <>
        <PageHead title={f.title} />
        <EmptyState
          icon={IconHeart}
          title={f.emptyTitle}
          copy={f.emptyCopy}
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
      <PageHead
        title={f.title}
        subtitle={f.count.replace("{n}", fmt.number.format(favorites.ids.length))}
        action={
          compare.ids.length >= 2 ? (
            <Link href="/comparer" className="btn-secondary">
              <IconCompare className="h-4 w-4" />
              {f.openCompare.replace("{n}", String(compare.ids.length))}
            </Link>
          ) : undefined
        }
      />
      {notice && (
        <p role="status" className="mb-4 rounded-xl border border-blue/20 bg-blue-soft px-4 py-3 text-[14px] text-blue-deep">
          {notice}
        </p>
      )}
      <ul className="space-y-3">
        {items.map(({ id, row }) => {
          const car = getCarById(id);
          const saved = row?.price_at_save ?? null;
          const diff = car && saved != null && car.price > 0 ? car.price - saved : null;
          const inCompare = compare.has(id);
          return (
            <li key={id} className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-3 sm:flex-row sm:items-center sm:p-4">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <CarThumb car={car} className="h-20 w-28 sm:h-24 sm:w-36" />
                <div className="min-w-0">
                  {car ? (
                    <Link href={`/cars/${car.id}`} className="font-display text-[15.5px] font-bold text-ink hover:text-blue-deep">
                      {carTitle(car)}
                    </Link>
                  ) : (
                    <p className="font-display text-[15.5px] font-bold text-muted">{row?.title ?? f.removedListing}</p>
                  )}
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    {car && car.price > 0 && (
                      <span className="text-[16px] font-bold text-ink tabular-nums">{fmt.money.format(car.price)}</span>
                    )}
                    {diff !== null && diff < 0 && (
                      <span className="text-[13px] font-semibold text-emerald-700">
                        {f.dropped.replace("{amount}", fmt.money.format(-diff))}
                      </span>
                    )}
                    {diff !== null && diff > 0 && (
                      <span className="text-[13px] font-semibold text-amber-700">
                        {f.raised.replace("{amount}", fmt.money.format(diff))}
                      </span>
                    )}
                    {diff === 0 && <span className="text-[13px] text-muted">{f.unchanged}</span>}
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[12.5px] text-muted">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 font-semibold",
                        car ? "text-emerald-700" : "text-red-600",
                      )}
                    >
                      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", car ? "bg-emerald-500" : "bg-red-500")} />
                      {car ? f.available : f.unavailable}
                    </span>
                    {row && <span>· {f.addedOn.replace("{date}", formatLocaleDate(row.created_at, locale))}</span>}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 sm:shrink-0">
                {car && (
                  <button
                    type="button"
                    aria-pressed={inCompare}
                    onClick={() => {
                      if (!compare.toggle(id)) setNotice(f.compareFull.replace("{max}", String(COMPARE_MAX)));
                      else setNotice(null);
                    }}
                    className={cn("btn-secondary h-10 min-h-0 flex-1 px-3.5 text-[13.5px] sm:flex-none", inCompare && "border-blue text-blue-deep")}
                  >
                    <IconCompare className="h-4 w-4" />
                    {inCompare ? f.inCompare : f.addCompare}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => favorites.toggle(id)}
                  className="btn-secondary h-10 min-h-0 flex-1 px-3.5 text-[13.5px] hover:border-red-200 hover:text-red-700 sm:flex-none"
                >
                  <IconTrash className="h-4 w-4" />
                  {f.remove}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-[12.5px] text-muted">{f.priceNote}</p>
    </>
  );
}
