"use client";

import Link from "next/link";
import { IconBuilding, IconCar, IconCheck, IconPlus } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import { displayName, useAuth } from "@/lib/auth/AuthProvider";
import { useStats } from "@/lib/pro/data";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/account/AccountShell";
import { canSee, usePro } from "./ProShell";
import { KpiGrid, PerformanceChart, numberFormat } from "./StatsView";

export function ProOverview() {
  const { t, locale } = useLanguage();
  const p = t.pro;
  const auth = useAuth();
  const { org, role, verified } = usePro();
  const showStats = verified && canSee("stats", role);
  const stats = useStats(org.id, 30, showStats);
  const fmt = numberFormat(locale);

  return (
    <div className="animate-fade space-y-6">
      <div>
        <p className="text-[13px] font-bold tracking-[0.12em] text-blue uppercase">Autiva Business</p>
        <h1 className="mt-1 font-display text-[1.6rem] leading-tight font-bold tracking-tight text-ink sm:text-[1.85rem]">
          {t.auth.account.welcome.replace("{name}", displayName(auth))}
        </h1>
        <p className="mt-1 text-[15px] text-muted">{p.overview.subtitle.replace("{org}", org.commercial_name)}</p>
      </div>

      {!verified && <VerificationSteps />}

      {showStats && (
        <>
          <KpiGrid stats={stats.data} loading={stats.loading} fmt={fmt} />
          <Panel
            title={p.overview.performance}
            action={
              <Link href="/pro/statistiques" className="text-[14px] font-semibold text-blue hover:text-blue-deep">
                {p.overview.seeStats}
              </Link>
            }
          >
            <PerformanceChart series={stats.data?.series ?? null} metric="views" fmt={fmt} />
          </Panel>
        </>
      )}

      <Panel title={p.overview.shortcuts}>
        <div className="grid gap-3 sm:grid-cols-3">
          {verified && canSee("inventory", role) && role !== "sales" && (
            <Shortcut href="/pro/inventaire/editer" icon={IconPlus} label={p.overview.addVehicle} primary />
          )}
          {canSee("inventory", role) && <Shortcut href="/pro/inventaire" icon={IconCar} label={p.overview.inventory} />}
          {canSee("establishment", role) && <Shortcut href="/pro/etablissement" icon={IconBuilding} label={p.overview.profile} />}
        </div>
      </Panel>
    </div>
  );
}

function Shortcut({ href, icon: Icon, label, primary }: { href: string; icon: (p: React.SVGProps<SVGSVGElement>) => React.ReactNode; label: string; primary?: boolean }) {
  return (
    <Link href={href} className={cn(primary ? "btn-primary" : "btn-secondary", "w-full justify-center")}>
      <Icon className="h-4 w-4" />
      {label}
    </Link>
  );
}

/** Étapes avant l'activation : rien n'est présenté comme fait s'il ne l'est pas. */
function VerificationSteps() {
  const t = useLanguage().t;
  const v = t.pro.verification;
  const { role } = usePro();
  const steps = [
    { label: v.steps.account, done: true },
    { label: v.steps.email, done: true },
    { label: v.steps.mfa, done: true },
    { label: v.steps.review, done: false },
  ];
  return (
    <section className="overflow-hidden rounded-2xl border border-amber-200 bg-white">
      <div className="border-b border-amber-200 bg-amber-50 px-5 py-4 sm:px-6">
        <h2 className="font-display text-[1.08rem] font-bold text-ink">{v.pendingTitle}</h2>
        <p className="mt-1 text-[14.5px] leading-relaxed text-ink-soft">{v.pendingCopy}</p>
      </div>
      <ol className="divide-y divide-line">
        {steps.map((s, i) => (
          <li key={s.label} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold",
                s.done ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
              )}
            >
              {s.done ? <IconCheck className="h-4 w-4" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn("flex-1 text-[14.5px]", s.done ? "text-ink-soft" : "font-semibold text-ink")}>{s.label}</span>
            <span className={cn("text-[13px] font-semibold", s.done ? "text-emerald-700" : "text-amber-800")}>
              {s.done ? v.done : v.inProgress}
            </span>
          </li>
        ))}
      </ol>
      <div className="border-t border-line px-5 py-4 text-[14px] leading-relaxed text-muted sm:px-6">
        {v.meanwhile}{" "}
        {canSee("establishment", role) && (
          <Link href="/pro/etablissement" className="font-semibold text-blue hover:text-blue-deep">
            {v.completeProfile}
          </Link>
        )}
      </div>
    </section>
  );
}
