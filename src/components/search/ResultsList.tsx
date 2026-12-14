"use client";

import { useEffect, useMemo, useState } from "react";
import { CarCard } from "@/components/cars";
import type { GeoPoint } from "@/data/geo";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";
import type { Car } from "@/types";
import { formatters } from "./activeFilters";

export const PAGE_SIZE = 24;
const RETURN_KEY = "autiva-results-return";

type Saved = { url: string; shown: number; y: number };

function currentUrl() {
  return `${window.location.pathname}${window.location.search}`;
}

/** Position mémorisée au moment d'ouvrir une annonce de cette même liste */
function readSaved(): Saved | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(RETURN_KEY) ?? "null") as Saved | null;
    return saved && saved.url === currentUrl() ? saved : null;
  } catch {
    return null;
  }
}

/**
 * Annonces affichées par tranches (« Voir plus de véhicules »).
 * En revenant d'une annonce, la liste retrouve le même nombre de véhicules
 * et la même position de défilement.
 * À monter avec une `key` liée à la recherche : un changement de filtres ou
 * de tri repart de la première tranche.
 */
export function ResultsList({
  cars,
  view = "grid",
  origin,
  gridClassName,
}: {
  cars: Car[];
  view?: "grid" | "list";
  origin?: GeoPoint | null;
  gridClassName: string;
}) {
  const t = useT();
  const { locale } = useLanguage();
  const fmt = useMemo(() => formatters(locale), [locale]);
  const [restore] = useState(readSaved);
  const [shown, setShown] = useState(() => Math.max(PAGE_SIZE, restore?.shown ?? 0));

  useEffect(() => {
    if (!restore) return;
    window.sessionStorage.removeItem(RETURN_KEY);
    // Après le rendu des cartes (leur hauteur ne dépend pas des photos)
    const id = requestAnimationFrame(() =>
      requestAnimationFrame(() => window.scrollTo({ top: restore.y, behavior: "instant" })),
    );
    return () => cancelAnimationFrame(id);
  }, [restore]);

  function remember(event: React.MouseEvent) {
    if (!(event.target instanceof Element) || !event.target.closest("a[href]")) return;
    try {
      const saved: Saved = { url: currentUrl(), shown, y: window.scrollY };
      window.sessionStorage.setItem(RETURN_KEY, JSON.stringify(saved));
    } catch {
      // stockage indisponible : retour en haut de liste
    }
  }

  const visible = cars.slice(0, shown);
  const total = cars.length;

  return (
    <>
      {/* Liste : une carte par ligne quand la colonne est assez large,
          sinon deux vignettes côte à côte (voir CarCard, layout="list") */}
      <div onClickCapture={remember} className={view === "list" ? "@container" : undefined}>
        <div
          className={
            view === "list"
              ? "grid gap-4 @lg:grid-cols-2 @[44rem]:grid-cols-1"
              : cn("grid gap-5", gridClassName)
          }
        >
          {visible.map((car, i) => (
            <CarCard key={car.id} car={car} origin={origin} priority={i < 3} layout={view} />
          ))}
        </div>
      </div>

      {total > PAGE_SIZE && (
        <div className="mt-10 flex flex-col items-center gap-3">
          <p className="tabular text-sm text-muted">
            {t.results.showing
              .replace("{shown}", fmt.number.format(visible.length))
              .replace("{total}", fmt.number.format(total))}
          </p>
          <div className="h-1 w-48 overflow-hidden rounded-full bg-paper-deep" aria-hidden>
            <div
              className="h-full rounded-full bg-blue transition-[width] duration-200"
              style={{ width: `${(visible.length / total) * 100}%` }}
            />
          </div>
          {shown < total && (
            <button
              type="button"
              onClick={() => setShown((n) => n + PAGE_SIZE)}
              className="btn-secondary mt-2 min-h-11 px-6"
            >
              {t.results.loadMore}
            </button>
          )}
        </div>
      )}
    </>
  );
}
