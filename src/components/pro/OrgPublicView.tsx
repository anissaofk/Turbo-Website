"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconCar, IconGlobe, IconMail, IconPin, IconShield } from "@/components/icons";
import { AuthSpinner, Notice } from "@/components/auth/AuthUi";
import { formatters } from "@/components/search/activeFilters";
import { useLanguage } from "@/i18n/LanguageProvider";
import { listingTitle, withSignedUrls, type ListingPhoto } from "@/lib/account/listings";
import { useRemote } from "@/lib/account/useRemote";
import { getSupabase } from "@/lib/auth/client";
import { DAYS, type Hours } from "@/lib/pro/data";

type PublicOrg = {
  id: string;
  slug: string;
  kind: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  services: string[];
  website: string | null;
  phone: string | null;
  email: string | null;
  verified: boolean;
  establishments: {
    id: string; name: string; address: string | null; postal_code: string | null; city: string | null;
    province: string; phone: string | null; email: string | null; hours: Hours; is_main: boolean;
  }[];
  listings: {
    id: string; year: number | null; make: string | null; model: string | null; trim_level: string | null;
    price: number | null; mileage_km: number | null; city: string | null; cover: string | null; coverUrl?: string;
  }[];
};

/**
 * Page publique d'une entreprise : visible de tous seulement après la
 * vérification par Autiva (aperçu réservé aux membres avant).
 */
