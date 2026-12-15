"use client";

import Link from "next/link";
import { useMemo, useState, type ComponentType, type SVGProps } from "react";
import {
  IconArrow,
  IconCalculator,
  IconCompare,
  IconShield,
  IconSparkle,
  IconTrend,
  IconWallet,
} from "@/components/icons";
import { cars } from "@/data/cars";
import { filterCars } from "@/data/filter";
import { useT } from "@/i18n/LanguageProvider";
import { useCompare } from "@/lib/garage";
import { HomeCarCard } from "./HomeCarCard";
import { HomeRail, SectionHeading } from "./HomeRail";

/** Annonces disponibles à l'achat (mêmes règles que la page de résultats) */
function useBuyListings() {
  return useMemo(() => filterCars({ category: "buy", sort: "newest" }), []);
}

const SECTION = "mx-auto max-w-[1400px] px-4 pt-16 sm:px-6 lg:px-8";

/* ------------------------------------------------------------------ */
/* Bonnes affaires : réductions publiées par les concessionnaires      */
/* ------------------------------------------------------------------ */

/** Nombre minimum d'annonces pour afficher la section */
const DEALS_MIN = 3;

export function HomeDeals() {
  const l = useT().landing;
  const listings = useBuyListings();
  const deals = useMemo(
    () =>
      listings
        .filter(
          (c) => c.price > 0 && c.previousPrice && c.previousPrice > c.price,
        )
        .sort(
          (a, b) =>
            (b.previousPrice! - b.price) / b.previousPrice! -
            (a.previousPrice! - a.price) / a.previousPrice!,
        )
        .slice(0, 10),
    [listings],
  );

  // Pas assez de réductions vérifiées : on n'affiche pas la section
  if (deals.length < DEALS_MIN) return null;

  return (
    <section className={SECTION}>
      <HomeRail
        eyebrow={l.dealsEyebrow}
        title={l.dealsTitle}
        subtitle={l.dealsSubtitle}
        items={deals.map((car) => ({
          key: car.id,
          node: <HomeCarCard car={car} />,
        }))}
      />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Annonces récentes                                                   */
/* ------------------------------------------------------------------ */

export function HomeRecent() {
  const t = useT();
  const l = t.landing;
  const listings = useBuyListings();
  const recent = listings.slice(0, 12);
  if (recent.length === 0) return null;

  return (
    <section className={SECTION}>
      <HomeRail
        eyebrow={t.home.recentEyebrow}
        title={t.home.recentTitle}
        subtitle={l.recentSubtitle}
        action={
          <Link href="/search?category=buy" className="btn-secondary h-10 min-h-0 px-4 text-sm">
            {l.seeAllListings}
          </Link>
        }
        items={recent.map((car) => ({
          key: car.id,
          node: <HomeCarCard car={car} />,
        }))}
      />
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Parcourir par marque                                                */
/* ------------------------------------------------------------------ */

const BRANDS_PREVIEW = 12;

export function HomeBrands() {
  const t = useT();
  const l = t.landing;
  const listings = useBuyListings();
  const [showAll, setShowAll] = useState(false);

  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const car of listings) {
      counts.set(car.make, (counts.get(car.make) ?? 0) + 1);
    }
    return [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr"),
    );
  }, [listings]);

  if (brands.length === 0) return null;
  const shown = showAll ? brands : brands.slice(0, BRANDS_PREVIEW);

  return (
    <section className={SECTION}>
      <SectionHeading
        eyebrow={l.brandsEyebrow}
        title={l.brandsTitle}
        aside={
          brands.length > BRANDS_PREVIEW && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              aria-expanded={showAll}
              className="btn-secondary h-10 min-h-0 px-4 text-sm"
            >
              {showAll ? l.fewerBrands : `${l.allBrands} (${brands.length})`}
            </button>
          )
        }
      />
      <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {shown.map(([make, count]) => (
          <li key={make}>
            <Link
              href={`/search?${new URLSearchParams({ category: "buy", make, sort: "newest" }).toString()}`}
              className="group flex h-full items-center justify-between gap-2 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-xs transition-[border-color,box-shadow] duration-250 hover:border-blue/40 hover:shadow-md"
            >
              <span className="min-w-0">
                <span className="block truncate font-display text-[15px] font-bold text-blue-navy">
                  {make}
                </span>
                <span className="text-xs text-muted">
                  {count} {count === 1 ? t.home.bodyListing : t.home.bodyListings}
                </span>
              </span>
              <IconArrow className="h-4 w-4 shrink-0 text-blue transition-transform duration-250 group-hover:translate-x-1" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Outils intelligents                                                 */
/* ------------------------------------------------------------------ */

const TOOL_ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  compare: IconCompare,
  finance: IconCalculator,
  reliability: IconShield,
  market: IconTrend,
  ownership: IconWallet,
  assistant: IconSparkle,
};

/** Outils réellement disponibles → lien ; les autres sont marqués « en développement » */
const TOOL_LINKS: Record<string, string | undefined> = {
  compare: "/comparer",
  finance: "/transparence-financiere/financement",
};

export function HomeTools() {
  const l = useT().landing;
  return (
    <section className={SECTION}>
      <SectionHeading
        eyebrow={l.toolsEyebrow}
        title={l.toolsTitle}
        subtitle={l.toolsSubtitle}
      />
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {l.tools.map((tool) => {
          const Icon = TOOL_ICONS[tool.id] ?? IconSparkle;
          const href = TOOL_LINKS[tool.id];
          return (
            <li
              key={tool.id}
              className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-soft text-blue">
                  <Icon className="h-5 w-5" />
                </span>
                {!href && (
                  <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-bold text-ink-soft">
                    {l.inDev}
                  </span>
                )}
              </div>
              <h3 className="mt-4 font-display text-[17px] font-bold text-blue-navy">
                {tool.title}
              </h3>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-soft">
                {tool.text}
              </p>
              {href && (
                <Link
                  href={href}
                  className="group mt-4 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-deep"
                >
                  {l.open}
                  <IconArrow className="h-4 w-4 transition-transform duration-250 group-hover:translate-x-1" />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Barre flottante du comparateur                                      */
/* ------------------------------------------------------------------ */

export function CompareBar() {
  const g = useT().garage;
  const compare = useCompare();
  if (compare.ids.length === 0) return null;
  const selected = cars.filter((c) => compare.ids.includes(c.id));

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
      <div className="flex w-full max-w-xl items-center gap-3 rounded-2xl border border-line bg-white/95 p-2.5 pl-4 shadow-lg backdrop-blur-xl">
        <IconCompare className="h-5 w-5 shrink-0 text-blue" />
        <p className="min-w-0 flex-1 truncate text-sm text-ink">
          <strong>{selected.length}</strong> {g.compareBar}
        </p>
        <button
          type="button"
          onClick={compare.clear}
          className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft transition-colors duration-200 hover:text-ink"
        >
          {g.clear}
        </button>
        <Link href="/comparer" className="btn-primary h-10 min-h-0 px-4 text-sm">
          {g.compareNow}
        </Link>
      </div>
    </div>
  );
}
