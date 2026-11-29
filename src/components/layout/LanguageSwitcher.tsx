"use client";

import { useState } from "react";
import { LOCALES } from "@/i18n/dictionaries";
import { useLanguage } from "@/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t.nav.language}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="btn-secondary h-10 min-h-0 gap-1.5 px-3 text-xs font-bold tracking-wide text-blue-navy"
      >
        {LOCALES.find((l) => l.code === locale)?.short ?? "FR"}
        <svg
          viewBox="0 0 24 24"
          className={cn(
            "h-3.5 w-3.5 text-muted transition-transform duration-200",
            open && "rotate-180",
          )}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 cursor-default"
            aria-label="Close"
            onClick={() => setOpen(false)}
          />
          <div className="animate-fade absolute right-0 z-50 mt-2 min-w-[10.5rem] overflow-hidden rounded-2xl border border-line bg-white p-1 shadow-soft-lg">
            {LOCALES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => {
                  setLocale(item.code);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors hover:bg-blue-tint",
                  locale === item.code
                    ? "bg-blue-soft font-semibold text-blue-deep"
                    : "text-ink-soft",
                )}
              >
                <span>{item.label}</span>
                <span className="text-xs font-bold text-muted">{item.short}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
