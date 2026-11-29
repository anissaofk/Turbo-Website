"use client";

import Link from "next/link";
import { useT } from "@/i18n/LanguageProvider";

export type InfoPageId = "about" | "faq" | "contact" | "privacy" | "terms";

const CONTACT_EMAIL = "hello@autiva.ca";

/** Page d'information simple (À propos, FAQ, Contact, Confidentialité, Conditions). */
export function InfoPageView({ page }: { page: InfoPageId }) {
  const t = useT();
  const content = t.info.pages[page];
  const isContact = page === "contact";

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-20">
      <div className="animate-rise">
        <p className="eyebrow">{t.info.eyebrow}</p>
        <h1 className="mt-3 title-page">{content.title}</h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
          {content.intro}
        </p>
      </div>

      <div className="card-soft animate-rise delay-1 mt-10 p-6 sm:p-8">
        {isContact ? (
          <>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">
              {t.info.emailLabel}
            </p>
            <p className="mt-1 font-display text-2xl font-bold tracking-tight text-blue-navy">
              {CONTACT_EMAIL}
            </p>
          </>
        ) : (
          <>
            <h2 className="title-block">{t.info.soonTitle}</h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              {t.info.soonCopy}
            </p>
          </>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <a href={`mailto:${CONTACT_EMAIL}`} className="btn-primary">
            {t.info.writeUs}
          </a>
          {!isContact && (
            <Link href="/contact" className="btn-secondary">
              {t.footer.contact}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
