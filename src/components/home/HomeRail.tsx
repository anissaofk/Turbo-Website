"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useT } from "@/i18n/LanguageProvider";

const GAP = 16;

const trackStyle: CSSProperties = {
  display: "flex",
  flexWrap: "nowrap",
  gap: GAP,
  overflowX: "auto",
  scrollSnapType: "x mandatory",
  scrollbarWidth: "none",
  padding: "4px 2px 14px",
  margin: "0 -2px",
};

const itemStyle: CSSProperties = {
  flex: "0 0 auto",
  width: "clamp(250px, 78vw, 300px)",
  scrollSnapAlign: "start",
};

function Arrow({ left }: { left?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      aria-hidden
      className="fill-none stroke-current stroke-2"
    >
      <path
        d={left ? "M15 18l-6-6 6-6" : "M9 6l6 6-6 6"}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** En-tête de section commun aux sections de l'accueil. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  aside,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-1 title-section">{title}</h2>
        {subtitle && <p className="mt-1.5 text-sm text-ink-soft">{subtitle}</p>}
      </div>
      {aside}
    </div>
  );
}

/** Rangée horizontale défilante (tactile sur mobile, flèches sur ordinateur). */
export function HomeRail({
  eyebrow,
  title,
  subtitle,
  action,
  items,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  items: { key: string; node: ReactNode }[];
}) {
  const l = useT().landing;
  const trackRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const update = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    update();
    const el = trackRef.current;
    if (!el) return;
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const scroll = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    const step = (card?.getBoundingClientRect().width ?? 300) + GAP;
    el.scrollBy({ left: dir * step * 2, behavior: "smooth" });
  };

  const navBtn =
    "inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-white text-blue-navy shadow-xs transition-colors duration-200 hover:border-blue hover:text-blue disabled:cursor-default disabled:opacity-35 disabled:hover:border-line disabled:hover:text-blue-navy";

  return (
    <div>
      <SectionHeading
        eyebrow={eyebrow}
        title={title}
        subtitle={subtitle}
        aside={
          <div className="flex items-center gap-3">
            {action}
            <div className="hidden gap-2 md:flex">
              <button
                type="button"
                onClick={() => scroll(-1)}
                disabled={!canPrev}
                aria-label={l.prev}
                className={navBtn}
              >
                <Arrow left />
              </button>
              <button
                type="button"
                onClick={() => scroll(1)}
                disabled={!canNext}
                aria-label={l.next}
                className={navBtn}
              >
                <Arrow />
              </button>
            </div>
          </div>
        }
      />
      <div
        ref={trackRef}
        style={trackStyle}
        className="mt-6 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => (
          <div key={item.key} style={itemStyle}>
            {item.node}
          </div>
        ))}
      </div>
    </div>
  );
}
