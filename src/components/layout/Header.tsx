"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import {
  IconCalendar,
  IconCar,
  IconHeart,
  IconHome,
  IconLogout,
  IconPlus,
  IconSwap,
  IconTag,
  IconUsers,
  IconWrench,
} from "@/components/icons";
import { AutivaLogo } from "@/components/layout/AutivaLogo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Avatar, ProfileMenu, useAccountLinks } from "@/components/auth/ProfileMenu";
import { useT } from "@/i18n/LanguageProvider";
import { displayName, useAuth } from "@/lib/auth/AuthProvider";
import { useFavorites } from "@/lib/garage";
import { cn } from "@/lib/utils";

/*
 * Catégorie active (?category=…) partagée via un mini-store.
 * useSearchParams impose un <Suspense> ; si tout l'en-tête était dedans, il
 * s'hydraterait APRÈS le changement de langue → erreur d'hydratation.
 * Seul ce petit composant invisible est donc dans le <Suspense>.
 */
const categoryStore = {
  value: null as string | null,
  listeners: new Set<() => void>(),
};

function subscribeCategory(listener: () => void) {
  categoryStore.listeners.add(listener);
  return () => {
    categoryStore.listeners.delete(listener);
  };
}

function getCategory() {
  return categoryStore.value;
}

function getServerCategory() {
  return null;
}

function ActiveCategorySync() {
  const category = useSearchParams().get("category");
  useEffect(() => {
    categoryStore.value = category;
    categoryStore.listeners.forEach((listener) => listener());
  }, [category]);
  return null;
}

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const activeCategory = useSyncExternalStore(
    subscribeCategory,
    getCategory,
    getServerCategory,
  );
  const t = useT();
  const favorites = useFavorites();

  // Ombre légère dès qu'on a défilé
  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 4);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const nav = [
    {
      href: "/search?category=buy",
      label: t.nav.buy,
      icon: IconCar,
      category: "buy",
    },
    { href: "/sell", label: t.nav.sell, icon: IconTag },
    {
      href: "/categories/location",
      label: t.nav.rentals,
      icon: IconCalendar,
    },
    {
      href: "/categories/lease-takeover",
      label: t.nav.leaseTakeover,
      icon: IconSwap,
    },
    {
      href: "/categories/location-particulier",
      label: t.nav.privateRental,
      icon: IconUsers,
    },
    {
      href: "/categories/inspection",
      label: t.nav.inspection,
      icon: IconWrench,
    },
  ];

  function active(href: string, category?: string) {
    if (category === "buy") {
      return (
        pathname.startsWith("/search") &&
        (activeCategory === "buy" ||
          activeCategory === "neuf" ||
          activeCategory === "usage")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b backdrop-blur-xl backdrop-saturate-150 transition-[background-color,box-shadow,border-color] duration-300",
        scrolled
          ? "border-line/90 bg-white/90 shadow-[0_6px_24px_-12px_rgba(15,23,42,0.18)]"
          : "border-line/60 bg-white/80",
      )}
    >
      <Suspense fallback={null}>
        <ActiveCategorySync />
      </Suspense>
      <div className="mx-auto flex h-[70px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          aria-label="Autiva"
          className="flex shrink-0 items-center rounded-lg transition-opacity hover:opacity-80"
          onClick={() => setOpen(false)}
        >
          <AutivaLogo size="lg" />
        </Link>

        <nav className="hidden min-w-0 items-center gap-1 xl:flex">
          {nav.map((item) => {
            const isActive = active(item.href, item.category);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "nav-link relative rounded-full px-3.5 py-2 text-[14px] whitespace-nowrap transition-colors duration-200",
                  isActive
                    ? "font-semibold text-blue-deep"
                    : "font-semibold text-ink hover:text-blue-deep",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/sell"
            className="btn-primary h-10 min-h-0 px-3.5 text-[13.5px] whitespace-nowrap sm:px-4"
            aria-label={t.nav.publish}
          >
            <IconPlus className="h-4 w-4" strokeWidth={2.4} />
            <span className="hidden sm:inline 2xl:hidden">
              {t.nav.publishShort}
            </span>
            <span className="hidden 2xl:inline">{t.nav.publish}</span>
          </Link>

          <span aria-hidden className="mx-1 hidden h-6 w-px bg-line sm:block" />

          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>
          <Link
            href="/favoris"
            aria-label={t.garage.favorites}
            title={t.garage.favorites}
            className="btn-icon relative"
          >
            <IconHeart className="h-[18px] w-[18px]" />
            {favorites.ids.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] rounded-full bg-blue px-1 text-center text-[10px] leading-[18px] font-bold text-white">
                {favorites.ids.length}
              </span>
            )}
          </Link>
          <ProfileMenu />
          <button
            type="button"
            className="btn-icon flex-col gap-1.5 xl:hidden"
            aria-expanded={open}
            aria-label={t.nav.menu}
            onClick={() => setOpen((v) => !v)}
          >
            <span
              className={cn(
                "block h-0.5 w-[18px] rounded-full bg-blue-navy transition-transform duration-200",
                open && "translate-y-1 rotate-45",
              )}
            />
            <span
              className={cn(
                "block h-0.5 w-[18px] rounded-full bg-blue-navy transition-transform duration-200",
                open && "-translate-y-1 -rotate-45",
              )}
            />
          </button>
        </div>
      </div>

      {open && (
        <div className="animate-fade border-t border-line bg-white px-4 pt-3 pb-5 shadow-soft xl:hidden">
          <div className="flex flex-col gap-0.5">
            <MobileLink
              href="/"
              label={t.nav.home}
              icon={IconHome}
              active={pathname === "/"}
              onNavigate={() => setOpen(false)}
            />
            {nav.map((item) => (
              <MobileLink
                key={item.href}
                href={item.href}
                label={item.label}
                icon={item.icon}
                active={active(item.href, item.category)}
                onNavigate={() => setOpen(false)}
              />
            ))}
          </div>

          <div className="mt-1 border-t border-line pt-1">
            <MobileLink
              href="/favoris"
              label={t.garage.favTitle}
              icon={IconHeart}
              active={pathname === "/favoris"}
              onNavigate={() => setOpen(false)}
            />
          </div>

          <MobileAccount pathname={pathname} onNavigate={() => setOpen(false)} />

          <Link
            href="/sell"
            onClick={() => setOpen(false)}
            className="btn-primary mt-4 w-full"
          >
            <IconPlus className="h-4 w-4" strokeWidth={2.4} />
            {t.nav.publish}
          </Link>

          <div className="mt-4 flex items-center justify-between border-t border-line px-1 pt-4">
            <span className="text-xs font-semibold tracking-[0.08em] text-muted uppercase">
              {t.nav.language}
            </span>
            <LanguageSwitcher />
          </div>
        </div>
      )}
    </header>
  );
}

