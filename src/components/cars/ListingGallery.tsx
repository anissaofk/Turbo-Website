"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

export function ListingGallery({
  images,
  alt,
}: {
  images: string[];
  alt: string;
}) {
  const t = useT();
  const track = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  /** Photo visée par un défilement programmé (ignore les positions intermédiaires) */
  const target = useRef<number | null>(null);
  const count = images.length;

  /** Fait défiler la grande photo jusqu'à l'index demandé */
  const select = useCallback(
    (index: number, smooth = true) => {
      if (count === 0) return;
      const next = (index + count) % count;
      setActive(next);
      const el = track.current;
      if (el) {
        target.current = smooth ? next : null;
        // Filet de sécurité si le défilement est interrompu (balayage)
        if (smooth) window.setTimeout(() => (target.current = null), 900);
        el.scrollTo({
          left: next * el.clientWidth,
          behavior: smooth ? "smooth" : "auto",
        });
      }
    },
    [count],
  );

  // Le balayage tactile fait défiler la piste : on suit la photo visible.
  function onTrackScroll() {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    const index = Math.round(el.scrollLeft / el.clientWidth);
    if (target.current !== null) {
      if (Math.abs(el.scrollLeft - target.current * el.clientWidth) < 2)
        target.current = null;
      return;
    }
    if (index !== active && index >= 0 && index < count) setActive(index);
  }

  // Garde la miniature active visible dans la bande (sans bouger la page)
  useEffect(() => {
    const row = strip.current;
    const thumb = row?.children[active] as HTMLElement | undefined;
    if (!row || !thumb) return;
    row.scrollTo({
      left: thumb.offsetLeft - (row.clientWidth - thumb.clientWidth) / 2,
      behavior: "smooth",
    });
  }, [active]);

  // Flèches du clavier quand la galerie est à l'écran
  useEffect(() => {
    if (open || count < 2) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const target = e.target;
      if (
        target instanceof Element &&
        target.closest("input, textarea, select, [contenteditable='true']")
      )
        return;
      const box = track.current?.getBoundingClientRect();
      if (!box || box.bottom < 0 || box.top > window.innerHeight) return;
      e.preventDefault();
      select(active + (e.key === "ArrowLeft" ? -1 : 1));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, count, open, select]);

  if (count === 0) {
    return <div className="aspect-[4/3] rounded-2xl bg-paper-deep sm:aspect-[3/2]" />;
  }

  return (
    <div>
      <div className="group relative overflow-hidden rounded-2xl bg-blue-navy">
        <div
          ref={track}
          onScroll={onTrackScroll}
          className="no-scrollbar flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto overscroll-x-contain sm:aspect-[3/2]"
          aria-roledescription="carousel"
          aria-label={alt}
        >
          {images.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              onClick={() => {
                setActive(index);
                setOpen(true);
              }}
              className="relative h-full w-full shrink-0 snap-center snap-always cursor-zoom-in overflow-hidden"
              aria-label={`${t.gallery.open} — ${t.gallery.photo} ${index + 1}/${count}`}
              tabIndex={index === active ? 0 : -1}
            >
              {/* Fond flou : remplit l'espace sans recadrer la photo */}
              <Image
                src={image}
                alt=""
                aria-hidden
                fill
                className="scale-110 object-cover opacity-50 blur-2xl"
                sizes="(max-width: 1024px) 50vw, 33vw"
                priority={index === 0}
                loading={index === 0 ? undefined : "lazy"}
              />
              <Image
                src={image}
                alt={index === 0 ? alt : `${alt} — ${t.gallery.photo} ${index + 1}`}
                fill
                priority={index === 0}
                loading={index === 0 ? undefined : "lazy"}
                className="object-contain"
                sizes="(max-width: 1024px) 100vw, 68vw"
              />
            </button>
          ))}
        </div>

        <span className="tabular pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
          <svg
            viewBox="0 0 24 24"
            className="h-3.5 w-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
          >
            <rect x="3" y="6" width="18" height="14" rx="3" />
            <circle cx="12" cy="13" r="3.5" />
            <path d="M8 6l1.5-2h5L16 6" />
          </svg>
          {active + 1} / {count}
        </span>

        <button
          type="button"
          onClick={() => setOpen(true)}
          className="btn-icon is-glass absolute top-3 right-3 h-9 w-9 opacity-90 transition-opacity duration-200 hover:opacity-100"
          aria-label={t.gallery.enlarge}
          title={t.gallery.enlarge}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
          </svg>
        </button>

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label={t.gallery.prev}
              onClick={() => select(active - 1)}
              className="btn-icon is-glass absolute top-1/2 left-3 z-10 h-10 w-10 -translate-y-1/2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden"
            >
              <Chevron side="left" />
            </button>
            <button
              type="button"
              aria-label={t.gallery.next}
              onClick={() => select(active + 1)}
              className="btn-icon is-glass absolute top-1/2 right-3 z-10 h-10 w-10 -translate-y-1/2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden"
            >
              <Chevron side="right" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div
          ref={strip}
          className="no-scrollbar relative mt-2.5 flex gap-2 overflow-x-auto p-0.5"
        >
          {images.map((image, index) => (
            <button
              key={`${image}-thumb-${index}`}
              type="button"
              onClick={() => select(index)}
              className={cn(
                "relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-paper-deep transition-[opacity,box-shadow] duration-200 sm:h-16 sm:w-24",
                index === active
                  ? "opacity-100 ring-2 ring-blue"
                  : "opacity-60 hover:opacity-100",
              )}
              aria-label={`${t.gallery.photo} ${index + 1}`}
              aria-current={index === active ? "true" : undefined}
            >
              <Image
                src={image}
                alt=""
                fill
                loading="lazy"
                className="object-cover"
                sizes="96px"
              />
            </button>
          ))}
        </div>
      )}

      {open && (
        <Lightbox
          images={images}
          alt={alt}
          index={active}
          onIndexChange={(i) => select(i, false)}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}

function Lightbox({
  images,
  alt,
  index,
  onIndexChange,
  onClose,
}: {
  images: string[];
  alt: string;
  index: number;
  onIndexChange: (i: number) => void;
  onClose: () => void;
}) {
  const t = useT();
  const count = images.length;
  const [zoomed, setZoomed] = useState(false);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const drag = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
    dx: number;
    dy: number;
    moved: boolean;
  } | null>(null);

  // Réinitialise le zoom quand on change de photo (ajustement pendant le rendu,
  // sans effet : https://react.dev/learn/you-might-not-need-an-effect)
  const [viewIndex, setViewIndex] = useState(index);
  if (viewIndex !== index) {
    setViewIndex(index);
    setZoomed(false);
    setOffset({ x: 0, y: 0 });
  }

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") onIndexChange((index - 1 + count) % count);
      if (e.key === "ArrowRight") onIndexChange((index + 1) % count);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count, index, onClose, onIndexChange]);

  function onPointerDown(e: React.PointerEvent) {
    drag.current = {
      x: e.clientX,
      y: e.clientY,
      ox: offset.x,
      oy: offset.y,
      dx: 0,
      dy: 0,
      moved: false,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    const dy = e.clientY - drag.current.y;
    drag.current.dx = dx;
    drag.current.dy = dy;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.current.moved = true;
    if (zoomed) {
      setOffset({
        x: drag.current.ox + dx,
        y: drag.current.oy + dy,
      });
    }
  }

  function onPointerUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.moved) {
      // Balayage horizontal (sans zoom) : photo précédente / suivante
      if (!zoomed && count > 1 && Math.abs(d.dx) > 50 && Math.abs(d.dx) > Math.abs(d.dy)) {
        onIndexChange((index + (d.dx > 0 ? -1 : 1) + count) % count);
      }
      return;
    }

    if (zoomed) {
      setZoomed(false);
      setOffset({ x: 0, y: 0 });
    } else {
      setZoomed(true);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col bg-black/92"
      role="dialog"
      aria-modal="true"
      aria-label={t.gallery.open}
    >
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <p className="text-sm font-medium tabular-nums">
          {index + 1} / {count}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (zoomed) {
                setZoomed(false);
                setOffset({ x: 0, y: 0 });
              } else {
                setZoomed(true);
              }
            }}
            className="btn-icon is-dark h-9 w-auto px-3.5 text-sm"
          >
            {zoomed ? t.gallery.reduce : t.gallery.zoom}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="btn-icon is-dark h-9 w-9 text-lg leading-none"
            aria-label={t.gallery.close}
          >
            ×
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {count > 1 && !zoomed && (
          <>
            <button
              type="button"
              aria-label={t.gallery.prev}
              className="btn-icon is-dark absolute left-2 z-10"
              onClick={() => onIndexChange((index - 1 + count) % count)}
            >
              <Chevron side="left" />
            </button>
            <button
              type="button"
              aria-label={t.gallery.next}
              className="btn-icon is-dark absolute right-2 z-10"
              onClick={() => onIndexChange((index + 1) % count)}
            >
              <Chevron side="right" />
            </button>
          </>
        )}

        <div
          className={cn(
            "relative h-full w-full max-w-5xl touch-none select-none",
            zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in",
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            drag.current = null;
          }}
        >
          <Image
            src={images[index] ?? images[0]}
            alt={alt}
            fill
            priority
            className="object-contain transition-transform duration-200 ease-out"
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoomed ? 2 : 1})`,
            }}
            sizes="100vw"
            draggable={false}
          />
        </div>
      </div>

      <p className="px-4 pb-2 text-center text-xs text-white/60">
        {zoomed ? t.gallery.hintPan : t.gallery.hintZoom}
      </p>

      {count > 1 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-4">
          {images.map((image, i) => (
            <button
              key={`${image}-lb-${i}`}
              type="button"
              onClick={() => onIndexChange(i)}
              className={cn(
                "relative h-12 w-16 shrink-0 overflow-hidden rounded-md",
                i === index ? "ring-2 ring-blue" : "opacity-50",
              )}
              aria-label={`${t.gallery.photo} ${i + 1}`}
            >
              <Image
                src={image}
                alt=""
                fill
                className="object-cover"
                sizes="64px"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Chevron({ side }: { side: "left" | "right" }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {side === "left" ? (
        <path d="M15 18l-6-6 6-6" />
      ) : (
        <path d="M9 18l6-6-6-6" />
      )}
    </svg>
  );
}
