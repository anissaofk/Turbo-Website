"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { CarPhoto } from "@/components/cars/CarCard";
import { IconCompare, IconHeart } from "@/components/icons";
import { cars } from "@/data/cars";
import { formatMileage, formatPrice } from "@/data/filter";
import {
  tBodyType,
  tDrivetrain,
  tFuel,
  tTransmission,
} from "@/i18n/format";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { carDetails } from "@/data/car-details";
import { groupFeatures } from "@/lib/features";
import { DEFAULT_ASSUMPTIONS, defaultMonthlyPayment } from "@/lib/finance";
import { COMPARE_MAX, useCompare, useFavorites } from "@/lib/garage";
import { splitModel } from "@/lib/listing";
import type { Car } from "@/types";
import { HomeCarCard } from "./HomeCarCard";

function PageShell({
  icon,
  title,
  note,
  children,
}: {
  icon: ReactNode;
  title: string;
  note?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-soft text-blue">
          {icon}
        </span>
        <h1 className="title-page">{title}</h1>
      </div>
      {note && <p className="mt-2 text-sm text-ink-soft">{note}</p>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  const g = useT().garage;
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-white px-6 py-14 text-center">
      <p className="mx-auto max-w-md text-ink-soft">{text}</p>
      <Link href="/search?category=buy" className="btn-primary mt-6 inline-flex px-5 text-sm">
        {g.browse}
      </Link>
    </div>
  );
}

/** Favoris hors connexion : invitation à se connecter ou à créer un compte. */
function SignInPrompt() {
  const g = useT().garage;
  return (
    <div className="rounded-2xl border border-line bg-white px-6 py-12 text-center sm:py-14">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue">
        <IconHeart className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-[1.3rem] font-bold text-ink">{g.favSignInTitle}</h2>
      <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{g.favSignInCopy}</p>
      <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
        <Link href={`/connexion?next=${encodeURIComponent("/favoris")}`} className="btn-primary">
          {g.favSignIn}
        </Link>
        <Link href="/inscription" className="btn-secondary">
          {g.favCreate}
        </Link>
      </div>
    </div>
  );
}

/** Retrouve les annonces dans l'ordre des identifiants enregistrés */
function useCars(ids: string[]): Car[] {
  return useMemo(
    () =>
      ids
        .map((id) => cars.find((c) => c.id === id))
        .filter((c): c is Car => Boolean(c)),
    [ids],
  );
}

/* ------------------------------------------------------------------ */
/* Favoris                                                             */
/* ------------------------------------------------------------------ */

export function FavoritesView() {
  const g = useT().garage;
  const favorites = useFavorites();
  const list = useCars(favorites.ids);

  return (
    <PageShell
      icon={<IconHeart className="h-5 w-5" />}
      title={g.favTitle}
      note={g.favNote}
    >
      {!favorites.signedIn ? (
        <SignInPrompt />
      ) : list.length === 0 ? (
        <EmptyState text={g.favEmpty} />
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((car) => (
            <li key={car.id}>
              <HomeCarCard car={car} />
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}

/* ------------------------------------------------------------------ */
/* Comparateur                                                         */
/* ------------------------------------------------------------------ */

/** Moteur publié : « 2.5 L · 4 cyl. » ; sinon carburant seul */
function engineLabel(car: Car): string | null {
  const d = carDetails[car.id];
  const parts = [
    d?.displacementL != null && `${d.displacementL.toFixed(1)} L`,
    d?.cylinders && `${d.cylinders.layout === "V" ? "V" : ""}${d.cylinders.count} cyl.`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

export function CompareView() {
  const t = useT();
  const g = t.garage;
  const { locale } = useLanguage();
  const compare = useCompare();
  const list = useCars(compare.ids);

  const rows: { label: string; value: (car: Car) => ReactNode }[] = [
    { label: g.rows.price, value: (c) => <strong className="text-blue-navy">{formatPrice(c.price)}</strong> },
    { label: g.rows.year, value: (c) => c.year },
    { label: g.rows.mileage, value: (c) => formatMileage(c.mileage) },
    { label: g.rows.fuel, value: (c) => tFuel(t, c.fuel) },
    { label: g.rows.transmission, value: (c) => tTransmission(t, c.transmission) },
    { label: g.rows.drivetrain, value: (c) => tDrivetrain(t, c.drivetrain) },
    { label: g.rows.bodyType, value: (c) => tBodyType(t, c.bodyType) },
    { label: g.rows.engine, value: (c) => engineLabel(c) ?? "—" },
    {
      label: g.rows.payment,
      value: (c) =>
        c.price > 0 ? (
          <>
            <strong className="text-blue-navy">
              {formatPrice(
                defaultMonthlyPayment(c.price, c.seller.type === "Particulier" ? "private" : "dealer"),
              )}
            </strong>{" "}
            {t.listing.perMonth}
            <span className="mt-0.5 block text-[11px] text-muted">
              {g.rows.paymentNote
                .replace("{term}", String(DEFAULT_ASSUMPTIONS.termMonths))
                .replace(
                  "{rate}",
                  new Intl.NumberFormat(locale === "en" ? "en-CA" : `${locale}-CA`).format(
                    DEFAULT_ASSUMPTIONS.annualRate,
                  ),
                )}
            </span>
          </>
        ) : (
          "—"
        ),
    },
    { label: g.rows.color, value: (c) => c.color },
    { label: g.rows.seller, value: (c) => c.seller.name },
    { label: g.rows.location, value: (c) => c.location },
    {
      label: g.rows.features,
      value: (c) =>
        c.features.length ? (
          <ul className="space-y-1 text-[13px]">
            {groupFeatures(c.features, locale)
              .flatMap((group) => group.items)
              .filter((item) => item.major)
              .slice(0, 12)
              .map((item) => (
                <li key={item.key}>{item.label}</li>
              ))}
          </ul>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <PageShell
      icon={<IconCompare className="h-5 w-5" />}
      title={g.cmpTitle}
      note={`${list.length} / ${COMPARE_MAX}`}
    >
      {list.length === 0 ? (
        <EmptyState text={g.cmpEmpty} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-xs">
          <table className="w-full min-w-[720px] xl:min-w-0 table-fixed border-collapse text-sm">
            <thead>
              <tr>
                <th className="w-44 p-4" />
                {list.map((car) => {
                  const { model, trim } = splitModel(car);
                  return (
                    <th key={car.id} className="p-4 text-left align-top font-normal">
                      <Link href={`/cars/${car.id}`} className="group block">
                        <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-paper-deep">
                          <CarPhoto src={car.images[0]} alt={`${car.year} ${car.make} ${model}`} />
                        </div>
                        <p className="mt-3 font-display text-[15px] font-bold text-blue-navy group-hover:text-blue-deep">
                          {car.year} {car.make} {model}
                        </p>
                        <p className="text-xs text-muted">{trim || " "}</p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => compare.toggle(car.id)}
                        className="mt-2 text-xs font-semibold text-ink-soft underline underline-offset-2 hover:text-ink"
                      >
                        {g.cmpRemove}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <th scope="row" className="p-4 text-left align-top text-xs font-bold tracking-wide text-ink-soft uppercase">
                    {row.label}
                  </th>
                  {list.map((car) => (
                    <td key={car.id} className="p-4 align-top text-ink">
                      {row.value(car)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageShell>
  );
}
