"use client";

import { useState } from "react";
import { PageHead, Panel } from "@/components/account/AccountShell";
import { Field, Notice } from "@/components/auth/AuthUi";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import { ADMIN_ROLES, adminErrorText, adminRpc, useAdminTeam, type AdminMember, type AdminRole } from "@/lib/admin/data";
import { EMAIL_RE } from "@/lib/auth/errors";
import { useAdmin } from "./AdminShell";
import { DecisionDialog, LoadError, Pill } from "./AdminUi";

export function AdminPermissions() {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const p = a.permissions;
  const { role } = useAdmin();
  const superadmin = role === "superadmin";
  const { data, error, reload } = useAdminTeam();
  const [email, setEmail] = useState("");
  const [newRole, setNewRole] = useState<AdminRole>("moderator");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState<AdminMember | null>(null);

  async function grant(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) {
      setNotice({ tone: "error", text: t.auth.errors.email });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      await adminRpc("admin_set_role", { p_email: email.trim(), p_role: newRole });
      setNotice({ tone: "success", text: p.granted });
      setEmail("");
      reload();
    } catch (err) {
      setNotice({ tone: "error", text: adminErrorText(err, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHead title={p.title} subtitle={p.subtitle} />
      <div className="mb-5">
        <Notice tone="info">{p.firstAdmin}</Notice>
      </div>
      {notice && (
        <div className="mb-5">
          <Notice tone={notice.tone}>{notice.text}</Notice>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel title={p.team}>
          {error ? (
            <LoadError onRetry={reload} />
          ) : !data ? (
            <p className="text-[14px] text-muted">{a.common.loading}</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.map((m) => (
                <li key={m.user_id} className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {m.name || m.email} {m.is_me && <span className="font-normal text-muted">({p.you})</span>}
                    </p>
                    <p className="text-[13px] text-muted">
                      {m.email} · {p.since.replace("{date}", formatLocaleDate(m.granted_at, locale))}
                    </p>
                    {!m.mfa && <p className="text-[12.5px] text-amber-700">{p.mfaOff}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Pill tone={m.role === "superadmin" ? "blue" : "gray"}>{a.roles[m.role]}</Pill>
                    {superadmin && !m.is_me && (
                      <button type="button" className="btn-secondary h-9 min-h-0 px-3.5 text-[13px] text-red-700" onClick={() => setRevoking(m)}>
                        {p.revoke}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-5">
          <Panel title={p.grantTitle}>
            {superadmin ? (
              <form onSubmit={grant} className="space-y-4" noValidate>
                <p className="text-[13.5px] leading-relaxed text-muted">{p.grantCopy}</p>
                <Field label={p.email} type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
                <fieldset>
                  <legend className="mb-2 text-[13.5px] font-semibold text-ink">{p.role}</legend>
                  <div className="space-y-2">
                    {ADMIN_ROLES.map((r) => (
                      <label key={r} className="flex cursor-pointer gap-3 rounded-xl border border-line px-3.5 py-3 has-[:checked]:border-blue has-[:checked]:bg-blue-soft/40">
                        <input type="radio" name="admin-role" value={r} checked={newRole === r} onChange={() => setNewRole(r)} className="mt-1" />
                        <span>
                          <span className="block text-[14px] font-semibold text-ink">{a.roles[r]}</span>
                          <span className="block text-[13px] text-muted">{a.roleCopy[r]}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <button type="submit" className="btn-primary w-full" disabled={busy}>
                  {p.grant}
                </button>
              </form>
            ) : (
              <p className="text-[13.5px] text-muted">{p.superOnly}</p>
            )}
          </Panel>
          {!superadmin && (
            <Panel title={p.rolesTitle}>
              <ul className="space-y-3">
                {ADMIN_ROLES.map((r) => (
                  <li key={r} className="text-[13.5px]">
                    <p className="font-semibold text-ink">{a.roles[r]}</p>
                    <p className="text-muted">{a.roleCopy[r]}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>
      </div>

      <DecisionDialog
        open={revoking !== null}
        title={p.revoke}
        copy={revoking ? p.revokeConfirm.replace("{name}", revoking.name || revoking.email) : ""}
        confirmLabel={p.revoke}
        danger
        onClose={() => setRevoking(null)}
        onConfirm={async () => {
          await adminRpc("admin_revoke", { target: revoking!.user_id });
          setNotice({ tone: "success", text: p.revoked });
          reload();
        }}
      />
    </>
  );
}
