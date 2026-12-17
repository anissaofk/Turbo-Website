"use client";

import Link from "next/link";
import { IconBuilding, IconChart, IconCar, IconUsers } from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { AUTH_ENABLED } from "@/lib/auth/client";
import { useAuth } from "@/lib/auth/AuthProvider";

const ICONS = [IconCar, IconUsers, IconChart, IconBuilding];

/** Présentation d'Autiva Business et accès à l'inscription professionnelle. */
export function BusinessView() {
  const t = useT();
  const b = t.auth.business;
  const auth = useAuth();
  return (
    <div className="mx-auto max-w-[1100px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="animate-fade overflow-hidden rounded-3xl bg-blue-navy px-6 py-12 text-white sm:px-12 sm:py-16">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[13px] font-bold tracking-[0.12em] text-blue-200 uppercase">{b.eyebrow}</span>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[12px] font-semibold text-white ring-1 ring-white/20">
            {b.status}
          </span>
        </div>
        <h1 className="mt-4 max-w-2xl font-display text-[2rem] leading-tight font-bold tracking-tight sm:text-[2.5rem]">
          {b.title}
        </h1>
        <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-white/75">{b.copy}</p>
      </div>

      <h2 className="mt-12 font-display text-[1.25rem] font-bold text-ink">{b.planned}</h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {b.features.map((f, i) => {
          const Icon = ICONS[i] ?? IconBuilding;
          return (
            <div key={f.title} className="rounded-2xl border border-line bg-white p-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-soft text-blue">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-[1.05rem] font-bold text-ink">{f.title}</h3>
              <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">{f.copy}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-8 flex flex-col items-start gap-4 rounded-2xl border border-line bg-paper p-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl text-[14.5px] leading-relaxed text-ink-soft">{b.note}</p>
        {AUTH_ENABLED && (
          <Link href={auth.memberships.length ? "/pro" : "/inscription"} className="btn-primary shrink-0">
            {auth.memberships.length ? b.ctaSpace : b.ctaPro}
          </Link>
        )}
      </div>
    </div>
  );
}
