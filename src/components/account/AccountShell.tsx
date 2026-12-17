"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { IconCalculator,
  IconBell,
  IconCalendar,
  IconChat,
  IconChevron,
  IconCompare,
  IconHeart,
  IconHome,
  IconSearch,
  IconSettings,
  IconTag,
} from "@/components/icons";
import { AuthSpinner } from "@/components/auth/AuthUi";
import { AuthUnavailable } from "@/components/auth/AuthUnavailable";
import { useT } from "@/i18n/LanguageProvider";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";

type Icon = (props: React.SVGProps<SVGSVGElement>) => ReactNode;

export function useAccountNav() {
  const n = useT().dash.nav;
  return [
    { href: "/compte", label: n.overview, icon: IconHome as Icon },
    { href: "/compte/favoris", label: n.favorites, icon: IconHeart as Icon },
    { href: "/compte/recherches", label: n.searches, icon: IconSearch as Icon },
    { href: "/compte/alertes", label: n.alerts, icon: IconBell as Icon },
    { href: "/compte/annonces", label: n.listings, icon: IconTag as Icon },
    { href: "/compte/comparaisons", label: n.comparisons, icon: IconCompare as Icon },
    { href: "/compte/simulations", label: n.simulations, icon: IconCalculator as Icon },
    { href: "/compte/messages", label: n.messages, icon: IconChat as Icon, soon: true },
    { href: "/compte/rendez-vous", label: n.appointments, icon: IconCalendar as Icon, soon: true },
    { href: "/compte/parametres", label: n.settings, icon: IconSettings as Icon },
  ];
}

const COLLAPSE_KEY = "autiva-account-sidebar";
export const DELETED_FLAG = "autiva-account-deleted";

function isActive(pathname: string, href: string) {
  const path = pathname.replace(/\/$/, "");
  return href === "/compte" ? path === "/compte" : path === href || path.startsWith(`${href}/`);
}

/** Cadre de l'espace personnel : accès réservé, menu latéral, navigation mobile. */
export function AccountShell({ children }: { children: ReactNode }) {
  const t = useT();
  const auth = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const nav = useAccountNav();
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
      const deleted = window.sessionStorage.getItem(DELETED_FLAG) === "1";
      window.sessionStorage.removeItem(DELETED_FLAG);
      router.replace(
        deleted
          ? "/connexion?deleted=1"
          : auth.signedOutByUser
            ? "/connexion?signedOut=1"
            : `/connexion?next=${encodeURIComponent(pathname)}`,
      );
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
    <div className="mx-auto max-w-[1400px] px-4 pt-4 pb-16 sm:px-6 lg:flex lg:gap-8 lg:px-8 lg:pt-8">
      {/* Ordinateur : menu latéral rétractable */}
      <aside
        className={cn(
          "hidden shrink-0 transition-[width] duration-200 lg:block",
          collapsed ? "w-[4.25rem]" : "w-64",
        )}
      >
        <nav aria-label={t.dash.navLabel} className="sticky top-[94px] rounded-2xl border border-line bg-white p-2">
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
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] transition-colors",
                      active
                        ? "bg-blue-soft font-semibold text-blue-deep"
                        : "font-medium text-ink-soft hover:bg-paper-deep hover:text-ink",
                    )}
                  >
                    <item.icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-blue" : "text-muted")} />
                    {!collapsed && (
                      <>
                        <span className="flex-1 truncate">{item.label}</span>
                        {item.soon && (
                          <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[10.5px] font-semibold text-muted">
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
          <button
            type="button"
            onClick={toggle}
            aria-label={collapsed ? t.dash.expand : t.dash.collapse}
            aria-expanded={!collapsed}
            className="mt-2 flex w-full items-center gap-3 rounded-xl border-t border-line px-3 pt-3 pb-2 text-[13px] font-medium text-muted transition-colors hover:text-ink"
          >
            <IconChevron className={cn("h-4 w-4 shrink-0 transition-transform", collapsed ? "" : "rotate-180")} />
            {!collapsed && t.dash.collapse}
          </button>
        </nav>
      </aside>

      {/* Téléphone / tablette : onglets défilants */}
      <nav aria-label={t.dash.navLabel} className="no-scrollbar -mx-4 mb-6 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:hidden">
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
                    active
                      ? "border-blue bg-blue-soft font-semibold text-blue-deep"
                      : "border-line bg-white font-medium text-ink-soft",
                  )}
                >
                  <item.icon className={cn("h-4 w-4", active ? "text-blue" : "text-muted")} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** En-tête de section de l'espace personnel. */
export function PageHead({
  title,
  subtitle,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-[1.6rem] leading-tight font-bold tracking-tight text-ink sm:text-[1.75rem]">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-[15px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

/** État vide : jamais de données fictives à la place. */
export function EmptyState({
  icon: Icon,
  title,
  copy,
  action,
}: {
  icon: Icon;
  title: ReactNode;
  copy?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white px-6 py-14 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-soft text-blue">
        <Icon className="h-6 w-6" />
      </span>
      <h2 className="mt-4 font-display text-[1.1rem] font-bold text-ink">{title}</h2>
      {copy && <p className="mt-1.5 max-w-md text-[14.5px] leading-relaxed text-muted">{copy}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-line bg-white p-5 sm:p-6", className)}>
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="font-display text-[1.08rem] font-bold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
