"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { SpecIcon } from "@/components/cars/detail/SpecIcons";
import { IconCompare, IconHeart, IconPin } from "@/components/icons";
import { carDetails } from "@/data/car-details";
import { colorFamilyOf } from "@/data/filter";
import { distanceKm, getCityPoint, resolvePostalPoint, type GeoPoint } from "@/data/geo";
import { tBodyType, tFuel, tTransmission } from "@/i18n/format";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { rememberListingsUrl } from "@/lib/backLink";
import { useCompare, useFavorites } from "@/lib/garage";
import { getListingBadges, splitModel, type ListingBadge } from "@/lib/listing";
import { cn } from "@/lib/utils";
import type { Car, Drivetrain } from "@/types";

const BADGE_STYLES: Record<ListingBadge, string> = {
  new: "bg-blue text-white",
  priceDrop: "bg-emerald-600 text-white",
  certified: "bg-white text-emerald-700",
  recent: "bg-white text-blue-navy",
};

const DRIVE_CODE: Record<Drivetrain, string> = {
  "Traction avant": "FWD",
  Propulsion: "RWD",
  Intégral: "AWD",
  "4x4": "4WD",
};

const DAY = 24 * 60 * 60 * 1000;
const noopSubscribe = () => () => {};
/** Jour courant, connu seulement dans le navigateur (évite un écart d'hydratation) */
function useToday() {
  return useSyncExternalStore(
    noopSubscribe,
    () => Math.floor(Date.now() / DAY),
    () => null,
  );
}

function localeTag(locale: string) {
  return locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA";
}

/**
 * Carte d'annonce des résultats (recherche, catégories).
 * Toute la carte ouvre l'annonce (lien étiré sur le titre) ; la galerie,
 * le cœur et les boutons restent des commandes indépendantes.
 */
