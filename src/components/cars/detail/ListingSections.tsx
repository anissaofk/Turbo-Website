"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { IconPin } from "@/components/icons";
import { dealerFor, type DealerProfile } from "@/data/dealers";
import { formatMileage } from "@/data/filter";
import { tBodyType, tDrivetrain, tFuel, tSellerType, tTransmission } from "@/i18n/format";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { groupFeatures, type FeatureCategory } from "@/lib/features";
import { NEW_TAB, safeExternalUrl } from "@/lib/externalUrl";
import { splitModel } from "@/lib/listing";
import { trackListingEvent } from "@/lib/tracking";
import { cn } from "@/lib/utils";
import type { Car, CarDetails, Drivetrain } from "@/types";
import { SellerInitials } from "./PricePanel";
import { SpecIcon, type SpecIconName } from "./SpecIcons";
import { contactHref, phoneHref } from "./useListing";

const DRIVE_CODE: Record<Drivetrain, string> = {
  "Traction avant": "FWD",
  Propulsion: "RWD",
  Intégral: "AWD",
  "4x4": "4WD",
};

/** Bloc de section : titre + contenu, repère pour la navigation interne */
function Section({
  id,
  section,
  title,
  aside,
  children,
}: {
  id: string;
  section: string;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} data-section={section} className="scroll-mt-[136px]">
      <div className="mb-3.5 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <h2 className="title-block">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function ToggleButton({
  open,
  onClick,
  controls,
  children,
}: {
  open: boolean;
  onClick: () => void;
  controls: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-controls={controls}
      className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-deep"
    >
      {children}
      <svg
        viewBox="0 0 24 24"
        className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Aperçu : grille compacte                                            */
/* ------------------------------------------------------------------ */

type Spec = { key: string; icon: SpecIconName; label: string; value: string };

export function OverviewSection({ car, details }: { car: Car; details: CarDetails }) {
  const t = useT();
  const d = t.detail;
  const s = d.specs;
  const [open, setOpen] = useState(false);
  const moreId = useId();
  const { model, trim } = splitModel(car);

  const cyl = details.cylinders;
  const cylinders = cyl
    ? cyl.layout === "V"
      ? d.cylV.replace("{n}", String(cyl.count))
      : cyl.layout === "inline"
        ? d.cylInline.replace("{n}", String(cyl.count))
        : String(cyl.count)
    : undefined;
  const hasColor = Boolean(car.color) && !/non pr[ée]cis/i.test(car.color);

  // Seules les valeurs publiées sont listées (rien d'estimé)
  const primary: (Spec | false)[] = [
    { key: "year", icon: "year", label: s.year, value: String(car.year) },
    { key: "mileage", icon: "mileage", label: s.mileage, value: formatMileage(car.mileage) },
    { key: "body", icon: "body", label: s.bodyType, value: tBodyType(t, car.bodyType) },
    { key: "fuel", icon: "fuel", label: s.fuel, value: tFuel(t, car.fuel) },
    { key: "transmission", icon: "transmission", label: s.transmission, value: tTransmission(t, car.transmission) },
    {
      key: "drivetrain",
      icon: "drivetrain",
      label: s.drivetrain,
      value: DRIVE_CODE[car.drivetrain]
        ? `${tDrivetrain(t, car.drivetrain)} (${DRIVE_CODE[car.drivetrain]})`
        : tDrivetrain(t, car.drivetrain),
    },
    details.displacementL != null && {
      key: "displacement",
      icon: "engine",
      label: s.displacement,
      value: `${details.displacementL.toFixed(1)} L`,
    },
    cylinders != null && { key: "cylinders", icon: "cylinders", label: s.cylinders, value: cylinders },
  ];
  const secondary: (Spec | false)[] = [
    details.doors != null && { key: "doors", icon: "doors", label: s.doors, value: String(details.doors) },
    details.seats != null && { key: "seats", icon: "seats", label: s.seats, value: String(details.seats) },
    hasColor && { key: "ext", icon: "color", label: s.exteriorColor, value: car.color },
    !!details.interiorColor && { key: "int", icon: "color", label: s.interiorColor, value: details.interiorColor! },
    { key: "make", icon: "body", label: s.make, value: car.make },
    { key: "model", icon: "body", label: s.model, value: model },
    !!trim && { key: "version", icon: "body", label: s.version, value: trim },
    !!details.stockNumber && { key: "stock", icon: "body", label: s.stockNumber, value: details.stockNumber! },
    !!details.vin && { key: "vin", icon: "body", label: s.vin, value: details.vin! },
  ];
  const main = primary.filter(Boolean) as Spec[];
  const more = secondary.filter(Boolean) as Spec[];

  return (
    <Section id="apercu" section="overview" title={d.overviewTitle}>
      <div className="rounded-2xl bg-white p-2 ring-1 ring-line sm:p-3">
        <dl className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4">
          {main.map((spec) => {
            const Icon = SpecIcon[spec.icon];
            return (
              <div key={spec.key} className="flex min-w-0 items-center gap-3 rounded-xl px-2.5 py-3 sm:px-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-tint text-blue">
                  <Icon />
                </span>
                <div className="min-w-0">
                  <dt className="truncate text-xs text-muted">{spec.label}</dt>
                  <dd className="tabular text-[15px] leading-snug font-semibold text-ink">{spec.value}</dd>
                </div>
              </div>
            );
          })}
        </dl>

        {more.length > 0 && (
          <div className="border-t border-line px-2.5 pt-3 pb-1.5 sm:px-3">
            <div
              id={moreId}
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
              )}
            >
              <dl className="grid min-h-0 grid-cols-1 gap-x-8 overflow-hidden sm:grid-cols-2">
                {more.map((spec) => (
                  <div
                    key={spec.key}
                    className="flex items-baseline justify-between gap-4 border-b border-line/70 py-2.5 text-sm"
                  >
                    <dt className="shrink-0 text-muted">{spec.label}</dt>
                    <dd className="tabular min-w-0 text-right font-semibold break-all text-ink">
                      {spec.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className={cn(open && "pt-3")}>
              <ToggleButton open={open} onClick={() => setOpen((v) => !v)} controls={moreId}>
                {open ? d.hideSpecs : d.showAllSpecs}
              </ToggleButton>
            </div>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{d.specsSource}</p>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Description du vendeur                                              */
/* ------------------------------------------------------------------ */

/**
 * Les importateurs n'ont pas de texte libre du vendeur : la description
 * générée répète prix et kilométrage. On n'affiche que les points forts
 * que le concessionnaire a lui-même publiés dans le titre de son annonce.
 */
export function sellerHighlights(car: Car): string[] {
  const m = car.description.match(/Points forts\s*:\s*(.+?)\.?\s*$/i);
  if (!m) return [];
  return m[1]
    .split(/\s*,\s*/)
    .map((h) => h.trim())
    .filter((h) => h.length > 1)
    .map((h) => h.charAt(0).toLocaleUpperCase("fr-CA") + h.slice(1));
}

export function DescriptionSection({ car, highlights }: { car: Car; highlights: string[] }) {
  const d = useT().detail;
  return (
    <Section
      id="description"
      section="overview"
      title={d.descriptionTitle}
      aside={
        <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-semibold text-ink-soft ring-1 ring-line">
          {d.sellerProvided}
        </span>
      }
    >
      <div className="rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
        <p className="text-xs font-semibold tracking-wide text-muted uppercase">
          {d.sellerHighlights}
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {highlights.map((h) => (
            <li
              key={h}
              className="inline-flex items-center gap-1.5 rounded-full bg-blue-tint px-3 py-1.5 text-sm font-medium text-blue-navy"
            >
              <SpecIcon.check className="h-3.5 w-3.5 text-blue" />
              {h}
            </li>
          ))}
        </ul>
        {car.seller.type !== "Particulier" && safeExternalUrl(car.sourceUrl) && (
          <a
            href={safeExternalUrl(car.sourceUrl)!}
            {...NEW_TAB}
            onClick={() => trackListingEvent(car.id, "source_click")}
            className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-blue hover:text-blue-deep"
          >
            {d.viewOriginal}
            <span aria-hidden>↗</span>
            <span className="sr-only"> ({d.dealerBox.newTab})</span>
          </a>
        )}
      </div>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Équipements                                                         */
/* ------------------------------------------------------------------ */

/** Équipements visibles par catégorie avant « Voir tous » */
const PREVIEW_PER_CATEGORY = 4;

export function FeaturesSection({ car }: { car: Car }) {
  const t = useT();
  const d = t.detail;
  const { locale } = useLanguage();
  const [open, setOpen] = useState(false);
  const listId = useId();
  const groups = useMemo(() => groupFeatures(car.features, locale), [car.features, locale]);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const visible = open
    ? groups
    : groups
        .filter((g) => g.category !== "other")
        .map((g) => ({ ...g, items: g.items.slice(0, PREVIEW_PER_CATEGORY) }))
        .filter((g) => g.items.length > 0);
  const shown = visible.reduce((n, g) => n + g.items.length, 0);
  // Rien de « principal » : on montre tout directement
  const list = shown === 0 ? groups : visible;

  return (
    <Section id="equipements" section="features" title={d.featuresTitle}>
      <div className="rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
        <div id={listId} className="gap-x-8 sm:columns-2 xl:columns-3">
          {list.map((group) => (
            <div key={group.category} className="mb-5 min-w-0 break-inside-avoid last:mb-0">
              <h3 className="text-sm font-semibold text-blue-navy">
                {d.featureCats[group.category as FeatureCategory]}
              </h3>
              <ul className="mt-2 space-y-1.5">
                {group.items.map((item) => (
                  <li key={item.key} className="flex items-start gap-2 text-sm text-ink-soft">
                    <SpecIcon.check className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                    <span className="min-w-0">{item.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {shown > 0 && shown < total && (
          <div className="mt-4 border-t border-line pt-3">
            <ToggleButton open={open} onClick={() => setOpen((v) => !v)} controls={listId}>
              {open ? d.showLessFeatures : d.showAllFeatures.replace("{n}", String(total))}
            </ToggleButton>
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">{d.featuresSource}</p>
    </Section>
  );
}

/* ------------------------------------------------------------------ */
/* Vendeur                                                             */
/* ------------------------------------------------------------------ */

export function SellerSection({
  car,
  title,
  price,
  dealer: dealerProp,
}: {
  car: Car;
  title: string;
  price: string;
  /** Profil fourni par l'appelant (aperçu d'une annonce d'entreprise) */
  dealer?: DealerProfile | null;
}) {
  const t = useT();
  const d = t.detail;
  const dealer = dealerProp !== undefined ? dealerProp : dealerFor(car);

  if (dealer) return <DealerPanel car={car} title={title} price={price} dealer={dealer} />;

  return (
    <Section id="vendeur" section="seller" title={d.sellerTitle}>
      <div className="rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3.5">
            <SellerInitials name={car.seller.name} />
            <div className="min-w-0">
              <p className="text-lg leading-tight font-semibold text-ink">{car.seller.name}</p>
              <p className="mt-0.5 text-sm text-muted">{d.privateSeller}</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-soft">
                <IconPin className="h-4 w-4 shrink-0 text-blue" />
                {car.location}
                {car.postalCode ? `, ${car.postalCode}` : ""}, QC
              </p>
              <a
                href={phoneHref(car)}
                className="tabular mt-1 inline-block text-sm font-semibold text-blue hover:text-blue-deep"
              >
                {car.seller.phone}
              </a>
            </div>
          </div>
          <div className="flex flex-col gap-2 sm:min-w-[220px]">
            <a href={phoneHref(car)} className="btn-primary w-full text-sm">
              {d.call}
            </a>
            <a href={contactHref("contact", d, car, title, price)} className="btn-secondary w-full text-sm">
              {d.contactSeller}
            </a>
          </div>
        </div>
        <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          {d.disclaimer}
        </p>
      </div>
    </Section>
  );
}

/**
 * Vendeur professionnel : la prise de contact par Autiva reste l'action
 * principale ; les liens vers leur site s'ouvrent dans un nouvel onglet et
 * n'apparaissent que si leur adresse est connue.
 */
function DealerPanel({ car, title, price, dealer }: { car: Car; title: string; price: string; dealer: DealerProfile }) {
  const t = useT();
  const d = t.detail;
  const k = d.dealerBox;
  const source = safeExternalUrl(car.sourceUrl);
  const website = safeExternalUrl(dealer.website);
  const logo = safeExternalUrl(dealer.logoUrl);
  const track = (kind: Parameters<typeof trackListingEvent>[1]) => () => trackListingEvent(car.id, kind);
  const inventory = `/search?${new URLSearchParams({ category: "buy", dealer: dealer.name })}`;
  const newTab = <span className="sr-only"> ({k.newTab})</span>;

  return (
    <Section id="vendeur" section="seller" title={k.title}>
      <div className="rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 gap-3.5">
            {logo ? (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1.5 ring-1 ring-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo} alt="" className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
              </span>
            ) : (
              <SellerInitials name={dealer.name} />
            )}
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg leading-tight font-semibold text-ink">
                {dealer.name}
                {dealer.verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                    {k.verified}
                  </span>
                )}
              </p>
              <p className="mt-0.5 text-sm text-muted">{tSellerType(t, car.seller.type)}</p>
              <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-soft">
                <IconPin className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                <span>{dealer.address ?? `${car.seller.city || car.location}, QC`}</span>
              </p>
              {car.seller.phone && (
                <a
                  href={phoneHref(car)}
                  onClick={track("phone_click")}
                  className="tabular mt-1 inline-block text-sm font-semibold text-blue hover:text-blue-deep"
                >
                  {car.seller.phone}
                </a>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 md:w-[260px] md:shrink-0">
            <a
              href={contactHref("contact", d, car, title, price)}
              onClick={track("inquiry")}
              className="btn-primary w-full text-sm"
            >
              {k.contact}
            </a>
            {source && (
              <a href={source} {...NEW_TAB} onClick={track("source_click")} className="btn-secondary w-full text-sm">
                {k.viewOnSite} <span aria-hidden>↗</span>
                {newTab}
              </a>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4 text-sm sm:flex-row sm:flex-wrap sm:gap-x-6">
          {website && (
            <a href={website} {...NEW_TAB} onClick={track("dealer_site_click")} className="inline-flex items-center gap-1 font-semibold text-blue hover:text-blue-deep">
              {k.visitSite} <span aria-hidden>↗</span>
              {newTab}
            </a>
          )}
          <Link href={inventory} className="inline-flex items-center gap-1 font-semibold text-blue hover:text-blue-deep">
            {k.inventory} <span aria-hidden>→</span>
          </Link>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          {(source || website) && `${k.externalNote} `}
          {d.disclaimer}
        </p>
      </div>
    </Section>
  );
}
