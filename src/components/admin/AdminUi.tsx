"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { IconSearch } from "@/components/icons";
import { Notice } from "@/components/auth/AuthUi";
import { useT } from "@/i18n/LanguageProvider";
import { adminErrorText } from "@/lib/admin/data";
import { cn } from "@/lib/utils";

/**
 * Confirmation d'une décision d'administration. Le motif, quand il est
 * exigé, est validé ici puis de nouveau par le serveur.
 */
export function DecisionDialog({
  open,
  title,
  copy,
  confirmLabel,
  danger,
  noteLabel,
  notePlaceholder,
  noteRequired,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  copy: string;
  confirmLabel: string;
  danger?: boolean;
  noteLabel?: string;
  notePlaceholder?: string;
  noteRequired?: boolean;
  onClose: () => void;
  onConfirm: (note: string) => Promise<void>;
}) {
  const t = useT();
  const a = t.admin;
  const ref = useRef<HTMLDialogElement>(null);
  const noteId = useId();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setNote("");
      setError(null);
      d.showModal();
    }
    if (!open && d.open) d.close();
  }, [open]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = note.trim();
    if (noteRequired && clean.length < 10) {
      setError(a.errors.note_required);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(clean);
      onClose();
    } catch (err) {
      setError(adminErrorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={`${noteId}-title`}
      className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-0 shadow-2xl backdrop:bg-[#070f22]/50"
    >
      <form onSubmit={submit} noValidate className="p-6">
        <h2 id={`${noteId}-title`} className="font-display text-[1.2rem] font-bold text-ink">
          {title}
        </h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{copy}</p>
        {noteLabel && (
          <div className="mt-4">
            <label htmlFor={noteId} className="text-[13.5px] font-semibold text-ink">
              {noteLabel}
            </label>
            <textarea
              id={noteId}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={4}
              aria-required={noteRequired}
              placeholder={notePlaceholder}
              className="field mt-1.5 min-h-28 py-2.5"
            />
          </div>
        )}
        {error && (
          <div className="mt-4">
            <Notice tone="error">{error}</Notice>
          </div>
        )}
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            {a.common.cancel}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={cn("btn-primary", danger && "bg-red-600 hover:bg-red-700")}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}

/** Filtres en pastilles (un seul choix). */
export function Chips<K extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: K;
  options: { key: K; label: string; count?: number }[];
  onChange: (key: K) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={cn(
            "flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-semibold whitespace-nowrap transition-colors",
            value === o.key ? "bg-[#070f22] text-white" : "text-ink-soft hover:bg-paper",
          )}
        >
          {o.label}
          {o.count != null && <span className={cn("tabular-nums", value === o.key ? "text-white/70" : "text-muted")}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Recherche validée à la saisie (envoyée après une courte pause). */
export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => onChange(draft.trim()), 350);
    return () => window.clearTimeout(id);
  }, [draft, onChange]);
  return (
    <label className="relative block">
      <span className="sr-only">{placeholder}</span>
      <IconSearch className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        type="search"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        placeholder={placeholder}
        className="field pl-10"
      />
    </label>
  );
}

export function KeyValues({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-8 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 border-b border-line py-2.5 text-[14px]">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 text-right font-medium break-words text-ink">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  const a = useT().admin;
  return (
    <Notice tone="error">
      {a.errors.load}{" "}
      <button type="button" onClick={onRetry} className="font-semibold underline">
        {a.common.retry}
      </button>
    </Notice>
  );
}

export function Pill({ tone, children }: { tone: "green" | "amber" | "red" | "gray" | "blue"; children: ReactNode }) {
  const style = {
    green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    red: "bg-red-50 text-red-700 ring-red-200",
    gray: "bg-paper text-ink-soft ring-line",
    blue: "bg-blue-soft text-blue-deep ring-blue/20",
  }[tone];
  return (
    <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ring-1", style)}>
      {children}
    </span>
  );
}
