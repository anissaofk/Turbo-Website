"use client";

import { useState } from "react";
import { IconChart } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import type { Locale } from "@/i18n/dictionaries";
import { listingTitle } from "@/lib/account/listings";
import { useStats, type StatListing, type Stats } from "@/lib/pro/data";
import { cn } from "@/lib/utils";
import { PageHead, Panel } from "@/components/account/AccountShell";
import { canSee, Locked, usePro } from "./ProShell";

type Fmt = ReturnType<typeof numberFormat>;
type Metric = "views" | "favorites" | "inquiries";

export function numberFormat(locale: Locale) {
  const tag = locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA";
  return {
    tag,
    int: new Intl.NumberFormat(tag),
    pct: new Intl.NumberFormat(tag, { style: "percent", maximumFractionDigits: 1 }),
    dec: new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }),
    day: new Intl.DateTimeFormat(tag, { day: "numeric", month: "short" }),
    longDay: new Intl.DateTimeFormat(tag, { weekday: "long", day: "numeric", month: "long" }),
  };
}

/** Indicateurs clés : chiffres réels de la base, jamais estimés. */
export function KpiGrid({ stats, loading, fmt }: { stats: Stats | null; loading: boolean; fmt: Fmt }) {
  const k = useLanguage().t.pro.stats.kpi;
  const v = (n: number | undefined) => (loading || n === undefined ? "–" : fmt.int.format(Number(n)));
  const views = Number(stats?.totals.views ?? 0);
  const conversion = stats && views > 0 ? fmt.pct.format(Number(stats.leads.total) / views) : null;
  const tiles = [
    { label: k.online, value: v(stats?.online) },
    { label: k.sold, value: v(stats?.sold) },
    { label: k.views, value: v(stats?.totals.views) },
    { label: k.favorites, value: v(stats?.totals.favorites) },
    { label: k.leads, value: v(stats?.leads.total) },
    { label: k.availability, value: v(stats?.leads.availability) },
    { label: k.testDrives, value: v(stats?.leads.test_drive) },
    { label: k.conversion, value: loading ? "–" : (conversion ?? "—"), hint: !loading && !conversion ? k.conversionEmpty : k.conversionHint },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-2xl border border-line bg-white p-4 sm:p-5">
          <p className="text-[13px] font-medium text-muted">{tile.label}</p>
          <p className="mt-2 font-display text-[1.6rem] leading-none font-semibold text-ink tabular-nums">{tile.value}</p>
          {tile.hint && <p className="mt-1.5 text-[12px] leading-snug text-muted">{tile.hint}</p>}
        </div>
      ))}
    </div>
  );
}

/**
 * Colonnes par jour (une seule mesure à la fois, pas de légende) :
 * colonnes ≤ 24 px, extrémité arrondie de 4 px, 2 px d'écart, grille
 * discrète, infobulle au survol et vue en tableau.
 */
