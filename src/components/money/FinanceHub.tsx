"use client";

import Link from "next/link";
import { IconArrow, IconCheck } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { FINANCE_TOOLS } from "./tools";

/** Centre « Transparence financière » : les six modules et leur statut réel. */
export function FinanceHub() {
  const h = useT().money.hub;
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6 lg:px-8">
      <p className="text-xs font-bold tracking-[0.14em] text-blue uppercase">{h.eyebrow}</p>
      <h1 className="title-page mt-2">{h.title}</h1>
      <p className="mt-3 font-display text-xl font-bold text-blue-navy sm:text-2xl">{h.slogan}</p>
      <p className="mt-2 max-w-2xl text-ink-soft">{h.description}</p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FINANCE_TOOLS.map(({ id, icon: Icon, href, live }) => {
          const tool = h.tools[id];
          const body = (
            <>
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-soft text-blue">
                  <Icon className="h-6 w-6" />
                </span>
                {!live && <span className="rounded-full bg-paper-deep px-2.5 py-1 text-[11px] font-bold text-ink-soft">{h.inDev}</span>}
              </div>
              <h2 className="mt-4 font-display text-[18px] font-bold text-blue-navy">{tool.title}</h2>
              <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-soft">{tool.text}</p>
              {live && (
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue group-hover:text-blue-deep">
                  {h.open}
                  <IconArrow className="h-4 w-4 transition-transform duration-250 group-hover:translate-x-1" />
                </span>
              )}
            </>
          );
          return (
            <li key={id} className="flex">
              {live ? (
                <Link
                  href={href}
                  className="group flex w-full flex-col rounded-2xl border border-line bg-white p-5 shadow-xs transition-shadow duration-200 hover:shadow-md sm:p-6"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex w-full flex-col rounded-2xl border border-line bg-white/70 p-5 sm:p-6">{body}</div>
              )}
            </li>
          );
        })}
      </ul>

      <ul className="mt-8 grid gap-4 rounded-2xl bg-blue-tint p-5 ring-1 ring-blue/10 sm:grid-cols-3 sm:p-6">
        {h.principles.map((p) => (
          <li key={p.title} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue text-white">
              <IconCheck className="h-3.5 w-3.5" />
            </span>
            <div>
              <p className="font-display text-[15px] font-bold text-blue-navy">{p.title}</p>
              <p className="mt-0.5 text-sm text-ink-soft">{p.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