function MobileLink({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactNode;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] transition-colors",
        active
          ? "bg-blue-soft font-semibold text-blue-deep"
          : "font-medium text-ink-soft hover:bg-paper-deep hover:text-ink",
      )}
    >
      <Icon
        className={cn("h-[18px] w-[18px]", active ? "text-blue" : "text-muted")}
      />
      {label}
    </Link>
  );
}

/** Compte dans le menu mobile (l'icône de profil est masquée sur téléphone). */
function MobileAccount({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate: () => void;
}) {
  const t = useT();
  const auth = useAuth();
  const router = useRouter();
  const links = useAccountLinks();
  return (
    <div className="mt-1 border-t border-line pt-3">
      {links.signedIn ? (
        <div className="flex items-center gap-3 px-3 pb-2">
          <Avatar size="sm" />
          <span className="truncate font-display text-[15px] font-bold text-ink">
            {displayName(auth)}
          </span>
        </div>
      ) : (
        <p className="px-3 pb-1 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
          {t.auth.menu.label}
        </p>
      )}
      {auth.status === "disabled" && (
        <p className="px-3 pb-2 text-[13px] leading-relaxed text-muted">{t.auth.menu.unavailable}</p>
      )}
      {links.items
        .filter((item) => item.key !== "favorites")
        .map((item) =>
          item.href && (auth.status !== "disabled" || item.key === "business") ? (
            <MobileLink
              key={item.key}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={pathname === item.href}
              onNavigate={onNavigate}
            />
          ) : (
            <span
              key={item.key}
              aria-disabled="true"
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium text-muted"
            >
              <item.icon className="h-[18px] w-[18px]" />
              <span className="flex-1">{item.label}</span>
              {item.href === null && (
                <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[11px] font-semibold">
                  {t.auth.menu.soon}
                </span>
              )}
            </span>
          ),
        )}
      {links.signedIn && (
        <button
          type="button"
          onClick={async () => {
            onNavigate();
            await auth.signOut();
            router.push("/connexion?signedOut=1");
          }}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-medium text-ink-soft hover:bg-red-50 hover:text-red-700"
        >
          <IconLogout className="h-[18px] w-[18px] text-muted" />
          {t.auth.menu.signOut}
        </button>
      )}
    </div>
  );
}
