"use client";

import Link from "next/link";
import { PageHead } from "@/components/account/AccountShell";
import { IconBuilding, IconCar } from "@/components/icons";
import { Notice } from "@/components/auth/AuthUi";
import { useLanguage } from "@/i18n/LanguageProvider";
import { canDecide, useOverview } from "@/lib/admin/data";
import { useAdmin } from "./AdminShell";
import { LoadError } from "./AdminUi";

export function AdminOverview() {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const o = a.overview;
  const { role } = useAdmin();
  const { data, error, reload } = useOverview();
  const nf = new Intl.NumberFormat(locale === "en" ? "en-CA" : `${locale}-CA`);

  if (error) return <LoadError onRetry={reload} />;

  const queues = [
    { key: "orgs", label: o.orgsPending, value: data?.orgs_pending, href: "/admin/entreprises", icon: IconBuilding },
    { key: "listings", label: o.listingsPending, value: data?.listings_pending, href: "/admin/annonces", icon: IconCar },
  ];
  const platform = [
    [o.orgsVerified, data?.orgs_verified],
    [o.orgsBlocked, data?.orgs_blocked],
    [o.listingsOnline, data?.listings_online],
    [o.usersTotal, data?.users_total],
    [o.usersNew, data?.users_new_7d],
    [o.usersSuspended, data?.users_suspended],
  ] as const;

  return (
    <>
      <PageHead title={o.title} subtitle={o.subtitle} />
      {!canDecide(role) && (
        <div className="mb-5">
          <Notice tone="info">{a.readOnly}</Notice>
        </div>
      )}

      <h2 className="mb-3 text-[13px] font-bold tracking-[0.12em] text-muted uppercase">{o.queues}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {queues.map((q) => (
          <div key={q.key} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-5">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-soft text-blue">
              <q.icon className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] text-muted">{q.label}</p>
              <p className="font-display text-[1.9rem] leading-tight font-bold text-ink tabular-nums">
                {q.value == null ? "…" : nf.format(q.value)}
              </p>
              {q.value === 0 && <p className="text-[12.5px] text-muted">{o.clear}</p>}
            </div>
            {!!q.value && (
              <Link href={q.href} className="btn-primary shrink-0">
                {o.open}
              </Link>
            )}
          </div>
        ))}
      </div>

      <h2 className="mt-8 mb-3 text-[13px] font-bold tracking-[0.12em] text-muted uppercase">{o.platform}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {platform.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-[13px] text-muted">{label}</p>
            <p className="mt-1 font-display text-[1.5rem] font-bold text-ink tabular-nums">
              {value == null ? "…" : nf.format(value)}
            </p>
          </div>
        ))}
      </div>
    </>
  );
}
