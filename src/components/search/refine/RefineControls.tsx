"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Section repliable                                                   */
/* ------------------------------------------------------------------ */

export function Section({
  title,
  active = 0,
  defaultOpen = true,
  toggleLabels,
  children,
  className,
}: {
  title: string;
  /** Nombre de critères actifs dans la section (pastille quand elle est repliée) */
  active?: number;
  defaultOpen?: boolean;
  toggleLabels: { expand: string; collapse: string };
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className={cn("py-3.5", className)}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          title={(open ? toggleLabels.collapse : toggleLabels.expand).replace("{s}", title)}
          onClick={() => setOpen((v) => !v)}
          className="group flex w-full items-center justify-between gap-2 rounded-lg text-left text-[13.5px] font-semibold text-blue-navy outline-none focus-visible:ring-2 focus-visible:ring-blue/30"
        >
          <span className="flex min-w-0 items-center gap-2">
            {title}
            {active > 0 && (
              <span className="tabular rounded-full bg-blue px-1.5 text-[11px] leading-[18px] font-bold text-white">
                {active}
              </span>
            )}
          </span>
          <Chevron open={open} />
        </button>
      </h3>
      <div id={id} hidden={!open} className="mt-3">
        {children}
      </div>
    </section>
  );
}

export function Chevron({ open, className }: { open: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn(
        "h-4 w-4 shrink-0 fill-none stroke-current stroke-2 text-muted transition-transform duration-200",
        open && "rotate-180",
        className,
      )}
    >
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Petit titre de champ, à l'intérieur d'une section */
export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted">
      {children}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Boutons de sélection                                                */
/* ------------------------------------------------------------------ */

/** Choix unique, en ligne (État du véhicule) */
export function Segmented({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-paper-deep p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "h-8 rounded-[9px] px-2 text-[13px] font-semibold transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-blue/40",
              on ? "bg-blue text-white shadow-sm" : "text-ink-soft hover:bg-white hover:text-blue-deep",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export type Choice = { value: string; label: string; count?: number };

/**
 * Pastilles à choix multiples (ou unique avec `single`). Un choix sans
 * annonce, s'il n'est pas déjà sélectionné, est désactivé.
 */
export function Pills({
  options,
  selected,
  onToggle,
  label,
  unavailable,
}: {
  options: Choice[];
  selected: string[];
  onToggle: (value: string) => void;
  label: string;
  unavailable: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = selected.includes(o.value);
        const empty = !on && o.count === 0;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            disabled={empty}
            title={empty ? unavailable : undefined}
            onClick={() => onToggle(o.value)}
            className={cn(
              "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-blue/40",
              on
                ? "border-blue bg-blue text-white"
                : "border-line bg-white text-ink-soft hover:border-blue/50 hover:text-blue-deep",
              empty && "cursor-not-allowed border-dashed text-muted/70 hover:border-line hover:text-muted/70",
            )}
          >
            {o.label}
            {o.count != null && (
              <span className={cn("tabular text-[11px]", on ? "text-white/80" : "text-muted")}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Interrupteur (case à cocher accessible) */
export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-lg py-1 text-left text-[13px] text-ink-soft outline-none focus-visible:ring-2 focus-visible:ring-blue/30"
    >
      <span>{label}</span>
      <span
        aria-hidden
        className={cn(
          "relative h-5 w-9 shrink-0 rounded-full transition-colors duration-150",
          checked ? "bg-blue" : "bg-line-strong",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150",
            checked && "translate-x-4",
          )}
        />
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Saisie numérique                                                    */
/* ------------------------------------------------------------------ */

const INPUT =
  "h-10 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-slate-400 hover:border-line-strong focus:border-blue focus:ring-3 focus:ring-blue/15 aria-invalid:border-red-400";

export const inputClass = INPUT;

/**
 * Champ numérique libre avec séparateurs de milliers ajoutés pendant la
 * saisie. Le curseur reste après le même chiffre.
 */
export function NumberInput({
  id,
  value,
  onChange,
  format,
  placeholder,
  suffix,
  label,
  invalid,
  describedBy,
  decimal = false,
}: {
  id?: string;
  /** Valeur décimale (cylindrée) : un séparateur, une décimale */
  decimal?: boolean;
  value: string;
  onChange: (digits: string) => void;
  format: Intl.NumberFormat;
  placeholder: string;
  suffix: string;
  label: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const sep = format.formatToParts(1.5).find((x) => x.type === "decimal")?.value ?? ".";
  const shown = decimal ? value.replace(".", sep) : value ? format.format(Number(value)) : "";

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || decimal || caret.current == null || document.activeElement !== el) return;
    // Replace le curseur après le n-ième chiffre
    let digits = caret.current;
    let pos = 0;
    while (pos < shown.length && digits > 0) {
      if (/\d/.test(shown[pos])) digits--;
      pos++;
    }
    el.setSelectionRange(pos, pos);
    caret.current = null;
  }, [shown, decimal]);

  return (
    <div className="relative min-w-0">
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode={decimal ? "decimal" : "numeric"}
        autoComplete="off"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={shown}
        placeholder={placeholder}
        onChange={(e) => {
          const raw = e.target.value;
          if (decimal) {
            const [int = "", dec] = raw.replace(",", ".").replace(/[^\d.]/g, "").split(".");
            onChange(dec == null ? int.slice(0, 2) : `${int.slice(0, 2)}.${dec.slice(0, 1)}`);
            return;
          }
          const at = e.target.selectionStart ?? raw.length;
          caret.current = raw.slice(0, at).replace(/\D/g, "").length;
          // 10 chiffres au plus : aucune limite de budget réaliste, sans dépassement
          onChange(raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 10));
        }}
        className={cn(INPUT, "tabular pr-9")}
      />
      <span aria-hidden className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-muted">
        {suffix}
      </span>
    </div>
  );
}

/**
 * Paire minimum / maximum. Les valeurs ne sont transmises qu'une fois
 * cohérentes ; sinon un message l'indique et la recherche ne change pas.
 */
export function RangeInputs({
  min,
  max,
  onCommit,
  labels,
  format,
  suffix,
  error,
  decimal,
}: {
  decimal?: boolean;
  min: string;
  max: string;
  onCommit: (min: string, max: string) => void;
  labels: { min: string; max: string; placeholderMin: string; placeholderMax: string };
  format: Intl.NumberFormat;
  suffix: string;
  error: string;
}) {
  const [values, setValues] = useState({ min, max });
  const errorId = useId();
  const invalid = !!values.min && !!values.max && Number(values.min) > Number(values.max);

  const change = (key: "min" | "max", v: string) => {
    const next = { ...values, [key]: v };
    setValues(next);
    if (next.min.endsWith(".") || next.max.endsWith(".")) return;
    if (!(next.min && next.max && Number(next.min) > Number(next.max))) onCommit(next.min, next.max);
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {(["min", "max"] as const).map((k) => (
          <NumberInput
            key={k}
            value={values[k]}
            onChange={(v) => change(k, v)}
            format={format}
            label={labels[k]}
            placeholder={k === "min" ? labels.placeholderMin : labels.placeholderMax}
            suffix={suffix}
            invalid={invalid}
            decimal={decimal}
            describedBy={invalid ? errorId : undefined}
          />
        ))}
      </div>
      {invalid && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Liste à choix multiples avec recherche                               */
/* ------------------------------------------------------------------ */

export type ComboOption = Choice & { group?: string };

const fold = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function MultiCombo({
  label,
  placeholder,
  disabledText,
  options,
  selected,
  onToggle,
  onClear,
  popular,
  texts,
}: {
  label: string;
  placeholder: string;
  /** Si défini, le champ est désactivé avec ce texte */
  disabledText?: string;
  options: ComboOption[];
  selected: string[];
  onToggle: (value: string) => void;
  onClear: () => void;
  /** Accès rapide, en haut de la liste */
  popular?: { title: string; values: string[] };
  texts: { search: string; noMatch: string; clear: string; done: string; selected: string };
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    rootRef.current?.addEventListener("keydown", onKey);
    const root = rootRef.current;
    return () => {
      document.removeEventListener("pointerdown", onDown);
      root?.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const shown = useMemo(() => {
    const q = fold(query.trim());
    return q ? options.filter((o) => fold(o.label).includes(q) || fold(o.group ?? "").includes(q)) : options;
  }, [options, query]);

  const labelOf = (v: string) => options.find((o) => o.value === v)?.label ?? v;
  const summary =
    selected.length === 0
      ? placeholder
      : selected.length <= 2
        ? selected.map(labelOf).join(", ")
        : texts.selected.replace("{n}", String(selected.length));

  const disabled = disabledText != null;

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${label} : ${disabled ? disabledText : summary}`}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          INPUT,
          "flex items-center justify-between gap-2 text-left",
          selected.length ? "font-medium text-ink" : "text-slate-500",
          disabled && "cursor-not-allowed bg-paper-deep text-muted hover:border-line",
          open && "border-blue ring-3 ring-blue/15",
        )}
      >
        <span className="min-w-0 truncate">{disabled ? disabledText : summary}</span>
        <Chevron open={open} />
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label={label}
          className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-white shadow-lg"
        >
          <div className="border-b border-line/70 p-2">
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={texts.search}
              aria-label={`${label} — ${texts.search}`}
              className="h-9 w-full rounded-lg bg-paper-deep px-3 text-sm outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-blue/25"
            />
            {popular && !query && popular.values.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1">
                <span className="mr-0.5 text-[11px] font-semibold tracking-wide text-muted uppercase">
                  {popular.title}
                </span>
                {popular.values.map((v) => {
                  const on = selected.includes(v);
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      onClick={() => onToggle(v)}
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-medium transition-colors",
                        on ? "bg-blue text-white" : "bg-blue-tint text-blue-deep hover:bg-blue-soft",
                      )}
                    >
                      {labelOf(v)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <ul className="scroll-thin max-h-60 overflow-y-auto overscroll-contain py-1">
            {shown.length === 0 && <li className="px-3 py-3 text-sm text-muted">{texts.noMatch}</li>}
            {shown.map((o, i) => {
              const on = selected.includes(o.value);
              const empty = !on && o.count === 0;
              const header = o.group && (i === 0 || shown[i - 1].group !== o.group) ? o.group : null;
              return (
                <li key={`${o.group ?? ""}|${o.value}`}>
                  {header && (
                    <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted uppercase">
                      {header}
                    </p>
                  )}
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 px-3 py-1.5 text-sm transition-colors hover:bg-blue-tint has-[:focus-visible]:bg-blue-tint",
                      empty && "cursor-not-allowed text-muted/70 hover:bg-transparent",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={empty}
                      onChange={() => onToggle(o.value)}
                      className="h-4 w-4 shrink-0 accent-[var(--blue)]"
                    />
                    <span className={cn("min-w-0 flex-1 truncate", on && "font-semibold text-blue-navy")}>
                      {o.label}
                    </span>
                    {o.count != null && <span className="tabular text-xs text-muted">{o.count}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t border-line/70 px-2 py-2">
            <button
              type="button"
              onClick={onClear}
              disabled={selected.length === 0}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-muted transition hover:text-blue-deep disabled:opacity-40"
            >
              {texts.clear}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                triggerRef.current?.focus();
              }}
              className="rounded-lg bg-blue px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-deep"
            >
              {texts.done}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