export function PerformanceChart({ series, metric, fmt }: { series: Stats["series"] | null; metric: Metric; fmt: Fmt }) {
  const s = useLanguage().t.pro.stats;
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);

  if (!series) return <div className="h-[220px] animate-pulse rounded-xl bg-paper" />;
  const values = series.map((d) => Number(d[metric]));
  const total = values.reduce((a, b) => a + b, 0);
  if (total === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed border-line px-6 py-10 text-center">
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-soft text-blue">
          <IconChart className="h-5 w-5" />
        </span>
        <p className="mt-3 font-semibold text-ink">{s.emptyTitle}</p>
        <p className="mt-1 max-w-md text-[14px] leading-relaxed text-muted">{s.emptyCopy}</p>
      </div>
    );
  }

  const max = niceMax(Math.max(...values));
  const ticks = [max, max / 2, 0];
  const date = (d: string) => new Date(`${d}T12:00:00`);
  const label = s.metrics[metric];

  return (
    <div>
      <div className="flex gap-3">
        {/* Axe vertical : valeurs rondes */}
        <div className="flex h-[200px] flex-col justify-between pb-0 text-right text-[11.5px] text-muted tabular-nums">
          {ticks.map((tick) => (
            <span key={tick} className="-translate-y-1/2 leading-none first:translate-y-0 last:translate-y-0">
              {fmt.int.format(tick)}
            </span>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <div
            role="img"
            aria-label={s.chartLabel.replace("{metric}", label).replace("{total}", fmt.int.format(total))}
            className="relative flex h-[200px] items-end gap-[2px] border-b border-line"
            onPointerLeave={() => setHover(null)}
          >
            {[0.5, 1].map((r) => (
              <span key={r} aria-hidden className="absolute inset-x-0 border-t border-line/70" style={{ bottom: `${r * 100}%` }} />
            ))}
            {values.map((value, i) => (
              <div
                key={series[i].day}
                className="relative flex h-full flex-1 items-end justify-center"
                onPointerEnter={() => setHover(i)}
              >
                <span
                  className={cn("w-full max-w-[24px] rounded-t-[4px] transition-colors", hover === i ? "bg-blue-deep" : "bg-blue")}
                  style={{ height: value ? `${Math.max((value / max) * 100, 1.5)}%` : 0 }}
                />
              </div>
            ))}
            {hover !== null && (
              <div
                className="pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] whitespace-nowrap shadow-[0_12px_32px_-16px_rgba(10,31,68,0.35)]"
                style={{ left: `${((hover + 0.5) / values.length) * 100}%` }}
              >
                <p className="font-semibold text-ink tabular-nums">{fmt.int.format(values[hover])}</p>
                <p className="text-muted">
                  {label} · {fmt.day.format(date(series[hover].day))}
                </p>
              </div>
            )}
          </div>
          <div className="mt-2 flex justify-between text-[11.5px] text-muted">
            <span>{fmt.day.format(date(series[0].day))}</span>
            {series.length > 2 && <span>{fmt.day.format(date(series[Math.floor(series.length / 2)].day))}</span>}
            <span>{fmt.day.format(date(series[series.length - 1].day))}</span>
          </div>
        </div>
      </div>
      <button type="button" onClick={() => setTable((v) => !v)} aria-expanded={table} className="mt-3 text-[13px] font-semibold text-blue hover:text-blue-deep">
        {table ? s.hideTable : s.showTable}
      </button>
      {table && (
        <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-line">
          <table className="w-full text-[13.5px]">
            <thead className="sticky top-0 bg-paper text-left text-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">{s.day}</th>
                <th className="px-3 py-2 text-right font-semibold">{s.metrics.views}</th>
                <th className="px-3 py-2 text-right font-semibold">{s.metrics.favorites}</th>
                <th className="px-3 py-2 text-right font-semibold">{s.metrics.inquiries}</th>
              </tr>
            </thead>
            <tbody>
              {series.map((d) => (
                <tr key={d.day} className="border-t border-line">
                  <td className="px-3 py-1.5 text-ink-soft">{fmt.longDay.format(date(d.day))}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fmt.int.format(Number(d.views))}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fmt.int.format(Number(d.favorites))}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{fmt.int.format(Number(d.inquiries))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function niceMax(value: number) {
  if (value <= 4) return 4;
  const pow = 10 ** Math.floor(Math.log10(value));
  for (const step of [1, 2, 2.5, 5, 10]) {
    const candidate = step * pow;
    if (candidate >= value && (candidate / 2) % 1 === 0) return candidate;
  }
  return 10 * pow;
}

const PERIODS = [7, 30, 90] as const;

export function StatsView() {
  const { t, locale } = useLanguage();
  const s = t.pro.stats;
  const { org, role, verified } = usePro();
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const [metric, setMetric] = useState<Metric>("views");
  const allowed = verified && canSee("stats", role);
  const stats = useStats(org.id, days, allowed);
  const fmt = numberFormat(locale);

  if (!verified) return (<><PageHead title={s.title} subtitle={s.subtitle} /><Locked title={t.pro.locked.title} copy={t.pro.locked.copy} /></>);
  if (!allowed) return (<><PageHead title={s.title} /><Locked title={t.pro.locked.roleTitle} copy={t.pro.locked.roleCopy} /></>);

  return (
    <>
      <PageHead title={s.title} subtitle={s.subtitle} />
      {/* Filtres : une seule rangée, au-dessus des graphiques */}
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Segmented
          label={s.period}
          value={String(days)}
          options={PERIODS.map((d) => [String(d), s.periods[String(d) as "7" | "30" | "90"]])}
          onChange={(v) => setDays(Number(v) as (typeof PERIODS)[number])}
        />
      </div>
      <div className="space-y-6">
        <Panel className="!p-0 overflow-hidden">
          <p className="border-b border-line bg-blue-soft/50 px-5 py-3 text-[13.5px] leading-relaxed text-ink-soft sm:px-6">{s.sourceNote}</p>
          <div className="p-5 sm:p-6">
            <KpiGrid stats={stats.data} loading={stats.loading} fmt={fmt} />
          </div>
        </Panel>
        <Panel
          title={s.evolution}
          action={
            <Segmented
              label={s.metric}
              value={metric}
              options={(["views", "favorites", "inquiries"] as const).map((m) => [m, s.metrics[m]])}
              onChange={(v) => setMetric(v as Metric)}
            />
          }
        >
          <PerformanceChart series={stats.data?.series ?? null} metric={metric} fmt={fmt} />
        </Panel>
        <div className="grid gap-6 lg:grid-cols-2">
          <TopList title={s.topViewed} items={stats.data?.topViewed} metric="views" fmt={fmt} />
          <TopList title={s.topSaved} items={stats.data?.topSaved} metric="favorites" fmt={fmt} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <MiniStat label={s.impressions} value={stats.data ? fmt.int.format(Number(stats.data.totals.impressions)) : "–"} />
          <MiniStat label={s.clicks} value={stats.data ? fmt.int.format(Number(stats.data.totals.clicks)) : "–"} />
          <MiniStat
            label={s.avgDays}
            value={stats.data?.avgDaysOnline != null ? s.daysValue.replace("{n}", fmt.dec.format(Number(stats.data.avgDaysOnline))) : "—"}
            hint={stats.data && stats.data.avgDaysOnline == null ? s.noData : undefined}
          />
        </div>
        <LinkStats stats={stats.data} fmt={fmt} />
      </div>
    </>
  );
}

/** Clics vers le site de l'entreprise, ses annonces d'origine et son téléphone. */
function LinkStats({ stats, fmt }: { stats: Stats | null; fmt: Fmt }) {
  const s = useLanguage().t.pro.stats;
  const n = (v: number | undefined) => (stats ? fmt.int.format(Number(v ?? 0)) : "–");
  const views = Number(stats?.totals.views ?? 0);
  const out = Number(stats?.totals.site_clicks ?? 0) + Number(stats?.totals.source_clicks ?? 0);
  const rate = stats && views > 0 ? fmt.pct.format(out / views) : null;
  return (
    <Panel title={s.linksTitle}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MiniStat label={s.siteClicks} value={n(stats?.totals.site_clicks)} />
        <MiniStat label={s.sourceClicks} value={n(stats?.totals.source_clicks)} />
        <MiniStat label={s.phoneClicks} value={n(stats?.totals.phone_clicks)} />
        <MiniStat label={s.linkRate} value={stats ? (rate ?? "—") : "–"} hint={stats && !rate ? s.noData : s.linkRateHint} />
      </div>
      <p className="mt-4 text-[12.5px] text-muted">{s.linksPrivacy}</p>
    </Panel>
  );
}

function MiniStat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-2 font-display text-[1.35rem] leading-none font-semibold text-ink tabular-nums">{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

function TopList({ title, items, metric, fmt }: { title: string; items: StatListing[] | undefined; metric: "views" | "favorites"; fmt: Fmt }) {
  const t = useLanguage().t;
  return (
    <Panel title={title}>
      {!items ? (
        <p className="text-[14px] text-muted">{t.dash.loading}</p>
      ) : items.length === 0 ? (
        <p className="text-[14px] leading-relaxed text-muted">{t.pro.stats.noData}</p>
      ) : (
        <ol className="divide-y divide-line">
          {items.map((l, i) => (
            <li key={l.id} className="flex items-center gap-3 py-2.5 text-[14px]">
              <span className="w-5 text-muted tabular-nums">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate text-ink">{listingTitle(l, t.dash.listings.untitled)}</span>
              {l.stock_number && <span className="text-[12.5px] text-muted">#{l.stock_number}</span>}
              <span className="font-semibold text-ink tabular-nums">{fmt.int.format(Number(l[metric]))}</span>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

export function Segmented({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (v: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl border border-line bg-white p-1">
      {options.map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "min-h-9 rounded-lg px-3 text-[13.5px] font-semibold transition-colors",
            value === v ? "bg-blue-navy text-white" : "text-ink-soft hover:text-ink",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
