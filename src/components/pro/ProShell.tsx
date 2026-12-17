"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  IconBuilding,
  IconCar,
  IconChart,
  IconChat,
  IconChevron,
  IconHome,
  IconShield,
  IconUser,
  IconUsers,
  IconWallet,
} from "@/components/icons";
import { AuthSpinner } from "@/components/auth/AuthUi";
import { AuthUnavailable } from "@/components/auth/AuthUnavailable";
import { MfaChallenge, MfaEnroll, useTotpFactors } from "@/components/auth/Mfa";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth, type Membership, type OrgRole } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";

type Icon = (props: React.SVGProps<SVGSVGElement>) => ReactNode;

export type ProContextValue = {
  membership: Membership;
  org: Membership["organization"];
  role: OrgRole;
  verified: boolean;
  memberships: Membership[];
  selectOrg: (id: string) => void;
};

const ProContext = createContext<ProContextValue | null>(null);

export function usePro() {
  const ctx = useContext(ProContext);
  if (!ctx) throw new Error("usePro must be used within ProShell");
  return ctx;
}

const ORG_KEY = "autiva-pro-org";
const COLLAPSE_KEY = "autiva-pro-sidebar";

/** Rôles qui voient chaque section (la base applique les mêmes règles). */
export const SECTION_ROLES = {
  overview: ["owner", "manager", "sales", "inventory", "accounting"],
  inventory: ["owner", "manager", "inventory", "sales"],
  leads: ["owner", "manager", "sales"],
  stats: ["owner", "manager"],
  establishment: ["owner", "manager"],
  team: ["owner", "manager"],
  billing: ["owner", "accounting"],
} as const satisfies Record<string, readonly OrgRole[]>;

export type Section = keyof typeof SECTION_ROLES;

export function canSee(section: Section, role: OrgRole) {
  return (SECTION_ROLES[section] as readonly OrgRole[]).includes(role);
}

function isActive(pathname: string, href: string) {
  const path = pathname.replace(/\/$/, "");
  return href === "/pro" ? path === "/pro" : path === href || path.startsWith(`${href}/`);
}

export function VerificationBadge({ status, className }: { status: Membership["organization"]["verification"]; className?: string }) {
  const v = useT().pro.verification;
  const style = {
    verified: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    pending: "bg-amber-50 text-amber-800 ring-amber-200",
    rejected: "bg-red-50 text-red-700 ring-red-200",
    suspended: "bg-red-50 text-red-700 ring-red-200",
  }[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ring-1", style, className)}>
      {status === "verified" && <IconShield className="h-3 w-3" />}
      {v.status[status]}
    </span>
  );
}

export function OrgMark({ org, size = "md" }: { org: Membership["organization"]; size?: "sm" | "md" | "lg" }) {
  const dims = { sm: "h-8 w-8 text-[13px]", md: "h-10 w-10 text-[15px]", lg: "h-16 w-16 text-[22px]" }[size];
  if (org.logo_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={org.logo_url} alt="" className={cn(dims, "shrink-0 rounded-xl bg-white object-contain")} />;
  }
  return (
    <span aria-hidden className={cn(dims, "flex shrink-0 items-center justify-center rounded-xl bg-blue font-display font-bold text-white")}>
      {org.commercial_name.charAt(0).toUpperCase()}
    </span>
  );
}

/**
 * Cadre d'Autiva Business : réservé aux membres d'une entreprise, avec
 * double authentification obligatoire. Navigation latérale fixe et
 * rétractable sur ordinateur, onglets sur téléphone.
 */
