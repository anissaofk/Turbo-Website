"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { EmptyState, PageHead, Panel } from "@/components/account/AccountShell";
import { IconBuilding, IconCheck, IconChevron } from "@/components/icons";
import { Notice } from "@/components/auth/AuthUi";
import { VerificationBadge } from "@/components/pro/ProShell";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  adminRpc,
  canDecide,
  orgDecisions,
  useAdminOrg,
  useAdminOrgs,
  type OrgDecision,
} from "@/lib/admin/data";
import type { OrgVerification } from "@/lib/auth/AuthProvider";
import type { ListingStatus } from "@/lib/account/listings";
import { cn } from "@/lib/utils";
import { useAdmin } from "./AdminShell";
import { Chips, DecisionDialog, KeyValues, LoadError, Pill, SearchBox } from "./AdminUi";

type Kind = keyof ReturnType<typeof useLanguage>["t"]["auth"]["proSignup"]["kinds"];

export function AdminOrganizations() {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const o = a.orgs;
  const [status, setStatus] = useState<OrgVerification | "all">("pending");
  const [search, setSearch] = useState("");
  const { data, error, reload } = useAdminOrgs(status === "all" ? null : status, search);
  const statuses: (OrgVerification | "all")[] = ["pending", "verified", "rejected", "suspended", "all"];

  return (
    <>
      <PageHead title={o.title} subtitle={o.subtitle} />
      <div className="rounded-2xl border border-line bg-white">
        <div className="space-y-3 border-b border-line p-4">
          <SearchBox value={search} onChange={setSearch} placeholder={o.search} />
          <Chips
            label={o.cols.status}
            value={status}
            onChange={setStatus}
            options={statuses.map((s) => ({ key: s, label: s === "all" ? o.all : t.pro.verification.status[s] }))}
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
            <EmptyState icon={IconBuilding} title={o.empty} />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((org) => (
              <li key={org.id}>
                <Link
                  href={`/admin/entreprises/fiche?id=${org.id}`}
                  className="flex flex-col gap-2 px-4 py-4 transition-colors hover:bg-paper sm:flex-row sm:items-center sm:gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink">{org.commercial_name}</span>
                      <VerificationBadge status={org.verification} />
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {[
                        t.auth.proSignup.kinds[org.kind as Kind] ?? org.kind,
                        org.legal_name,
                        org.neq ? `${o.cols.neq} ${org.neq}` : null,
                        org.city,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {[org.owner_name, org.owner_email].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-4 text-[13px] text-muted">
                    <span>{o.members.replace("{n}", String(org.members))}</span>
                    <span>{o.listings.replace("{n}", String(org.listings))}</span>
                    <span className="tabular-nums">{formatLocaleDate(org.created_at, locale)}</span>
                    <IconChevron className="hidden h-4 w-4 sm:block" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

export function AdminOrganization() {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const d = a.org;
  const { role } = useAdmin();
  const id = useSearchParams().get("id");
  const { data, error, reload } = useAdminOrg(id);
  const [pending, setPending] = useState<{ decision: OrgDecision; action: keyof typeof d.actions } | null>(null);
  const [done, setDone] = useState(false);

  if (!id) return <Notice tone="error">{a.errors.not_found}</Notice>;
  if (error) return <LoadError onRetry={reload} />;
  if (!data) return <p className="py-10 text-[14px] text-muted">{a.common.loading}</p>;

  const org = data.org;
  const date = (iso: string | null) => (iso ? formatLocaleDate(iso, locale) : null);
  const decisions = canDecide(role) ? orgDecisions(org.verification) : [];
  const needsNote = (dec: OrgDecision) => dec === "rejected" || dec === "suspended";
  const listingCounts = Object.entries(data.listings) as [ListingStatus, number][];

  return (
    <>
      <Link href="/admin/entreprises" className="mb-4 inline-flex items-center gap-1 text-[14px] font-semibold text-blue">
        <IconChevron className="h-4 w-4 rotate-180" />
        {d.back}
      </Link>
      <PageHead
        title={
          <span className="flex flex-wrap items-center gap-3">
            {org.commercial_name}
            <VerificationBadge status={org.verification} />
          </span>
        }
        subtitle={t.auth.proSignup.kinds[org.kind as Kind] ?? org.kind}
        action={
          org.slug && org.verification === "verified" ? (
            <Link href={`/entreprise?id=${org.slug}`} className="btn-secondary">
              {d.publicPage}
            </Link>
          ) : undefined
        }
      />

      {done && (
        <div className="mb-5">
          <Notice tone="success">{a.common.done}</Notice>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          <Panel title={d.identity}>
            <KeyValues
              rows={[
                [d.fields.commercial, org.commercial_name],
                [d.fields.legal, org.legal_name],
                [d.fields.neq, org.neq],
                [d.fields.permit, org.dealer_permit],
                [d.fields.created, date(org.created_at)],
                [d.fields.verified, date(org.verified_at)],
              ]}
            />
          </Panel>
          <Panel title={d.contact}>
            <KeyValues
              rows={[
                [d.fields.website, org.website ? <a href={org.website} target="_blank" rel="noopener noreferrer nofollow" className="text-blue hover:underline">{org.website}</a> : null],
                [d.fields.phone, org.phone],
                [d.fields.email, org.email],
              ]}
            />
            {data.establishments.length > 0 && (
              <>
                <h3 className="mt-5 mb-2 text-[14px] font-bold text-ink">{d.establishments}</h3>
                <ul className="space-y-2">
                  {data.establishments.map((e) => (
                    <li key={e.id} className="rounded-xl bg-paper px-3.5 py-2.5 text-[13.5px]">
                      <p className="font-semibold text-ink">
                        {e.name} {e.is_main && <Pill tone="blue">{d.establishmentMain}</Pill>}
                      </p>
                      <p className="text-muted">
                        {[e.address, [e.city, e.province, e.postal_code].filter(Boolean).join(" "), e.phone].filter(Boolean).join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Panel>
          <Panel title={d.members}>
            <ul className="divide-y divide-line">
              {data.members.map((m) => (
                <li key={m.user_id} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {m.name} <span className="font-normal text-muted">· {t.pro.roles[m.role as keyof typeof t.pro.roles] ?? m.role}</span>
                    </p>
                    <p className="text-[13px] text-muted">{[m.job_title, m.email, m.phone].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Pill tone={m.email_confirmed ? "green" : "amber"}>{m.email_confirmed ? d.emailConfirmed : d.emailPending}</Pill>
                    <Pill tone={m.mfa ? "green" : "amber"}>{m.mfa ? d.mfaOn : d.mfaOff}</Pill>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
          {listingCounts.length > 0 && (
            <Panel title={d.listings}>
              <div className="flex flex-wrap gap-2">
                {listingCounts.map(([s, n]) => (
                  <Pill key={s} tone="gray">
                    {t.dash.listings.status[s]} · {n}
                  </Pill>
                ))}
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-5">
          <Panel title={d.decision}>
            {org.verification_note && (
              <div className="mb-4 rounded-xl bg-red-50 px-3.5 py-3 text-[13.5px] text-red-800">
                <p className="font-semibold">{d.noteShown}</p>
                <p className="mt-0.5">{org.verification_note}</p>
              </div>
            )}
            {org.reviewed_at && (
              <p className="mb-4 text-[13px] text-muted">
                {d.lastDecision.replace("{date}", formatLocaleDate(org.reviewed_at, locale)).replace("{who}", data.reviewer ?? a.common.system)}
              </p>
            )}
            {decisions.length > 0 ? (
              <div className="flex flex-col gap-2">
                {decisions.map((x) => (
                  <button
                    key={x.action}
                    type="button"
                    onClick={() => {
                      setDone(false);
                      setPending(x);
                    }}
                    className={cn(
                      x.decision === "verified" ? "btn-primary" : "btn-secondary",
                      needsNote(x.decision) && "text-red-700",
                    )}
                  >
                    {d.actions[x.action]}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[13.5px] text-muted">{a.readOnly}</p>
            )}
          </Panel>
          {org.verification !== "verified" && (
            <Panel title={d.checks}>
              <ul className="space-y-2.5">
                {d.checkList.map((c) => (
                  <li key={c} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-soft">
                    <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                    {c}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          <Panel title={d.history}>
            {data.history.length === 0 ? (
              <p className="text-[13.5px] text-muted">{d.noHistory}</p>
            ) : (
              <ol className="space-y-3">
                {data.history.map((h, i) => (
                  <li key={i} className="text-[13px]">
                    <p className="font-semibold text-ink">
                      {a.audit.actions[h.action as keyof typeof a.audit.actions] ?? h.action}
                      {typeof h.details.to === "string" && (
                        <> · {t.pro.verification.status[h.details.to as OrgVerification] ?? h.details.to}</>
                      )}
                    </p>
                    <p className="text-muted">
                      {formatLocaleDate(h.at, locale)} · {h.actor ?? a.common.system}
                    </p>
                    {typeof h.details.note === "string" && <p className="mt-0.5 text-ink-soft">« {h.details.note} »</p>}
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>
      </div>

      <DecisionDialog
        open={pending !== null}
        title={pending ? d.actions[pending.action] : ""}
        copy={pending ? d.confirm[pending.action] : ""}
        confirmLabel={pending ? d.actions[pending.action] : a.common.confirm}
        danger={pending ? needsNote(pending.decision) : false}
        noteLabel={pending && needsNote(pending.decision) ? d.noteShown : undefined}
        noteRequired={pending ? needsNote(pending.decision) : false}
        notePlaceholder={d.notePlaceholder}
        onClose={() => setPending(null)}
        onConfirm={async (note) => {
          await adminRpc("admin_review_organization", { org: org.id, decision: pending!.decision, note: note || null });
          setDone(true);
          reload();
        }}
      />
    </>
  );
}
