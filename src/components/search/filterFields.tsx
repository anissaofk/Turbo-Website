"use client";

/**
 * Champs et constantes partagés entre le panneau latéral (FiltersPanel)
 * et la page « Tous les filtres » (AllFiltersForm).
 */

import { useMemo, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { cars, getMakes } from "@/data/cars";
import { getModelsForMake } from "@/data/models";
import { useT } from "@/i18n/LanguageProvider";
import { splitModel } from "@/lib/listing";
import type {
  CarFilters,
  ColorFamily,
  Drivetrain,
  SellerType,
} from "@/types";

/* ------------------------------------------------------------------ */
/* Constantes                                                          */
/* ------------------------------------------------------------------ */

export const fuels = ["Essence", "Diesel", "Hybride", "Électrique"] as const;
export const transmissions = ["Manuelle", "Automatique"] as const;
export const bodyTypes = [
  "Berline",
  "VUS",
  "Compacte",
  "Coupé",
  "Familiale",
  "Cabriolet",
  "Sportive",
  "Pick-up",
  "Minifourgonnette",
] as const;
export const drivetrains: Drivetrain[] = [
  "Traction avant",
  "Propulsion",
  "Intégral",
  "4x4",
];
export const sellerTypes: SellerType[] = [
  "Concessionnaire",
  "Particulier",
  "Garage",
];
/** « État » : valeurs du paramètre `category` (aucun choix = neuf & occasion) */
export const conditionOptions = ["neuf", "usage"] as const;
/** Années de 2026 à 1920 (les plus récentes en premier) */
export const yearOptions = Array.from(
  { length: 2026 - 1920 + 1 },
  (_, i) => 2026 - i,
);
export const priceOptions = [
  1000, 2500, 5000, 7500, 10000, 15000, 20000, 25000, 30000, 40000, 50000,
  75000, 100000, 150000,
];
export const mileageOptions = [
  5000, 10000, 25000, 50000, 75000, 100000, 150000, 200000,
];
export const powerOptions = [75, 100, 150, 200, 250, 300, 400, 500];
export const doorOptions = [2, 3, 4, 5];
export const seatOptions = [2, 4, 5, 7];
export const listedOptions = [
  { value: "1", label: "24h" },
  { value: "7", label: "7" },
  { value: "14", label: "14" },
  { value: "30", label: "30" },
];

/** Palette « Couleur extérieure » : famille → pastille */
export const colorSwatches: { value: ColorFamily; swatch: string }[] = [
  { value: "Blanc", swatch: "#ffffff" },
  { value: "Noir", swatch: "#111827" },
  { value: "Gris", swatch: "#6b7280" },
  {
    value: "Argent",
    swatch: "linear-gradient(135deg,#f3f4f6 0%,#9ca3af 50%,#e5e7eb 100%)",
  },
  { value: "Bleu", swatch: "#1d4ed8" },
  { value: "Rouge", swatch: "#dc2626" },
  { value: "Bordeaux", swatch: "#7f1d1d" },
  { value: "Vert", swatch: "#15803d" },
  { value: "Beige", swatch: "#e7d7b5" },
  { value: "Brun", swatch: "#78350f" },
  {
    value: "Or",
    swatch: "linear-gradient(135deg,#fde68a 0%,#b8860b 55%,#fcd34d 100%)",
  },
  { value: "Jaune", swatch: "#facc15" },
  { value: "Orange", swatch: "#f97316" },
  { value: "Violet", swatch: "#7c3aed" },
  { value: "Rose", swatch: "#f472b6" },
  {
    value: "Autre",
    swatch: "conic-gradient(#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7,#ef4444)",
  },
];
const LIGHT_SWATCHES = new Set<ColorFamily>([
  "Blanc",
  "Argent",
  "Beige",
  "Jaune",
  "Or",
]);

const nf = new Intl.NumberFormat("fr-CA");
export const money = (n: number) => `${nf.format(n)} $`;
export const km = (n: number) => `${nf.format(n)} km`;

/* ------------------------------------------------------------------ */
/* État du formulaire                                                  */
/* ------------------------------------------------------------------ */

export type Values = Record<string, string>;
export type Setter = (name: string, value: string) => void;

export type Flags = {
  excludeDamaged: boolean;
  certified: boolean;
  sporty: boolean;
  reliable: boolean;
  offer: boolean;
};

/** Champs à valeur unique présents seulement sur la page « Tous les filtres » */
export const EXTRA_KEYS = [
  "drivetrain",
  "color",
  "doors",
  "seats",
  "sellerType",
  "listedWithinDays",
  "q",
] as const;

function str(value: string | number | undefined | null): string {
  return value == null ? "" : String(value);
}

export function initialValues(filters: CarFilters): Values {
  return {
    category: str(filters.category),
    make: str(filters.make),
    model: str(filters.model),
    version: str(filters.version),
    priceMin: str(filters.priceMin),
    priceMax: str(filters.priceMax),
    yearMin: str(filters.yearMin),
    yearMax: str(filters.yearMax),
    mileageMin: str(filters.mileageMin),
    mileageMax: str(filters.mileageMax),
    postalCode: str(filters.postalCode),
    radiusKm: str(filters.radiusKm ?? 100),
    fuel: str(filters.fuel),
    powerMin: str(filters.powerMin),
    powerMax: str(filters.powerMax),
    bodyType: str(filters.bodyType),
    ev: str(filters.ev),
    transmission: str(filters.transmission),
    drivetrain: str(filters.drivetrain),
    color: str(filters.color),
    doors: str(filters.doors),
    seats: str(filters.seats),
    sellerType: str(filters.sellerType),
    listedWithinDays: str(filters.listedWithinDays),
    q: str(filters.q),
  };
}

export function initialFlags(filters: CarFilters): Flags {
  return {
    excludeDamaged: filters.excludeDamaged !== false,
    certified: !!filters.certified,
    sporty: !!filters.sporty,
    reliable: !!filters.reliable,
    offer: !!filters.offer,
  };
}

/** Reconstruit les paramètres d'URL à partir de l'état du formulaire. */
export function toSearchParams(
  values: Values,
  features: string[],
  flags: Flags,
  extra: { intent?: string; sort?: string } = {},
): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (!value) continue;
    // Le rayon seul n'a pas de sens sans code postal
    if (key === "radiusKm" && !values.postalCode) continue;
    params.set(key, value);
  }
  for (const f of features) params.append("feature", f);
  if (!flags.excludeDamaged) params.set("excludeDamaged", "0");
  if (flags.certified) params.set("certified", "1");
  if (flags.sporty) params.set("sporty", "1");
  if (flags.reliable) params.set("reliable", "1");
  if (flags.offer) params.set("offer", "1");
  if (extra.intent) params.set("intent", extra.intent);
  if (extra.sort) params.set("sort", extra.sort);
  return params;
}