export function CarCard({
  car,
  origin,
  priority = false,
  layout = "grid",
}: {
  car: Car;
  /** Grille (vignette verticale) ou liste (photo à gauche, prix à droite) */
  layout?: "grid" | "list";
  /** Point de référence de l'utilisateur, pour afficher la distance */
  origin?: GeoPoint | null;
  /** Premières cartes visibles : photo chargée en priorité */
  priority?: boolean;
}) {
  const t = useT();
  const c = t.card;
  const { locale } = useLanguage();
  const today = useToday();
  const favorites = useFavorites();
  const compare = useCompare();
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (!full) return;
    const id = window.setTimeout(() => setFull(false), 2200);
    return () => window.clearTimeout(id);
  }, [full]);

  const href = `/cars/${car.id}`;
  const { model, trim } = splitModel(car);
  const title = `${car.year} ${car.make} ${model}`;
  const badges = getListingBadges(car, today);
  const isFav = favorites.has(car.id);
  const inCompare = compare.has(car.id);

  const fmt = useMemo(() => {
    const tag = localeTag(locale);
    return {
      money: new Intl.NumberFormat(tag, {
        style: "currency",
        currency: "CAD",
        currencyDisplay: "narrowSymbol",
        maximumFractionDigits: 0,
      }),
      number: new Intl.NumberFormat(tag),
    };
  }, [locale]);

  const price =
    car.price > 0
      ? fmt.money.format(car.price)
      : car.dailyRate != null
        ? `${fmt.number.format(car.dailyRate)} ${t.listing.perDay}`
        : null;
  const drop =
    car.previousPrice != null && car.price > 0 && car.previousPrice > car.price
      ? car.previousPrice - car.price
      : 0;

  const carPoint = resolvePostalPoint(car.postalCode) ?? getCityPoint(car.location);
  // Coordonnées à l'échelle de la ville (data/geo) : en deçà de 5 km la
  // distance n'a pas de sens, on ne l'affiche pas ; au-delà, elle est approximative.
  const km = origin && carPoint ? Math.round(distanceKm(origin, carPoint)) : null;
  const distance = km != null && km >= 5 ? km : null;

  type Spec = { key: string; icon: (p: { className?: string }) => React.ReactElement; label: string; value: string };
  const specs = [
    car.mileage > 0 && { key: "km", icon: SpecIcon.mileage, label: c.specs.mileage, value: `${fmt.number.format(car.mileage)} km` },
    { key: "fuel", icon: SpecIcon.fuel, label: c.specs.fuel, value: tFuel(t, car.fuel) },
    { key: "trans", icon: SpecIcon.transmission, label: c.specs.transmission, value: tTransmission(t, car.transmission) },
    DRIVE_CODE[car.drivetrain] && { key: "drive", icon: SpecIcon.drivetrain, label: c.specs.drivetrain, value: DRIVE_CODE[car.drivetrain] },
  ].filter(Boolean) as Spec[];

  // Mode liste : quelques données publiées en plus (jamais d'estimation)
  if (layout === "list") {
    const d = carDetails[car.id];
    const engine = [
      d?.displacementL != null && `${new Intl.NumberFormat(localeTag(locale), { minimumFractionDigits: 1 }).format(d.displacementL)} L`,
      d?.cylinders?.count != null && c.cylinders.replace("{n}", String(d.cylinders.count)),
    ].filter(Boolean).join(" · ");
    const family = car.color ? colorFamilyOf(car.color) : null;
    specs.push(
      ...([
        car.bodyType && { key: "body", icon: SpecIcon.body, label: t.search.bodyType, value: tBodyType(t, car.bodyType) },
        engine && { key: "engine", icon: SpecIcon.engine, label: t.garage.rows.engine, value: engine },
        family && family !== "Autre" && { key: "color", icon: SpecIcon.color, label: t.search.color, value: t.search.panel.colors[family] },
      ].filter(Boolean) as Spec[]),
    );
  }

  const gallery = (
    <CardGallery
      images={car.images}
      alt={title}
      href={href}
      priority={priority}
      className={layout === "list" ? "@[44rem]:aspect-auto @[44rem]:w-[240px] @[44rem]:shrink-0 @3xl:w-[300px]" : undefined}
      badges={badges.map((b) => (
        <span
          key={b}
          className={cn(
            "rounded-full px-2.5 py-1 text-[11px] leading-none font-bold shadow-sm",
            BADGE_STYLES[b],
          )}
        >
          {c.badges[b]}
        </span>
      ))}
      heart={
        <button
          type="button"
          onClick={() => favorites.toggle(car.id)}
          aria-pressed={isFav}
          aria-label={isFav ? c.removeFavorite : c.addFavorite}
          title={isFav ? c.removeFavorite : c.addFavorite}
          className={cn(
            "flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm backdrop-blur-md transition-colors duration-200 hover:bg-white",
            isFav ? "text-rose-600" : "text-blue-navy hover:text-rose-600",
          )}
        >
          <IconHeart
            className={cn("h-[18px] w-[18px]", isFav && "heart-pop")}
            filled={isFav}
          />
        </button>
      }
    />
  );

  const heading = (
    <>
      <h3 className="font-display text-[17px] leading-snug font-semibold tracking-tight text-blue-navy">
        <Link
          href={href}
          onClick={rememberListingsUrl}
          className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
        >
          {title}
        </Link>
      </h3>
      <p className="mt-0.5 truncate text-sm text-muted" title={trim || undefined}>
        {trim || "\u00a0"}
      </p>
    </>
  );

  const priceBlock = (
    <div>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        {price ? (
          <p className="tabular font-display text-[1.65rem] leading-none font-bold tracking-tight text-blue-navy">
            {price}
          </p>
        ) : (
          <p className="font-display text-xl leading-[1.65rem] font-semibold text-blue-navy">
            {c.priceOnRequest}
          </p>
        )}
        {drop > 0 && (
          <>
            <s className="tabular text-sm text-muted">
              <span className="sr-only">{c.was} </span>
              {fmt.money.format(car.previousPrice!)}
            </s>
            <span className="tabular rounded-md bg-emerald-50 px-1.5 py-0.5 text-xs font-bold text-emerald-700">
              {c.saving.replace("{amount}", fmt.money.format(drop))}
            </span>
          </>
        )}
      </div>
      {car.price > 0 && <p className="mt-1 text-[11px] text-muted">{c.taxes}</p>}
    </div>
  );

  const specList = (className: string) => (
    <dl className={cn("grid gap-x-3 gap-y-2", className)}>
      {specs.map((spec) => (
        <div key={spec.key} className="flex min-w-0 items-center gap-1.5 text-[13px] text-ink-soft">
          <spec.icon className="h-4 w-4 shrink-0 text-blue" />
          <dt className="sr-only">{spec.label}</dt>
          <dd className="tabular truncate">{spec.value}</dd>
        </div>
      ))}
    </dl>
  );

  const seller = (
    <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted">
      <IconPin className="h-3.5 w-3.5 shrink-0 text-muted" />
      <span className="truncate">
        <span className="font-semibold text-ink-soft">{car.seller.name}</span>
        {" · "}
        {car.location}, {c.province}
        {distance != null && ` · ${c.distance.replace("{n}", fmt.number.format(distance))}`}
      </span>
    </p>
  );

  const actions = (className: string) => (
    <div className={cn("relative z-10 flex gap-2", className)}>
      <Link
        href={href}
        onClick={rememberListingsUrl}
        className="btn-primary min-h-10 flex-1 px-3 text-sm"
      >
        {c.viewListing}
      </Link>
      <button
        type="button"
        onClick={() => setFull(!compare.toggle(car.id))}
        aria-pressed={inCompare}
        className={cn(
          "btn-secondary min-h-10 shrink-0 px-3 text-sm",
          inCompare && "border-blue/40 bg-blue-tint text-blue-deep",
        )}
      >
        {inCompare ? <SpecIcon.check className="h-4 w-4" /> : <IconCompare className="h-4 w-4" />}
        {inCompare ? c.inCompare : c.compare}
      </button>
      {full && (
        <p
          role="status"
          className="animate-fade absolute right-0 bottom-full mb-2 rounded-lg bg-blue-navy px-2.5 py-1.5 text-[11px] font-semibold text-white shadow-md"
        >
          {c.compareFull}
        </p>
      )}
    </div>
  );

  // Mise en page selon la largeur de la colonne de résultats (conteneur
  // `@container` posé par la liste) : vignette si elle est étroite, sinon
  // photo à gauche, informations au centre, prix et actions à droite.
  if (layout === "list") {
    return (
      <article className="listing-card group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-white @[44rem]:min-h-[188px] @[44rem]:flex-row">
        {gallery}
        <div className="flex min-w-0 flex-1 flex-col @[44rem]:flex-row">
          <div className="flex min-w-0 flex-1 flex-col px-4 pt-3.5 pb-3 @[44rem]:px-5 @[44rem]:py-4">
            {heading}
            {specList("mt-3 grid-cols-2 @[60rem]:grid-cols-3")}
            <div className="mt-auto pt-3">{seller}</div>
          </div>
          <div className="mx-4 flex flex-1 flex-col border-t border-line pt-3 pb-4 @[44rem]:mx-0 @[44rem]:w-52 @[44rem]:flex-none @[44rem]:shrink-0 @[44rem]:border-t-0 @[44rem]:border-l @[44rem]:px-5 @[44rem]:py-4 @3xl:w-56">
            {priceBlock}
            {actions("mt-auto pt-4 @[44rem]:flex-col")}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="listing-card group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white">
      {gallery}
      <div className="flex flex-1 flex-col px-4 pt-3.5 pb-4">
        {heading}
        <div className="mt-3">{priceBlock}</div>
        {specList("mt-3 grid-cols-2 border-t border-line pt-3")}
        <div className="mt-3">{seller}</div>
        {actions("mt-auto pt-4")}
      </div>
    </article>
  );
}

