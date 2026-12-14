"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useT } from "@/i18n/LanguageProvider";

/** Options proposées (le tri s'applique à tous les résultats, pas à la page affichée) */
const SORTS = [
  "relevance",
  "price-asc",
  "price-desc",
  "mileage-asc",
  "mileage-desc",
  "year-desc",
  "year-asc",
  "distance",
  "newest",
  "oldest",
] as const;

export function SortSelect() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = useT();
  const labels = t.results.sort;
  const current = searchParams.get("sort") ?? "newest";
  const hasPostal = !!searchParams.get("postalCode");

  function onChange(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", value);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <label className="flex min-w-0 items-center gap-2 text-sm text-muted">
      <span className="whitespace-nowrap">{t.search.sortLabel}</span>
      <select
        value={(SORTS as readonly string[]).includes(current) ? current : "newest"}
        onChange={(event) => onChange(event.target.value)}
        className="field min-h-10 w-auto min-w-0 py-2 text-sm sm:min-w-[13rem]"
      >
        {SORTS.map((value) => (
          <option
            key={value}
            value={value}
            disabled={value === "distance" && !hasPostal}
          >
            {value === "distance" && !hasPostal ? t.results.distanceNeedsPostal : labels[value]}
          </option>
        ))}
      </select>
    </label>
  );
}