/* ------------------------------------------------------------------ */
/* Équipements groupés                                                 */
/* ------------------------------------------------------------------ */

export type FeatureGroupId =
  | "groupSafety"
  | "groupMultimedia"
  | "groupComfort"
  | "groupExterior"
  | "groupOther";

const FEATURE_RULES: [FeatureGroupId, RegExp][] = [
  [
    "groupSafety",
    /airbag|abs|frein|stabilit|traction|caméra|camera|angle mort|maintien|collision|stationnement|capteur|alerte|adaptati|isofix|antibrouillard|phare|feux|sécurité|securite|surveillance|piéton|pieton|freinage|côte|cote|vision|détection|detection|esc|antivol|immobilis|pression des pneus/i,
  ],
  [
    "groupMultimedia",
    /bluetooth|audio|usb|carplay|car play|android|radio|wifi|internet|navigation|gps|écran|ecran|haut-parleur|\bcd\b|lte|smartphone|téléphone|telephone|mains libres|jack|satellite|sirius|connect|multimédia|multimedia|appareil|vocale|prise auxiliaire/i,
  ],
  [
    "groupComfort",
    /climatisation|climatique|siège|siege|chauffant|ventilé|ventile|volant|toit|démarrage|demarrage|accoudoir|vitre|cuir|mémoire|memoire|clé|cle|sans clé|console|régulateur|regulateur|habitacle|confort|lumière|lumiere|éclairage|eclairage|pare-soleil|rétroviseur|retroviseur|dégivr|degivr|direction|voiturier|tableau|verrouillage|prise|lombaire|portes à fermeture|ouvre-porte|poche|tapis|ordinateur de bord/i,
  ],
  [
    "groupExterior",
    /jante|roue|remorqu|marchepied|essuie|4rm|intégral|integral|hayon|attelage|suspension|pneu|chargement|barre|aluminium|chrome|aileron|toit ouvrant|autonomie|régénératif|regeneratif|recharge|charge|mode|sport|transmission|carburant/i,
  ],
];

