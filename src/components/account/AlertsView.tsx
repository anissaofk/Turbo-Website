"use client";

import Link from "next/link";
import { IconBell } from "@/components/icons";
import { formatters } from "@/components/search/activeFilters";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAlerts, type Alert } from "@/lib/account/alerts";
import { useAuth } from "@/lib/auth/AuthProvider";
import { EmptyState, PageHead, Panel } from "./AccountShell";
import { CarThumb, carTitle, SoonBadge } from "./bits";

export function AlertItem({ alert }: { alert: Alert }) {
  const { t, locale } = useLanguage();
  const a = t.dash.alerts;
  const fmt = formatters(locale);
  if (alert.kind === "newListings") {
    return (
      <li className="flex items-center gap-3 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[13px] font-bold text-emerald-700">
          +{fmt.number.format(alert.count)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-semibold text-ink">{alert.title}</p>
          <p className="text-[13px] text-muted">
            {alert.count === 1 ? t.results.saved.newOne : t.results.saved.newOther.replace("{n}", fmt.number.format(alert.count))}
          </p>
        </div>
        <Link href={alert.href} className="shrink-0 text-[13.5px] font-semibold text-blue hover:text-blue-deep">
          {a.see}
        </Link>
      </li>
    );
  }
  if (alert.kind === "priceDrop") {
    return (
      <li className="flex items-center gap-3 py-3">
        <CarThumb car={alert.car} className="h-10 w-14" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-semibold text-ink">{carTitle(alert.car)}</p>
          <p className="text-[13px] text-emerald-700">
            {a.priceDrop
              .replace("{from}", fmt.money.format(alert.from))
              .replace("{to}", fmt.money.format(alert.to))}
          </p>
        </div>
        <Link href={`/cars/${alert.car.id}`} className="shrink-0 text-[13.5px] font-semibold text-blue hover:text-blue-deep">
          {a.see}
        </Link>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-3 py-3">
      <CarThumb className="h-10 w-14" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-semibold text-ink">{alert.title}</p>
        <p className="text-[13px] text-red-600">{a.unavailable}</p>
      </div>
      <Link href="/compte/favoris" className="shrink-0 text-[13.5px] font-semibold text-blue hover:text-blue-deep">
        {a.manage}
      </Link>
    </li>
  );
}

export function AlertsView() {
  const { t } = useLanguage();
  const a = t.dash.alerts;
  const auth = useAuth();
  const { alerts, loading } = useAlerts(t);
  const prefs = auth.profile?.notification_prefs;

  const groups: { kind: Alert["kind"]; title: string; enabled: boolean; hint: string }[] = [
    { kind: "newListings", title: a.newListings, enabled: Boolean(prefs?.newListings), hint: a.newListingsHint },
    { kind: "priceDrop", title: a.priceDrops, enabled: Boolean(prefs?.priceDrops), hint: a.priceDropsHint },
    { kind: "unavailable", title: a.unavailableTitle, enabled: Boolean(prefs?.unavailable), hint: a.unavailableHint },
  ];

  return (
    <>
      <PageHead
        title={a.title}
        subtitle={a.subtitle}
        action={
          <Link href="/compte/parametres#notifications" className="btn-secondary">
            {a.preferences}
          </Link>
        }
      />
      {!loading && alerts.length === 0 && (
        <div className="mb-6">
          <EmptyState icon={IconBell} title={a.emptyTitle} copy={a.emptyCopy} />
        </div>
      )}
      <div className="space-y-4">
        {groups.map((g) => {
          const items = alerts.filter((x) => x.kind === g.kind);
          return (
            <Panel key={g.kind} title={g.title}>
              {!g.enabled ? (
                <p className="text-[14px] text-muted">{a.disabled}</p>
              ) : items.length === 0 ? (
                <p className="text-[14px] text-muted">{loading ? t.dash.loading : g.hint}</p>
              ) : (
                <ul className="-my-3 divide-y divide-line">
                  {items.map((x) => (
                    <AlertItem key={x.id} alert={x} />
                  ))}
                </ul>
              )}
            </Panel>
          );
        })}
        <Panel title={a.messages} action={<SoonBadge label={t.auth.menu.soon} />}>
          <p className="text-[14px] text-muted">{a.messagesHint}</p>
        </Panel>
      </div>
    </>
  );
}
