"use client";

import { useState } from "react";
import { EmptyState, PageHead } from "@/components/account/AccountShell";
import { IconUsers } from "@/components/icons";
import { Notice } from "@/components/auth/AuthUi";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import { adminRpc, canDecide, useAdminUsers, USER_FILTERS, type AdminUser, type UserFilter } from "@/lib/admin/data";
import { useAdmin } from "./AdminShell";
import { Chips, DecisionDialog, LoadError, Pill, SearchBox } from "./AdminUi";

export function AdminUsers() {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const u = a.users;
  const { role } = useAdmin();
  const [filter, setFilter] = useState<UserFilter>("all");
  const [search, setSearch] = useState("");
  const [pages, setPages] = useState(1);
  const [target, setTarget] = useState<{ user: AdminUser; suspend: boolean } | null>(null);
  const [done, setDone] = useState(false);
  const { data, error, reload } = useAdminUsers(filter, search, pages);
  const total = data?.[0]?.total ?? 0;
  const date = (iso: string | null) => (iso ? formatLocaleDate(iso, locale) : u.never);

  function typeOf(user: AdminUser) {
    if (user.admin) return <Pill tone="blue">{a.roles[user.admin]}</Pill>;
    if (user.organizations) return <Pill tone="gray">{u.types.professional}</Pill>;
    return <Pill tone="gray">{u.types.individual}</Pill>;
  }

  function statusOf(user: AdminUser) {
    if (user.suspended) return <Pill tone="red">{u.suspended}</Pill>;
    if (!user.email_confirmed) return <Pill tone="amber">{u.unconfirmed}</Pill>;
    return <Pill tone="green">{u.active}</Pill>;
  }

  const actionFor = (user: AdminUser) =>
    canDecide(role) && !user.admin ? (
      <button
        type="button"
        onClick={() => {
          setDone(false);
          setTarget({ user, suspend: !user.suspended });
        }}
        className={user.suspended ? "btn-secondary h-9 min-h-0 px-3.5 text-[13px]" : "btn-secondary h-9 min-h-0 px-3.5 text-[13px] text-red-700"}
      >
        {user.suspended ? u.reinstate : u.suspend}
      </button>
    ) : null;

  const name = (user: AdminUser) => [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email;

  return (
    <>
      <PageHead title={u.title} subtitle={u.subtitle} />
      {done && (
        <div className="mb-5">
          <Notice tone="success">{a.common.done}</Notice>
        </div>
      )}
      <div className="rounded-2xl border border-line bg-white">
        <div className="space-y-3 border-b border-line p-4">
          <SearchBox
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPages(1);
            }}
            placeholder={u.search}
          />
          <Chips
            label={u.cols.type}
            value={filter}
            onChange={(f) => {
              setFilter(f);
              setPages(1);
            }}
            options={USER_FILTERS.map((f) => ({ key: f, label: u.filters[f] }))}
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
            <EmptyState icon={IconUsers} title={u.empty} />
          </div>
        ) : (
          <>
            <p className="px-4 pt-3 text-[13px] text-muted">{u.count.replace("{n}", String(total))}</p>
            {/* Ordinateur : tableau */}
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-[14px]">
                <thead>
                  <tr className="border-b border-line text-[12px] font-semibold tracking-wide text-muted uppercase">
                    <th className="px-4 py-3">{u.cols.user}</th>
                    <th className="px-3 py-3">{u.cols.type}</th>
                    <th className="px-3 py-3">{u.cols.created}</th>
                    <th className="px-3 py-3">{u.cols.lastSeen}</th>
                    <th className="px-3 py-3">{u.cols.security}</th>
                    <th className="px-3 py-3">{u.cols.status}</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.map((user) => (
                    <tr key={user.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{name(user)}</p>
                        <p className="text-[13px] text-muted">{user.email}</p>
                        {(user.organizations || user.listings > 0) && (
                          <p className="text-[12.5px] text-muted">
                            {[user.organizations, user.listings > 0 ? u.personalListings.replace("{n}", String(user.listings)) : null]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3">{typeOf(user)}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-ink-soft">{date(user.created_at)}</td>
                      <td className="px-3 py-3 whitespace-nowrap text-ink-soft">{date(user.last_sign_in_at)}</td>
                      <td className="px-3 py-3 text-[13px] text-ink-soft">{user.mfa ? u.mfaOn : u.mfaOff}</td>
                      <td className="px-3 py-3">{statusOf(user)}</td>
                      <td className="px-4 py-3 text-right">{actionFor(user)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Téléphone : cartes */}
            <ul className="divide-y divide-line lg:hidden">
              {data.map((user) => (
                <li key={user.id} className="px-4 py-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{name(user)}</p>
                      <p className="truncate text-[13px] text-muted">{user.email}</p>
                    </div>
                    {statusOf(user)}
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-[12.5px] text-muted">
                    {typeOf(user)}
                    <span>{u.cols.created} : {date(user.created_at)}</span>
                    <span>· {user.mfa ? u.mfaOn : u.mfaOff}</span>
                  </div>
                  {user.organizations && <p className="mt-1 text-[12.5px] text-muted">{user.organizations}</p>}
                  {actionFor(user) && <div className="mt-3">{actionFor(user)}</div>}
                </li>
              ))}
            </ul>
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

      <DecisionDialog
        open={target !== null}
        title={target ? `${target.suspend ? u.suspend : u.reinstate} · ${name(target.user)}` : ""}
        copy={target ? u.confirm[target.suspend ? "suspend" : "reinstate"] : ""}
        confirmLabel={target ? (target.suspend ? u.suspend : u.reinstate) : a.common.confirm}
        danger={target?.suspend}
        noteLabel={target?.suspend ? u.noteLabel : undefined}
        noteRequired={target?.suspend}
        notePlaceholder={u.notePlaceholder}
        onClose={() => setTarget(null)}
        onConfirm={async (note) => {
          await adminRpc("admin_set_user_suspended", { target: target!.user.id, suspend: target!.suspend, note: note || null });
          setDone(true);
          reload();
        }}
      />
    </>
  );
}
