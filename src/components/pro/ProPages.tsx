"use client";

import { useState } from "react";
import { IconChat, IconUsers, IconWallet } from "@/components/icons";
import { Notice } from "@/components/auth/AuthUi";
import { ListingEditor } from "@/components/account/ListingEditor";
import { EmptyState, PageHead, Panel } from "@/components/account/AccountShell";
import { SoonBadge } from "@/components/account/bits";
import { useLanguage } from "@/i18n/LanguageProvider";
import { dealerProfileOf } from "@/lib/pro/profile";
import type { OrgRole } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { LEAD_STATUSES, useLeads, useOrganization, useTeam, type Lead, type LeadStatus } from "@/lib/pro/data";
import { cn } from "@/lib/utils";
import { canSee, Locked, usePro } from "./ProShell";

/** Publication / modification d'un véhicule de l'inventaire. */
export function ProEditor() {
  const t = useLanguage().t;
  const { org, role, verified } = usePro();
  const details = useOrganization(org.id);
  const allowed = role === "owner" || role === "manager" || role === "inventory";
  if (!verified) return <Locked title={t.pro.locked.title} copy={t.pro.locked.copy} />;
  if (!allowed) return <Locked title={t.pro.locked.roleTitle} copy={t.pro.locked.roleCopy} />;
  if (!details.data) return <p className="text-[14px] text-muted">{t.dash.loading}</p>;
  return (
    <ListingEditor
      business={{
        orgId: org.id,
        name: org.commercial_name,
        kind: org.kind,
        establishments: details.data.establishments.map((e) => ({ id: e.id, name: e.name })),
        profile: dealerProfileOf(details.data.org, details.data.establishments),
      }}
    />
  );
}

const LEAD_STYLE: Record<LeadStatus, string> = {
  new: "bg-blue-soft text-blue-deep ring-blue/20",
  contacted: "bg-paper-deep text-ink-soft ring-line",
  appointment: "bg-violet-50 text-violet-700 ring-violet-200",
  negotiation: "bg-amber-50 text-amber-800 ring-amber-200",
  won: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  lost: "bg-red-50 text-red-700 ring-red-200",
};

/**
 * Prospects : structure prête, sans transmission de demandes pour
 * l'instant (aucun formulaire de contact n'envoie encore de prospect).
 */
export function LeadsView() {
  const { t, locale } = useLanguage();
  const l = t.pro.leads;
  const { org, role, verified } = usePro();
  const allowed = verified && canSee("leads", role);
  const leads = useLeads(org.id, allowed);
  const dateFmt = new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA", { dateStyle: "medium" });

  const head = <PageHead title={l.title} subtitle={l.subtitle} />;
  if (!verified) return (<>{head}<Locked title={t.pro.locked.title} copy={t.pro.locked.copy} /></>);
  if (!allowed) return (<>{head}<Locked title={t.pro.locked.roleTitle} copy={t.pro.locked.roleCopy} /></>);

  return (
    <>
      {head}
      <div className="space-y-6">
        {leads.loading && <p className="text-[14px] text-muted">{t.dash.loading}</p>}
        {leads.data && leads.data.length === 0 && (
          <EmptyState icon={IconChat} title={l.emptyTitle} copy={role === "sales" ? l.emptySales : l.emptyCopy} />
        )}
        {leads.data && leads.data.length > 0 && (
          <ul className="space-y-3">
            {leads.data.map((lead) => (
              <LeadRow key={lead.id} lead={lead} date={dateFmt.format(new Date(lead.created_at))} onSaved={leads.reload} />
            ))}
          </ul>
        )}
        <Panel title={l.pipeline}>
          <ol className="flex flex-wrap gap-2">
            {LEAD_STATUSES.map((s) => (
              <li key={s} className={cn("rounded-full px-3 py-1 text-[13px] font-semibold ring-1", LEAD_STYLE[s])}>
                {l.status[s]}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-[13.5px] leading-relaxed text-muted">{l.pipelineNote}</p>
        </Panel>
      </div>
    </>
  );
}

function LeadRow({ lead, date, onSaved }: { lead: Lead; date: string; onSaved: () => void }) {
  const t = useLanguage().t;
  const l = t.pro.leads;
  const [status, setStatus] = useState(lead.status);
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [saved, setSaved] = useState<boolean | null>(null);

  async function save() {
    const { error } = await getSupabase()!.from("leads").update({ status, notes: notes.trim() || null }).eq("id", lead.id);
    setSaved(!error);
    if (!error) onSaved();
  }

  return (
    <li className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-ink">{lead.contact_name}</p>
          <p className="text-[13px] text-muted">
            {[l.kinds[lead.kind as keyof typeof l.kinds] ?? lead.kind, date, l.source.replace("{source}", lead.source)].join(" · ")}
          </p>
          <p className="mt-1 text-[13.5px] text-ink-soft">{[lead.contact_email, lead.contact_phone].filter(Boolean).join(" · ")}</p>
        </div>
        <span className={cn("rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1", LEAD_STYLE[lead.status])}>{l.status[lead.status]}</span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[14rem_1fr_auto] sm:items-end">
        <label className="text-[13px] font-semibold text-ink">
          {l.statusLabel}
          <select value={status} onChange={(e) => setStatus(e.target.value as LeadStatus)} className="field mt-1">
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>{l.status[s]}</option>
            ))}
          </select>
        </label>
        <label className="text-[13px] font-semibold text-ink">
          {l.notes}
          <input value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} className="field mt-1" />
        </label>
        <button type="button" onClick={save} className="btn-secondary">{t.dash.settings.save}</button>
      </div>
      {saved === false && <div className="mt-3"><Notice>{t.auth.errors.generic}</Notice></div>}
    </li>
  );
}

