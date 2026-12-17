"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useT } from "@/i18n/LanguageProvider";
import { MakeModelVersionFields, type Values } from "../filterFields";
import { Chevron, inputClass } from "./RefineControls";
import { cn } from "@/lib/utils";

/**
 * Marque, modèle, version : l'ancienne petite fenêtre, ouverte au clic.
 * Les choix ne s'appliquent qu'avec « Afficher les résultats ».
 */
export function MakeModelDialog({
  values,
  onApply,
}: {
  values: Values;
  onApply: (values: Values) => void;
}) {
  const t = useT();
  const p = t.search.panel;
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(values);
  const summary = [values.make, values.model, values.version].filter(Boolean).join(" ");

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setDraft(values);
          setOpen(true);
        }}
        className={cn(inputClass, "flex items-center justify-between gap-2 text-left", summary ? "font-medium text-ink" : "text-slate-500")}
      >
        <span className="min-w-0 truncate">{summary || p.any}</span>
        <Chevron open={false} />
      </button>
      <Modal
        open={open}
        onClose={close}
        title={p.makeModelVersion}
        closeLabel={p.close}
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                onApply(draft);
                close();
              }}
              className="btn-primary flex-1 text-sm"
            >
              {p.showResults}
            </button>
            <button
              type="button"
              onClick={() => setDraft({ make: "", model: "", version: "" })}
              className="btn-secondary flex-1 px-3 text-sm"
            >
              {p.clear}
            </button>
          </>
        }
      >
        <div className="p-5">
          <MakeModelVersionFields values={draft} set={(name, value) => setDraft((d) => ({ ...d, [name]: value }))} />
        </div>
      </Modal>
    </>
  );
}

/**
 * Fenêtre modale. Reste dans le DOM (masquée) quand elle est fermée,
 * pour que ses champs soient soumis avec le formulaire parent.
 */
function Modal({
  open,
  onClose,
  title,
  closeLabel,
  footer,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <div
      className={
        open
          ? "fixed inset-0 z-[90] flex items-end justify-center sm:items-center sm:p-6"
          : "hidden"
      }
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={closeLabel}
        onClick={onClose}
        className="absolute inset-0 bg-blue-navy/40 backdrop-blur-sm"
      />
      <div className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white shadow-lg sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <p className="font-display text-lg font-semibold text-blue-navy">
            {title}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="rounded-full p-1.5 text-muted transition hover:bg-paper-deep hover:text-ink"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden
              className="h-5 w-5 fill-none stroke-current stroke-2"
            >
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {children}
        <div className="flex gap-2 border-t border-line px-5 py-4">
          {footer}
        </div>
      </div>
    </div>
  );
}
