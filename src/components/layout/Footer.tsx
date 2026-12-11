"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { IconMail } from "@/components/icons";
import { AutivaLogo } from "@/components/layout/AutivaLogo";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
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
        className="text-white/75 transition-colors duration-200 hover:text-white"
      >
        {children}
      </Link>
    </li>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <nav aria-label={title}>
      <p className="eyebrow eyebrow-dark">{title}</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        {links.map((item) => (
          <FooterLink key={item.href + item.label} href={item.href}>
            {item.label}
          </FooterLink>
        ))}
      </ul>
    </nav>
  );
}

export function Footer() {
  const t = useT();
  const f = t.footer2;

  const columns = [
    {
      title: f.buySell,
      links: [
        { href: "/search?category=buy", label: t.nav.buy },
        { href: "/sell", label: t.nav.publish },
        { href: "/search/filters", label: f.advanced },
      ],
    },
    {
      title: f.services,
      links: [
        { href: "/categories/location", label: t.nav.rentals },
        { href: "/categories/lease-takeover", label: t.nav.leaseTakeover },
        { href: "/categories/location-particulier", label: t.nav.privateRental },
        { href: "/categories/inspection", label: t.nav.inspection },
      ],
    },
    {
      title: f.tools,
      links: [
        { href: "/comparer", label: f.compare },
        { href: "/favoris", label: f.favorites },
      ],
    },
    {
      title: f.aboutTitle,
      links: [
        { href: "/a-propos", label: t.footer.about },
        { href: "/faq", label: t.footer.faq },
        { href: "/contact", label: f.contactTitle },
      ],
    },
  ];

  return (
    <footer className="relative mt-auto bg-blue-navy text-white">
      {/* Filigrane : le « A » d'Autiva, très discret (découpé à la taille du pied de page) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <svg
          viewBox="0 0 48 48"
          className="absolute -right-16 -bottom-24 h-[26rem] w-[26rem] text-white opacity-[0.035]"
        >
          <path d="M24 6L42 42H34.2L30.6 33.2H17.4L13.8 42H6L24 6Z" fill="currentColor" />
        </svg>
      </div>

      <div className="relative mx-auto grid max-w-[1400px] gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.3fr_2.7fr] lg:gap-12 lg:px-8">
        {/* À propos + contact */}
        <div>
          <Link href="/" aria-label="Autiva" className="inline-flex rounded-lg">
            <AutivaLogo variant="dark" size="lg" />
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-white/70">
            {f.aboutText}
          </p>
          <Link
            href="/contact"
            className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-4 py-2 text-sm font-semibold text-white transition-colors duration-200 hover:border-white/40 hover:bg-white/[0.12]"
          >
            <IconMail className="h-4 w-4" />
            {f.contactCta}
          </Link>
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

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          {columns.map((col) => (
            <FooterColumn key={col.title} title={col.title} links={col.links} />
          ))}
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-[1400px] flex-col gap-3 px-4 py-4 text-xs text-white/60 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>
            © 2026 Autiva. {t.footer.rights}
          </span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/confidentialite" className="transition-colors duration-200 hover:text-white">
              {t.footer.privacy}
            </Link>
            <Link href="/conditions" className="transition-colors duration-200 hover:text-white">
              {t.footer.terms}
            </Link>
            <span className="inline-flex items-center gap-2">
              <span className="sr-only">{f.language}</span>
              <LanguageSwitcher direction="up" />
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
