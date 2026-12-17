"use client";

import { useCallback, useId, useMemo, useState } from "react";
import { IconPin } from "@/components/icons";
import {
  CITY_COORDS,
  formatPostalInput,
  getCityPoint,
  resolvePostalPoint,
} from "@/data/geo";
import { dictionaries } from "@/i18n/dictionaries";
import { useT } from "@/i18n/LanguageProvider";
import { PROVINCES } from "@/lib/transparency/taxes";
import { useGeolocatePostal } from "@/lib/useGeolocatePostal";
import { cn } from "@/lib/utils";
import { inputClass } from "./RefineControls";
import { getInventory } from "./facets";
import { setParam, type RefineUpdate } from "./useRefineState";

const RADII = [25, 50, 100, 250, 500, 0];
const POSTAL = /^[A-Z]\d[A-Z](\s?\d[A-Z]\d)?$/i;

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

type Place =
  | { kind: "postal"; value: string }
  | { kind: "city"; value: string }
  | { kind: "province"; value: string };

/** Noms des provinces dans les trois langues, pour reconnaître une saisie */
function provinceNames() {
  const names = new Map<string, string>();
  for (const code of PROVINCES) {
    names.set(fold(code), code);
    for (const d of Object.values(dictionaries)) {
      names.set(fold((d.money.fin.provinces as Record<string, string>)[code]), code);
    }
  }
  return names;
}

function allCities(): string[] {
  return [...new Set([...Object.keys(CITY_COORDS), ...getInventory().cities])].sort((a, b) =>
    a.localeCompare(b, "fr"),
  );
}

function recognize(text: string, cities: string[], provinces: Map<string, string>): Place | null {
  const t = text.trim();
  if (!t) return null;
  if (POSTAL.test(t)) return { kind: "postal", value: formatPostalInput(t) };
  const f = fold(t);
  const province = provinces.get(f);
  if (province) return { kind: "province", value: province };
  const city = cities.find((c) => fold(c) === f);
  if (city) return { kind: "city", value: city };
  return null;
}

/**
 * Lieu de recherche : ville, code postal ou province, avec un rayon.
 * La position actuelle n'est demandée qu'au clic, avec l'autorisation du
 * navigateur.
 */
