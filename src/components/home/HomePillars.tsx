"use client";

import Link from "next/link";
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

/** Piliers qui mènent à une page (même ordre que le dictionnaire) */
const LINKS: (string | undefined)[] = [undefined, undefined, undefined, "/transparence-financiere"];

/** Bandeau des quatre piliers d'Autiva (statut réel affiché). */
export function HomePillars() {
  const t = useT();
  const l = t.landing;
  return (
    <section
      aria-label={l.pillarsLabel}
      className="border-b border-line bg-white"
    >
      <ul className="mx-auto grid max-w-[1400px] gap-x-6 gap-y-5 px-4 py-6 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {l.pillars.map((pillar, i) => {
          const Icon = ICONS[i];
          const href = LINKS[i];
          const content = (
            <>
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
                {href && (
                  <span className="mt-1 inline-block text-sm font-semibold text-blue transition-colors duration-200 group-hover:text-blue-deep">
                    {t.money.hub.explore} →
                  </span>
                )}
              </div>
            </>
          );
          return (
            <li key={pillar.title}>
              {href ? (
                <Link href={href} className="group -m-2 flex items-start gap-3 rounded-xl p-2 transition-colors duration-200 hover:bg-blue-tint">
                  {content}
                </Link>
              ) : (
                <div className="flex items-start gap-3">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
