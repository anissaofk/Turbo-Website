"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IconArrow, IconRobot } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import {
  describeIntent,
  intentToQuery,
  parseSmartIntent,
} from "@/lib/smartSearch";
import { cn } from "@/lib/utils";

export function SmartSearchForm({
  large = false,
  className,
}: {
  large?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const t = useT();
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const preview = value.trim() ? describeIntent(parseSmartIntent(value)) : [];

  function submit(event: FormEvent) {
    event.preventDefault();
    const intent = parseSmartIntent(value);
    const params = new URLSearchParams(intentToQuery(intent));
    startTransition(() => router.push(`/search?${params.toString()}`));
  }

  return (
    <div className={className}>
      <form onSubmit={submit}>
        <div
          className={cn(
            "flex items-center gap-3 rounded-full border border-line bg-white shadow-soft transition-shadow focus-within:border-blue focus-within:shadow-[0_0_0_4px_var(--glow)]",
            large ? "px-4 py-2.5 sm:px-5" : "px-3 py-2",
          )}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-soft text-blue">
            <IconRobot className="h-5 w-5" />
          </span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t.search.placeholder}
            className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted focus-visible:outline-none sm:text-base"
          />
          <button
            type="submit"
            aria-label={t.search.search}
            aria-busy={pending}
            className="btn-icon is-primary h-11 w-11"
          >
            <IconArrow className="h-5 w-5" />
          </button>
        </div>
      </form>

      {preview.length > 0 && (
        <div className="animate-fade mt-3 flex flex-wrap gap-2">
          {preview.map((chip) => (
            <span
              key={chip}
              className="rounded-full bg-white px-3 py-1 text-xs font-medium text-blue-deep shadow-soft-sm ring-1 ring-blue/10"
            >
              {chip}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
