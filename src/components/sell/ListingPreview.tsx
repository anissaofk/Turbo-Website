"use client";

import { useMemo } from "react";
import { PanelEstimate, useFinance } from "@/components/cars/detail/FinanceSection";
import { ListingActions } from "@/components/cars/detail/ListingActions";
import { FeaturesSection, OverviewSection, SellerSection } from "@/components/cars/detail/ListingSections";
import { PricePanel } from "@/components/cars/detail/PricePanel";
import { SpecIcon } from "@/components/cars/detail/SpecIcons";
import { priceLabel } from "@/components/cars/detail/useListing";
import { ListingGallery } from "@/components/cars/ListingGallery";
import { IconPin } from "@/components/icons";
import type { DealerProfile } from "@/data/dealers";
import { formatMileage } from "@/data/filter";
import { formatLocaleDate } from "@/i18n/format";
import { featureLabel } from "@/lib/features";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { BodyType, Car, CarDetails, ColorFamily, Drivetrain, FuelType, SellerType, Transmission } from "@/types";

export type PreviewData = {
  year: number | null;
  make: string | null;
  model: string | null;
  trim: string | null;
  isNew: boolean;
  certified: boolean;
  price: number | null;
  mileage: number | null;
  fuel: string | null;
  transmission: string | null;
  bodyType: string | null;
  drivetrain: string | null;
  powerHp: number | null;
  exteriorColor: string | null;
  interiorColor: string | null;
  doors: number | null;
  seats: number | null;
  cylinders: number | null;
  vin: string | null;
  stockNumber: string | null;
  features: string[];
  description: string | null;
  city: string | null;
  postalCode: string | null;
  images: string[];
  seller: { name: string; type: SellerType; phone: string };
  /** Fiche d'origine (annonces d'entreprise) */
  sourceUrl?: string | null;
  /** Section concessionnaire ; null pour un particulier */
  dealer?: DealerProfile | null;
};

/**
 * Aperçu de l'annonce avec les composants de la fiche véhicule (mêmes
 * sections, même mise en page). Rien n'y est cliquable : la zone est inerte. La mise en page suit la
 * largeur disponible (requête de conteneur), comme la fiche sur tablette.
 * Seule la description complète du vendeur est ajoutée, puisque les fiches
 * actuelles n'affichent que les points forts des concessionnaires.
 */
export function ListingPreview({ data }: { data: PreviewData }) {
  const { t, locale } = useLanguage();
  const d = t.detail;

  const car = useMemo<Car>(
    () => ({
      id: "preview",
      make: data.make ?? "",
      model: [data.model, data.trim].filter(Boolean).join(" "),
      year: data.year ?? new Date().getFullYear(),
      price: data.price ?? 0,
      mileage: data.mileage ?? 0,
      fuel: (data.fuel ?? "Essence") as FuelType,
      transmission: (data.transmission ?? "Automatique") as Transmission,
      bodyType: (data.bodyType ?? "Berline") as BodyType,
      powerHp: data.powerHp ?? 0,
      color: data.exteriorColor ? t.search.panel.colors[data.exteriorColor as ColorFamily] : "",
      doors: data.doors ?? 0,
      seats: data.seats ?? 0,
      drivetrain: (data.drivetrain ?? "Traction avant") as Drivetrain,
      description: data.description ?? "",
      // Les fiches regroupent les équipements à partir de leur libellé publié.
      features: data.features.map((key) => featureLabel(key, "fr")),
      tags: [],
      images: data.images,
      sourceUrl: data.sourceUrl ?? undefined,
      location: data.city ?? "",
      postalCode: data.postalCode ?? "",
      seller: { name: data.seller.name, type: data.seller.type, city: data.city ?? "", phone: data.seller.phone, rating: 0 },
      category: data.isNew ? "neuf" : "usage",
      reliability: 0,
      certified: data.certified,
      createdAt: new Date().toISOString(),
    }),
    [data, t],
  );
  const details: CarDetails = {
    doors: data.doors ?? undefined,
    seats: data.seats ?? undefined,
    cylinders: data.cylinders ? { count: data.cylinders } : undefined,
    vin: data.vin ?? undefined,
    stockNumber: data.stockNumber ?? undefined,
    interiorColor: data.interiorColor ? t.search.panel.colors[data.interiorColor as ColorFamily] : undefined,
  };
  const title = [data.year, data.make, data.model, data.trim].filter(Boolean).join(" ");
  const price = priceLabel(car, t, locale);
  const finance = useFinance(car);

  return (
    <div inert className="@container pointer-events-none select-none">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-soft px-2.5 py-0.5 text-xs font-semibold text-blue-deep">
              {data.isNew ? d.conditionNew : d.conditionUsed}
            </span>
            {data.certified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/15">
                <SpecIcon.check className="h-3.5 w-3.5" />
                {d.certified}
              </span>
            )}
          </div>
          <h2 className="mt-2 font-display text-[1.65rem] leading-tight font-bold tracking-[-0.025em] text-blue-navy sm:text-[2.1rem]">
            {title}
          </h2>
          <ul className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-soft">
            {data.city && (
              <li className="tabular inline-flex items-center gap-1.5">
                <IconPin className="h-4 w-4 text-blue" />
                {data.city}, QC
              </li>
            )}
            <li className="tabular inline-flex items-center gap-1.5">
              <SpecIcon.mileage className="h-4 w-4 text-blue" />
              {formatMileage(car.mileage)}
            </li>
            <li className="tabular inline-flex items-center gap-1.5">
              <SpecIcon.year className="h-4 w-4 text-blue" />
              {d.publishedOn.replace("{date}", formatLocaleDate(car.createdAt, locale))}
            </li>
          </ul>
        </div>
        <div className="shrink-0">
          <ListingActions carId={car.id} title={title} variant="header" />
        </div>
      </header>

      <div className="mt-5 grid gap-6 @5xl:grid-cols-[minmax(0,68fr)_minmax(0,32fr)] @5xl:gap-8">
        <div className="min-w-0 @5xl:col-start-1">
          {car.images.length > 0 ? (
            <ListingGallery images={car.images} alt={title} />
          ) : (
            <div className="aspect-[16/10] rounded-2xl bg-paper-deep" />
          )}
        </div>
        <aside className="min-w-0 @5xl:col-start-2 @5xl:row-span-2 @5xl:row-start-1 @5xl:self-start">
          <PricePanel car={car} title={title} price={price} estimate={car.price > 0 ? <PanelEstimate finance={finance} /> : null} />
        </aside>
        <div className="min-w-0 space-y-10 @5xl:col-start-1">
          <OverviewSection car={car} details={details} />
          {data.description && (
            <section>
              <div className="mb-3.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                <h3 className="title-block">{d.descriptionTitle}</h3>
                <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-semibold text-ink-soft ring-1 ring-line">
                  {d.sellerProvided}
                </span>
              </div>
              <div className="rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
                <p className="text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{data.description}</p>
              </div>
            </section>
          )}
          {car.features.length > 0 && <FeaturesSection car={car} />}
          <SellerSection car={car} title={title} price={price} dealer={data.dealer ?? null} />
        </div>
      </div>
    </div>
  );
}
