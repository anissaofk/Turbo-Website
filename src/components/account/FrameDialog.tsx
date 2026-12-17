"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Photo } from "@/components/cars/photos/Photo";
import { useLanguage } from "@/i18n/LanguageProvider";
import { withFocus } from "@/lib/photos";

type Focus = { x: number; y: number };

/**
 * Cadrage facultatif d'une photo : le vendeur touche la partie à garder
 * visible quand la photo remplit le cadre des cartes. Le fichier d'origine
 * n'est jamais modifié ; « Photo entière » annule le cadrage.
 */
export function FrameDialog({
  url,
  initial,
  onSave,
  onClose,
}: {
  url: string;
  initial: Focus | null;
  onSave: (focus: Focus | null) => void;
  onClose: () => void;
}) {
  const p = useLanguage().t.dash.editor.photos;
  const [focus, setFocus] = useState<Focus>(initial ?? { x: 0.5, y: 0.5 });
  const [whole, setWhole] = useState(initial === null);
  const img = useRef<HTMLImageElement>(null);
  const dragging = useRef(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function pick(e: React.PointerEvent) {
    const r = img.current?.getBoundingClientRect();
    if (!r) return;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    setFocus({ x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) });
    setWhole(false);
  }

  function nudge(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 0.1 : 0.02;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    setWhole(false);
    setFocus((f) => ({ x: Math.min(1, Math.max(0, f.x + d[0])), y: Math.min(1, Math.max(0, f.y + d[1])) }));
  }

  // Rendue à la racine du document : aucun conteneur animé ne la recouvre
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-blue-navy/50 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose}>
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="frame-title"
        onClick={(e) => e.stopPropagation()}
        style={{ outline: "none" }}
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl outline-none sm:rounded-3xl sm:p-6"
      >
        <h2 id="frame-title" className="font-display text-xl font-semibold text-blue-navy">{p.frameTitle}</h2>
        <p className="mt-1.5 text-sm text-muted">{p.frameHint}</p>

        <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">{p.frameOriginal}</p>
            <div className="flex justify-center rounded-2xl bg-paper-deep p-2">
              <div
                className="relative touch-none select-none"
                role="group"
                tabIndex={0}
                aria-label={`${p.framePoint} : ${whole ? p.frameWhole : `${Math.round(focus.x * 100)} %, ${Math.round(focus.y * 100)} %`}`}
                onKeyDown={nudge}
                onPointerDown={(e) => {
                  dragging.current = true;
                  capture(e);
                  pick(e);
                }}
                onPointerMove={(e) => dragging.current && pick(e)}
                onPointerUp={() => (dragging.current = false)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img ref={img} src={url} alt="" draggable={false} className="block max-h-[34vh] max-w-full sm:max-h-[46vh] cursor-crosshair rounded-lg" style={{ imageOrientation: "from-image" }} />
                {!whole && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.6),0_4px_12px_rgba(0,0,0,0.35)]"
                    style={{ left: `${focus.x * 100}%`, top: `${focus.y * 100}%` }}
                  />
                )}
              </div>
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold text-ink">{p.framePreview}</p>
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-paper-deep ring-1 ring-line">
              <Photo url={withFocus(url, whole ? null : focus)} alt="" use="card" sizes="320px" tolerance={0.1} eager />
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-muted">{p.frameNote}</p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button type="button" onClick={() => setWhole(true)} disabled={whole} className="btn-secondary text-sm disabled:opacity-50">
            {p.frameWhole}
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1 text-sm sm:flex-none">
              {p.frameCancel}
            </button>
            <button type="button" onClick={() => onSave(whole ? null : focus)} className="btn-primary flex-1 text-sm sm:flex-none">
              {p.frameSave}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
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
