"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { IconCar, IconPencil, IconPlus, IconTrash } from "@/components/icons";
import { formatters } from "@/components/search/activeFilters";
import { formatLocaleDate } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import {
  deleteListing,
  listingTitle,
  missingFields,
  useMyListings,
  type ListingStatus,
  type ListingWithCover,
} from "@/lib/account/listings";
import { getSupabase } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { Notice } from "@/components/auth/AuthUi";
import { EmptyState, PageHead } from "./AccountShell";

export const STATUS_STYLE: Record<ListingStatus, string> = {
  draft: "bg-paper-deep text-ink-soft",
  pending: "bg-amber-50 text-amber-800 ring-1 ring-amber-200",
  online: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  reserved: "bg-blue-soft text-blue-deep",
  sold: "bg-blue-navy text-white",
  paused: "bg-paper-deep text-muted ring-1 ring-line",
  archived: "bg-paper-deep text-muted",
};

export function StatusBadge({ status }: { status: ListingStatus }) {
  const t = useLanguage().t;
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold", STATUS_STYLE[status])}>
      {t.dash.listings.status[status]}
    </span>
  );
}

export function ListingsDash() {
  const { t } = useLanguage();
  const l = t.dash.listings;
  const listings = useMyListings();

  const publish = (
    <Link href="/compte/annonces/editer" className="btn-primary">
      <IconPlus className="h-4 w-4" strokeWidth={2.4} />
      {l.publish}
    </Link>
  );

  return (
    <>
      <PageHead title={l.title} subtitle={l.subtitle} action={publish} />
      <div className="mb-5">
        <Notice tone="info">{l.moderationNote}</Notice>
      </div>
      {listings.loading ? (
        <p className="text-[14px] text-muted">{t.dash.loading}</p>
      ) : !listings.data?.length ? (
        <EmptyState icon={IconCar} title={l.emptyTitle} copy={l.emptyCopy} action={publish} />
      ) : (
        <ul className="space-y-4">
          {listings.data.map((item) => (
            <ListingCard key={item.id} item={item} onChange={listings.reload} />
          ))}
        </ul>
      )}
    </>
  );
}

