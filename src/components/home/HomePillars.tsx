"use client";

import type { ComponentType, SVGProps } from "react";
import {
  IconCompare,
  IconSparkle,
  IconTrend,
  IconWallet,
} from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";

const ICONS: ComponentType<SVGProps<SVGSVGElement>>[] = [
  IconSparkle,
  IconCompare,
  IconTrend,
  IconWallet,
];

/** Bandeau des quatre piliers d'Autiva (statut réel affiché). */
export function HomePillars() {
  const l = useT().landing;
  return (
    <section
      aria-label={l.pillarsLabel}
      className="border-b border-line bg-white"
    >
      <ul className="mx-auto grid max-w-[1400px] gap-x-6 gap-y-5 px-4 py-6 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {l.pillars.map((pillar, i) => {
          const Icon = ICONS[i];
          return (
            <li key={pillar.title} className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-soft text-blue">
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 font-display text-[15px] font-bold text-blue-navy">
                  {pillar.title}
                  {pillar.status === "soon" && (
                    <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[10px] font-bold tracking-wide text-ink-soft uppercase">
                      {l.soon}
                    </span>
                  )}
                </p>
                <p className="mt-0.5 text-sm text-ink-soft">{pillar.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
