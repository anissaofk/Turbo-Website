"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { carDetails } from "@/data/car-details";
import { formatPrice } from "@/data/filter";
import type { Dictionary, Locale } from "@/i18n/dictionaries";
import { DEFAULT_LISTINGS_HREF, readListingsUrl } from "@/lib/backLink";
import type { Car, CarDetails } from "@/types";

export const CONTACT_EMAIL = "hello@autiva.ca";

export function getDetails(car: Car): CarDetails {
  return carDetails[car.id] ?? {};
}

export function priceLabel(car: Car, t: Dictionary, locale: Locale) {
  if (car.price > 0) return formatPrice(car.price);
  if (car.dailyRate != null) {
    const n = new Intl.NumberFormat(
      locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA",
    ).format(car.dailyRate);
    return `${n} ${t.listing.perDay}`;
  }
  return formatPrice(car.price);
}

export type ContactKind = "availability" | "testDrive" | "contact";

/**
 * Emplacement des futures actions de contact (CRM non branché) : pour
 * l'instant, ouvre la messagerie de l'utilisateur avec un message prérempli.
 * Rien n'est envoyé par Autiva, donc aucune confirmation n'est affichée.
 */
export function contactHref(
  kind: ContactKind,
  d: Dictionary["detail"],
  car: Car,
  title: string,
  price: string,
) {
  const ref = getDetails(car).stockNumber ?? car.id;
  const subject = {
    availability: d.mailAvailability,
    testDrive: d.mailTestDrive,
    contact: d.mailContact,
  }[kind];
  const body = {
    availability: d.bodyAvailability,
    testDrive: d.bodyTestDrive,
    contact: d.bodyContact,
  }[kind]
    .replace("{title}", title)
    .replace("{price}", price)
    .replace("{ref}", ref);
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    `${subject} ${title} (${ref})`,
  )}&body=${encodeURIComponent(body)}`;
}

export function phoneHref(car: Car) {
  return `tel:${car.seller.phone.replace(/[^\d+]/g, "")}`;
}

/** Partage natif si disponible, sinon copie du lien (« Lien copié »). */
export function useShare(title: string) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const share = useCallback(async () => {
    const url = window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
      } catch {
        // partage annulé par l'utilisateur
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // presse-papiers indisponible
    }
  }, [title]);

  return { share, copied };
}

const noop = () => () => {};

/** Lien « Retour aux annonces » avec les filtres de la dernière recherche */
export function useBackHref() {
  return useSyncExternalStore(noop, readListingsUrl, () => DEFAULT_LISTINGS_HREF);
}
