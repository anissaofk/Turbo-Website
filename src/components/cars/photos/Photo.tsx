"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  isPhotoReady,
  markPhotoReady,
  photoFocus,
  photoRatio,
  photoSources,
  shouldCover,
  type PhotoUse,
} from "@/lib/photos";

/* Un seul observateur de taille pour toutes les photos de la page */
type Listener = (ratio: number) => void;
let observer: ResizeObserver | null = null;
const listeners = new WeakMap<Element, Listener>();
function observe(el: Element, fn: Listener) {
  observer ??= new ResizeObserver((entries) => {
    for (const e of entries) {
      const { width, height } = e.contentRect;
      if (width && height) listeners.get(e.target)?.(width / height);
    }
  });
  listeners.set(el, fn);
  observer.observe(el);
  return () => {
    observer?.unobserve(el);
    listeners.delete(el);
  };
}

export type PhotoProps = {
  url: string | undefined;
  alt: string;
  use: PhotoUse;
  /** Taille d'affichage, pour choisir la résolution (attribut sizes) */
  sizes: string;
  /**
   * Écart de proportions toléré avant de recadrer : 0 = toujours la photo
   * entière ; 0,1 ≈ 10 % (cartes).
   */
  tolerance?: number;
  priority?: boolean;
  /** Charger tout de suite, même hors de l'écran (photo voisine) */
  eager?: boolean;
  /** Version plus légère déjà chargée, affichée dessous en attendant */
  under?: PhotoUse;
  className?: string;
  onReady?: () => void;
};

/**
 * Photo d'annonce dans un cadre de taille fixe : jamais étirée, recadrée
 * seulement si ses proportions sont presque celles du cadre, sinon entière
 * sur fond neutre. Fond animé pendant le chargement, fondu à l'arrivée,
 * silhouette si la photo est introuvable.
 */
export function Photo({
  url,
  alt,
  use,
  sizes,
  tolerance = 0,
  priority = false,
  eager = false,
  under,
  className,
  onReady,
}: PhotoProps) {
  const box = useRef<HTMLSpanElement>(null);
  const [frame, setFrame] = useState(0);
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(() =>
    !url ? "error" : isPhotoReady(url, use) ? "loaded" : "loading",
  );
  const [ratio, setRatio] = useState<number | undefined>(() => (url ? photoRatio(url) : undefined));

  // Nouvelle photo dans le même emplacement : on repart de son état connu
  const [shownUrl, setShownUrl] = useState(url);
  if (shownUrl !== url) {
    setShownUrl(url);
    setStatus(!url ? "error" : isPhotoReady(url, use) ? "loaded" : "loading");
    setRatio(url ? photoRatio(url) : undefined);
  }

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    return observe(el, setFrame);
  }, []);

  function loaded(img: HTMLImageElement) {
    if (status === "loaded" && ratio) return;
    const r = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : undefined;
    if (url) markPhotoReady(url, use, r);
    setRatio(r);
    setStatus("loaded");
    onReady?.();
  }

  if (status === "error" || !url) {
    return (
      <span ref={box} className={cn("absolute inset-0 flex items-center justify-center bg-gradient-to-br from-paper-deep to-blue-tint", className)}>
        <svg viewBox="0 0 120 48" className="w-1/3 text-line-strong" fill="currentColor" aria-hidden>
          <path d="M6 36v-7q0-4 5-5l21-3 14-10q3-2 8-2h24q5 0 8 3l10 9 14 2q4 1 4 6v7Z" />
          <circle cx="28" cy="36" r="7" />
          <circle cx="92" cy="36" r="7" />
        </svg>
        <span className="sr-only">{alt}</span>
      </span>
    );
  }

  const s = photoSources(url, use);
  const low = under && isPhotoReady(url, under) ? photoSources(url, under) : null;
  const focus = photoFocus(url);
  // Cadrage choisi par le vendeur : la photo remplit les cartes et miniatures
  const cover = (focus !== undefined && (use === "card" || use === "thumb")) || shouldCover(ratio, frame, tolerance);
  const fit = cover ? "object-cover" : "object-contain";

  return (
    <span ref={box} className={cn("absolute inset-0 block", className)}>
      {status === "loading" && !low && <span aria-hidden className="photo-shimmer absolute inset-0" />}
      {low && low.src !== s.src && status === "loading" && (
        <Img sources={low} sizes={sizes} alt="" className={fit} position={focus} />
      )}
      <Img
        key={url}
        sources={s}
        sizes={sizes}
        alt={alt}
        className={cn(fit, "transition-opacity duration-200 ease-out motion-reduce:transition-none", status === "loaded" ? "opacity-100" : "opacity-0")}
        position={cover ? focus : undefined}
        priority={priority}
        lazy={!priority && !eager}
        onLoad={loaded}
        onError={() => setStatus("error")}
      />
    </span>
  );
}

function Img({
  sources,
  sizes,
  alt,
  className,
  position,
  priority,
  lazy,
  onLoad,
  onError,
}: {
  sources: ReturnType<typeof photoSources>;
  sizes: string;
  alt: string;
  className?: string;
  position?: string;
  priority?: boolean;
  lazy?: boolean;
  onLoad?: (img: HTMLImageElement) => void;
  onError?: () => void;
}) {
  return (
    <picture>
      {sources.webpSrcSet && <source type="image/webp" srcSet={sources.webpSrcSet} sizes={sizes} />}
      <img
        // La photo déjà chargée avant l'hydratation ne déclenche plus onLoad
        ref={(el) => {
          if (el && onLoad && el.complete && el.naturalWidth) onLoad(el);
        }}
        src={sources.src}
        srcSet={sources.srcSet}
        sizes={sources.srcSet ? sizes : undefined}
        alt={alt}
        draggable={false}
        decoding="async"
        loading={lazy ? "lazy" : undefined}
        fetchPriority={priority ? "high" : undefined}
        onLoad={onLoad ? (e) => onLoad(e.currentTarget) : undefined}
        onError={onError}
        style={{ imageOrientation: "from-image", objectPosition: position }}
        className={cn("absolute inset-0 h-full w-full select-none", className)}
      />
    </picture>
  );
}
