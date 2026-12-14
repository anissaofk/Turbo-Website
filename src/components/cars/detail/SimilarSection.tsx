"use client";

import { useEffect, useRef, useState } from "react";
import { HomeCarCard } from "@/components/home/HomeCarCard";
import { useT } from "@/i18n/LanguageProvider";
import type { Car } from "@/types";

function Arrow({ side }: { side: "left" | "right" }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={side === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}

/** Rangée défilante de cartes (mêmes cartes que l'accueil : favori, comparer) */
export function SimilarSection({ list }: { list: Car[] }) {
  const d = useT().detail;
  const row = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  function measure() {
    const el = row.current;
    if (!el) return;
    setEdges({
      start: el.scrollLeft <= 4,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
    });
  }

  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setEdges({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function page(dir: 1 | -1) {
    const el = row.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  }

  if (list.length === 0) return null;

  return (
    <section aria-labelledby="similar-title" className="mt-14 border-t border-line pt-10">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id="similar-title" className="title-block">
            {d.similarTitle}
          </h2>
          <p className="mt-0.5 text-sm text-muted">{d.similarSubtitle}</p>
        </div>
        <div className="hidden shrink-0 gap-2 sm:flex">
          <button type="button" className="btn-icon" onClick={() => page(-1)} disabled={edges.start} aria-label={d.prev}>
            <Arrow side="left" />
          </button>
          <button type="button" className="btn-icon" onClick={() => page(1)} disabled={edges.end} aria-label={d.next}>
            <Arrow side="right" />
          </button>
        </div>
      </div>
      <ul
        ref={row}
        onScroll={measure}
        className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 sm:mx-0 sm:scroll-px-0 sm:px-0"
      >
        {list.map((car) => (
          <li key={car.id} className="w-[78%] shrink-0 snap-start sm:w-[calc((100%-2rem)/3)] xl:w-[calc((100%-3rem)/4)]">
            <HomeCarCard car={car} />
          </li>
        ))}
      </ul>
    </section>
  );
}
