"use client";

import Link from "next/link";
import { useState } from "react";
import { CarPhoto } from "@/components/cars/CarCard";
import { IconCompare, IconHeart, IconPin } from "@/components/icons";
import { formatMileage, formatPrice } from "@/data/filter";
import { useT } from "@/i18n/LanguageProvider";
import { useCompare, useFavorites } from "@/lib/garage";
import { splitModel } from "@/lib/listing";
import { cn } from "@/lib/utils";
import type { Car } from "@/types";

/**
 * Carte d'annonce de l'accueil : grande photo, prix mis en avant,
 * réduction affichée seulement si le concessionnaire l'a publiée.
 */
export function HomeCarCard({ car }: { car: Car }) {
  const t = useT();
  const g = t.garage;
  const l = t.landing;
  const favorites = useFavorites();
  const compare = useCompare();
  const [compareMsg, setCompareMsg] = useState(false);
  const { model, trim } = splitModel(car);
  const title = `${car.year} ${car.make} ${model}`;
  const isFav = favorites.has(car.id);
  const inCompare = compare.has(car.id);
  const saving =
    car.previousPrice && car.previousPrice > car.price && car.price > 0
      ? car.previousPrice - car.price
      : 0;

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-xs transition-[box-shadow,border-color] duration-250 hover:border-blue/35 hover:shadow-md">
      <Link href={`/cars/${car.id}`} className="flex flex-1 flex-col">
        <div className="relative aspect-[16/10] overflow-hidden bg-paper-deep">
          <div className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]">
            <CarPhoto src={car.images[0]} alt={title} />
          </div>
          {saving > 0 && (
            <span className="absolute bottom-3 left-3 rounded-full bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
              −{formatPrice(saving)}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col px-4 pt-3.5 pb-4">
          <h3 className="truncate font-display text-[16px] leading-snug font-bold text-blue-navy">
            {title}
          </h3>
          <p className="mt-0.5 truncate text-[13px] text-muted">
            {trim || " "}
          </p>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-2">
            <p className="tabular font-display text-[1.6rem] leading-none font-extrabold tracking-tight text-blue-navy">
              {formatPrice(car.price)}
            </p>
            {saving > 0 && (
              <p className="tabular text-sm text-muted">
                <span className="sr-only">{l.was} </span>
                <s>{formatPrice(car.previousPrice!)}</s>
              </p>
            )}
          </div>

          <p className="tabular mt-3 flex items-center gap-2 text-[13px] text-ink-soft">
            <span>{formatMileage(car.mileage)}</span>
            <span aria-hidden className="h-1 w-1 rounded-full bg-line-strong" />
            <span className="inline-flex min-w-0 items-center gap-1">
              <IconPin className="h-3.5 w-3.5 shrink-0 text-blue" />
              <span className="truncate">{car.location}</span>
            </span>
          </p>
        </div>
      </Link>

      {/* Actions : hors du lien pour rester des boutons distincts */}
      <div className="absolute top-3 right-3 flex gap-1.5">
        <button
          type="button"
          onClick={() => favorites.toggle(car.id)}
          aria-pressed={isFav}
          aria-label={isFav ? g.removeFavorite : g.addFavorite}
          title={isFav ? g.removeFavorite : g.addFavorite}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur-md transition-colors duration-200",
            isFav
              ? "bg-white text-rose-600"
              : "bg-white/85 text-blue-navy hover:bg-white hover:text-rose-600",
          )}
        >
          <IconHeart className="h-[18px] w-[18px]" filled={isFav} />
        </button>
        <button
          type="button"
          onClick={() => {
            const ok = compare.toggle(car.id);
            setCompareMsg(!ok);
            if (!ok) setTimeout(() => setCompareMsg(false), 2200);
          }}
          aria-pressed={inCompare}
          aria-label={inCompare ? g.inCompare : g.compare}
          title={inCompare ? g.inCompare : g.compare}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur-md transition-colors duration-200",
            inCompare
              ? "bg-blue text-white"
              : "bg-white/85 text-blue-navy hover:bg-white hover:text-blue",
          )}
        >
          <IconCompare className="h-[18px] w-[18px]" />
        </button>
      </div>
      {compareMsg && (
        <p
          role="status"
          className="absolute top-14 right-3 max-w-[12rem] rounded-lg bg-blue-navy px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-md"
        >
          {g.compareFull}
        </p>
      )}
    </article>
  );
}
