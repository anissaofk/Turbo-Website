"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { IconArrow, IconPin } from "@/components/icons";
import { formatMileage, formatPrice } from "@/data/filter";
import { tFuel } from "@/i18n/format";
import { useT } from "@/i18n/LanguageProvider";
import { getListingBadge, splitModel, type ListingBadge } from "@/lib/listing";
import { cn } from "@/lib/utils";
import type { Car } from "@/types";

const BADGE_STYLES: Record<ListingBadge, string> = {
  offer: "bg-blue text-white",
  goodPrice: "bg-emerald-500 text-white",
  new: "bg-white text-blue-navy",
  lowMileage: "bg-white text-blue-navy",
};

const money = (n: number) =>
  new Intl.NumberFormat("fr-CA", {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  }).format(n);

export function CarCard({ car }: { car: Car }) {
  const t = useT();
  const isService = car.category === "inspection";
  const { model, trim } = splitModel(car);
  const badge = getListingBadge(car);

  const badgeLabel: Record<ListingBadge, string> = {
    offer: t.common.offer,
    goodPrice: t.common.goodPrice,
    new: t.common.newListing,
    lowMileage: t.common.lowMileage,
  };

  const price =
    car.price > 0
      ? formatPrice(car.price)
      : car.dailyRate != null
        ? `${new Intl.NumberFormat("fr-CA").format(car.dailyRate)} ${t.listing.perDay}`
        : car.monthlyPayment != null
          ? `${money(car.monthlyPayment)}${t.listing.perMonth}`
          : formatPrice(car.price);

  const monthly =
    car.price > 0 && car.monthlyPayment != null
      ? `${t.common.orMonthly} ${money(car.monthlyPayment)}${t.listing.perMonth}`
      : null;

  const title = isService
    ? `${car.make} ${car.model}`
    : `${car.year} ${car.make} ${model}`;

  const specs = isService
    ? [car.seller.name]
    : [formatMileage(car.mileage), tFuel(t, car.fuel)];

  return (
    <article className="group animate-rise h-full">
      <Link
        href={`/cars/${car.id}`}
        className="listing-card flex h-full flex-col rounded-[1.25rem] border border-line bg-white p-2"
      >
        <div className="listing-media relative aspect-[4/3] overflow-hidden rounded-[0.9rem] bg-paper-deep">
          <CarPhoto src={car.images[0]} alt={title} />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/35 to-transparent"
          />
          {/* Liseré intérieur : détache les photos claires du fond blanc */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[0.9rem] ring-1 ring-black/[0.06] ring-inset"
          />
          {badge && (
            <span
              className={cn(
                "absolute top-3 left-3 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wide shadow-sm",
                BADGE_STYLES[badge],
              )}
            >
              {badgeLabel[badge]}
            </span>
          )}
          {car.images.length > 1 && (
            <span className="tabular absolute right-3 bottom-3 inline-flex items-center gap-1 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
              <svg
                viewBox="0 0 24 24"
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden
              >
                <rect x="3" y="6" width="18" height="14" rx="3" />
                <circle cx="12" cy="13" r="3.5" />
                <path d="M8 6l1.5-2h5L16 6" />
              </svg>
              {car.images.length}
              <span className="sr-only"> {t.listing.photos}</span>
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col px-2.5 pt-3.5 pb-2">
          <h3 className="truncate font-display text-[17px] leading-snug font-semibold tracking-tight text-blue-navy transition-colors group-hover:text-blue-deep">
            {title}
          </h3>
          <p className="mt-0.5 truncate text-sm text-muted">
            {(!isService && trim) || " "}
          </p>

          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <p className="tabular font-display text-2xl font-bold tracking-tight text-blue-navy">
              {price}
            </p>
            {monthly && (
              <p className="tabular text-xs font-medium text-muted">{monthly}</p>
            )}
          </div>

          <p className="tabular mt-2 mb-4 flex items-center gap-1.5 text-sm text-ink-soft">
            {specs.map((spec, i) => (
              <span key={spec} className="inline-flex items-center gap-1.5">
                {i > 0 && (
                  <span aria-hidden className="h-1 w-1 rounded-full bg-line-strong" />
                )}
                {spec}
              </span>
            ))}
          </p>

          <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3">
            <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted">
              <IconPin className="h-3.5 w-3.5 shrink-0 text-blue" />
              <span className="truncate">{car.location}</span>
            </p>
            <span aria-hidden className="card-cta">
              <IconArrow className="h-3.5 w-3.5" strokeWidth={2.2} />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

/** Photo d'annonce : fond animé pendant le chargement, fondu à l'arrivée,
 *  silhouette propre si l'image est introuvable. */
function CarPhoto({ src, alt }: { src: string | undefined; alt: string }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    src ? "loading" : "error",
  );

  if (status === "error" || !src) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-paper-deep to-blue-tint">
        <svg
          viewBox="0 0 120 48"
          className="w-1/3 text-line-strong"
          fill="currentColor"
          aria-hidden
        >
          <path d="M6 36v-7q0-4 5-5l21-3 14-10q3-2 8-2h24q5 0 8 3l10 9 14 2q4 1 4 6v7Z" />
          <circle cx="28" cy="36" r="7" />
          <circle cx="92" cy="36" r="7" />
        </svg>
        <span className="sr-only">{alt}</span>
      </div>
    );
  }

  return (
    <>
      {status === "loading" && (
        <span aria-hidden className="photo-shimmer absolute inset-0" />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        className={cn(
          "object-cover",
          status === "loaded" ? "opacity-100" : "opacity-0",
        )}
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 420px"
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
    </>
  );
}
