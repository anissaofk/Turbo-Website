"use client";

import Link from "next/link";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { CarThumb } from "@/components/account/bits";
import { IconBuilding, IconCheck, IconChevron, IconUser } from "@/components/icons";
import { useLanguage } from "@/i18n/LanguageProvider";
import { listingTitle, useMyListings } from "@/lib/account/listings";
import { useAuth } from "@/lib/auth/AuthProvider";
import { cn } from "@/lib/utils";

const STEPS = ["identity", "specs", "condition", "photos", "price", "review"] as const;

/**
 * Accueil de la vente : particulier ou professionnel. Une fois connecté, le
 * parcours correspondant au compte est mis en avant (les droits restent
 * vérifiés par la base).
 */
export function SellLanding() {
  const { t, locale } = useLanguage();
  const s = t.sell;
  const auth = useAuth();
  const signedIn = auth.status === "signedIn";
  const membership = auth.memberships[0] ?? null;
  const detected = !signedIn ? null : membership ? "pro" : "individual";
  const mine = useMyListings();
  const drafts = (mine.data ?? []).filter((l) => l.status === "draft").slice(0, 3);
  const dateFmt = new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA", {
    dateStyle: "medium",
  });

  const individualActions = signedIn ? (
    <Link href="/sell/annonce" className="btn-primary w-full sm:w-auto">
      {s.start}
      <IconChevron className="h-4 w-4" />
    </Link>
  ) : (
    <>
      <Link href={`/connexion?next=${encodeURIComponent("/sell/annonce")}`} className="btn-primary w-full sm:w-auto">
        {s.signInToStart}
      </Link>
      <Link href="/inscription" className="btn-secondary w-full sm:w-auto">
        {s.createAccount}
      </Link>
    </>
  );

  const proActions = membership ? (
    membership.organization.verification === "verified" ? (
      <Link href="/pro/inventaire/editer" className="btn-primary w-full sm:w-auto">
        {s.proOpen}
        <IconChevron className="h-4 w-4" />
      </Link>
    ) : (
      <Link href="/pro" className="btn-secondary w-full sm:w-auto">
        {s.proGoToSpace}
      </Link>
    )
  ) : signedIn ? (
    <Link href="/business" className="btn-secondary w-full sm:w-auto">
      {s.proDiscover}
    </Link>
  ) : (
    <>
      <Link href={`/connexion?next=${encodeURIComponent("/pro/inventaire/editer")}`} className="btn-primary w-full sm:w-auto">
        {s.proSignIn}
      </Link>
      <Link href="/business" className="btn-secondary w-full sm:w-auto">
        {s.proDiscover}
      </Link>
    </>
  );

  const proNote = membership
    ? membership.organization.verification === "verified"
      ? s.proConnected.replace("{org}", membership.organization.commercial_name)
      : s.proPending
    : signedIn
      ? s.proNotMember
      : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
      <div className="animate-rise max-w-2xl">
        <p className="eyebrow">{s.eyebrow}</p>
        <h1 className="mt-2 title-page">{s.heading}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">{s.subtitle}</p>
      </div>

      <h2 className="mt-10 text-[13px] font-semibold tracking-[0.08em] text-muted uppercase">{s.who}</h2>
      <div className="mt-4 grid gap-5 md:grid-cols-2">
        <PathCard
          icon={IconUser}
          title={s.individual.title}
          copy={s.individual.copy}
          points={[s.individual.p1, s.individual.p2, s.individual.p3]}
          recommended={detected === "individual"}
          note={signedIn && detected === "pro" ? s.individualAlsoPro : null}
          actions={individualActions}
        />
        <PathCard
          icon={IconBuilding}
          title={s.pro.title}
          copy={s.pro.copy}
          points={[s.pro.p1, s.pro.p2, s.pro.p3]}
          recommended={detected === "pro"}
          note={proNote}
          actions={proActions}
        />
      </div>

      {drafts.length > 0 && (
        <section className="animate-rise mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="title-block">{s.drafts}</h2>
              <p className="mt-1 text-[14px] text-muted">{s.draftsCopy}</p>
            </div>
            <Link href="/compte/annonces" className="text-[14px] font-semibold text-blue hover:text-blue-deep">
              {s.allListings}
            </Link>
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {drafts.map((l) => (
              <li key={l.id}>
                <Link
                  href={`/sell/annonce?id=${l.id}`}
                  className="group flex items-center gap-3.5 rounded-2xl border border-line bg-white p-3 transition-[border-color,box-shadow] hover:border-blue/40 hover:shadow-soft"
                >
                  <span className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-paper-deep">
                    {l.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.cover} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <CarThumb className="h-full w-full" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14.5px] font-semibold text-ink">
                      {listingTitle(l, t.dash.listings.untitled)}
                    </span>
                    <span className="block text-[12.5px] text-muted">
                      {s.updated.replace("{date}", dateFmt.format(new Date(l.updated_at)))}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1 text-[13px] font-semibold text-blue">
                      {s.resume}
                      <IconChevron className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-14">
        <h2 className="title-block">{s.howTitle}</h2>
        <p className="mt-1 max-w-2xl text-[14px] text-muted">{s.howCopy}</p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((k, i) => (
            <li key={k} className="flex gap-3.5 rounded-2xl border border-line bg-white p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-soft font-display text-[15px] font-bold text-blue-deep">
                {i + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold text-ink">{t.dash.editor.steps[k]}</span>
                <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{t.dash.editor.stepIntro[k]}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function PathCard({
  icon: Icon,
  title,
  copy,
  points,
  recommended,
  note,
  actions,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  copy: string;
  points: string[];
  recommended: boolean;
  note: string | null;
  actions: ReactNode;
}) {
  const s = useLanguage().t.sell;
  return (
    <article
      className={cn(
        "animate-rise relative flex flex-col rounded-3xl border bg-white p-6 transition-shadow sm:p-7",
        recommended ? "border-blue shadow-[0_18px_40px_-24px_rgba(0,98,255,0.55)] ring-1 ring-blue" : "border-line",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "flex h-12 w-12 items-center justify-center rounded-2xl",
            recommended ? "bg-blue text-white" : "bg-blue-navy text-white",
          )}
        >
          <Icon className="h-6 w-6" />
        </span>
        {recommended && (
          <span className="rounded-full bg-blue-soft px-2.5 py-1 text-[12px] font-semibold text-blue-deep">
            {s.recommended}
          </span>
        )}
      </div>
      <h3 className="mt-5 font-display text-[1.35rem] font-bold text-ink">{title}</h3>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{copy}</p>
      <ul className="mt-5 space-y-2.5">
        {points.map((p) => (
          <li key={p} className="flex gap-2.5 text-[14.5px] text-ink-soft">
            <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue" strokeWidth={2.6} />
            {p}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">
        {note && <p className="mb-4 rounded-xl border border-line bg-paper-deep/60 px-3.5 py-2.5 text-[13.5px] text-ink-soft">{note}</p>}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">{actions}</div>
      </div>
    </article>
  );
}
