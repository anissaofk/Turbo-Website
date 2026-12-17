"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { Photo } from "./Photo";

/** Bande de miniatures légères ; la photo affichée est encadrée et reste visible. */
export function Thumbs({
  images,
  active,
  onSelect,
  label,
  dark = false,
}: {
  images: string[];
  active: number;
  onSelect: (i: number) => void;
  /** « Photo » : complété par le numéro */
  label: string;
  dark?: boolean;
}) {
  const row = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = row.current;
    const thumb = el?.children[active] as HTMLElement | undefined;
    if (!el || !thumb) return;
    const left = thumb.offsetLeft - (el.clientWidth - thumb.clientWidth) / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [active]);

  return (
    <div ref={row} className="no-scrollbar relative flex gap-2 overflow-x-auto overscroll-x-contain p-1">
      {images.map((image, i) => (
        <button
          key={`${image}-${i}`}
          type="button"
          onClick={() => onSelect(i)}
          aria-label={`${label} ${i + 1}`}
          aria-current={i === active ? "true" : undefined}
          className={cn(
            "relative h-14 w-20 shrink-0 overflow-hidden rounded-lg transition-[opacity,box-shadow] duration-200 outline-none focus-visible:ring-2 focus-visible:ring-blue sm:h-16 sm:w-24",
            dark ? "bg-white/10" : "bg-paper-deep",
            i === active
              ? cn("opacity-100 ring-2 ring-blue", dark ? "ring-offset-2 ring-offset-[#07090f]" : "ring-offset-2 ring-offset-white")
              : dark
                ? "opacity-45 hover:opacity-90"
                : "opacity-60 hover:opacity-100",
          )}
        >
          <Photo url={image} alt="" use="thumb" sizes="96px" tolerance={9} />
        </button>
      ))}
    </div>
  );
}