const ROLES: OrgRole[] = ["owner", "manager", "sales", "inventory", "accounting"];

/** Équipe : membres réels de l'entreprise et rôles disponibles. */
export function TeamView() {
  const { t, locale } = useLanguage();
  const tm = t.pro.team;
  const { org } = usePro();
  const team = useTeam(org.id);
  const dateFmt = new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA", { dateStyle: "medium" });

  return (
    <>
      <PageHead title={tm.title} subtitle={tm.subtitle} />
      <div className="space-y-6">
        <Panel
          title={tm.members}
          action={
            <span className="inline-flex items-center gap-2">
              <button type="button" disabled className="btn-secondary cursor-not-allowed opacity-60">
                <IconUsers className="h-4 w-4" />
                {tm.invite}
              </button>
              <SoonBadge label={t.auth.menu.soon} />
            </span>
          }
        >
          {team.loading && <p className="text-[14px] text-muted">{t.dash.loading}</p>}
          {team.error && <Notice>{t.auth.errors.generic}</Notice>}
          {team.data && (
            <ul className="divide-y divide-line">
              {team.data.map((m) => (
                <li key={m.user_id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-navy text-[13px] font-bold text-white">
                    {`${m.first_name.charAt(0)}${m.last_name !== "-" ? m.last_name.charAt(0) : ""}`.toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">
                      {m.first_name} {m.last_name !== "-" ? m.last_name : ""}
                      {m.is_me && <span className="ml-2 text-[12.5px] font-medium text-muted">{tm.you}</span>}
                    </p>
                    <p className="truncate text-[13px] text-muted">{[m.job_title, m.email].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13.5px] font-semibold text-ink">{t.pro.roles[m.role]}</p>
                    <p className="text-[12.5px] text-muted">{tm.since.replace("{date}", dateFmt.format(new Date(m.joined_at)))}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[13.5px] leading-relaxed text-muted">{tm.inviteNote}</p>
        </Panel>
        <Panel title={tm.rolesTitle}>
          <dl className="grid gap-3 sm:grid-cols-2">
            {ROLES.map((r) => (
              <div key={r} className="rounded-xl border border-line p-4">
                <dt className="font-semibold text-ink">{t.pro.roles[r]}</dt>
                <dd className="mt-1 text-[13.5px] leading-relaxed text-muted">{tm.roleCopy[r]}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
    </>
  );
}

/** Abonnement : section préparée, aucun tarif ni paiement à cette étape. */
export function BillingView() {
  const t = useLanguage().t;
  const b = t.pro.billing;
  return (
    <>
      <PageHead title={b.title} subtitle={b.subtitle} />
      <EmptyState icon={IconWallet} title={b.soonTitle} copy={b.soonCopy} />
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {b.items.map((item) => (
          <li key={item} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 text-[14px] text-ink-soft">
            {item}
            <SoonBadge label={t.auth.menu.soon} />
          </li>
        ))}
      </ul>
    </>
  );
}
