"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, PageHead } from "@/components/account/AccountShell";
import { IconList } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import { AUDIT_FILTERS, useAudit, type AuditFilter, type AuditRow } from "@/lib/admin/data";
import type { OrgVerification } from "@/lib/auth/AuthProvider";
import type { ListingStatus } from "@/lib/account/listings";
import { Chips, LoadError } from "./AdminUi";

export function AdminAudit() {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const j = a.audit;
  const [filter, setFilter] = useState<AuditFilter>("all");
  const [pages, setPages] = useState(1);
  const { data, error, reload } = useAudit(filter, pages);
  const total = data?.[0]?.total ?? 0;
  const dt = new Intl.DateTimeFormat(locale === "en" ? "en-CA" : `${locale}-CA`, { dateStyle: "medium", timeStyle: "short" });

  function details(row: AuditRow) {
    const d = row.details ?? {};
    const parts: string[] = [];
    const status = (v: unknown) =>
      row.action.startsWith("organization.")
        ? t.pro.verification.status[v as OrgVerification] ?? String(v)
        : row.action.startsWith("listing.")
          ? t.dash.listings.status[v as ListingStatus] ?? String(v)
          : a.roles[v as keyof typeof a.roles] ?? String(v);
    if (typeof d.decision === "string") parts.push(j.decisions[d.decision as keyof typeof j.decisions] ?? d.decision);
    if (d.from != null && d.to != null) parts.push(`${status(d.from)} → ${status(d.to)}`);
    else if (d.from != null && row.action === "admin.revoked") parts.push(status(d.from));
    if (typeof d.note === "string") parts.push(`« ${d.note} »`);
    return parts.join(" · ");
  }

  function target(row: AuditRow) {
    const section =
      row.target_table === "organizations"
        ? a.nav.organizations
        : row.target_table === "listings"
          ? a.nav.listings
          : row.target_table === "profiles" || row.target_table === "platform_admins"
            ? a.nav.users
            : row.target_table ?? "—";
    const label = row.target_label ? `${section} : ${row.target_label}` : section;
    if (row.target_table === "organizations" && row.target_id && row.target_label) {
      return (
        <Link href={`/admin/entreprises/fiche?id=${row.target_id}`} className="text-blue hover:underline">
          {label}
        </Link>
      );
    }
    return label;
  }

  return (
    <>
      <PageHead title={j.title} subtitle={j.subtitle} />
      <div className="rounded-2xl border border-line bg-white">
        <div className="border-b border-line p-4">
          <Chips
            label={j.cols.action}
            value={filter}
            onChange={(f) => {
              setFilter(f);
              setPages(1);
            }}
            options={AUDIT_FILTERS.map((f) => ({ key: f, label: j.filters[f] }))}
          />
        </div>
        {error ? (
          <div className="p-4">
            <LoadError onRetry={reload} />
          </div>
        ) : !data ? (
          <p className="p-6 text-[14px] text-muted">{a.common.loading}</p>
        ) : data.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={IconList} title={j.empty} />
          </div>
        ) : (
          <>
            <ol className="divide-y divide-line">
              {data.map((row) => (
                <li key={row.id} className="grid gap-1 px-4 py-3 text-[13.5px] sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
                  <time dateTime={row.created_at} className="text-muted tabular-nums">
                    {dt.format(new Date(row.created_at))}
                  </time>
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {j.actions[row.action as keyof typeof j.actions] ?? row.action}
                      <span className="font-normal text-muted"> · {target(row)}</span>
                    </p>
                    <p className="text-muted">
                      {j.cols.actor} : {row.actor_email ?? a.common.system}
                    </p>
                    {details(row) && <p className="break-words text-ink-soft">{details(row)}</p>}
                  </div>
                </li>
              ))}
            </ol>
            {data.length < total && (
              <div className="border-t border-line p-4 text-center">
                <button type="button" className="btn-secondary" onClick={() => setPages((p) => p + 1)}>
                  {a.common.more}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
