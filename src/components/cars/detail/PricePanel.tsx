"use client";

import type { ReactNode } from "react";
import { formatPrice } from "@/data/filter";
import { tSellerType } from "@/i18n/format";
import { useT } from "@/i18n/LanguageProvider";
import type { Car } from "@/types";
import { ListingActions } from "./ListingActions";
import { trackListingEvent } from "@/lib/tracking";
import { contactHref, phoneHref } from "./useListing";

function IconPhone({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" />
    </svg>
  );
}

export function SellerInitials({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w))
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-navy font-display text-sm font-bold text-white"
    >
      {initials}
    </span>
  );
}

/** Panneau prix + contact : colonne de droite (collante) sur ordinateur. */
export function PricePanel({
  car,
  title,
  price,
  estimate,
}: {
  car: Car;
  title: string;
  price: string;
  /** Estimation du paiement (calculateur) */
  estimate?: ReactNode;
}) {
  const t = useT();
  const d = t.detail;
  const reduced =
    car.previousPrice != null && car.price > 0 && car.previousPrice > car.price;

  return (
    <div className="rounded-2xl bg-white p-5 shadow-soft ring-1 ring-line sm:p-6">
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">
        {d.askingPrice}
      </p>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="tabular font-display text-[2.25rem] leading-none font-bold tracking-tight text-blue-navy">
          {price}
        </p>
        {reduced && (
          <p className="tabular text-sm text-muted line-through">
            {formatPrice(car.previousPrice!)}
          </p>
        )}
      </div>
      {reduced && (
        <p className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
          {d.priceReduced} · −{formatPrice(car.previousPrice! - car.price)}
        </p>
      )}
      {car.price > 0 && (
        <p className="mt-2 text-xs leading-relaxed text-muted">{d.taxesNote}</p>
      )}
      {estimate}

      <div className="mt-5 space-y-2">
        <a
          href={contactHref("availability", d, car, title, price)}
          onClick={() => trackListingEvent(car.id, "inquiry")}
          className="btn-primary w-full"
        >
          {d.checkAvailability}
        </a>
        <a
          href={contactHref("testDrive", d, car, title, price)}
          onClick={() => trackListingEvent(car.id, "inquiry")}
          className="btn-secondary w-full"
        >
          {d.testDrive}
        </a>
        <div className="grid grid-cols-2 gap-2">
          <a href={phoneHref(car)}
          onClick={() => trackListingEvent(car.id, "phone_click")} className="btn-secondary w-full px-3 text-sm">
            <IconPhone className="h-4 w-4" />
            {d.call}
          </a>
          <a
            href={contactHref("contact", d, car, title, price)}
          onClick={() => trackListingEvent(car.id, "inquiry")}
            className="btn-secondary w-full px-3 text-sm"
          >
            {d.contactSeller}
          </a>
        </div>
        <p className="pt-1 text-[11px] leading-snug text-muted">{d.contactNote}</p>
      </div>

      {/* Sur mobile, ces actions et le vendeur figurent déjà sous le titre et plus bas */}
      <div className="mt-4 hidden border-t border-line pt-3 lg:block">
        <ListingActions carId={car.id} title={title} variant="panel" />
      </div>

      <div className="mt-3 hidden items-center gap-3 border-t border-line pt-4 lg:flex">
        <SellerInitials name={car.seller.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">
            {car.seller.name}
          </p>
          <p className="truncate text-xs text-muted">
            {tSellerType(t, car.seller.type)} · {car.seller.city}
          </p>
          <a
            href={phoneHref(car)}
          onClick={() => trackListingEvent(car.id, "phone_click")}
            className="tabular text-xs font-semibold text-blue hover:text-blue-deep"
          >
            {car.seller.phone}
          </a>
        </div>
      </div>
    </div>
  );
}

/** Barre de contact fixée en bas de l'écran (mobile et tablette). */
export function MobileContactBar({
  car,
  title,
  price,
}: {
  car: Car;
  title: string;
  price: string;
}) {
  const d = useT().detail;
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.18)] backdrop-blur-xl lg:hidden">
      <div className="mx-auto flex max-w-3xl items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] text-muted">{d.askingPrice}</p>
          <p className="tabular truncate font-display text-lg leading-tight font-bold text-blue-navy">
            {price}
          </p>
        </div>
        <a
          href={phoneHref(car)}
          onClick={() => trackListingEvent(car.id, "phone_click")}
          className="btn-icon h-[2.875rem] w-[2.875rem]"
          aria-label={`${d.call} ${car.seller.phone}`}
        >
          <IconPhone className="h-5 w-5" />
        </a>
        <a
          href={contactHref("availability", d, car, title, price)}
          onClick={() => trackListingEvent(car.id, "inquiry")}
          className="btn-primary shrink-0 px-4 text-sm"
        >
          {d.checkAvailability}
        </a>
      </div>
    </div>
  );
}
