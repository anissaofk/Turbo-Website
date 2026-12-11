"use client";

import Link from "next/link";
import type { ComponentType, SVGProps } from "react";
import {
  IconCalendar,
  IconCar,
  IconSwap,
  IconTag,
  IconUsers,
  IconWrench,
} from "@/components/icons";
import { categories } from "@/data/categories";
import { useT } from "@/i18n/LanguageProvider";
import type { SiteCaseId } from "@/types";

const ICONS: Record<SiteCaseId, ComponentType<SVGProps<SVGSVGElement>>> = {
  buy: IconCar,
  vendre: IconTag,
  location: IconCalendar,
  "lease-takeover": IconSwap,
  "location-particulier": IconUsers,
  inspection: IconWrench,
};

/** Accès rapides aux six services, en verre discret sur le hero. */
export function HomeServices() {
  const t = useT();
  return (
    <nav
      aria-label={t.landing.servicesLabel}
      className="mx-auto max-w-5xl px-4 sm:px-6"
    >
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {categories.map((cat) => {
          const Icon = ICONS[cat.id as SiteCaseId] ?? IconCar;
          return (
            <li key={cat.id}>
              <Link
                href={cat.href}
                className="group flex h-full min-h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/[0.08] px-3 py-3 text-center backdrop-blur-md transition-[transform,background-color,border-color] duration-250 hover:-translate-y-0.5 hover:border-white/45 hover:bg-white/[0.16]"
              >
                <Icon className="h-5 w-5 text-white/90 transition-transform duration-250 group-hover:scale-110" />
                <span className="text-[13px] leading-tight font-semibold text-white">
                  {t.categories[cat.id as SiteCaseId]}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
