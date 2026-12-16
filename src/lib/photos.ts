/*
 * Photos d'annonces : résolutions adaptées à l'écran, préchargement et cache.
 *
 * Le site est exporté en statique (pas d'optimiseur d'images côté serveur) :
 * on se sert des déclinaisons que les hébergeurs d'origine savent produire.
 * Aujourd'hui seul le CDN AutoScout24 (Courtier Auto Laval) redimensionne à la
 * demande, en WebP ou en JPEG ; les autres photos sont servies telles quelles.
 */

export type PhotoUse = "thumb" | "card" | "stage" | "full";

/** Largeurs proposées au navigateur selon l'usage */
const WIDTHS: Record<PhotoUse, number[]> = {
  thumb: [160, 320],
  card: [480, 800, 1200],
  stage: [800, 1280, 1920],
  full: [1280, 1920, 2560],
};

/** Le CDN limite la photo à une boîte ; une boîte très haute ne borne que la largeur. */
const AUTOSCOUT = /^https:\/\/prod\.pictures\.autoscout24\.net\/listing-images\/[^/?#]+\.jpe?g$/i;

export type PhotoSources = {
  /** Source de secours (JPEG) */
  src: string;
  /** Déclinaisons JPEG */
  srcSet?: string;
  /** Déclinaisons WebP, proposées en premier */
  webpSrcSet?: string;
};

/**
 * Point à garder visible quand la photo est recadrée, choisi par le vendeur
 * (« #focus=x,y », de 0 à 1). Le fragment ne change pas le fichier demandé.
 */
export function photoFocus(url: string): string | undefined {
  const m = /#focus=(0(?:\.\d+)?|1(?:\.0+)?),(0(?:\.\d+)?|1(?:\.0+)?)$/.exec(url);
  return m ? `${Math.round(Number(m[1]) * 100)}% ${Math.round(Number(m[2]) * 100)}%` : undefined;
}

export function withFocus(url: string, focus: { x: number; y: number } | null) {
  const base = url.replace(/#focus=.*$/, "");
  if (!focus) return base;
  return `${base}#focus=${focus.x.toFixed(3)},${focus.y.toFixed(3)}`;
}

export function photoSources(photo: string, use: PhotoUse): PhotoSources {
  const url = photo.replace(/#.*$/, "");
  if (AUTOSCOUT.test(url)) {
    const widths = WIDTHS[use];
    const at = (w: number, ext: string) => `${url}/${w}x${w * 3}.${ext}`;
    return {
      src: at(widths[widths.length - 1], "jpg"),
      srcSet: widths.map((w) => `${at(w, "jpg")} ${w}w`).join(", "),
      webpSrcSet: widths.map((w) => `${at(w, "webp")} ${w}w`).join(", "),
    };
  }
  return { src: url };
}

/* ------------------------------------------------------------------ */
/* Préchargement                                                       */
/* ------------------------------------------------------------------ */

type Entry = { promise: Promise<void>; ready: boolean; ratio?: number };
const cache = new Map<string, Entry>();
const key = (url: string, use: PhotoUse) => `${use}|${url}`;

/** Photo déjà chargée et décodée dans cette page */
export function isPhotoReady(url: string, use: PhotoUse) {
  return cache.get(key(url, use))?.ready ?? false;
}

/** Proportions (largeur / hauteur) relevées au chargement, si connues */
export function photoRatio(url: string) {
  for (const use of ["stage", "card", "full", "thumb"] as PhotoUse[]) {
    const r = cache.get(key(url, use))?.ratio;
    if (r) return r;
  }
  return undefined;
}

/** Note qu'une photo affichée vient de se charger (évite de la recharger) */
export function markPhotoReady(url: string, use: PhotoUse, ratio?: number) {
  const k = key(url, use);
  const entry = cache.get(k);
  if (entry) {
    entry.ready = true;
    entry.ratio ??= ratio;
  } else cache.set(k, { promise: Promise.resolve(), ready: true, ratio });
}

/**
 * Charge et décode une photo en arrière-plan, avec la même résolution que
 * celle que choisira l'élément affiché (mêmes srcset et sizes) : le
 * navigateur la sert ensuite depuis son cache.
 */
export function preloadPhoto(url: string, use: PhotoUse, sizes: string): Promise<void> {
  if (typeof window === "undefined" || !url) return Promise.resolve();
  const k = key(url, use);
  const existing = cache.get(k);
  if (existing) return existing.promise;
  const s = photoSources(url, use);
  const img = new Image();
  img.decoding = "async";
  img.sizes = sizes;
  if (s.webpSrcSet) img.srcset = s.webpSrcSet;
  img.src = s.src;
  const entry: Entry = { ready: false, promise: Promise.resolve() };
  entry.promise = new Promise<void>((resolve) => {
    const done = () => {
      entry.ready = true;
      if (img.naturalWidth && img.naturalHeight) entry.ratio = img.naturalWidth / img.naturalHeight;
      resolve();
    };
    img.onload = () => {
      // decode() évite le temps de décodage au moment de l'affichage
      img.decode().then(done, done);
    };
    // Une photo introuvable ne doit jamais bloquer la navigation
    img.onerror = () => {
      cache.delete(k);
      resolve();
    };
  });
  cache.set(k, entry);
  return entry.promise;
}

/**
 * Cadrage : on recadre seulement si la photo a presque les proportions du
 * cadre (bandes inutiles, véhicule entier quand même) ; sinon on montre la
 * photo entière sur un fond neutre.
 */
export function shouldCover(photoRatio: number | undefined, frameRatio: number, tolerance: number) {
  if (!photoRatio || !frameRatio) return false;
  return Math.abs(Math.log(photoRatio / frameRatio)) <= tolerance;
}
