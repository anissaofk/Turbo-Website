"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { IconCalculator, IconPencil, IconTrash } from "@/components/icons";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  SIM_PATH,
  SIM_TOOLS,
  deleteSimulation,
  listSimulations,
  renameSimulation,
  type SimTool,
  type Simulation,
} from "@/lib/account/simulations";
import { useRemote } from "@/lib/account/useRemote";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { EmptyState, PageHead, Panel } from "./AccountShell";

export function SimulationsDash() {
  const { t, locale } = useLanguage();
  const c = t.dash.simulations;
  const tools = t.money.hub.tools;
  const auth = useAuth();
  const [filter, setFilter] = useState<SimTool | "all">("all");
  const list = useRemote<Simulation[]>(auth.user ? `sims:${auth.user.id}` : null, listSimulations);
  const tag = locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA";
  const money = new Intl.NumberFormat(tag, { style: "currency", currency: "CAD", maximumFractionDigits: 0 });

  const items = list.data ?? [];
  const present = SIM_TOOLS.filter((tool) => items.some((s) => s.tool === tool));
  const shown = filter === "all" ? items : items.filter((s) => s.tool === filter);

  return (
    <>
      <PageHead title={c.title} subtitle={c.subtitle} />
      {list.loading ? (
        <p className="text-sm text-muted">{t.dash.loading}</p>
      ) : list.error ? (
        <Panel>
          <p className="text-sm text-ink-soft">
            {c.error}{" "}
            <button type="button" onClick={list.reload} className="font-semibold text-blue hover:text-blue-deep">
              {c.retry}
            </button>
          </p>
        </Panel>
      ) : items.length === 0 ? (
        <EmptyState
          icon={IconCalculator}
          title={c.emptyTitle}
          copy={c.emptyText}
          action={
            <Link href="/transparence-financiere" className="btn-primary">
              {c.explore}
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {present.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={c.title}>
              {(["all", ...present] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors duration-200",
                    filter === f ? "bg-blue text-white" : "bg-paper-deep text-ink-soft hover:bg-blue-soft hover:text-blue-deep",
                  )}
                >
                  {f === "all" ? `${c.all} (${items.length})` : `${tools[f].short} (${items.filter((s) => s.tool === f).length})`}
                </button>
              ))}
            </div>
          )}
          <ul className="space-y-3">
            {shown.map((sim) => (
              <SimulationRow
                key={sim.id}
                sim={sim}
                toolLabel={tools[sim.tool].short}
                date={formatLocaleDate(sim.updated_at, locale)}
                figure={
                  sim.summary.metric && typeof sim.summary.amount === "number"
                    ? c.figure.replace("{label}", c.metrics[sim.summary.metric]).replace("{value}", money.format(sim.summary.amount))
                    : null
                }
                onChange={list.reload}
              />
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

function SimulationRow({
  sim,
  toolLabel,
  date,
  figure,
  onChange,
}: {
  sim: Simulation;
  toolLabel: string;
  date: string;
  figure: string | null;
  onChange: () => void;
}) {
  const { t } = useLanguage();
  const c = t.dash.simulations;
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(sim.name);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function rename(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      await renameSimulation(sim.id, name);
      setEditing(false);
      setError(false);
      onChange();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(c.confirmDelete.replace("{name}", sim.name))) return;
    setBusy(true);
    try {
      await deleteSimulation(sim.id);
      onChange();
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-line sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-wide text-blue uppercase">{toolLabel}</p>
          {editing ? (
            <form onSubmit={rename} className="mt-1 flex flex-wrap gap-2">
              <input
                type="text"
                value={name}
                maxLength={120}
                onChange={(e) => setName(e.target.value)}
                aria-label={c.rename}
                className="field min-h-[2.4rem] min-w-0 flex-1 py-1.5"
                autoFocus
              />
              <button type="submit" disabled={busy} className="btn-primary px-4 py-2 text-sm disabled:opacity-60">
                {c.save}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setName(sim.name);
                }}
                className="px-2 text-sm font-semibold text-muted hover:text-ink"
              >
                {c.cancel}
              </button>
            </form>
          ) : (
            <p className="mt-0.5 truncate font-display text-[16px] font-bold text-ink">{sim.name}</p>
          )}
          <p className="mt-1 text-[13px] text-muted">
            {figure && <span className="tabular font-semibold text-ink-soft">{figure} · </span>}
            {c.updatedAt.replace("{date}", date)}
          </p>
          {error && <p className="mt-1 text-[13px] font-semibold text-red-700">{t.auth.errors.generic}</p>}
        </div>
        <div className="flex items-center gap-1">
          <Link href={`${SIM_PATH[sim.tool]}?${new URLSearchParams({ sim: sim.id })}`} className="btn-secondary px-4 py-2 text-sm">
            {c.open}
          </Link>
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`${c.rename} — ${sim.name}`}
            title={c.rename}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-paper-deep hover:text-ink"
          >
            <IconPencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            aria-label={`${c.delete} — ${sim.name}`}
            title={c.delete}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-50 hover:text-red-700"
          >
            <IconTrash className="h-4 w-4" />
          </button>
        </div>
      </div>
    </li>
  );
}