export function featureGroupOf(feature: string): FeatureGroupId {
  for (const [group, re] of FEATURE_RULES) {
    if (re.test(feature)) return group;
  }
  return "groupOther";
}

export const FEATURE_GROUP_ORDER: FeatureGroupId[] = [
  "groupSafety",
  "groupComfort",
  "groupMultimedia",
  "groupExterior",
  "groupOther",
];

/* ------------------------------------------------------------------ */
/* Composants                                                          */
/* ------------------------------------------------------------------ */

/** Select compact avec case flèche à droite (champs « de » / « max. »). */
export function CaretSelect({
  value,
  onChange,
  placeholder,
  ariaLabel,
  name,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  name: string;
  children: ReactNode;
}) {
  return (
    <div className="relative min-w-0 flex-1">
      <select
        name={name}
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-9 w-full appearance-none truncate rounded-md border border-line-strong bg-white pr-9 pl-2.5 text-sm outline-none transition focus:border-blue focus:ring-2 focus:ring-blue/20 ${value ? "text-ink" : "text-muted italic"}`}
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-px right-px flex w-7 items-center justify-center rounded-r-[5px] border-l border-line-strong bg-paper-deep"
      >
        <svg viewBox="0 0 10 6" className="h-1.5 w-2.5 fill-ink">
          <path d="M0 0h10L5 6z" />
        </svg>
      </span>
    </div>
  );
}

/** Paire « de » / « max. » */
export function RangePair({
  label,
  nameMin,
  nameMax,
  values,
  set,
  options,
  format,
}: {
  label: string;
  nameMin: string;
  nameMax: string;
  values: Values;
  set: Setter;
  options: number[];
  format: (n: number) => string;
}) {
  const p = useT().search.panel;
  return (
    <div className="flex gap-3">
      {(
        [
          [nameMin, p.from],
          [nameMax, p.to],
        ] as const
      ).map(([name, placeholder]) => (
        <CaretSelect
          key={name}
          name={name}
          value={values[name]}
          onChange={(v) => set(name, v)}
          placeholder={placeholder}
          ariaLabel={`${label} — ${placeholder}`}
        >
          {options.map((n) => (
            <option key={n} value={n}>
              {format(n)}
            </option>
          ))}
        </CaretSelect>
      ))}
    </div>
  );
}

/** Choix unique en pastilles (radio). */
export function ChoiceList({
  name,
  value,
  onChange,
  options,
  deselectValue,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  /** Si défini, recliquer sur le choix actif le désélectionne (→ cette valeur) */
  deselectValue?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <label
            key={opt.value || "any"}
            className={`cursor-pointer rounded-full border px-3 py-1 text-xs font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/30 ${
              active
                ? "border-blue bg-blue text-white"
                : "border-line-strong bg-white text-ink-soft hover:border-blue hover:text-blue"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={active}
              onChange={() => onChange(opt.value)}
              onClick={() => {
                if (active && deselectValue != null) onChange(deselectValue);
              }}
              className="sr-only"
            />
            {opt.label}
          </label>
        );
      })}
    </div>
  );
}

