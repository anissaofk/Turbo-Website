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
import { IconPin, IconSearch } from "@/components/icons";
import { categories } from "@/data/categories";
import { formatPostalInput, RADIUS_OPTIONS_KM } from "@/data/geo";
import { getAllMakes } from "@/data/makes";
import { getModelsForMake } from "@/data/models";
import { useT } from "@/i18n/LanguageProvider";
import type { SiteCaseId } from "@/types";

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
        className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase"
      >
        {icon}
        {label}
      </label>
      <div className="mt-1 flex min-w-0 items-center">{children}</div>
    </div>
  );
}

export function HomeHeroSearch() {
  const router = useRouter();
  const t = useT();
  const makes = useMemo(() => getAllMakes(), []);

  const [postalCode, setPostalCode] = useState("");
  const [radiusKm, setRadiusKm] = useState("100");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [pending, startTransition] = useTransition();

  const models = useMemo(() => getModelsForMake(make || undefined), [make]);

  function withLocation(params: URLSearchParams) {
    if (postalCode.trim()) {
      params.set("postalCode", postalCode.trim());
      params.set("radiusKm", radiusKm || "100");
    }
    return params;
  }

  function goSearch(event?: FormEvent) {
    event?.preventDefault();
    const params = withLocation(new URLSearchParams({ category: "buy" }));
    if (make) params.set("make", make);
    if (model) params.set("model", model);
    params.set("sort", "newest");
    startTransition(() => router.push(`/search?${params.toString()}`));
  }

  return (
    <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
      <form
        onSubmit={goSearch}
        className="hero-search animate-rise delay-3"
        role="search"
      >
        <div className="grid lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1.3fr)_minmax(0,0.9fr)_auto]">
          <Segment label={t.home.makeModelShort} htmlFor="hero-make">
            <select
              id="hero-make"
              value={make}
              onChange={(e) => {
                setMake(e.target.value);
                setModel("");
              }}
              className="hero-input"
            >
              <option value="">{t.search.allMakes}</option>
              {makes.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <span aria-hidden className="mx-2.5 h-5 w-px shrink-0 bg-line" />
            <select
              aria-label={t.home.makeModelShort}
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="hero-input"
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
              placeholder={`${t.search.postalCode} · ${t.search.postalPlaceholder}`}
              className="hero-input uppercase placeholder:normal-case"
              maxLength={7}
              autoComplete="postal-code"
            />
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
                  {km} km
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

      <div className="animate-rise delay-4 mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={cat.href}
            className="flex items-center justify-center rounded-2xl border border-white/15 bg-white/[0.07] px-3 py-3 text-center leading-snug text-sm font-semibold text-white/90 backdrop-blur-md transition duration-200 hover:-translate-y-0.5 hover:border-white hover:bg-white hover:text-blue-navy hover:shadow-soft-lg"
          >
            {t.categories[cat.id as SiteCaseId]}
          </Link>
        ))}
      </div>
    </div>
  );
}
