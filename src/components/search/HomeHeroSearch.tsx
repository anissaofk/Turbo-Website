"use client";

import {
  FormEvent,
  useMemo,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconPin,
  IconSearch,
  IconSliders,
  IconSparkle,
} from "@/components/icons";
import { formatPostalInput, RADIUS_OPTIONS_KM } from "@/data/geo";
import { getAllMakes } from "@/data/makes";
import { getModelsForMake } from "@/data/models";
import { useT } from "@/i18n/LanguageProvider";
import { useGeolocatePostal } from "@/lib/useGeolocatePostal";
import {
  describeIntent,
  intentToQuery,
  parseSmartIntent,
} from "@/lib/smartSearch";
import { cn } from "@/lib/utils";

type Mode = "classic" | "smart";

/** Un segment de la barre de recherche : petit libellé + champ sans bordure. */
function Segment({
  label,
  htmlFor,
  icon,
  children,
}: {
  label: string;
  htmlFor?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="hero-seg">
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.08em] text-ink-soft uppercase"
      >
        {icon}
        {label}
      </label>
      <div className="mt-1 flex min-w-0 items-center">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mode 1 : recherche classique                                        */
/* ------------------------------------------------------------------ */

function ClassicSearch() {
  const router = useRouter();
  const t = useT();
  const makes = useMemo(() => getAllMakes(), []);

  const [postalCode, setPostalCode] = useState("");
  const [radiusKm, setRadiusKm] = useState("100");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [pending, startTransition] = useTransition();
  const geo = useGeolocatePostal(setPostalCode);

  const models = useMemo(() => getModelsForMake(make || undefined), [make]);

  function goSearch(event?: FormEvent) {
    event?.preventDefault();
    const params = new URLSearchParams({ category: "buy" });
    if (postalCode.trim()) {
      params.set("postalCode", postalCode.trim());
      params.set("radiusKm", radiusKm || "100");
    }
    if (make) params.set("make", make);
    if (model) params.set("model", model);
    params.set("sort", "newest");
    startTransition(() => router.push(`/search?${params.toString()}`));
  }

  return (
    <form onSubmit={goSearch} className="hero-search" role="search">
      <div className="grid lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1.5fr)_minmax(0,0.9fr)_auto]">
        <Segment label={t.home.makeModelShort} htmlFor="hero-make">
          <select
            id="hero-make"
            value={make}
            onChange={(e) => {
              setMake(e.target.value);
              setModel("");
            }}
            className="hero-input text-center [text-align-last:center]"
          >
            <option value="">{t.search.allMakes}</option>
            {makes.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <span aria-hidden className="mx-3 h-5 w-px shrink-0 bg-line-strong" />
          <select
            aria-label={t.search.model}
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="hero-input text-center [text-align-last:center]"
            disabled={!make}
          >
            <option value="">
              {make ? t.search.allModels : t.search.chooseMake}
            </option>
            {models.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Segment>

        <Segment
          label={t.home.location}
          htmlFor="hero-postal"
          icon={<IconPin className="h-3.5 w-3.5" />}
        >
          <input
            id="hero-postal"
            value={postalCode}
            onChange={(e) => setPostalCode(formatPostalInput(e.target.value))}
            placeholder={t.search.postalCode}
            className="hero-input uppercase placeholder:normal-case"
            maxLength={7}
            autoComplete="postal-code"
          />
          <button
            type="button"
            onClick={geo.locate}
            disabled={geo.locating}
            title={geo.error ? t.search.locateError : t.search.locateMe}
            aria-label={t.search.locateMe}
            className={cn(
              "ml-2 inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors duration-200 hover:border-blue hover:text-blue disabled:opacity-60",
              geo.error
                ? "border-red-400 text-red-600"
                : "border-line-strong text-ink-soft",
            )}
          >
            <IconPin
              className={cn("h-3.5 w-3.5", geo.locating && "animate-pulse")}
            />
            <span className="hidden sm:inline">
              {geo.locating ? t.search.locating : t.search.locateMe}
            </span>
          </button>
        </Segment>

        <Segment label={t.search.radius} htmlFor="hero-radius">
          <select
            id="hero-radius"
            value={radiusKm}
            onChange={(e) => setRadiusKm(e.target.value)}
            className="hero-input"
          >
            {RADIUS_OPTIONS_KM.map((km) => (
              <option key={km} value={km}>
                {km === 0 ? t.search.nationwide : `${km} km`}
              </option>
            ))}
          </select>
        </Segment>

        <div className="p-1.5 lg:pl-1">
          <button type="submit" className="hero-cta group" aria-busy={pending}>
            <IconSearch className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" />
            {t.search.search}
          </button>
        </div>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Mode 2 : recherche intelligente (analyse par mots-clés)             */
/* ------------------------------------------------------------------ */

function SmartSearch() {
  const router = useRouter();
  const t = useT();
  const l = t.landing;
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const understood = value.trim() ? describeIntent(parseSmartIntent(value)) : [];

  function run(text: string) {
    const intent = parseSmartIntent(text);
    const params = new URLSearchParams(intentToQuery(intent));
    startTransition(() => router.push(`/search?${params.toString()}`));
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value.trim()) run(value);
        }}
        className="hero-search"
        role="search"
      >
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2 sm:px-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-soft text-blue">
              <IconSparkle className="h-5 w-5" />
            </span>
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={l.smartPlaceholder}
              aria-label={l.modeSmart}
              className="hero-input min-w-0 flex-1 text-[15px] font-medium placeholder:font-normal placeholder:text-muted"
            />
          </div>
          <div className="p-1.5 sm:pl-0">
            <button
              type="submit"
              className="hero-cta group whitespace-nowrap"
              aria-busy={pending}
              disabled={!value.trim()}
            >
              <IconSparkle className="h-5 w-5" />
              {l.smartSubmit}
            </button>
          </div>
        </div>
      </form>

      <div className="mt-3 min-h-[1.75rem] text-left" aria-live="polite">
        {value.trim() &&
          (understood.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-white/80">
                {l.smartUnderstood}
              </span>
              {understood.map((chip) => (
                <span
                  key={chip}
                  className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-blue-deep"
                >
                  {chip}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-white/80">{l.smartNothing}</p>
          ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold text-white/70">
          {l.smartSuggestions}
        </span>
        {l.suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setValue(s);
              run(s);
            }}
            className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium text-white backdrop-blur-md transition-colors duration-200 hover:border-white/50 hover:bg-white/20"
          >
            {s}
          </button>
        ))}
      </div>

      <p className="mt-4 max-w-2xl text-xs leading-relaxed text-white/65">
        {l.smartNote}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sélecteur de mode + barre                                           */
/* ------------------------------------------------------------------ */

export function HomeHeroSearch() {
  const t = useT();
  const l = t.landing;
  const [mode, setMode] = useState<Mode>("classic");

  const tabs: { id: Mode; label: string; icon: ReactNode }[] = [
    {
      id: "classic",
      label: l.modeClassic,
      icon: <IconSearch className="h-4 w-4" />,
    },
    {
      id: "smart",
      label: l.modeSmart,
      icon: <IconSparkle className="h-4 w-4" />,
    },
  ];

  return (
    <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
      <div className="animate-rise delay-3 flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          className="inline-flex rounded-full border border-white/20 bg-white/10 p-1 backdrop-blur-md"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={mode === tab.id}
              onClick={() => setMode(tab.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200",
                mode === tab.id
                  ? "bg-white text-blue-navy shadow-sm"
                  : "text-white/85 hover:text-white",
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
        {mode === "classic" && (
          <Link
            href="/search/filters"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/85 underline-offset-4 transition-colors duration-200 hover:text-white hover:underline"
          >
            <IconSliders className="h-4 w-4" />
            {l.advanced}
          </Link>
        )}
      </div>

      <div className="animate-rise delay-3 mt-3" role="tabpanel">
        {mode === "classic" ? <ClassicSearch /> : <SmartSearch />}
      </div>
    </div>
  );
}