/**
 * Galerie de la carte : 16:10, photo entière sur fond flou (aucun
 * recadrage), balayage tactile, flèches au survol, compteur.
 * Les photos ne sont chargées qu'à l'approche (photo visible ± 1).
 */
function CardGallery({
  images,
  alt,
  href,
  priority,
  badges,
  heart,
  className,
}: {
  images: string[];
  alt: string;
  href: string;
  priority: boolean;
  className?: string;
  badges: React.ReactNode[];
  heart: React.ReactNode;
}) {
  const c = useT().card;
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [seen, setSeen] = useState(1);
  const count = images.length;

  function onScroll() {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== active && i >= 0 && i < count) {
      setActive(i);
      setSeen((n) => Math.max(n, i + 2));
    }
  }

  function go(delta: number) {
    const el = track.current;
    if (!el) return;
    const next = (active + delta + count) % count;
    setSeen((n) => Math.max(n, next + 2));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  }

  return (
    <div className={cn("relative z-10 aspect-[16/10] overflow-hidden bg-paper-deep", className)}>
      <div
        ref={track}
        onScroll={onScroll}
        className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
      >
        {(count ? images : [undefined]).map((src, i) => (
          <Link
            key={`${src}-${i}`}
            href={href}
            onClick={rememberListingsUrl}
            tabIndex={-1}
            aria-hidden={i !== active}
            className="relative block h-full w-full shrink-0 snap-center snap-always"
          >
            {i < seen + 1 && <SlidePhoto src={src} alt={i === 0 ? alt : ""} priority={priority && i === 0} />}
          </Link>
        ))}
      </div>

      {/* Liseré intérieur : détache les photos claires du fond blanc */}
      <span aria-hidden className="pointer-events-none absolute inset-0 ring-1 ring-black/[0.05] ring-inset" />

      {badges.length > 0 && (
        <div className="pointer-events-none absolute top-3 left-3 flex max-w-[70%] flex-wrap gap-1.5">
          {badges}
        </div>
      )}
      <div className="absolute top-2.5 right-2.5">{heart}</div>

      {count > 1 && (
        <>
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label={c.prev}
            className="btn-icon is-glass absolute top-1/2 left-2 h-8 w-8 -translate-y-1/2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden"
          >
            <Chevron d="M15 18l-6-6 6-6" />
          </button>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label={c.next}
            className="btn-icon is-glass absolute top-1/2 right-2 h-8 w-8 -translate-y-1/2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:hidden"
          >
            <Chevron d="M9 18l6-6-6-6" />
          </button>
          <span
            className="tabular pointer-events-none absolute right-2.5 bottom-2.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm"
            aria-label={c.photo.replace("{n}", String(active + 1)).replace("{total}", String(count))}
          >
            {active + 1} / {count}
          </span>
        </>
      )}
    </div>
  );
}

