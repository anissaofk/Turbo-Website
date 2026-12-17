"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  IconBuilding,
  IconHeart,
  IconHome,
  IconList,
  IconLogout,
  IconPlus,
  IconSettings,
  IconShield,
  IconUser,
} from "@/components/icons";
import { useT } from "@/i18n/LanguageProvider";
import { displayName, initials, useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";

type Icon = (props: React.SVGProps<SVGSVGElement>) => React.ReactNode;


/** Entrées du menu de compte, partagées avec le menu mobile de l'en-tête. */
export function useAccountLinks() {
  const t = useT();
  const auth = useAuth();
  const m = t.auth.menu;
  if (auth.status === "signedIn") {
    return {
      signedIn: true as const,
      items: [
        // Menu adapté au compte : accès à Autiva Business pour les membres d'une entreprise.
        // Administration : seulement pour l'équipe Autiva (rôle lu en base).
        ...(auth.isAdmin ? [{ key: "admin", href: "/admin", label: m.adminSpace, icon: IconShield as Icon }] : []),
        ...(auth.memberships.length
          ? [{ key: "business", href: "/pro", label: m.business, icon: IconBuilding as Icon }]
          : []),
        { key: "space", href: "/compte", label: m.mySpace, icon: IconHome as Icon },
        { key: "favorites", href: "/compte/favoris", label: m.favorites, icon: IconHeart as Icon },
        { key: "listings", href: "/compte/annonces", label: m.myListings, icon: IconList as Icon },
        { key: "settings", href: "/compte/parametres", label: m.settings, icon: IconSettings as Icon },
      ],
    };
  }
  return {
    signedIn: false as const,
    items: [
      { key: "signIn", href: "/connexion", label: m.signIn, icon: IconUser as Icon },
      { key: "signUp", href: "/inscription", label: m.signUp, icon: IconPlus as Icon },
      { key: "business", href: "/business", label: m.discoverBusiness, icon: IconBuilding as Icon },
    ],
  };
}

export function Avatar({ size = "md" }: { size?: "sm" | "md" }) {
  const auth = useAuth();
  const dims = size === "sm" ? "h-8 w-8 text-[12px]" : "h-10 w-10 text-[13.5px]";
  if (auth.profile?.avatar_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={auth.profile.avatar_url} alt="" className={cn(dims, "rounded-full object-cover")} />;
  }
  return (
    <span
      aria-hidden
      className={cn(
        dims,
        "flex items-center justify-center rounded-full bg-gradient-to-br from-blue to-blue-deep font-bold text-white",
      )}
    >
      {initials(auth)}
    </span>
  );
}

export function ProfileMenu() {
  const t = useT();
  const m = t.auth.menu;
  const auth = useAuth();
  const router = useRouter();
  const links = useAccountLinks();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const name = displayName(auth);
  const signedIn = auth.status === "signedIn";

  async function signOut() {
    setOpen(false);
    await auth.signOut();
    router.push("/connexion?signedOut=1");
  }

  return (
    <div ref={ref} className="relative hidden sm:block">
      <button
        type="button"
        aria-label={signedIn ? `${m.label} — ${name}` : t.nav.profile}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={cn("btn-icon", signedIn && "overflow-hidden p-0")}
      >
        {signedIn ? <Avatar /> : <IconUser className="h-[18px] w-[18px]" />}
      </button>

      {open && (
        <div
          role="menu"
          aria-label={m.label}
          className="animate-fade absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-soft-lg"
        >
          {signedIn ? (
            <div className="flex items-center gap-3 border-b border-line px-3 pt-2.5 pb-3.5">
              <Avatar />
              <div className="min-w-0">
                <p className="truncate font-display text-[15px] font-bold text-ink">{name}</p>
                <p className="truncate text-[12.5px] text-muted">
                  {auth.isAdmin
                    ? m.admin
                    : auth.profile?.account_type === "professional"
                      ? m.proPending
                      : m.individual}
                </p>
              </div>
            </div>
          ) : auth.status === "disabled" ? (
            <p className="border-b border-line px-3 py-3 text-[13px] leading-relaxed text-muted">{m.unavailable}</p>
          ) : null}

          <div className="py-1">
            {links.items.map((item) => {
              const Icon = item.icon;
              const disabled = item.href === null || auth.status === "disabled" || auth.status === "loading";
              const row = (
                <>
                  <Icon className="h-[18px] w-[18px] text-muted" />
                  <span className="flex-1">{item.label}</span>
                  {item.href === null && (
                    <span className="rounded-full bg-paper-deep px-2 py-0.5 text-[11px] font-semibold text-muted">
                      {m.soon}
                    </span>
                  )}
                </>
              );
              const cls = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px]";
              // « Découvrir Autiva Business » reste accessible même sans comptes.
              if (item.href && (!disabled || item.key === "business")) {
                return (
                  <Link
                    key={item.key}
                    role="menuitem"
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(cls, "font-medium text-ink-soft transition-colors hover:bg-blue-tint hover:text-ink")}
                  >
                    {row}
                  </Link>
                );
              }
              return (
                <span key={item.key} role="menuitem" aria-disabled="true" className={cn(cls, "cursor-default text-muted")}>
                  {row}
                </span>
              );
            })}
          </div>

          {signedIn && (
            <div className="border-t border-line pt-1">
              <button
                type="button"
                role="menuitem"
                onClick={signOut}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[14px] font-medium text-ink-soft transition-colors hover:bg-red-50 hover:text-red-700"
              >
                <IconLogout className="h-[18px] w-[18px]" />
                {m.signOut}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