export function ProShell({ children }: { children: ReactNode }) {
  const t = useT();
  const p = t.pro;
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { verified: factor, factors, reload: reloadFactors } = useTotpFactors();
  const [orgId, setOrgId] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      return window.localStorage.getItem(ORG_KEY);
    } catch {
      return null;
    }
  });
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.localStorage.getItem(COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (auth.status === "signedOut") {
      router.replace(auth.signedOutByUser ? "/connexion?signedOut=1" : `/connexion?next=${encodeURIComponent(pathname)}`);
    }
  }, [auth.status, auth.signedOutByUser, pathname, router]);

  if (auth.status === "disabled") return <AuthUnavailable />;
  if (auth.status !== "signedIn") {
    return (
      <div className="py-24">
        <AuthSpinner label={t.dash.loading} />
      </div>
    );
  }

  if (auth.memberships.length === 0) {
    return (
      <Gate icon={IconBuilding} title={p.gate.noOrgTitle} copy={p.gate.noOrgCopy}>
        <div className="flex flex-wrap gap-3">
          <Link href="/business" className="btn-primary">{t.auth.menu.discoverBusiness}</Link>
          <Link href="/compte" className="btn-secondary">{t.auth.menu.mySpace}</Link>
        </div>
      </Gate>
    );
  }

  // Double authentification obligatoire pour les comptes professionnels.
  if (factors === null) {
    return (
      <div className="py-24">
        <AuthSpinner label={t.dash.loading} />
      </div>
    );
  }
  if (!factor) {
    return (
      <Gate icon={IconShield} title={p.gate.mfaTitle} copy={p.gate.mfaCopy}>
        <MfaEnroll onDone={reloadFactors} />
      </Gate>
    );
  }
  if (auth.mfa.current !== "aal2") {
    return (
      <Gate icon={IconShield} title={p.gate.challengeTitle}>
        <MfaChallenge factorId={factor.id} />
      </Gate>
    );
  }

  const membership = auth.memberships.find((m) => m.organization.id === orgId) ?? auth.memberships[0];
  const org = membership.organization;
  const value: ProContextValue = {
    membership,
    org,
    role: membership.role,
    verified: org.verification === "verified",
    memberships: auth.memberships,
    selectOrg: (id) => {
      setOrgId(id);
      try {
        window.localStorage.setItem(ORG_KEY, id);
      } catch {
        /* ignore */
      }
    },
  };

  if (org.verification === "rejected" || org.verification === "suspended") {
    return (
      <ProContext.Provider value={value}>
        <Gate icon={IconBuilding} title={p.gate.blockedTitle[org.verification]} copy={org.verification_note ?? p.gate.blockedCopy} />
      </ProContext.Provider>
    );
  }

  const nav = proNavItems(membership.role, p.nav);

  function toggle() {
    setCollapsed((c) => {
      try {
        window.localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !c;
    });
  }

  return (
    <ProContext.Provider value={value}>
      <div className="bg-paper lg:flex">
        {/* Ordinateur : navigation latérale fixe, rétractable */}
        <aside
          className={cn(
            "hidden shrink-0 bg-blue-navy text-white transition-[width] duration-200 lg:sticky lg:top-[70px] lg:flex lg:h-[calc(100dvh-70px)] lg:flex-col",
            collapsed ? "w-[4.5rem]" : "w-64",
          )}
        >
          <div className={cn("border-b border-white/10", collapsed ? "px-3 py-4" : "p-4")}>
            <div className="flex items-center gap-3">
              <OrgMark org={org} />
              {!collapsed && (
                <div className="min-w-0">
                  <p className="truncate text-[14.5px] font-bold">{org.commercial_name}</p>
                  <p className="truncate text-[12px] text-white/60">{p.roles[membership.role]}</p>
                </div>
              )}
            </div>
            {!collapsed && (
              <>
                <VerificationBadge status={org.verification} className="mt-3" />
                <OrgSwitcher />
              </>
            )}
          </div>
          <nav aria-label={p.navLabel} className="flex-1 overflow-y-auto p-2">
            <ul className="space-y-0.5">
              {nav.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] transition-colors",
                        active ? "bg-white/12 font-semibold text-white" : "font-medium text-white/70 hover:bg-white/6 hover:text-white",
                      )}
                    >
                      <item.icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-blue-300" : "text-white/55")} />
                      {!collapsed && (
                        <>
                          <span className="flex-1 truncate">{item.label}</span>
                          {item.soon && (
                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-semibold text-white/70">
                              {t.auth.menu.soon}
                            </span>
                          )}
                        </>
                      )}
                      {collapsed && <span className="sr-only">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="space-y-0.5 border-t border-white/10 p-2">
            <Link
              href="/compte"
              title={collapsed ? t.auth.menu.mySpace : undefined}
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-white/70 transition-colors hover:bg-white/6 hover:text-white"
            >
              <IconUser className="h-[18px] w-[18px] shrink-0 text-white/55" />
              {collapsed ? <span className="sr-only">{t.auth.menu.mySpace}</span> : t.auth.menu.mySpace}
            </Link>
            <button
              type="button"
              onClick={toggle}
              aria-label={collapsed ? t.dash.expand : t.dash.collapse}
              aria-expanded={!collapsed}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium text-white/55 transition-colors hover:text-white"
            >
              <IconChevron className={cn("h-4 w-4 shrink-0 transition-transform", collapsed ? "" : "rotate-180")} />
              {!collapsed && t.dash.collapse}
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1240px] px-4 pt-4 pb-16 sm:px-6 lg:px-10 lg:pt-8">
            {/* Téléphone / tablette : entreprise + onglets défilants */}
            <div className="mb-5 lg:hidden">
              <div className="flex items-center gap-3 rounded-2xl bg-blue-navy px-4 py-3 text-white">
                <OrgMark org={org} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-bold">{org.commercial_name}</p>
                  <p className="truncate text-[12px] text-white/60">{p.roles[membership.role]}</p>
                </div>
                <VerificationBadge status={org.verification} />
              </div>
              <div className="mt-2 lg:hidden">
                <OrgSwitcher light />
              </div>
              <nav aria-label={p.navLabel} className="no-scrollbar -mx-4 mt-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
                <ul className="flex w-max gap-2">
                  {nav.map((item) => {
                    const active = isActive(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex min-h-11 items-center gap-2 rounded-full border px-4 text-[14px] whitespace-nowrap transition-colors",
                            active ? "border-blue-navy bg-blue-navy font-semibold text-white" : "border-line bg-white font-medium text-ink-soft",
                          )}
                        >
                          <item.icon className={cn("h-4 w-4", active ? "text-blue-300" : "text-muted")} />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>
            {children}
          </div>
        </div>
      </div>
    </ProContext.Provider>
  );
}