export function LocationField({
  params,
  update,
}: {
  params: URLSearchParams;
  update: RefineUpdate;
}) {
  const t = useT();
  const r = t.search.refine;
  const provinceLabels = t.money.fin.provinces as Record<string, string>;
  const cities = useMemo(() => allCities(), []);
  const provinces = useMemo(() => provinceNames(), []);

  const postal = params.get("postalCode");
  const city = params.get("location");
  const province = params.get("province")?.toUpperCase() ?? null;
  const current = postal ?? city ?? (province ? provinceLabels[province] ?? province : "");

  const [text, setText] = useState(current);
  const [focused, setFocused] = useState(false);
  const [unknown, setUnknown] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const listId = useId();
  const hintId = useId();

  const apply = useCallback(
    (place: Place | null, delay = 0) => {
      update((p) => {
        p.delete("postalCode");
        p.delete("location");
        p.delete("province");
        if (!place) {
          p.delete("radiusKm");
          return;
        }
        if (place.kind === "postal") setParam(p, "postalCode", place.value);
        if (place.kind === "city") {
          setParam(p, "location", place.value);
          if (!p.get("radiusKm")) p.set("radiusKm", "100");
        }
        if (place.kind === "province") {
          setParam(p, "province", place.value);
          p.delete("radiusKm");
        }
      }, delay);
    },
    [update],
  );

  const geo = useGeolocatePostal(
    useCallback(
      (code: string) => {
        setText(code);
        setUnknown(false);
        apply({ kind: "postal", value: code });
      },
      [apply],
    ),
  );

  const suggestions = useMemo(() => {
    const f = fold(text);
    if (!f || POSTAL.test(text.trim())) return [];
    const cityHits = cities
      .filter((c) => fold(c).includes(f))
      .slice(0, 5)
      .map((c) => ({ place: { kind: "city", value: c } as Place, label: c, group: r.cities }));
    const provHits = PROVINCES.filter(
      (code) => fold(provinceLabels[code]).includes(f) || fold(code) === f,
    )
      .slice(0, 4)
      .map((code) => ({ place: { kind: "province", value: code } as Place, label: provinceLabels[code], group: r.provinces }));
    return [...cityHits, ...provHits];
  }, [text, cities, provinceLabels, r.cities, r.provinces]);

  const choose = (place: Place, label: string) => {
    setText(label);
    setUnknown(false);
    setFocused(false);
    setActiveIndex(-1);
    apply(place);
  };

  const commitText = () => {
    if (!text.trim()) {
      setUnknown(false);
      if (current) apply(null);
      return;
    }
    const place = recognize(text, cities, provinces);
    if (place) {
      setUnknown(false);
      const label = place.kind === "province" ? provinceLabels[place.value] : place.value;
      setText(label);
      if (label !== current) apply(place);
    } else {
      setUnknown(true);
    }
  };

  const radius = params.get("radiusKm") ?? "100";
  const radiusOptions = RADII.includes(Number(radius)) ? RADII : [...RADII.slice(0, -1), Number(radius), 0];
  const radiusNote = province
    ? r.radiusProvince
    : (postal && !resolvePostalPoint(postal)) || (city && !getCityPoint(city))
      ? r.radiusUnknown
      : null;
  const open = focused && suggestions.length > 0;

  return (
    <div className="space-y-2">
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
          <IconPin className="h-4 w-4" />
        </span>
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
          aria-label={r.where}
          aria-invalid={unknown || undefined}
          aria-describedby={unknown || radiusNote ? hintId : undefined}
          value={text}
          placeholder={r.wherePlaceholder}
          autoComplete="off"
          onFocus={() => setFocused(true)}
          onBlur={() => {
            // Laisse le temps au clic sur une suggestion
            window.setTimeout(() => setFocused(false), 120);
            commitText();
          }}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            setUnknown(false);
            setActiveIndex(-1);
            // Code postal complet : appliqué après un court délai
            if (POSTAL.test(v.trim()) && v.replace(/\s/g, "").length === 6) {
              apply({ kind: "postal", value: formatPostalInput(v) }, 600);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown" && suggestions.length) {
              e.preventDefault();
              setFocused(true);
              setActiveIndex((i) => (i + 1) % suggestions.length);
            } else if (e.key === "ArrowUp" && suggestions.length) {
              e.preventDefault();
              setActiveIndex((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
            } else if (e.key === "Enter") {
              e.preventDefault();
              const s = open && activeIndex >= 0 ? suggestions[activeIndex] : null;
              if (s) choose(s.place, s.label);
              else commitText();
            } else if (e.key === "Escape" && open) {
              e.stopPropagation();
              setFocused(false);
            }
          }}
          className={cn(inputClass, "pr-9 pl-9")}
        />
        {text && (
          <button
            type="button"
            aria-label={r.clearWhere}
            onClick={() => {
              setText("");
              setUnknown(false);
              apply(null);
            }}
            className="absolute inset-y-0 right-1.5 my-auto flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-paper-deep hover:text-ink"
          >
            <svg viewBox="0 0 24 24" aria-hidden className="h-3.5 w-3.5 fill-none stroke-current stroke-[2.5]">
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        )}
        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-label={r.where}
            className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-lg"
          >
            {suggestions.map((s, i) => (
              <li
                key={`${s.place.kind}:${s.place.value}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === activeIndex}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(s.place, s.label);
                }}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 px-3 py-2 text-sm",
                  i === activeIndex ? "bg-blue-tint text-blue-navy" : "hover:bg-blue-tint",
                )}
              >
                <span className="truncate">{s.label}</span>
                <span className="shrink-0 text-[11px] text-muted">{s.group}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-muted">
          {r.radius}
        </span>
        <select
          aria-label={r.radius}
          value={province ? "" : radius}
          disabled={!!province || (!postal && !city)}
          onChange={(e) => update((p) => p.set("radiusKm", e.target.value))}
          className={cn(inputClass, "cursor-pointer appearance-none bg-[length:16px] bg-[right_0.6rem_center] bg-no-repeat pr-8 pl-[3.6rem] font-medium disabled:cursor-not-allowed disabled:bg-paper-deep disabled:font-normal disabled:text-muted")}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2364748b' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
          }}
        >
          {province && <option value="">—</option>}
          {radiusOptions.map((km) => (
            <option key={km} value={km}>
              {km === 0 ? r.noLimit : `${km} km`}
            </option>
          ))}
        </select>
        </div>
      </div>

      <button
        type="button"
        onClick={geo.locate}
        disabled={geo.locating}
        title={r.useLocation}
        className="inline-flex items-center gap-1.5 rounded-lg py-0.5 text-[13px] font-medium text-blue-deep transition hover:text-blue disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" aria-hidden className={cn("h-4 w-4 fill-none stroke-current stroke-2", geo.locating && "animate-pulse")}>
          <circle cx="12" cy="12" r="3.5" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3" strokeLinecap="round" />
        </svg>
        <span>{geo.locating ? r.locating : r.useLocation}</span>
      </button>

      {(unknown || radiusNote || geo.error) && (
        <p id={hintId} role={unknown || geo.error ? "alert" : undefined} className={cn("text-xs", unknown || geo.error ? "font-medium text-red-600" : "text-muted")}>
          {unknown ? r.whereUnknown : geo.error ? r.locateError : radiusNote}
        </p>
      )}
    </div>
  );
}
