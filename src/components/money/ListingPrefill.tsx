"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconCompare, IconWallet } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { useRemote } from "@/lib/account/useRemote";
import { listingPrefill, purchasable, type ListingPrefill } from "@/lib/transparency/listing";
import type { Car } from "@/types";
import { useMoney } from "./MoneyUi";

/**
 * Annonce passée dans l'adresse (?v=identifiant). Rien n'est envoyé à un
 * serveur ni au vendeur : la fiche est lue dans les données du site, chargées
 * seulement quand une annonce est demandée. À utiliser sous une limite
 * <Suspense> (page exportée en statique).
 */
export function useListingParam(): { listing: ListingPrefill | null; loading: boolean } {
  const id = useSearchParams().get("v");
  const remote = useRemote<ListingPrefill | null>(id ? `listing:${id}` : null, async () => {
    const { getCarById } = await import("@/data");
    const car = getCarById(id!);
    return car && purchasable(car) ? listingPrefill(car) : null;
  });
  return { listing: remote.data, loading: remote.loading };
}

/** Rappel de l'annonce d'origine et de ce qui a été prérempli */
export function ListingBanner({ listing, onClear, clearLabel }: { listing: ListingPrefill; onClear?: () => void; clearLabel?: string }) {
  const c = useT().money.compare;
  const money = useMoney();
  return (
    <div className="rounded-xl bg-blue-tint p-3 text-xs leading-relaxed text-ink-soft">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-blue-navy">
          {listing.name}
          <span className="ml-2 font-normal text-ink-soft">{c.mileage.replace("{km}", money.number(listing.mileage))}</span>
        </p>
        <Link href={`/cars/${listing.id}`} className="font-semibold text-blue hover:text-blue-deep">
          {c.viewListing}
        </Link>
      </div>
      <p className="mt-1">{c.prefilled}</p>
      {listing.hybridUnknown && <p className="mt-1 font-semibold text-amber-800">{c.hybridUnknown}</p>}
      {onClear && (
        <button type="button" onClick={onClear} className="mt-2 font-semibold text-blue hover:text-blue-deep">
          {clearLabel ?? c.changeListing}
        </button>
      )}
    </div>
  );
}

/** Boutons de la fiche véhicule vers les outils financiers, préremplis avec l'annonce */
export function ListingMoneyLinks({ car }: { car: Car }) {
  const l = useT().money.listing;
  if (!purchasable(car)) return null;
  const q = `?${new URLSearchParams({ v: car.id }).toString()}`;
  const btn =
    "flex flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-blue-navy ring-1 ring-line transition-colors duration-200 hover:bg-blue-tint hover:ring-blue/30";
  return (
    <div className="rounded-2xl bg-paper-deep/60 p-4 sm:p-5">
      <p className="font-display text-[15px] font-bold text-blue-navy">{l.title}</p>
      <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
        <Link href={`/transparence-financiere/possession${q}`} className={btn}>
          <IconWallet className="h-4 w-4 text-blue" /> {l.ownership}
        </Link>
        <Link href={`/transparence-financiere/comparateur${q}`} className={btn}>
          <IconCompare className="h-4 w-4 text-blue" /> {l.compare}
        </Link>
      </div>
      <p className="mt-2.5 text-[11px] leading-relaxed text-muted">{l.hint}</p>
    </div>
  );
}
