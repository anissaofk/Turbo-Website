"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { filterCars, parseFilters } from "@/data/filter";
import { useT } from "@/i18n/LanguageProvider";
import { publicAsset } from "@/lib/basePath";
import type { BodyType } from "@/types";

/**
 * « Parcourir par catégorie » : rangée horizontale de cartes de taille fixe.
 * Illustrations : public/images/body-types/<image>.webp (800 × 400, transparent).
 *
 * La disposition (rangée, largeurs, défilement) est en styles directs :
 * elle ne dépend pas d'une feuille de style qui pourrait être en cache.
 */
const BODY_TYPES: {
  id: BodyType;
  labelKey:
    | "suv"
    | "pickup"
    | "sedan"
    | "hatch"
    | "sport"
    | "wagon"
    | "convertible"
    | "minivan";
  image: string;
}[] = [
  { id: "VUS", labelKey: "suv", image: "suv" },
  { id: "Pick-up", labelKey: "pickup", image: "pickup" },
  { id: "Berline", labelKey: "sedan", image: "sedan" },
  { id: "Compacte", labelKey: "hatch", image: "hatchback" },
  { id: "Sportive", labelKey: "sport", image: "sports" },
  { id: "Familiale", labelKey: "wagon", image: "wagon" },
  { id: "Cabriolet", labelKey: "convertible", image: "convertible" },
  { id: "Minifourgonnette", labelKey: "minivan", image: "minivan" },
];

const CARD_GAP = 16;

const trackStyle: CSSProperties = {
  display: "flex",
  flexWrap: "nowrap",
  gap: CARD_GAP,
  overflowX: "auto",
  scrollSnapType: "x mandatory",
  scrollbarWidth: "none",
  padding: "4px 2px 12px",
  margin: "0 -2px",
};

const cardStyle: CSSProperties = {
  flex: "0 0 auto",
  width: "clamp(160px, 42vw, 200px)",
  height: 196,
  scrollSnapAlign: "start",
  display: "flex",
  flexDirection: "column",
  borderRadius: 16,
};

const imageBoxStyle: CSSProperties = {
  height: 100,
  width: "100%",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};

/** Paramètres de recherche d'une carte : les mêmes servent au lien et au compte. */
function searchParamsFor(bodyType: BodyType) {
  return { category: "buy", bodyType, sort: "newest" };
}

function Arrow({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      width="20"
      height="20"
      className="fill-none stroke-current stroke-2"
    >
      <path
        d={direction === "left" ? "M15 18l-6-6 6-6" : "M9 6l6 6-6 6"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BodyTypeGrid() {
  const t = useT();
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  /** Nombre réel d'annonces par carrosserie, calculé comme la page de résultats */
  const counts = useMemo(() => {
    const result = {} as Record<BodyType, number>;
    for (const { id } of BODY_TYPES) {
      result[id] = filterCars(parseFilters(searchParamsFor(id))).length;
    }
    return result;
  }, []);

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, [updateArrows]);

  const scrollByCards = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector("a");
    const step = card ? card.getBoundingClientRect().width + CARD_GAP : 216;
    el.scrollBy({ left: dir * step * 2, behavior: "smooth" });
  };

  const navBtn =
    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-blue-navy shadow-xs transition-colors duration-200 hover:border-blue hover:text-blue disabled:cursor-default disabled:opacity-35 disabled:hover:border-line disabled:hover:text-blue-navy";

  return (
    <section
      id="carrosseries"
      className="mx-auto max-w-[1400px] scroll-mt-20 px-4 pt-14 sm:px-6 lg:px-8"
    >
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="eyebrow">{t.home.bodyEyebrow}</p>
          <h2 className="mt-1 title-section">{t.home.bodyTitle}</h2>
        </div>
        <div className="hidden gap-2 md:flex">
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            disabled={!canPrev}
            aria-label={t.home.bodyPrev}
            className={navBtn}
          >
            <Arrow direction="left" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            disabled={!canNext}
            aria-label={t.home.bodyNext}
            className={navBtn}
          >
            <Arrow direction="right" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        style={trackStyle}
        className="mt-6 [&::-webkit-scrollbar]:hidden"
      >
        {BODY_TYPES.map((item, index) => {
          const count = counts[item.id];
          const params = new URLSearchParams(searchParamsFor(item.id));
          return (
            <Link
              key={item.id}
              href={`/search?${params.toString()}`}
              style={cardStyle}
              className="group border border-line bg-white p-3 shadow-xs transition-[border-color,box-shadow] duration-250 hover:border-blue/45 hover:shadow-md focus-visible:border-blue/45"
            >
              <div style={imageBoxStyle}>
                <Image
                  src={publicAsset(`/images/body-types/${item.image}.webp`)}
                  alt=""
                  width={800}
                  height={400}
                  sizes="200px"
                  priority={index < 6}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "contain",
                  }}
                  className="transition-transform duration-250 ease-out group-hover:scale-105"
                />
              </div>
              <div className="mt-auto flex items-end justify-between gap-2 px-1 pb-1">
                <div className="min-w-0">
                  <p className="truncate font-display text-[15px] font-bold text-blue-navy">
                    {t.home.bodyTypes[item.labelKey]}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {count.toLocaleString("fr-CA")}{" "}
                    {count === 1 ? t.home.bodyListing : t.home.bodyListings}
                  </p>
                </div>
                <span
                  aria-hidden
                  className="shrink-0 text-blue transition-transform duration-250 ease-out group-hover:translate-x-1"
                >
                  <Arrow direction="right" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