function Chevron({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Photo entière sur fond flou de la même image, fondu à l'arrivée */
function SlidePhoto({ src, alt, priority }: { src: string | undefined; alt: string; priority: boolean }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(src ? "loading" : "error");
  if (status === "error" || !src) return <CarPhoto src={undefined} alt={alt} />;
  return (
    <>
      {status === "loading" && <span aria-hidden className="photo-shimmer absolute inset-0" />}
      <Image
        src={src}
        alt=""
        aria-hidden
        fill
        priority={priority}
        className={cn("scale-110 object-cover blur-xl transition-opacity duration-200", status === "loaded" ? "opacity-45" : "opacity-0")}
        sizes="(max-width: 640px) 50vw, 200px"
      />
      <Image
        src={src}
        alt={alt}
        fill
        priority={priority}
        className={cn("object-contain transition-opacity duration-200", status === "loaded" ? "opacity-100" : "opacity-0")}
        sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 400px"
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
    </>
  );
}

/** Photo d'annonce : fond animé pendant le chargement, fondu à l'arrivée,
 *  silhouette propre si l'image est introuvable. */
export function CarPhoto({ src, alt }: { src: string | undefined; alt: string }) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    src ? "loading" : "error",
  );

  if (status === "error" || !src) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-paper-deep to-blue-tint">
        <svg
          viewBox="0 0 120 48"
          className="w-1/3 text-line-strong"
          fill="currentColor"
          aria-hidden
        >
          <path d="M6 36v-7q0-4 5-5l21-3 14-10q3-2 8-2h24q5 0 8 3l10 9 14 2q4 1 4 6v7Z" />
          <circle cx="28" cy="36" r="7" />
          <circle cx="92" cy="36" r="7" />
        </svg>
        <span className="sr-only">{alt}</span>
      </div>
    );
  }

  return (
    <>
      {status === "loading" && (
        <span aria-hidden className="photo-shimmer absolute inset-0" />
      )}
      <Image
        src={src}
        alt={alt}
        fill
        className={cn(
          "object-cover",
          status === "loaded" ? "opacity-100" : "opacity-0",
        )}
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 420px"
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
      />
    </>
  );
}
