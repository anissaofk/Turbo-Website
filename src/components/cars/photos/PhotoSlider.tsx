"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { isPhotoReady, preloadPhoto, type PhotoUse } from "@/lib/photos";
import { cn } from "@/lib/utils";

/** Durée du glissement entre deux photos (ms) */
const SLIDE_MS = 220;
/** Attente maximale de la photo suivante avant de glisser quand même (connexion lente) */
const WAIT_MS = 2000;

type Move = { from: number; to: number; dir: 1 | -1; stage: "prep" | "run" };

/**
 * Navigation entre les photos. La photo affichée ne change qu'une fois la
 * suivante prête (ou après un court délai) : pas d'écran vide entre deux
 * photos. Les clics rapides visent toujours la dernière photo demandée.
 */
export function usePhotoNav(images: string[], use: PhotoUse, sizes: string, start = 0) {
  const count = images.length;
  const [move, setMove] = useState<Move | null>(null);
  const [shown, setShown] = useState(start);
  const [pending, setPending] = useState<number | null>(null);
  const current = useRef(start);
  const wanted = useRef<number | null>(null);

  const show = useCallback((to: number, dir: 1 | -1, stage: Move["stage"]) => {
    const from = current.current;
    wanted.current = null;
    setPending(null);
    if (to === from) return;
    current.current = to;
    setShown(to);
    setMove({ from, to, dir, stage });
  }, []);

  const go = useCallback(
    (target: number, opts: { dir?: 1 | -1; fromDrag?: boolean } = {}) => {
      if (count < 2) return;
      const to = ((target % count) + count) % count;
      const from = current.current;
      const dir = opts.dir ?? (to > from ? 1 : -1);
      if (opts.fromDrag || isPhotoReady(images[to], use)) {
        show(to, dir, opts.fromDrag ? "run" : "prep");
        return;
      }
      // On garde la photo actuelle à l'écran le temps que la suivante arrive
      wanted.current = to;
      setPending(to);
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (wanted.current === to) show(to, dir, "prep");
      };
      preloadPhoto(images[to], use, sizes).then(finish);
      window.setTimeout(finish, WAIT_MS);
    },
    [count, images, show, sizes, use],
  );

  /** Photo précédente ou suivante, à partir de la dernière demandée */
  const step = useCallback(
    (delta: 1 | -1) => go((wanted.current ?? current.current) + delta, { dir: delta }),
    [go],
  );

  return { shown, pending, move, setMove, go, step, count, use, sizes };
}

export type PhotoNav = ReturnType<typeof usePhotoNav>;

/**
 * Photos qui glissent horizontalement dans un cadre fixe : la page ne bouge
 * jamais. Balayage au doigt (ou à la souris) qui suit le geste, sans gêner le
 * défilement vertical de la page. Seules la photo affichée et, une fois la
 * galerie utilisée, ses voisines sont chargées.
 */
