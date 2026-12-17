"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, type ReactNode } from "react";
import {
  IconArrow,
  IconBuilding,
  IconCar,
  IconHome,
  IconList,
  IconShield,
  IconUsers,
} from "@/components/icons";
import { AuthSpinner } from "@/components/auth/AuthUi";
import { AuthUnavailable } from "@/components/auth/AuthUnavailable";
import { MfaChallenge, MfaEnroll, useTotpFactors } from "@/components/auth/Mfa";
import { Gate } from "@/components/pro/ProShell";
import { useT } from "@/i18n/LanguageProvider";
import { adminRpc, type AdminRole } from "@/lib/admin/data";
import { useRemote } from "@/lib/account/useRemote";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";

type Icon = (props: React.SVGProps<SVGSVGElement>) => ReactNode;

const AdminContext = createContext<{ role: AdminRole } | null>(null);

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used within AdminShell");
  return ctx;
}

function isActive(pathname: string, href: string) {
  const path = pathname.replace(/\/$/, "");
  return href === "/admin" ? path === "/admin" : path === href || path.startsWith(`${href}/`);
}

/**
 * Espace d'administration d'Autiva, séparé des espaces particulier et
 * professionnel. Le rôle vient uniquement de la base (table des
 * administrateurs) et n'est accordé qu'avec la double authentification.
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useT();
  const a = t.admin;
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { verified: factor, factors, reload } = useTotpFactors();
  const aal2 = auth.status === "signedIn" && auth.isAdmin && auth.mfa.current === "aal2";
  const me = useRemote<{ role: AdminRole | null }>(aal2 ? `admin:me:${auth.user?.id}` : null, () =>
    adminRpc<{ role: AdminRole | null }>("admin_me"),
  );

  useEffect(() => {
    if (auth.status === "signedOut") {
      router.replace(auth.signedOutByUser ? "/connexion?signedOut=1" : `/connexion?next=${encodeURIComponent(pathname)}`);
    }
  }, [auth.status, auth.signedOutByUser, pathname, router]);

  const spinner = (
    <div className="py-24">
      <AuthSpinner label={t.dash.loading} />
    </div>
  );

  if (auth.status === "disabled") return <AuthUnavailable />;
  if (auth.status !== "signedIn") return spinner;
  if (!auth.isAdmin) return <Gate icon={IconShield} title={a.gate.deniedTitle} copy={a.gate.deniedCopy} />;
  if (factors === null) return spinner;
  if (!factor) {
    return (
      <Gate icon={IconShield} title={a.gate.mfaTitle} copy={a.gate.mfaCopy}>
        <MfaEnroll onDone={reload} />
      </Gate>
    );
  }
  if (auth.mfa.current !== "aal2") {
    return (
      <Gate icon={IconShield} title={a.gate.challengeTitle}>
        <MfaChallenge factorId={factor.id} />
      </Gate>
    );
  }
  if (me.error) return <Gate icon={IconShield} title={a.gate.deniedTitle} copy={a.errors.load} />;
  if (!me.data) return spinner;
  const role = me.data.role;
  if (!role) return <Gate icon={IconShield} title={a.gate.deniedTitle} copy={a.gate.deniedCopy} />;

  const nav: { href: string; label: string; icon: Icon }[] = [
    { href: "/admin", label: a.nav.overview, icon: IconHome as Icon },
    { href: "/admin/entreprises", label: a.nav.organizations, icon: IconBuilding as Icon },
    { href: "/admin/annonces", label: a.nav.listings, icon: IconCar as Icon },
    { href: "/admin/utilisateurs", label: a.nav.users, icon: IconUsers as Icon },
    { href: "/admin/permissions", label: a.nav.permissions, icon: IconShield as Icon },
    { href: "/admin/journal", label: a.nav.audit, icon: IconList as Icon },
  ];

  return (
    <AdminContext.Provider value={{ role }}>
      <div className="bg-paper lg:flex">
        <aside className="hidden w-60 shrink-0 flex-col bg-[#070f22] text-white lg:sticky lg:top-[70px] lg:flex lg:h-[calc(100dvh-70px)]">
          <div className="border-b border-white/10 p-4">
            <p className="flex items-center gap-2 text-[14.5px] font-bold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue">
                <IconShield className="h-4 w-4" />
              </span>
              {a.brand}
            </p>
            <p className="mt-2 text-[12px] text-white/60">{a.roles[role]}</p>
          </div>
          <nav aria-label={a.navLabel} className="flex-1 overflow-y-auto p-2">
            <ul className="space-y-0.5">
              {nav.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] transition-colors",
                        active ? "bg-white/12 font-semibold text-white" : "font-medium text-white/70 hover:bg-white/6 hover:text-white",
                      )}
                    >
                      <item.icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-blue-300" : "text-white/55")} />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="border-t border-white/10 p-2">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-white/70 transition-colors hover:bg-white/6 hover:text-white"
            >
              <IconArrow className="h-[18px] w-[18px] shrink-0 rotate-180 text-white/55" />
              {a.backToSite}
            </Link>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1240px] px-4 pt-4 pb-16 sm:px-6 lg:px-10 lg:pt-8">
            <div className="mb-5 lg:hidden">
              <div className="flex items-center gap-3 rounded-2xl bg-[#070f22] px-4 py-3 text-white">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue">
                  <IconShield className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[14px] font-bold">{a.brand}</p>
                  <p className="text-[12px] text-white/60">{a.roles[role]}</p>
                </div>
              </div>
              <nav aria-label={a.navLabel} className="no-scrollbar -mx-4 mt-3 overflow-x-auto px-4 sm:-mx-6 sm:px-6">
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
                            active ? "border-[#070f22] bg-[#070f22] font-semibold text-white" : "border-line bg-white font-medium text-ink-soft",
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
    </AdminContext.Provider>
  );
}
