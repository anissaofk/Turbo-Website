"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { IconCompare, IconTrash } from "@/components/icons";
import { getCarById } from "@/data";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useRemote } from "@/lib/account/useRemote";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { COMPARE_MAX, useCompare } from "@/lib/garage";
import { EmptyState, PageHead, Panel } from "./AccountShell";
import { CarThumb, carTitle } from "./bits";

type SavedComparison = { id: string; name: string; listing_ids: string[]; created_at: string };

export function ComparisonsDash() {
  const { t, locale } = useLanguage();
  const c = t.dash.comparisons;
  const auth = useAuth();
  const router = useRouter();
  const compare = useCompare();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const saved = useRemote<SavedComparison[]>(auth.user ? `cmp:${auth.user.id}` : null, async () => {
    const { data, error: err } = await getSupabase()!
      .from("saved_comparisons")
      .select("id, name, listing_ids, created_at")
      .order("created_at", { ascending: false });
    if (err) throw err;
    return data as SavedComparison[];
  });

  const current = compare.ids.map((id) => ({ id, car: getCarById(id) }));

  async function save(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.auth.errors.required);
      return;
    }
    setBusy(true);
    const { error: err } = await getSupabase()!
      .from("saved_comparisons")
      .insert({ name: trimmed.slice(0, 120), listing_ids: compare.ids });
    setBusy(false);
    if (err) {
      setError(t.auth.errors.generic);
      return;
    }
    setError(null);
    setName("");
    saved.reload();
  }

  async function remove(id: string) {
    await getSupabase()!.from("saved_comparisons").delete().eq("id", id);
    saved.reload();
  }

  function open(ids: string[]) {
    compare.set(ids.filter((id) => getCarById(id)));
    router.push("/comparer");
  }

  return (
    <>
      <PageHead title={c.title} subtitle={c.subtitle.replace("{max}", String(COMPARE_MAX))} />
      <div className="space-y-6">
        <Panel
          title={c.current}
          action={
            current.length > 0 ? (
              <button type="button" onClick={compare.clear} className="text-[13.5px] font-semibold text-muted hover:text-red-700">
                {t.results.compareBar.clear}
              </button>
            ) : undefined
          }
        >
          {current.length === 0 ? (
            <p className="text-[14.5px] leading-relaxed text-muted">{c.currentEmpty}</p>
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {current.map(({ id, car }) => (
                  <li key={id} className="min-w-0">
                    <CarThumb car={car} className="aspect-[4/3] w-full" />
                    <p className="mt-1.5 truncate text-[13px] font-semibold text-ink">{car ? carTitle(car) : c.removedListing}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 lg:flex-row lg:items-start">
                {compare.ids.length >= 2 ? (
                  <Link href="/comparer" className="btn-primary shrink-0">
                    <IconCompare className="h-4 w-4" />
                    {t.results.compareBar.compare}
                  </Link>
                ) : (
                  <p className="text-[14px] text-muted">{t.results.compareBar.needTwo}</p>
                )}
                {compare.ids.length >= 2 && (
                  <form onSubmit={save} className="flex min-w-0 flex-1 flex-wrap gap-2 lg:justify-end">
                    <label htmlFor="cmp-name" className="sr-only">
                      {c.name}
                    </label>
                    <input
                      id="cmp-name"
                      className="field h-11 min-h-0 min-w-0 flex-1 py-2 lg:max-w-xs"
                      placeholder={c.namePlaceholder}
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      aria-invalid={error ? true : undefined}
                    />
                    <button type="submit" className="btn-secondary h-11 min-h-0" aria-busy={busy || undefined} disabled={busy}>
                      <span>{c.save}</span>
                    </button>
                    {error && <p className="w-full text-[12.5px] font-medium text-red-600">{error}</p>}
                  </form>
                )}
              </div>
            </>
          )}
        </Panel>

        <div>
          <h2 className="mb-3 font-display text-[1.08rem] font-bold text-ink">{c.saved}</h2>
          {saved.loading ? (
            <p className="text-[14px] text-muted">{t.dash.loading}</p>
          ) : !saved.data?.length ? (
            <EmptyState icon={IconCompare} title={c.emptyTitle} copy={c.emptyCopy} />
          ) : (
            <ul className="space-y-3">
              {saved.data.map((cmp) => {
                const cars = cmp.listing_ids.map((id) => getCarById(id));
                const missing = cars.filter((car) => !car).length;
                return (
                  <li key={cmp.id} className="rounded-2xl border border-line bg-white p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-display text-[15.5px] font-bold text-ink">{cmp.name}</p>
                        <p className="text-[13px] text-muted">
                          {c.vehicles.replace("{n}", String(cmp.listing_ids.length))} ·{" "}
                          {t.results.saved.savedOn.replace("{date}", formatLocaleDate(cmp.created_at, locale))}
                        </p>
                        {missing > 0 && (
                          <p className="mt-1 text-[12.5px] font-medium text-red-600">
                            {c.missing.replace("{n}", String(missing))}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => open(cmp.listing_ids)}
                          disabled={cmp.listing_ids.length - missing < 1}
                          className="btn-primary h-10 min-h-0 px-4 text-[13.5px]"
                        >
                          {c.open}
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(cmp.id)}
                          aria-label={`${c.delete} — ${cmp.name}`}
                          className="btn-secondary h-10 min-h-0 px-3 text-[13.5px] hover:border-red-200 hover:text-red-700"
                        >
                          <IconTrash className="h-4 w-4" />
                          <span className="hidden sm:inline">{c.delete}</span>
                        </button>
                      </div>
                    </div>
                    <ul className="mt-3 flex gap-2">
                      {cars.map((car, i) => (
                        <li key={cmp.listing_ids[i]} title={car ? carTitle(car) : c.removedListing}>
                          <CarThumb car={car} className="h-12 w-16 opacity-100" />
                        </li>
                      ))}
                    </ul>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
