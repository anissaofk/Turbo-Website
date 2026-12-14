"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

export type SectionKey =
  | "overview"
  | "features"
  | "financing"
  | "analysis"
  | "history"
  | "seller";

/** Hauteur de l'en-tête du site (70 px) + barre d'onglets + marge */
export const SECTION_OFFSET = 136;

/**
 * Onglets collants sous la galerie. Seules les sections réellement
 * affichées sont passées dans `sections`. Chaque section porte
 * `data-section="<clé>"` (plusieurs blocs peuvent partager une clé).
 */
export function SectionNav({ sections }: { sections: SectionKey[] }) {
  const d = useT().detail;
  const [active, setActive] = useState<SectionKey>(sections[0]);
  const bar = useRef<HTMLDivElement>(null);
  /** Pendant un défilement lancé par un clic, l'onglet cliqué reste actif */
  const lock = useRef<number | undefined>(undefined);

  useEffect(() => {
    let frame = 0;
    function update() {
      frame = 0;
      if (lock.current) return;
      const nodes = document.querySelectorAll<HTMLElement>("[data-section]");
      let current: SectionKey = sections[0];
      for (const node of nodes) {
        if (node.getBoundingClientRect().top - SECTION_OFFSET - 24 <= 0) {
          current = node.dataset.section as SectionKey;
        }
      }
      // Bas de page atteint : dernière section
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4
      ) {
        current = sections[sections.length - 1];
      }
      setActive(current);
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [sections]);

  // Garde l'onglet actif visible sur mobile (défilement horizontal)
  useEffect(() => {
    const row = bar.current;
    const tab = row?.querySelector<HTMLElement>(`[data-tab="${active}"]`);
    if (!row || !tab) return;
    const left = tab.offsetLeft - 16;
    const right = tab.offsetLeft + tab.offsetWidth + 16 - row.clientWidth;
    if (row.scrollLeft > left) row.scrollTo({ left, behavior: "smooth" });
    else if (row.scrollLeft < right) row.scrollTo({ left: right, behavior: "smooth" });
  }, [active]);

  function go(key: SectionKey) {
    const target = document.querySelector<HTMLElement>(`[data-section="${key}"]`);
    if (!target) return;
    setActive(key);
    window.clearTimeout(lock.current);
    lock.current = window.setTimeout(() => {
      lock.current = undefined;
    }, 900);
    const top = target.getBoundingClientRect().top + window.scrollY - SECTION_OFFSET + 8;
    window.scrollTo({ top, behavior: "smooth" });
  }

  if (sections.length < 2) return null;

  return (
    <nav
      aria-label={d.sectionNav}
      className="sticky top-[70px] z-30 -mx-4 border-b border-line bg-white/92 px-4 backdrop-blur-xl sm:mx-0 sm:rounded-xl sm:border sm:px-1.5 sm:shadow-xs"
    >
      <div ref={bar} className="no-scrollbar flex gap-1 overflow-x-auto py-1.5">
        {sections.map((key) => (
          <button
            key={key}
            type="button"
            data-tab={key}
            onClick={() => go(key)}
            aria-current={active === key ? "true" : undefined}
            className={cn(
              "shrink-0 rounded-lg px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors duration-200",
              active === key
                ? "bg-blue-soft text-blue-deep"
                : "text-muted hover:bg-paper-deep hover:text-ink",
            )}
          >
            {d.tabs[key]}
          </button>
        ))}
      </div>
    </nav>
  );
}
