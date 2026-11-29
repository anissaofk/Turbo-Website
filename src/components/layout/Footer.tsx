"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { AutivaLogo } from "@/components/layout/AutivaLogo";
import { useT } from "@/i18n/LanguageProvider";

/**
 * Comptes Autiva sur les réseaux sociaux.
 * Remplacez "#" par l'adresse du compte (ex. "https://instagram.com/autiva").
 */
const SOCIAL_LINKS = [
  { name: "Instagram", href: "#", icon: "instagram" },
  { name: "Facebook", href: "#", icon: "facebook" },
  { name: "TikTok", href: "#", icon: "tiktok" },
] as const;

const SOCIAL_ICONS: Record<(typeof SOCIAL_LINKS)[number]["icon"], ReactNode> = {
  instagram: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="3.8" />
      <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  facebook: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden>
      <path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H8v3h2.5V21h3Z" />
    </svg>
  ),
  tiktok: (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="currentColor" aria-hidden>
      <path d="M16.6 3h-3v11.9a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.3a5.7 5.7 0 1 0 4.8 5.6V9a7 7 0 0 0 4 1.3V7.2a4 4 0 0 1-4-4.2Z" />
    </svg>
  ),
};

function FooterLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="text-white/70 transition-colors duration-150 hover:text-white"
      >
        {children}
      </Link>
    </li>
  );
}

export function Footer() {
  const t = useT();

  const explore = [
    { href: "/search?category=buy", label: t.nav.buy },
    { href: "/sell", label: t.nav.sell },
    { href: "/categories/location", label: t.footer.rental },
    { href: "/categories/lease-takeover", label: t.nav.leaseTakeover },
    { href: "/categories/inspection", label: t.nav.inspection },
  ];

  const company = [
    { href: "/a-propos", label: t.footer.about },
    { href: "/faq", label: t.footer.faq },
    { href: "/contact", label: t.footer.contact },
    { href: "/confidentialite", label: t.footer.privacy },
    { href: "/conditions", label: t.footer.terms },
  ];

  return (
    <footer className="relative mt-auto overflow-hidden bg-blue-navy text-white">
      {/* Filigrane : le « A » d'Autiva, très discret */}
      <svg
        aria-hidden
        viewBox="0 0 48 48"
        className="pointer-events-none absolute -right-16 -bottom-24 h-[26rem] w-[26rem] text-white opacity-[0.035]"
      >
        <path d="M24 6L42 42H34.2L30.6 33.2H17.4L13.8 42H6L24 6Z" fill="currentColor" />
      </svg>

      <div className="relative mx-auto grid max-w-[1400px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] md:gap-8 lg:px-8">
        {/* Marque + réseaux */}
        <div>
          <Link href="/" aria-label="Autiva" className="inline-flex rounded-lg">
            <AutivaLogo variant="dark" size="lg" />
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/60">
            {t.footer.tagline}
          </p>
          <ul aria-label={t.footer.social} className="mt-6 flex items-center gap-2">
            {SOCIAL_LINKS.map((item) => (
              <li key={item.name}>
                <a
                  href={item.href}
                  aria-label={item.name}
                  target={item.href.startsWith("http") ? "_blank" : undefined}
                  rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined}
                  className="btn-icon is-dark h-9 w-9"
                >
                  {SOCIAL_ICONS[item.icon]}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Liens : 2 colonnes côte à côte sur mobile */}
        <div className="grid grid-cols-2 gap-8 md:contents">
          <nav aria-label={t.footer.explore}>
            <p className="eyebrow eyebrow-dark">{t.footer.explore}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {explore.map((item) => (
                <FooterLink key={item.href} href={item.href}>
                  {item.label}
                </FooterLink>
              ))}
            </ul>
          </nav>

          <nav aria-label={t.footer.company}>
            <p className="eyebrow eyebrow-dark">{t.footer.company}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {company.map((item) => (
                <FooterLink key={item.href} href={item.href}>
                  {item.label}
                </FooterLink>
              ))}
            </ul>
          </nav>
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-1 px-4 py-4 text-xs text-white/45 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            © 2026 Autiva. {t.footer.rights}
          </span>
          <span>{t.footer.powered}</span>
        </div>
      </div>
    </footer>
  );
}
