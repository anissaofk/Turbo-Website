"use client";

import Link from "next/link";
import { IconBell, IconChat, IconHeart, IconPlus, IconSearch, IconTag } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import { useAlerts } from "@/lib/account/alerts";
import { useMyListings } from "@/lib/account/listings";
import { displayName, useAuth } from "@/lib/auth/AuthProvider";
import { useFavorites } from "@/lib/garage";
import { useSavedSearches } from "@/lib/savedSearches";
import { Panel } from "./AccountShell";
import { AlertItem } from "./AlertsView";
import { SoonBadge } from "./bits";

export function OverviewView() {
  const { t, locale } = useLanguage();
  const d = t.dash.overview;
  const auth = useAuth();
  const favorites = useFavorites();
  const searches = useSavedSearches();
  const listings = useMyListings();
  const { alerts, loading } = useAlerts(t);
  const fmt = new Intl.NumberFormat(locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA");
  const active = listings.data?.filter((l) => l.status === "online").length;

  const stats = [
    { href: "/compte/favoris", label: d.favorites, value: favorites.ids.length, icon: IconHeart },
    { href: "/compte/recherches", label: d.searches, value: searches.list.length, icon: IconSearch },
    { href: "/compte/annonces", label: d.activeListings, value: active, icon: IconTag },
    { href: "/compte/alertes", label: d.alerts, value: loading ? undefined : alerts.length, icon: IconBell },
  ];

  return (
    <div className="animate-fade space-y-6">
      <div>
        <h1 className="font-display text-[1.6rem] leading-tight font-bold tracking-tight text-ink sm:text-[1.85rem]">
          {t.auth.account.welcome.replace("{name}", displayName(auth))}
        </h1>
        <p className="mt-1 text-[15px] text-muted">{d.subtitle}</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
        {stats.map((s) => (
          <Link
            key={s.href}
            href={s.href}
            className="group rounded-2xl border border-line bg-white p-4 transition-[border-color,box-shadow] duration-200 hover:border-blue/40 hover:shadow-[0_12px_32px_-20px_rgba(0,102,255,0.45)] sm:p-5"
          >
            <s.icon className="h-5 w-5 text-blue" />
            <p className="mt-3 font-display text-[1.6rem] leading-none font-bold text-ink tabular-nums">
              {s.value === undefined ? "–" : fmt.format(s.value)}
            </p>
            <p className="mt-1.5 text-[13.5px] text-muted">{s.label}</p>
          </Link>
        ))}
        <div className="col-span-2 rounded-2xl border border-dashed border-line bg-paper p-4 sm:p-5 xl:col-span-1">
          <div className="flex items-start justify-between gap-2">
            <IconChat className="h-5 w-5 text-muted" />
            <SoonBadge label={t.auth.menu.soon} />
          </div>
          <p className="mt-3 font-display text-[1.6rem] leading-none font-bold text-muted">–</p>
          <p className="mt-1.5 text-[13.5px] text-muted">{d.messages}</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <Panel
          title={d.recentAlerts}
          action={
            <Link href="/compte/alertes" className="text-[14px] font-semibold text-blue hover:text-blue-deep">
              {d.seeAll}
            </Link>
          }
        >
          {loading ? (
            <p className="text-[14px] text-muted">{t.dash.loading}</p>
          ) : alerts.length === 0 ? (
            <p className="text-[14.5px] leading-relaxed text-muted">{d.noAlerts}</p>
          ) : (
            <ul className="divide-y divide-line">
              {alerts.slice(0, 4).map((a) => (
                <AlertItem key={a.id} alert={a} />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title={d.quickActions}>
          <div className="grid gap-2">
            <Link href="/compte/annonces/editer" className="btn-primary w-full">
              <IconPlus className="h-4 w-4" strokeWidth={2.4} />
              {d.publish}
            </Link>
            <Link href="/search?category=buy" className="btn-secondary w-full">
              <IconSearch className="h-4 w-4" />
              {d.browse}
            </Link>
          </div>
        </Panel>
      </div>
    </div>
  );
}