/** Palette de couleurs (choix unique, recliquer pour désélectionner). */
export function ColorPalette({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const p = useT().search.panel;
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
      {colorSwatches.map(({ value: color, swatch }) => {
        const active = value === color;
        const name = p.colors[color];
        return (
          <label
            key={color}
            title={name}
            className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center text-[11px] leading-tight font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue/30 ${
              active
                ? "border-blue bg-blue-soft text-blue-navy"
                : "border-transparent text-ink-soft hover:border-line-strong"
            }`}
          >
            <input
              type="radio"
              name="color"
              value={color}
              checked={active}
              onChange={() => onChange(color)}
              onClick={() => {
                if (active) onChange("");
              }}
              className="sr-only"
            />
            <span
              aria-hidden
              style={{ background: swatch }}
              className={`relative h-8 w-8 rounded-full border border-black/15 shadow-xs ${
                active ? "ring-2 ring-blue ring-offset-2" : ""
              }`}
            >
              {active && (
                <svg
                  viewBox="0 0 24 24"
                  className={`absolute inset-0 m-auto h-4 w-4 fill-none stroke-[3] ${
                    LIGHT_SWATCHES.has(color) ? "stroke-ink" : "stroke-white"
                  }`}
                >
                  <path
                    d="m5 12.5 4.5 4.5L19 7.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </span>
            <span className="w-full truncate">{name}</span>
          </label>
        );
      })}
    </div>
  );
}

/** Trois menus liés : marque → modèle → version. */
export function MakeModelVersionFields({
  values,
  set,
  layout = "stack",
}: {
  values: Values;
  set: Setter;
  layout?: "stack" | "row";
}) {
  const t = useT();
  const p = t.search.panel;
  const makes = useMemo(() => getMakes(), []);
  const models = useMemo(
    () => getModelsForMake(values.make || undefined),
    [values.make],
  );

  /** Versions (finitions) présentes dans l'inventaire pour la marque + modèle */
  const versions = useMemo(() => {
    if (!values.make || !values.model) return [];
    const found = new Set<string>();
    for (const car of cars) {
      if (car.make !== values.make) continue;
      const { model, trim } = splitModel(car);
      if (model.toLowerCase() === values.model.toLowerCase() && trim) {
        found.add(trim);
      }
    }
    return [...found].sort((a, b) => a.localeCompare(b, "fr"));
  }, [values.make, values.model]);

  return (
    <div
      className={
        layout === "row" ? "grid gap-3 sm:grid-cols-3" : "space-y-4"
      }
    >
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-ink">
          {t.search.make}
        </span>
        <select
          name="make"
          value={values.make}
          onChange={(e) => {
            set("make", e.target.value);
            set("model", "");
            set("version", "");
          }}
          className="field"
        >
          <option value="">{t.search.allMakes}</option>
          {makes.map((make) => (
            <option key={make} value={make}>
              {make}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-ink">
          {t.search.model}
        </span>
        <select
          name="model"
          value={values.model}
          onChange={(e) => {
            set("model", e.target.value);
            set("version", "");
          }}
          disabled={!values.make}
          className="field"
        >
          <option value="">
            {values.make ? t.search.allModels : t.search.chooseMake}
          </option>
          {models.map((model) => (
            <option key={model} value={model}>
              {model}
            </option>
          ))}
          {values.model && !models.includes(values.model) && (
            <option value={values.model}>{values.model}</option>
          )}
        </select>
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-bold text-ink">
          {p.version}
        </span>
        <select
          name="version"
          value={values.version}
          onChange={(e) => set("version", e.target.value)}
          disabled={!values.model}
          className="field"
        >
          <option value="">
            {values.model ? p.allVersions : p.chooseModel}
          </option>
          {versions.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
          {values.version && !versions.includes(values.version) && (
            <option value={values.version}>{values.version}</option>
          )}
        </select>
      </label>
    </div>
  );
}

/** Bouton de soumission : indicateur de chargement pendant la navigation. */
export function ApplyButton({
  label,
  className = "btn-primary flex-1 text-sm",
}: {
  label: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} aria-busy={pending}>
      <span>{label}</span>
    </button>
  );
}
