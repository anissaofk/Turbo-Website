"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useLanguage, useT } from "@/i18n/LanguageProvider";
import { LIMITS, clampTo, exceeds, type LimitKey } from "@/lib/transparency/limits";
import { cn } from "@/lib/utils";
import { FINANCE_TOOLS } from "./tools";

/** « 7,99 » ou « 12 500 » → nombre (vide → 0) */
export function parseAmount(s: string) {
  const n = parseFloat(s.replace(/[\s  ]/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : 0;
}

/** Saisie → nombre borné pour le calcul (voir LIMITS) */
export const readAmount = (s: string, key: LimitKey = "amount") => clampTo(parseAmount(s), key);

export function useMoney() {
  const { locale } = useLanguage();
  const tag = locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA";
  return useMemo(() => {
    const whole = new Intl.NumberFormat(tag, { style: "currency", currency: "CAD", maximumFractionDigits: 0 });
    const exact = new Intl.NumberFormat(tag, { style: "currency", currency: "CAD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const plain = new Intl.NumberFormat(tag, { maximumFractionDigits: 3 });
    return {
      whole: (n: number) => whole.format(n),
      exact: (n: number) => exact.format(n),
      number: (n: number) => plain.format(n),
    };
  }, [tag]);
}

/** Navigation entre les six modules (les modules en développement sont inactifs) */
export function ToolNav() {
  const h = useT().money.hub;
  const pathname = usePathname().replace(/\/$/, "");
  return (
    <nav aria-label={h.navLabel} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1.5 rounded-2xl bg-white p-1.5 ring-1 ring-line">
        {FINANCE_TOOLS.map((tool) => {
          const current = pathname.endsWith(tool.href);
          const Icon = tool.icon;
          const inner = (
            <>
              <Icon className="h-4 w-4 shrink-0" />
              {h.tools[tool.id].short}
            </>
          );
          const base = "flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm font-semibold";
          return (
            <li key={tool.id}>
              {tool.live ? (
                <Link
                  href={tool.href}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    base,
                    "transition-colors duration-200",
                    current ? "bg-blue text-white" : "text-ink-soft hover:bg-blue-soft hover:text-blue-deep",
                  )}
                >
                  {inner}
                </Link>
              ) : (
                <span aria-disabled="true" title={h.inDev} className={cn(base, "cursor-default text-muted/70")}>
                  {inner}
                  <span className="rounded-full bg-paper-deep px-1.5 py-px text-[10px] font-bold text-muted">{h.inDev}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Infobulle : explique un terme financier (survol, focus ou clic) */
export function InfoTip({ term, text }: { term: string; text: string }) {
  const tips = useT().money.tips;
  const [open, setOpen] = useState(false);
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [open]);
  return (
    <span ref={ref} className="relative inline-flex align-middle" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        aria-label={tips.label.replace("{term}", term)}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onClick={(e) => {
          // Le focus l'a déjà ouverte : le clic la garde ouverte (fermeture : Échap, clic ailleurs)
          e.preventDefault();
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="flex h-4 w-4 items-center justify-center rounded-full bg-paper-deep text-[10px] font-bold text-ink-soft ring-1 ring-line transition-colors duration-200 hover:bg-blue-soft hover:text-blue-deep"
      >
        ?
      </button>
      {open && (
        <span
          id={id}
          role="tooltip"
          className="absolute top-full left-1/2 z-40 mt-2 w-64 max-w-[80vw] -translate-x-1/2 rounded-xl bg-blue-navy px-3 py-2.5 text-left text-xs leading-relaxed font-normal tracking-normal text-white normal-case shadow-lg"
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** En-tête commun des outils : retour au centre, navigation, titre, sous-titre */
export function ToolHeader({ icon, title, subtitle, action }: { icon: ReactNode; title: string; subtitle: string; action?: ReactNode }) {
  const m = useT().money;
  return (
    <header>
      <Link
        href="/transparence-financiere"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue transition-colors duration-200 hover:text-blue-deep"
      >
        <span aria-hidden>←</span> {m.back}
      </Link>
      <div className="mt-4">
        <ToolNav />
      </div>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-soft text-blue">{icon}</span>
          <div className="min-w-0">
            <h1 className="title-page">{title}</h1>
            <p className="mt-1 max-w-2xl text-sm text-ink-soft">{subtitle}</p>
          </div>
        </div>
        {action}
      </div>
    </header>
  );
}

export function Panel({ title, hint, children, aside }: { title: string; hint?: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <h2 className="font-display text-[16px] font-bold text-blue-navy">{title}</h2>
          {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function AmountField({
  label,
  hint,
  suffix,
  value,
  onChange,
  badge,
  placeholder,
  tip,
  slider,
  limit = "amount",
}: {
  label: string;
  hint?: string;
  suffix: string;
  value: string;
  onChange: (v: string) => void;
  badge?: string;
  placeholder?: string;
  /** Explication du terme, en infobulle */
  tip?: string;
  /** Curseur sous le champ ; la saisie au clavier reste possible au-delà */
  slider?: { max: number; step: number };
  limit?: LimitKey;
}) {
  const id = useId();
  const fin = useT().money.fin;
  const money = useMoney();
  const n = parseAmount(value);
  const over = exceeds(n, limit);
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <label htmlFor={id} className="text-xs font-semibold text-ink-soft">
          {label}
        </label>
        {tip && <InfoTip term={label} text={tip} />}
        {badge && (
          <span className="rounded-full bg-amber-50 px-1.5 py-px text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
            {badge}
          </span>
        )}
      </div>
      <div className="relative mt-1.5">
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          aria-invalid={over || undefined}
          aria-describedby={over ? `${id}-err` : undefined}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s]/g, ""))}
          onFocus={(e) => e.target.select()}
          className={cn("field tabular min-h-[2.6rem] py-2 pr-9", over && "ring-2 ring-red-300")}
        />
        <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted">{suffix}</span>
      </div>
      {slider && (
        <input
          type="range"
          aria-label={label}
          min={0}
          max={slider.max}
          step={slider.step}
          value={Math.min(n, slider.max)}
          onChange={(e) => onChange(money.number(Number(e.target.value)))}
          className="mt-2.5 w-full accent-[var(--blue)]"
        />
      )}
      {over && (
        <p id={`${id}-err`} className="mt-1 text-[11px] font-semibold text-red-700">
          {fin.limit.replace("{max}", suffix === "%" ? `${money.number(LIMITS[limit])} %` : money.whole(LIMITS[limit]))}
        </p>
      )}
      {hint && <p className="mt-1 text-[11px] leading-snug text-muted">{hint}</p>}
    </div>
  );
}

export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={cn("text-xs font-semibold text-ink-soft", !label && "sr-only")}>{label}</legend>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              "tabular rounded-lg px-3 py-2 text-sm font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-45",
              o.value === value
                ? "bg-blue text-white shadow-xs"
                : "bg-paper-deep text-ink-soft enabled:hover:bg-blue-soft enabled:hover:text-blue-deep",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="block text-xs font-semibold text-ink-soft">
        {label}
      </label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value as T)} className="field mt-1.5 min-h-[2.6rem] py-2">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Ligne de résultat sur fond foncé */
export function ResultRow({
  label,
  value,
  hint,
  strong,
  tip,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  strong?: boolean;
  tip?: string;
}) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-2.5", strong && "pt-3")}>
      <dt className="min-w-0 text-sm text-white/70">
        {label}
        {tip && (
          <span className="ml-1.5">
            <InfoTip term={label} text={tip} />
          </span>
        )}
        {hint && <span className="block text-[11px] text-white/50">{hint}</span>}
      </dt>
      <dd className={cn("tabular shrink-0 text-right text-sm font-semibold text-white", strong && "text-base")}>{value}</dd>
    </div>
  );
}
