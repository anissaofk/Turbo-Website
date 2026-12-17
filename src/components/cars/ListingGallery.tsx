"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { Lightbox } from "./photos/Lightbox";
import { Photo } from "./photos/Photo";
import { PhotoSlider, usePhotoNav } from "./photos/PhotoSlider";
import { Thumbs } from "./photos/Thumbs";

const STAGE_SIZES = "(max-width: 1024px) 100vw, 68vw";

/**
 * Galerie de la fiche : grande photo dans un cadre stable (la page ne bouge
 * pas d'une photo à l'autre), flèches, compteur, plein écran et miniatures.
 */
export function ListingGallery({ images, alt }: { images: string[]; alt: string }) {
  const t = useT();
  const g = t.gallery;
  const nav = usePhotoNav(images, "stage", STAGE_SIZES);
  const { shown, count, step, go } = nav;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // Flèches du clavier quand la galerie est à l'écran
  useEffect(() => {
    if (open || count < 2) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable='true']")) return;
      const r = box.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) return;
      e.preventDefault();
      step(e.key === "ArrowLeft" ? -1 : 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, open, step]);

  if (count === 0) {
    return <div className="aspect-[4/3] rounded-2xl bg-paper-deep sm:aspect-[3/2]" />;
  }

  return (
    <div>
      <div ref={box} className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-paper-deep sm:aspect-[3/2]">
        <PhotoSlider
          nav={nav}
          images={images}
          warm
          label={alt}
          roleDescription={g.carousel}
          className="absolute inset-0"
          renderSlide={(i, { active, eager }) => (
            <button
              type="button"
              tabIndex={active ? 0 : -1}
              onClick={() => setOpen(true)}
              aria-label={`${g.open} — ${g.photo} ${i + 1}/${count}`}
              className="absolute inset-0 cursor-zoom-in outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-inset"
            >
              <Photo
                url={images[i]}
                alt={i === 0 ? alt : `${alt} — ${g.photo} ${i + 1}`}
                use="stage"
                sizes={STAGE_SIZES}
                tolerance={0.05}
                priority={i === 0}
                eager={eager}
              />
            </button>
          )}
        />

        {/* Liseré intérieur : détache les photos claires du fond */}
        <span aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-black/[0.05] ring-inset" />

        {nav.pending !== null && (
          <span aria-hidden className="pointer-events-none absolute top-3 left-1/2 h-1 w-16 -translate-x-1/2 overflow-hidden rounded-full bg-black/15">
            <span className="photo-shimmer absolute inset-0 opacity-80" />
          </span>
        )}

        <span className="tabular pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm" aria-live="polite">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <rect x="3" y="6" width="18" height="14" rx="3" />
            <circle cx="12" cy="13" r="3.5" />
            <path d="M8 6l1.5-2h5L16 6" />
          </svg>
          <span className="sr-only">{g.photo} </span>
          {shown + 1} / {count}
        </span>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-icon is-glass absolute top-3 right-3 h-9 w-9 opacity-90 transition-opacity duration-200 hover:opacity-100"
          aria-label={g.fullscreen}
          title={g.fullscreen}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
          </svg>
        </button>

        {count > 1 && (
          <>
            <Arrow side="left" label={g.prev} onClick={() => step(-1)} />
            <Arrow side="right" label={g.next} onClick={() => step(1)} />
          </>
        )}
      </div>

      {count > 1 && (
        <div className="mt-2.5">
          <Thumbs images={images} active={shown} onSelect={(i) => go(i)} label={g.photo} />
        </div>
      )}

      {open && (
        <Lightbox
          images={images}
          alt={alt}
          start={shown}
          onClose={(i) => {
            setOpen(false);
            if (i !== shown) go(i, { dir: i > shown ? 1 : -1 });
          }}
        />
      )}
    </div>
  );
}

function Arrow({ side, label, onClick }: { side: "left" | "right"; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`btn-icon is-glass absolute top-1/2 z-10 h-10 w-10 -translate-y-1/2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden ${side === "left" ? "left-3" : "right-3"}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={side === "left" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
      </svg>
    </button>
  );
}
