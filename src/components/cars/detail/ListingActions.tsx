"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconCompare, IconHeart } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { COMPARE_MAX, useCompare, useFavorites } from "@/lib/garage";
import { cn } from "@/lib/utils";
import { useShare } from "./useListing";

function IconShare(props: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <path d="M12 15V3.5M7.5 8 12 3.5 16.5 8" />
      <path d="M8 11H6.5A1.5 1.5 0 0 0 5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5H16" />
    </svg>
  );
}

/**
 * Favori, partage et comparateur — mêmes listes que le reste du site
 * (lib/garage). `variant` : pastilles de l'en-tête ou rangée du panneau.
 */
export function ListingActions({
  carId,
  title,
  variant,
}: {
  carId: string;
  title: string;
  variant: "header" | "panel";
}) {
  const t = useT();
  const d = t.detail;
  const favorites = useFavorites();
  const compare = useCompare();
  const { share, copied } = useShare(title);
  const [full, setFull] = useState(false);
  // Message « comparateur plein » : disparaît seul
  useEffect(() => {
    if (!full) return;
    const id = window.setTimeout(() => setFull(false), 2400);
    return () => window.clearTimeout(id);
  }, [full]);

  const isFav = favorites.has(carId);
  const inCompare = compare.has(carId);

  function toggleCompare() {
    setFull(!compare.toggle(carId));
  }

  const items = [
    {
      key: "fav",
      label: variant === "header" ? d.favorite : isFav ? d.removeFavorite : d.addFavorite,
      aria: isFav ? d.removeFavorite : d.addFavorite,
      pressed: isFav,
      onClick: () => favorites.toggle(carId),
      icon: <IconHeart className="h-[18px] w-[18px]" filled={isFav} />,
      on: "text-rose-600",
    },
    {
      key: "share",
      label: copied ? d.linkCopied : variant === "header" ? d.share : d.shareListing,
      aria: d.shareListing,
      pressed: undefined,
      onClick: share,
      icon: <IconShare className="h-[18px] w-[18px]" />,
      on: "",
    },
    {
      key: "compare",
      label: inCompare ? d.inCompare : variant === "header" ? d.compare : d.addCompare,
      aria: inCompare ? d.inCompare : d.addCompare,
      pressed: inCompare,
      onClick: toggleCompare,
      icon: <IconCompare className="h-[18px] w-[18px]" />,
      on: "text-blue",
    },
  ];

  return (
    <div className="relative">
      <div
        className={cn(
          variant === "header"
            ? "flex items-center gap-2"
            : "grid grid-cols-1 gap-0.5",
        )}
      >
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            aria-pressed={item.pressed}
            aria-label={item.aria}
            title={item.aria}
            className={cn(
              "inline-flex items-center gap-2 text-sm font-semibold transition-colors duration-200",
              variant === "header"
                ? "h-10 rounded-full border border-line bg-white px-3 text-ink-soft shadow-xs hover:border-line-strong hover:text-ink sm:px-3.5"
                : "w-full rounded-lg px-2 py-2 text-left text-ink-soft hover:bg-paper-deep hover:text-ink",
              item.pressed && item.on,
              item.pressed && variant === "header" && "border-current/30 bg-blue-tint",
            )}
          >
            {item.icon}
            <span
              className={cn(variant === "header" && "sr-only sm:not-sr-only")}
              aria-live={item.key === "share" ? "polite" : undefined}
            >
              {item.label}
            </span>
          </button>
        ))}
      </div>
      {compare.ids.length > 0 && (
        <Link
          href="/comparer"
          className={cn(
            "inline-flex items-center gap-1 text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-deep",
            variant === "header" ? "mt-2 lg:hidden" : "mt-1 px-2",
          )}
        >
          {d.compareCount
            .replace("{n}", String(compare.ids.length))
            .replace("{max}", String(COMPARE_MAX))}
          <span aria-hidden>→</span>
        </Link>
      )}
      {full && (
        <p
          role="status"
          className="animate-fade absolute top-full right-0 z-20 mt-2 w-max max-w-[16rem] rounded-lg bg-blue-navy px-3 py-2 text-xs font-semibold text-white shadow-md"
        >
          {t.garage.compareFull}
        </p>
      )}
    </div>
  );
}