function ListingCard({ item, onChange }: { item: ListingWithCover; onChange: () => void }) {
  const { t, locale } = useLanguage();
  const l = t.dash.listings;
  const fmt = formatters(locale);
  const [editingPrice, setEditingPrice] = useState(false);
  const [price, setPrice] = useState(item.price ? String(item.price) : "");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  async function update(row: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    const { error: err } = await getSupabase()!.from("listings").update(row).eq("id", item.id);
    setBusy(false);
    if (err) {
      const missing = missingFields(err.message);
      setError(
        missing.length
          ? l.incomplete.replace("{fields}", missing.map((f) => l.fields[f as keyof typeof l.fields] ?? f).join(", "))
          : t.auth.errors.generic,
      );
      return false;
    }
    onChange();
    return true;
  }

  async function savePrice(e: FormEvent) {
    e.preventDefault();
    const value = Number(price.replace(/\s/g, ""));
    if (!Number.isFinite(value) || value < 1 || value > 5000000) {
      setError(l.priceInvalid);
      return;
    }
    if (await update({ price: Math.round(value) })) setEditingPrice(false);
  }

  async function remove() {
    setBusy(true);
    const { data: photos } = await getSupabase()!.from("listing_photos").select("path").eq("listing_id", item.id);
    const ok = await deleteListing(item.id, (photos ?? []) as { path: string }[]);
    setBusy(false);
    if (ok) onChange();
    else setError(t.auth.errors.generic);
  }

  const s = item.status;
  const actions: { label: string; run: () => void; tone?: "primary" }[] = [];
  if (s === "draft") actions.push({ label: l.submit, run: () => void update({ status: "pending" }), tone: "primary" });
  if (s === "pending") actions.push({ label: l.backToDraft, run: () => void update({ status: "draft" }) });
  if (s === "online") actions.push({ label: l.pause, run: () => void update({ status: "paused" }) });
  if (s === "paused") actions.push({ label: l.resume, run: () => void update({ status: "online" }) });
  if (["online", "paused", "reserved", "pending"].includes(s)) {
    actions.push({ label: l.markSold, run: () => void update({ status: "sold" }) });
  }

  return (
    <li className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <span className="relative block aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-paper-deep sm:w-44">
          {item.cover ? (
            // URL signée temporaire (compartiment privé) : pas d'optimisation next/image.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={item.cover} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-muted">
              <IconCar className="h-7 w-7" />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="font-display text-[1.05rem] font-bold text-ink">{listingTitle(item, l.untitled)}</h2>
            <StatusBadge status={s} />
          </div>
          {editingPrice ? (
            <form onSubmit={savePrice} className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor={`price-${item.id}`} className="sr-only">
                {l.fields.price}
              </label>
              <input
                id={`price-${item.id}`}
                inputMode="numeric"
                className="field h-10 min-h-0 w-36 py-2"
                value={price}
                autoFocus
                onChange={(e) => setPrice(e.target.value.replace(/[^\d\s]/g, ""))}
              />
              <button type="submit" className="btn-primary h-10 min-h-0 px-4 text-[13.5px]" disabled={busy}>
                {t.dash.searches.saveName}
              </button>
              <button type="button" className="btn-secondary h-10 min-h-0 px-4 text-[13.5px]" onClick={() => setEditingPrice(false)}>
                {t.dash.searches.cancel}
              </button>
            </form>
          ) : (
            <p className="mt-1 flex flex-wrap items-center gap-2">
              <span className="text-[17px] font-bold text-ink tabular-nums">
                {item.price ? fmt.money.format(item.price) : l.noPrice}
              </span>
              {s !== "sold" && (
                <button
                  type="button"
                  onClick={() => setEditingPrice(true)}
                  className="text-[13px] font-semibold text-blue hover:text-blue-deep"
                >
                  {l.editPrice}
                </button>
              )}
            </p>
          )}
          <p className="mt-1 text-[13px] text-muted">
            {[
              item.mileage_km != null ? `${fmt.number.format(item.mileage_km)} km` : null,
              l.photos.replace("{n}", String(item.photoCount)),
              l.updated.replace("{date}", formatLocaleDate(item.updated_at, locale)),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {item.moderation_note && s === "draft" && (
            <p className="mt-2 rounded-xl bg-red-50 px-3 py-2.5 text-[13px] leading-relaxed text-red-800">
              {l.returned.replace("{note}", item.moderation_note)}
            </p>
          )}
          <div className="mt-3 rounded-xl bg-paper px-3 py-2.5 text-[12.5px] text-muted">
            <span className="font-semibold text-ink-soft">{l.stats}</span> · {l.statsEmpty}
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4">
          <Notice>{error}</Notice>
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
        {s !== "sold" && (
          <Link href={`/compte/annonces/editer?id=${item.id}`} className="btn-secondary h-10 min-h-0 px-4 text-[13.5px]">
            <IconPencil className="h-4 w-4" />
            {l.edit}
          </Link>
        )}
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={a.run}
            disabled={busy}
            className={cn(a.tone === "primary" ? "btn-primary" : "btn-secondary", "h-10 min-h-0 px-4 text-[13.5px]")}
          >
            {a.label}
          </button>
        ))}
        <span className="flex-1" />
        {confirmDelete ? (
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-medium text-red-700">{l.deleteConfirm}</span>
            <button type="button" onClick={remove} disabled={busy} className="btn-primary h-10 min-h-0 bg-red-600 px-4 text-[13.5px] hover:bg-red-700">
              {l.delete}
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="btn-secondary h-10 min-h-0 px-4 text-[13.5px]">
              {t.dash.searches.cancel}
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="btn-secondary h-10 min-h-0 px-4 text-[13.5px] hover:border-red-200 hover:text-red-700"
          >
            <IconTrash className="h-4 w-4" />
            {l.delete}
          </button>
        )}
      </div>
    </li>
  );
}
