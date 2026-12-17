"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/i18n/LanguageProvider";
import { photoRatio } from "@/lib/photos";
import { cn } from "@/lib/utils";
import { Photo } from "./Photo";
import { PhotoSlider, usePhotoNav } from "./PhotoSlider";
import { Thumbs } from "./Thumbs";

const MAX_ZOOM = 4;
const FULL_SIZES = "100vw";
type View = { s: number; x: number; y: number };
const REST: View = { s: 1, x: 0, y: 0 };

/**
 * Visionneuse plein écran : fond sombre, photo entière, zoom progressif
 * (molette, double-clic ou double-toucher, pincement à deux doigts, boutons),
 * déplacement de la photo zoomée, balayage, flèches du clavier, Échap.
 * À la fermeture, la page revient exactement où elle était.
 */
export function Lightbox({
  images,
  alt,
  start,
  onClose,
}: {
  images: string[];
  alt: string;
  start: number;
  /** Reçoit la photo affichée à la fermeture */
  onClose: (index: number) => void;
}) {
  const t = useT();
  const g = t.gallery;
  const nav = usePhotoNav(images, "full", FULL_SIZES, start);
  const { shown, count, step, go } = nav;
  const [view, setView] = useState<View>(REST);
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    viewRef.current = view;
  });
  const dialog = useRef<HTMLDivElement>(null);
  const closing = useRef(onClose);
  useLayoutEffect(() => {
    closing.current = onClose;
  });

  // Nouvelle photo : zoom remis à zéro
  const [viewFor, setViewFor] = useState(shown);
  if (viewFor !== shown) {
    setViewFor(shown);
    setView(REST);
  }

  // Page figée derrière la visionneuse, position et focus rendus à la fermeture
  useEffect(() => {
    const scrollY = window.scrollY;
    const opener = document.activeElement as HTMLElement | null;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    dialog.current?.focus();
    return () => {
      html.style.overflow = prev;
      window.scrollTo({ top: scrollY, behavior: "instant" });
      opener?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") closing.current(nav.shown);
      else if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "+" || e.key === "=") zoomBy(1.5);
      else if (e.key === "-") zoomBy(1 / 1.5);
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ---------- Zoom ---------- */

  const stage = useRef<HTMLDivElement>(null);
  const [animated, setAnimated] = useState(false);

  /** Bornes du déplacement : la photo zoomée ne quitte jamais l'écran */
  function clamp(v: View): View {
    const el = stage.current;
    if (!el || v.s <= 1) return REST;
    const W = el.clientWidth;
    const H = el.clientHeight;
    const r = photoRatio(images[shown]) ?? W / H;
    const iw = r > W / H ? W : H * r;
    const ih = r > W / H ? W / r : H;
    const mx = Math.max(0, (iw * v.s - W) / 2);
    const my = Math.max(0, (ih * v.s - H) / 2);
    return { s: v.s, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) };
  }

  /** Zoom autour d'un point de l'écran (relatif au centre de la scène) */
  function zoomAt(s: number, px: number, py: number, from: View = viewRef.current, smooth = false) {
    const next = Math.min(MAX_ZOOM, Math.max(1, s));
    const k = next / from.s;
    setAnimated(smooth);
    setView(clamp({ s: next, x: px - (px - from.x) * k, y: py - (py - from.y) * k }));
  }
  function zoomBy(f: number) {
    zoomAt(viewRef.current.s * f, 0, 0, viewRef.current, true);
  }
  function center(clientX: number, clientY: number) {
    const b = stage.current!.getBoundingClientRect();
    return { x: clientX - b.left - b.width / 2, y: clientY - b.top - b.height / 2 };
  }

  // Molette (ou pincement du pavé tactile) : zoom progressif sous le curseur
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    function onWheel(e: WheelEvent) {
      e.preventDefault();
      const p = center(e.clientX, e.clientY);
      zoomAt(viewRef.current.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), p.x, p.y);
    }
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; mid: { x: number; y: number }; from: View } | null>(null);
  const pan = useRef<{ x: number; y: number; from: View } | null>(null);
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);

  // Un doigt relâché ailleurs (balayage capturé par la galerie) est oublié
  useEffect(() => {
    const forget = (e: PointerEvent) => {
      pointers.current.delete(e.pointerId);
      if (pointers.current.size < 2) pinch.current = null;
    };
    window.addEventListener("pointerup", forget);
    window.addEventListener("pointercancel", forget);
    return () => {
      window.removeEventListener("pointerup", forget);
      window.removeEventListener("pointercancel", forget);
    };
  }, []);

  const lastPointer = useRef("mouse");

  function onPointerDown(e: React.PointerEvent) {
    lastPointer.current = e.pointerType;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      const a = center(pts[0].x, pts[0].y);
      const b = center(pts[1].x, pts[1].y);
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, from: viewRef.current };
      pan.current = null;
    } else if (viewRef.current.s > 1) {
      pan.current = { x: e.clientX, y: e.clientY, from: viewRef.current };
      capture(e);
      e.stopPropagation(); // photo zoomée : on la déplace, on ne change pas de photo
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pinch.current && pts.length >= 2) {
      const a = center(pts[0].x, pts[0].y);
      const b = center(pts[1].x, pts[1].y);
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const p = pinch.current;
      const s = Math.min(MAX_ZOOM, Math.max(1, (p.from.s * d) / p.d));
      const k = s / p.from.s;
      setAnimated(false);
      setView(clamp({ s, x: mid.x - (p.mid.x - p.from.x) * k, y: mid.y - (p.mid.y - p.from.y) * k }));
    } else if (pan.current) {
      const p = pan.current;
      setAnimated(false);
      setView(clamp({ s: p.from.s, x: p.from.x + e.clientX - p.x, y: p.from.y + e.clientY - p.y }));
    }
  }

  function onPointerUp(e: React.PointerEvent) {
    const start = pan.current;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) pan.current = null;
    // Double-toucher (écran tactile) : zoom ou retour à la taille normale
    if (e.pointerType !== "mouse" && pointers.current.size === 0) {
      const moved = start ? Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10 : false;
      const now = e.timeStamp;
      const last = lastTap.current;
      if (!moved && last && now - last.t < 300 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 30) {
        lastTap.current = null;
        toggleZoom(e.clientX, e.clientY);
      } else lastTap.current = moved ? null : { t: now, x: e.clientX, y: e.clientY };
    }
  }

  function toggleZoom(clientX: number, clientY: number) {
    if (viewRef.current.s > 1) {
      setAnimated(true);
      setView(REST);
    } else {
      const p = center(clientX, clientY);
      zoomAt(2.5, p.x, p.y, viewRef.current, true);
    }
  }

  const zoomed = view.s > 1.01;

  return createPortal(
    <div
      ref={dialog}
      tabIndex={-1}
      style={{ outline: "none" }}
      className="fixed inset-0 z-[95] flex flex-col bg-[#07090f] text-white outline-none animate-fade"
      role="dialog"
      aria-modal="true"
      aria-label={`${g.open} — ${alt}`}
    >
      <div className="flex items-center justify-between gap-3 px-3 py-2.5 sm:px-5 sm:py-3">
        <p className="tabular min-w-0 truncate text-sm font-medium text-white/85" aria-live="polite">
          <span className="font-semibold text-white">{shown + 1}</span> / {count}
          <span className="ml-3 hidden text-white/50 sm:inline">{alt}</span>
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={() => zoomBy(1 / 1.5)} disabled={!zoomed} aria-label={g.zoomOut} title={g.zoomOut} className="btn-icon is-dark h-10 w-10 disabled:opacity-35">
            <Glyph d="M5 12h14" />
          </button>
          <span className="tabular w-11 text-center text-xs text-white/60">{Math.round(view.s * 100)} %</span>
          <button type="button" onClick={() => zoomBy(1.5)} disabled={view.s >= MAX_ZOOM} aria-label={g.zoomIn} title={g.zoomIn} className="btn-icon is-dark h-10 w-10 disabled:opacity-35">
            <Glyph d="M12 5v14M5 12h14" />
          </button>
          <button type="button" onClick={() => onClose(shown)} aria-label={g.close} title={g.close} className="btn-icon is-dark ml-1.5 h-10 w-10">
            <Glyph d="M6 6l12 12M18 6L6 18" />
          </button>
        </div>
      </div>

      <div ref={stage} className="relative min-h-0 flex-1">
        <PhotoSlider
          nav={nav}
          images={images}
          warm
          label={alt}
          roleDescription={g.carousel}
          canSwipe={() => viewRef.current.s <= 1.01 && pointers.current.size <= 1}
          className="absolute inset-0"
          renderSlide={(i, { active, eager }) =>
            active ? (
              <div
                className={cn("absolute inset-0 touch-none", zoomed ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                // Le double-toucher est géré à part ; le navigateur l'émule aussi en double-clic
                onDoubleClick={(e) => lastPointer.current === "mouse" && toggleZoom(e.clientX, e.clientY)}
              >
                <div
                  className={cn("absolute inset-0 origin-center", animated && "transition-transform duration-200 ease-out motion-reduce:transition-none")}
                  style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})` }}
                >
                  <Photo url={images[i]} alt={`${alt} — ${g.photo} ${i + 1}`} use="full" under="stage" sizes={FULL_SIZES} priority />
                </div>
              </div>
            ) : (
              <Photo url={images[i]} alt="" use="full" under="stage" sizes={FULL_SIZES} eager={eager} />
            )
          }
        />
        {count > 1 && !zoomed && (
          <>
            <button type="button" aria-label={g.prev} onClick={() => step(-1)} className="btn-icon is-dark absolute top-1/2 left-2 z-10 hidden h-11 w-11 -translate-y-1/2 sm:inline-flex sm:left-4">
              <Glyph d="M15 18l-6-6 6-6" />
            </button>
            <button type="button" aria-label={g.next} onClick={() => step(1)} className="btn-icon is-dark absolute top-1/2 right-2 z-10 hidden h-11 w-11 -translate-y-1/2 sm:inline-flex sm:right-4">
              <Glyph d="M9 18l6-6-6-6" />
            </button>
          </>
        )}
      </div>

      <p className="px-4 pt-2 text-center text-xs text-white/55">
        <span className="[@media(hover:none)]:hidden">{zoomed ? g.hintPan : g.hintZoom}</span>
        <span className="hidden [@media(hover:none)]:inline">{zoomed ? g.hintPanTouch : g.hintZoomTouch}</span>
      </p>
      {count > 1 && (
        <div className="px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <Thumbs images={images} active={shown} onSelect={(i) => go(i)} dark label={g.photo} />
        </div>
      )}
    </div>,
    document.body,
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Capture du pointeur ; sans effet si le navigateur la refuse */
function capture(e: React.PointerEvent) {
  try {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  } catch {
    /* pointeur déjà relâché */
  }
}
