/**
 * Relecture d'une saisie enregistrée : seules les clés connues, du même type
 * que la valeur par défaut, sont reprises, et les choix (province, fréquence…)
 * doivent appartenir à leur liste. Une simulation ancienne ou altérée ne peut
 * donc pas injecter de champ ou de valeur inattendus dans un calculateur.
 */

import { PROVINCES } from "./taxes";

/** Choix fermés, par nom de champ, valables dans tous les calculateurs */
export const SAVED_ENUMS: Record<string, readonly (string | number)[]> = {
  province: PROVINCES,
  saleType: ["dealer", "private"],
  frequency: ["weekly", "biweekly", "monthly"],
  condition: ["new", "used"],
  residualMode: ["amount", "percent"],
  energy: ["gas", "phev", "ev"],
  depMode: ["rate", "values"],
  mode: ["payment", "budget"],
};

const MAX_TEXT = 200;

export function mergeForm<T extends object>(defaults: T, saved: unknown, enums: Record<string, readonly (string | number)[]> = SAVED_ENUMS): T {
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return defaults;
  const src = saved as Record<string, unknown>;
  const out = { ...defaults } as Record<string, unknown>;
  for (const [key, def] of Object.entries(defaults)) {
    if (!Object.prototype.hasOwnProperty.call(src, key)) continue;
    const value = src[key];
    // Listes et valeurs nulles par défaut : relues par l'appelant, qui connaît leur forme
    if (value === undefined || value === null || def === null || Array.isArray(def)) continue;
    if (typeof def === "object") {
      out[key] = mergeForm(def as object, value, enums);
    } else if (typeof value === typeof def) {
      if (key in enums && !enums[key].includes(value as string | number)) continue;
      if (typeof value === "number" && !Number.isFinite(value)) continue;
      out[key] = typeof value === "string" ? value.slice(0, MAX_TEXT) : value;
    }
  }
  return out as T;
}

/** Valeur parmi une liste autorisée, sinon la valeur par défaut */
export function oneOf<T extends string | number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

const TAX_KINDS = ["gst", "hst", "qst", "pst", "rst"] as const;

/** Taux de taxes modifiés à la main, relus avec prudence (sinon : taux par défaut) */
export function restoreTaxDrafts(value: unknown): { kind: (typeof TAX_KINDS)[number]; rate: string; tradeCredit: boolean }[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 4) return null;
  const out = [];
  for (const v of value) {
    const t = v as { kind?: unknown; rate?: unknown; tradeCredit?: unknown } | null;
    if (!t || !TAX_KINDS.includes(t.kind as (typeof TAX_KINDS)[number]) || typeof t.rate !== "string" || typeof t.tradeCredit !== "boolean") return null;
    out.push({ kind: t.kind as (typeof TAX_KINDS)[number], rate: t.rate.slice(0, 20), tradeCredit: t.tradeCredit });
  }
  return out;
}

/** Saisie enregistrée : l'objet `key` des entrées, s'il existe */
export function savedPart(inputs: unknown, key: string): unknown {
  return inputs && typeof inputs === "object" && !Array.isArray(inputs) ? (inputs as Record<string, unknown>)[key] : undefined;
}
