"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo } from "react";
import { cars } from "@/data/cars";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { COMPARE_MAX, useCompare } from "@/lib/garage";
import { splitModel } from "@/lib/listing";
import type { Car } from "@/types";
import { formatters } from "./activeFilters";

/**
 * Barre de comparaison fixée en bas des pages de résultats.
 * Même sélection que le bouton « Comparer » des cartes et que la page
 * /comparer (enregistrée dans le navigateur : elle survit aux changements
 * de filtres et à la consultation d'une annonce).
 */
export function ResultsCompareBar() {
  const t = useT();
  const b = t.results.compareBar;
  const { locale } = useLanguage();
  const compare = useCompare();
  const fmt = useMemo(() => formatters(locale), [locale]);
  const selected = useMemo(
    () => compare.ids.map((id) => cars.find((c) => c.id === id)).filter((c): c is Car => Boolean(c)),
    [compare.ids],
  );

  if (selected.length === 0) return null;
  const ready = selected.length >= 2;
  const name = (car: Car) => `${car.year} ${car.make} ${splitModel(car).model}`;

  return (
    <>
      {/* Réserve la place de la barre en fin de page */}
      <div aria-hidden className="h-28 sm:h-32" />
      <section
        aria-label={b.label}
        className="animate-rise fixed inset-x-0 bottom-0 z-40 px-2 pb-2 sm:px-4 sm:pb-4"
      >
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-4 gap-y-2.5 rounded-2xl border border-line bg-white p-2.5 pt-3 shadow-lg sm:p-3 xl:flex-nowrap">
          <ul className="flex min-w-0 flex-1 gap-2">
            {Array.from({ length: COMPARE_MAX }).map((_, i) => {
              const car = selected[i];
              if (!car) {
                return (
                  <li
                    key={`slot-${i}`}
                    className="hidden min-w-0 flex-1 items-center justify-center rounded-xl border border-dashed border-line-strong px-2 text-center text-xs text-muted md:flex"
                  >
                    {b.slot}
                  </li>
                );
              }
              return (
                <li key={car.id} className="relative flex max-w-[4.5rem] min-w-0 flex-1 items-center gap-2.5 rounded-xl bg-paper p-1 sm:max-w-none sm:p-1.5 sm:pr-8">
                  <span className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-lg bg-paper-deep sm:aspect-auto sm:h-10 sm:w-16">
                    {car.images[0] && (
                      <Image src={car.images[0]} alt="" fill sizes="64px" className="object-cover" />
                    )}
                  </span>
                  <span className="hidden min-w-0 sm:block">
                    <Link
                      href={`/cars/${car.id}`}
                      className="block truncate text-[13px] leading-tight font-semibold text-blue-navy hover:text-blue-deep"
                      title={name(car)}
                    >
                      {name(car)}
                    </Link>
                    <span className="tabular block text-xs text-ink-soft">
                      {car.price > 0 ? fmt.money.format(car.price) : t.card.priceOnRequest}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => compare.toggle(car.id)}
                    aria-label={b.remove.replace("{name}", name(car))}
                    title={b.remove.replace("{name}", name(car))}
                    className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-white text-muted shadow-sm ring-1 ring-line transition-colors duration-150 hover:bg-white hover:text-rose-600 sm:top-1/2 sm:right-1.5 sm:-translate-y-1/2 sm:bg-transparent sm:shadow-none sm:ring-0"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden className="h-3.5 w-3.5 fill-none stroke-current stroke-[2.5]">
                      <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="tabular shrink-0 text-xs font-semibold text-ink-soft sm:hidden" aria-hidden>
            {selected.length}/{COMPARE_MAX}
          </p>

          <div className="flex w-full items-center gap-2 sm:gap-3 xl:w-auto xl:shrink-0">
            <p className="tabular mr-auto text-[13px] leading-tight text-ink-soft max-sm:sr-only xl:mr-0" aria-live="polite">
              {b.count.replace("{n}", String(selected.length)).replace("{max}", String(COMPARE_MAX))}
              {!ready && <span className="block text-[11px] text-muted">{b.needTwo}</span>}
            </p>
            {!ready && <p className="text-[11px] leading-tight text-muted sm:hidden">{b.needTwo}</p>}
            <button
              type="button"
              onClick={compare.clear}
              className="shrink-0 rounded-full px-2.5 py-2 text-[13px] font-semibold whitespace-nowrap text-ink-soft transition-colors duration-150 hover:text-ink"
            >
              {b.clear}
            </button>
            {ready ? (
              <Link href="/comparer" className="btn-primary min-h-10 px-4 text-sm whitespace-nowrap max-sm:ml-auto">
                {b.compare}
              </Link>
            ) : (
              <span
                aria-disabled
                title={b.needTwo}
                className="btn-primary min-h-10 cursor-not-allowed px-4 text-sm whitespace-nowrap opacity-45 max-sm:ml-auto"
              >
                {b.compare}
              </span>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