export function OrgPublicView() {
  const { t, locale } = useLanguage();
  const o = t.pro.publicPage;
  const slug = useSearchParams().get("id");
  const fmt = formatters(locale);
  const page = useRemote<PublicOrg | null>(slug ? `public-org:${slug}` : null, async () => {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data, error } = await supabase.rpc("public_organization", { p_slug: slug });
    if (error) throw error;
    const org = data as PublicOrg | null;
    if (!org) return null;
    const signed = await withSignedUrls(
      org.listings.filter((l) => l.cover).map((l) => ({ id: l.id, listing_id: l.id, path: l.cover!, position: 0 }) as ListingPhoto),
    );
    return { ...org, listings: org.listings.map((l) => ({ ...l, coverUrl: signed.find((s) => s.listing_id === l.id)?.url })) };
  });

  if (!slug || (!page.loading && !page.data)) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="font-display text-[1.5rem] font-bold text-ink">{o.notFoundTitle}</h1>
        <p className="mt-2 text-[15px] text-muted">{o.notFoundCopy}</p>
        <Link href="/search?category=buy" className="btn-primary mt-6">{o.browse}</Link>
      </div>
    );
  }
  if (!page.data) return <div className="py-24"><AuthSpinner label={t.dash.loading} /></div>;

  const org = page.data;
  const ps = t.auth.proSignup;

  return (
    <div className="mx-auto max-w-[1200px] px-4 pt-6 pb-16 sm:px-6 lg:px-8">
      {!org.verified && (
        <div className="mb-5">
          <Notice tone="info">{o.previewNote}</Notice>
        </div>
      )}
      <header className="overflow-hidden rounded-3xl border border-line bg-white">
        <div className="aspect-[3/1] max-h-[320px] w-full bg-gradient-to-br from-blue-navy to-blue-deep">
          {org.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={org.cover_url} alt="" className="h-full w-full object-cover" />
          )}
        </div>
        <div className="flex flex-col gap-5 px-5 pb-6 sm:flex-row sm:items-end sm:px-8">
          <div className="-mt-12 flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-white shadow-sm">
            {org.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={org.logo_url} alt={o.logoAlt.replace("{name}", org.name)} className="h-full w-full object-contain" />
            ) : (
              <span className="font-display text-[2rem] font-bold text-blue">{org.name.charAt(0)}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-[1.7rem] leading-tight font-bold tracking-tight text-ink sm:text-[2rem]">{org.name}</h1>
              {/* Badge seulement après une vérification réelle */}
              {org.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[12.5px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <IconShield className="h-3.5 w-3.5" />
                  {o.verified}
                </span>
              )}
            </div>
            <p className="mt-1 text-[14.5px] text-muted">{ps.kinds[org.kind as keyof typeof ps.kinds] ?? ""}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {org.phone && <a href={`tel:${org.phone.replace(/[^\d+]/g, "")}`} className="btn-primary">{o.call}</a>}
            {org.email && <a href={`mailto:${org.email}`} className="btn-secondary"><IconMail className="h-4 w-4" />{o.email}</a>}
            {org.website && (
              <a href={org.website} target="_blank" rel="noopener noreferrer nofollow" className="btn-secondary">
                <IconGlobe className="h-4 w-4" />
                {o.website}
              </a>
            )}
          </div>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {org.description && (
            <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
              <h2 className="font-display text-[1.1rem] font-bold text-ink">{o.about}</h2>
              <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-ink-soft">{org.description}</p>
            </section>
          )}
          <section>
            <h2 className="mb-3 font-display text-[1.2rem] font-bold text-ink">
              {o.inventory} <span className="font-normal text-muted">({org.listings.length})</span>
            </h2>
            {org.listings.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white px-6 py-12 text-center">
                <IconCar className="h-7 w-7 text-muted" />
                <p className="mt-3 text-[14.5px] text-muted">{o.noInventory}</p>
              </div>
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {org.listings.map((l) => (
                  <li key={l.id} className="overflow-hidden rounded-2xl border border-line bg-white">
                    <div className="aspect-[4/3] bg-paper-deep">
                      {l.coverUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={l.coverUrl} alt="" className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="p-4">
                      <p className="font-semibold text-ink">{listingTitle(l, t.dash.listings.untitled)}</p>
                      <p className="mt-0.5 font-bold text-blue-deep tabular-nums">{l.price ? fmt.money.format(l.price) : "—"}</p>
                      <p className="mt-1 text-[13px] text-muted">
                        {[l.mileage_km != null ? `${fmt.number.format(l.mileage_km)} km` : null, l.city].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          {org.services.length > 0 && (
            <section className="rounded-2xl border border-line bg-white p-5">
              <h2 className="font-display text-[1.05rem] font-bold text-ink">{o.services}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {org.services.map((s) => (
                  <li key={s} className="rounded-full bg-paper px-3 py-1 text-[13px] text-ink-soft">
                    {t.pro.establishment.serviceLabels[s as keyof typeof t.pro.establishment.serviceLabels] ?? s}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {org.establishments.map((est) => (
            <section key={est.id} className="rounded-2xl border border-line bg-white p-5">
              <h2 className="font-display text-[1.05rem] font-bold text-ink">{est.name}</h2>
              {(est.address || est.city) && (
                <p className="mt-2 flex gap-2 text-[14px] leading-relaxed text-ink-soft">
                  <IconPin className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
                  <span>
                    {est.address}
                    {est.address && <br />}
                    {[est.city, est.province, est.postal_code].filter(Boolean).join(" ")}
                  </span>
                </p>
              )}
              {est.phone && <a href={`tel:${est.phone.replace(/[^\d+]/g, "")}`} className="mt-2 block text-[14px] font-semibold text-blue">{est.phone}</a>}
              <h3 className="mt-4 text-[12.5px] font-semibold tracking-wide text-muted uppercase">{o.hours}</h3>
              {Object.keys(est.hours ?? {}).length === 0 ? (
                <p className="mt-1 text-[13.5px] text-muted">{o.hoursUnknown}</p>
              ) : (
                <dl className="mt-1.5 space-y-1 text-[13.5px]">
                  {DAYS.map((d) => {
                    const slot = est.hours[d];
                    return (
                      <div key={d} className="flex justify-between gap-3">
                        <dt className="text-ink-soft">{t.pro.establishment.days[d]}</dt>
                        <dd className="text-ink tabular-nums">{slot ? `${slot[0]} – ${slot[1]}` : t.pro.establishment.closed}</dd>
                      </div>
                    );
                  })}
                </dl>
              )}
            </section>
          ))}
        </aside>
      </div>
    </div>
  );
}