export function PhotoSlider({
  nav,
  images,
  warm,
  renderSlide,
  canSwipe,
  className,
  label,
  roleDescription,
}: {
  nav: PhotoNav;
  images: string[];
  /** Précharger les voisines (galerie utilisée ou visible en grand) */
  warm: boolean;
  renderSlide: (index: number, info: { active: boolean; eager: boolean }) => ReactNode;
  /** Désactive le balayage (photo zoomée, par exemple) */
  canSwipe?: () => boolean;
  className?: string;
  label: string;
  roleDescription: string;
}) {
  const { shown, move, setMove, count } = nav;
  const box = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  /** Retour en place après un balayage trop court : les voisines restent visibles */
  const [settling, setSettling] = useState(false);
  const gesture = useRef<{
    id: number;
    x: number;
    y: number;
    t: number;
    mode: "maybe" | "drag" | "off";
    dx: number;
  } | null>(null);
  const dragged = useRef(false);

  const prevIndex = (shown - 1 + count) % count;
  const nextIndex = (shown + 1) % count;

  // Glissement en deux temps : la photo entrante se place d'abord sur le
  // côté, sans animation, puis glisse jusqu'au centre.
  useLayoutEffect(() => {
    if (move?.stage !== "prep") return;
    void box.current?.offsetWidth;
    setMove({ ...move, stage: "run" });
  }, [move, setMove]);

  // Fin du glissement : la photo sortante est retirée
  useEffect(() => {
    if (move?.stage !== "run") return;
    const id = window.setTimeout(() => setMove((m) => (m === move ? null : m)), SLIDE_MS + 40);
    return () => window.clearTimeout(id);
  }, [move, setMove]);

  // Précharge les voisines une fois la galerie utilisée
  const { use, sizes } = nav;
  useEffect(() => {
    if (!warm || count < 2) return;
    void preloadPhoto(images[nextIndex], use, sizes);
    void preloadPhoto(images[prevIndex], use, sizes);
  }, [warm, count, images, nextIndex, prevIndex, use, sizes]);

  /* ---------- Balayage ---------- */

  function onPointerDown(e: React.PointerEvent) {
    if (count < 2) return;
    if (!e.isPrimary) {
      // Deuxième doigt : ce n'est plus un balayage (pincement)
      const g = gesture.current;
      if (g) {
        g.mode = "off";
        if (box.current?.hasPointerCapture(g.id)) box.current.releasePointerCapture(g.id);
      }
      setDrag(null);
      return;
    }
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (canSwipe && !canSwipe()) return;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, mode: "maybe", dx: 0 };
    dragged.current = false;
  }

  function onPointerMove(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || g.mode === "off") return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.mode === "maybe") {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
        g.mode = "off"; // défilement vertical de la page
        return;
      }
      if (Math.abs(dx) < 8) return;
      g.mode = "drag";
      dragged.current = true;
      capture(e);
    }
    g.dx = dx;
    setDrag(dx);
  }

  function onPointerEnd(e: React.PointerEvent) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (g.mode !== "drag") return;
    const width = box.current?.clientWidth || 1;
    const speed = Math.abs(g.dx) / Math.max(1, e.timeStamp - g.t);
    setDrag(null);
    if (e.type !== "pointercancel" && (Math.abs(g.dx) > width * 0.18 || speed > 0.45)) {
      const dir = g.dx < 0 ? 1 : -1;
      nav.go(shown + dir, { dir, fromDrag: true });
    } else {
      setSettling(true);
      window.setTimeout(() => setSettling(false), SLIDE_MS + 40);
    }
  }

  /* ---------- Position de chaque photo ---------- */

  const dragging = drag !== null;
  function place(i: number): { pos: number; visible: boolean; animate: boolean } {
    if (move && (i === move.to || i === move.from)) {
      const pos = i === move.to ? (move.stage === "prep" ? move.dir : 0) : move.stage === "prep" ? 0 : -move.dir;
      return { pos, visible: true, animate: move.stage === "run" };
    }
    if (i === shown) return { pos: 0, visible: true, animate: !dragging };
    const near = dragging || settling;
    // Deux photos seulement : la voisine passe du côté où l'on tire
    if (count === 2 && i === nextIndex) return { pos: (drag ?? 0) > 0 ? -1 : 1, visible: near, animate: !dragging };
    if (i === nextIndex) return { pos: 1, visible: near, animate: !dragging };
    if (i === prevIndex) return { pos: -1, visible: near, animate: !dragging };
    return { pos: 1, visible: false, animate: false };
  }

  const mounted = (i: number) =>
    i === shown || (move && (i === move.from || i === move.to)) || ((warm || dragging || settling) && (i === nextIndex || i === prevIndex));

  return (
    <div
      ref={box}
      role="group"
      aria-roledescription={roleDescription}
      aria-label={label}
      className={cn("touch-pan-y overflow-hidden select-none", className ?? "relative h-full w-full")}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onClickCapture={(e) => {
        // Un balayage n'ouvre jamais l'annonce ni la visionneuse
        if (dragged.current) {
          e.preventDefault();
          e.stopPropagation();
          dragged.current = false;
        }
      }}
      onDragStart={(e) => e.preventDefault()}
    >
      {images.map((_, i) => {
        if (!mounted(i)) return null;
        const p = place(i);
        const offset = dragging && p.visible ? drag : 0;
        return (
          <div
            key={i}
            aria-hidden={i !== shown}
            className={cn(
              "absolute inset-0 will-change-transform",
              p.animate && "transition-transform ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none",
              !p.visible && "invisible",
            )}
            style={{
              transform: `translate3d(calc(${p.pos * 100}% + ${offset}px), 0, 0)`,
              transitionDuration: p.animate ? `${SLIDE_MS}ms` : undefined,
            }}
          >
            {renderSlide(i, { active: i === shown, eager: i !== shown })}
          </div>
        );
      })}
    </div>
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
