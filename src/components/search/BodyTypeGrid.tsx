"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";

type Silhouette = {
  body: string;
  windows: string[];
  wheels: [number, number];
};

/** Silhouettes de profil (viewBox 120 × 48, sol à y = 43). */
const SILHOUETTES: Record<string, Silhouette> = {
  VUS: {
    body: "M8 36V24q0-4 4-5l12-2 10-11q2-2 6-2h53q5 0 7 4l4 11 5 2q4 1 4 6v9Z",
    windows: ["M39 9l-9 9h32V9Z", "M66 9v9h34l-3-9Z"],
    wheels: [30, 92],
  },
  Berline: {
    body: "M6 36v-7q0-4 5-5l21-3 14-10q3-2 8-2h24q5 0 8 3l10 9 14 2q4 1 4 6v7Z",
    windows: ["M50 12l-10 8h24v-8Z", "M68 12v8h23l-9-8Z"],
    wheels: [28, 92],
  },
  Compacte: {
    body: "M12 36v-8q0-4 5-5l13-2 12-10q3-2 8-2h36q6 0 8 5l5 11q2 2 2 6v5Z",
    windows: ["M47 12l-9 8h24v-8Z", "M66 12v8h28l-4-8Z"],
    wheels: [32, 86],
  },
  Sportive: {
    body: "M4 36v-5q0-4 5-5l27-3 20-9q4-2 10-2h14q6 0 10 4l10 7 12 2q4 1 4 4v7Z",
    windows: ["M62 15l-12 7h24v-7Z", "M78 15v7h17l-9-7Z"],
    wheels: [26, 94],
  },
  Familiale: {
    body: "M6 36v-7q0-4 5-5l19-3 12-10q3-2 8-2h54q5 0 6 5l2 10q2 2 2 6v6Z",
    windows: ["M46 12l-10 8h26v-8Z", "M66 12v8h40l-1-8Z"],
    wheels: [28, 92],
  },
  Cabriolet: {
    body: "M6 36v-8q0-4 5-5l29-2 10-8h3l-7 8h64q4 1 4 5v10Z",
    windows: [],
    wheels: [28, 92],
  },
};

const BODY_TYPES = [
  { id: "VUS", labelKey: "suv" },
  { id: "Berline", labelKey: "sedan" },
  { id: "Compacte", labelKey: "hatch" },
  { id: "Sportive", labelKey: "sport" },
  { id: "Familiale", labelKey: "wagon" },
  { id: "Cabriolet", labelKey: "convertible" },
] as const;

function CarSilhouette({ shape }: { shape: Silhouette }) {
  return (
    <svg
      viewBox="0 0 120 48"
      className="body-card-car h-auto w-full max-w-[5.5rem]"
      aria-hidden
    >
      <ellipse
        className="body-card-shadow"
        cx="60"
        cy="44"
        rx="50"
        ry="2.5"
        fill="currentColor"
        opacity="0.12"
      />
      <path d={shape.body} fill="currentColor" />
      {shape.windows.map((d) => (
        <path key={d} d={d} fill="white" opacity="0.88" />
      ))}
      {shape.wheels.map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="36" r="8" fill="white" />
          <circle cx={cx} cy="36" r="6" fill="currentColor" />
          <circle cx={cx} cy="36" r="2.2" fill="white" opacity="0.9" />
        </g>
      ))}
    </svg>
  );
}

export function BodyTypeGrid() {
  const t = useT();

  return (
    <section
      id="carrosseries"
      className="mx-auto max-w-[1400px] scroll-mt-20 px-4 pt-14 sm:px-6 lg:px-8"
    >
      <p className="eyebrow">{t.home.bodyEyebrow}</p>
      <h2 className="mt-1 title-section">
        {t.home.bodyTitle}
      </h2>

      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {BODY_TYPES.map((item) => {
          const params = new URLSearchParams({
            category: "buy",
            bodyType: item.id,
            sort: "newest",
          });
          return (
            <Link
              key={item.id}
              href={`/search?${params.toString()}`}
              className="body-card group"
            >
              <div className="flex h-12 items-end justify-center">
                <CarSilhouette shape={SILHOUETTES[item.id]} />
              </div>
              <p className="mt-3 inline-flex items-center gap-1 font-display text-[15px] font-semibold text-blue-navy transition-colors group-hover:text-blue-deep">
                {t.home.bodyTypes[item.labelKey]}
                <span
                  aria-hidden
                  className="-ml-1 w-0 overflow-hidden text-blue opacity-0 transition-all duration-300 group-hover:ml-0 group-hover:w-4 group-hover:opacity-100"
                >
                  →
                </span>
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