function proNavItems(role: OrgRole, n: ReturnType<typeof useT>["pro"]["nav"]) {
  const items: { key: Section; href: string; label: string; icon: Icon; soon?: boolean }[] = [
    { key: "overview", href: "/pro", label: n.overview, icon: IconHome as Icon },
    { key: "inventory", href: "/pro/inventaire", label: n.inventory, icon: IconCar as Icon },
    { key: "leads", href: "/pro/prospects", label: n.leads, icon: IconChat as Icon },
    { key: "stats", href: "/pro/statistiques", label: n.stats, icon: IconChart as Icon },
    { key: "establishment", href: "/pro/etablissement", label: n.establishment, icon: IconBuilding as Icon },
    { key: "team", href: "/pro/equipe", label: n.team, icon: IconUsers as Icon },
    { key: "billing", href: "/pro/abonnement", label: n.billing, icon: IconWallet as Icon, soon: true },
  ];
  return items.filter((i) => canSee(i.key, role));
}

function OrgSwitcher({ light }: { light?: boolean }) {
  const { memberships, org, selectOrg } = usePro();
  const p = useT().pro;
  if (memberships.length < 2) return null;
  return (
    <select
      aria-label={p.switchOrg}
      value={org.id}
      onChange={(e) => selectOrg(e.target.value)}
      className={cn(
        "mt-3 w-full rounded-lg px-2.5 py-2 text-[13px] font-medium",
        light ? "field" : "border border-white/15 bg-white/5 text-white",
      )}
    >
      {memberships.map((m) => (
        <option key={m.organization.id} value={m.organization.id} className="text-ink">
          {m.organization.commercial_name}
        </option>
      ))}
    </select>
  );
}

export function Gate({ icon: Icon, title, copy, children }: { icon: Icon; title: string; copy?: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-12 sm:py-16">
      <div className="rounded-3xl border border-line bg-white p-6 shadow-[0_24px_60px_-40px_rgba(10,31,68,0.45)] sm:p-9">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-navy text-white">
          <Icon className="h-6 w-6" />
        </span>
        <h1 className="mt-5 font-display text-[1.5rem] leading-tight font-bold text-ink">{title}</h1>
        {copy && <p className="mt-2 text-[15px] leading-relaxed text-muted">{copy}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </div>
  );
}

/** Section réservée à une entreprise vérifiée (ou à certains rôles). */
export function Locked({ title, copy }: { title: string; copy: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
        <IconShield className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-[1.1rem] font-bold text-ink">{title}</h2>
      <p className="mt-1.5 max-w-md text-[14.5px] leading-relaxed text-muted">{copy}</p>
    </div>
  );
}

