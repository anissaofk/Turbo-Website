"use client";

import Link from "next/link";
import { useEffect, useMemo, type ReactNode } from "react";
import { FinanceSection, PanelEstimate, useFinance } from "@/components/cars/detail/FinanceSection";
import { ListingMoneyLinks } from "@/components/money/ListingPrefill";
import { ListingActions } from "@/components/cars/detail/ListingActions";
import {
  DescriptionSection,
  FeaturesSection,
  OverviewSection,
  SellerSection,
  sellerHighlights,
} from "@/components/cars/detail/ListingSections";
import { MobileContactBar, PricePanel } from "@/components/cars/detail/PricePanel";
import { SectionNav, type SectionKey } from "@/components/cars/detail/SectionNav";
import { SimilarSection } from "@/components/cars/detail/SimilarSection";
import { SpecIcon } from "@/components/cars/detail/SpecIcons";
import {
  getDetails,
  priceLabel,
  useBackHref,
} from "@/components/cars/detail/useListing";
import { IconPin } from "@/components/icons";
import { ListingGallery } from "@/components/cars/ListingGallery";
import { formatMileage } from "@/data/filter";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { trackListingEvent } from "@/lib/tracking";
import type { Car } from "@/types";

/**
 * Fiche véhicule. Ordre : retour, titre, galerie, onglets, aperçu,
 * description, équipements, financement, vendeur, véhicules similaires — panneau prix/contact collant à droite
 * sur ordinateur, barre de contact fixe en bas sur mobile.
 */
export function CarDetailView({ car, similar = [] }: { car: Car; similar?: Car[] }) {
  const t = useT();
  const d = t.detail;
  const { locale } = useLanguage();
  const backHref = useBackHref();
  // Consultation comptée une fois par visite (annonces d'entreprise seulement)
  useEffect(() => trackListingEvent(car.id, "view"), [car.id]);
  const details = getDetails(car);
  const isService = car.category === "inspection";
  const title = `${car.year} ${car.make} ${car.model}`;
  const price = priceLabel(car, t, locale);
  const highlights = useMemo(() => sellerHighlights(car), [car]);
  const condition = car.category === "neuf" ? d.conditionNew : d.conditionUsed;
  const finance = useFinance(car);
  const canFinance = car.price > 0;

  const sections = useMemo<SectionKey[]>(
    () => [
      "overview",
      ...(car.features.length > 0 ? (["features"] as const) : []),
      ...(canFinance ? (["financing"] as const) : []),
      "seller",
    ],
    [car.features.length, canFinance],
  );

  const meta = [
    { key: "loc", icon: <IconPin className="h-4 w-4 text-blue" />, text: `${car.location}, QC` },
    !isService && {
      key: "km",
      icon: <SpecIcon.mileage className="h-4 w-4 text-blue" />,
      text: formatMileage(car.mileage),
    },
    {
      key: "date",
      icon: <SpecIcon.year className="h-4 w-4 text-blue" />,
      text: d.publishedOn.replace("{date}", formatLocaleDate(car.createdAt, locale)),
    },
  ].filter(Boolean) as { key: string; icon: ReactNode; text: string }[];

  return (
    <div className="pb-28 lg:pb-16">
      <div className="mx-auto max-w-[1320px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        <Link
          href={backHref}
          className="text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-deep"
        >
          {t.common.backListings}
        </Link>

        {/* En-tête : titre complet au-dessus de la galerie */}
        <header className="animate-rise mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-blue-soft px-2.5 py-0.5 text-xs font-semibold text-blue-deep">
                {condition}
              </span>
              {car.certified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
                  <SpecIcon.check className="h-3.5 w-3.5" />
                  {d.certified}
                </span>
              )}
            </div>
            <h1 className="mt-2 font-display text-[1.65rem] leading-tight font-bold tracking-[-0.025em] text-blue-navy sm:text-[2.1rem]">
              {title}
            </h1>
            <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
              {meta.map((m) => (
                <li key={m.key} className="tabular inline-flex items-center gap-1.5">
                  {m.icon}
                  {m.text}
                </li>
              ))}
            </ul>
          </div>
          <div className="shrink-0">
            <ListingActions carId={car.id} title={title} variant="header" />
          </div>
        </header>

        <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,68fr)_minmax(0,32fr)] lg:gap-8">
          <div className="min-w-0 lg:col-start-1">
            <ListingGallery images={car.images} alt={title} />
          </div>

          <aside className="min-w-0 lg:sticky lg:top-[86px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
            <PricePanel
              car={car}
              title={title}
              price={price}
              estimate={canFinance ? <PanelEstimate finance={finance} /> : null}
            />
          </aside>

          <div className="min-w-0 space-y-10 lg:col-start-1">
            <SectionNav sections={sections} />
            {!isService && <OverviewSection car={car} details={details} />}
            {highlights.length > 0 && (
              <DescriptionSection car={car} highlights={highlights} />
            )}
            {car.features.length > 0 && <FeaturesSection car={car} />}
            {canFinance && (
              <div className="space-y-4">
                <FinanceSection finance={finance} />
                <ListingMoneyLinks car={car} />
              </div>
            )}
            <SellerSection car={car} title={title} price={price} />
          </div>
        </div>

        <SimilarSection list={similar} />
      </div>

      <MobileContactBar car={car} title={title} price={price} />
    </div>
  );
}
