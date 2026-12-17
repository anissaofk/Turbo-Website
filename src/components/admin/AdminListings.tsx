"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EmptyState, PageHead } from "@/components/account/AccountShell";
import { StatusBadge } from "@/components/account/ListingsDash";
import { IconCar, IconCheck } from "@/components/icons";
import { Notice } from "@/components/auth/AuthUi";
import { formatters } from "@/components/search/activeFilters";
import { formatLocaleDate, tBodyType, tDrivetrain, tFuel, tTransmission } from "@/i18n/format";
import { useLanguage } from "@/i18n/LanguageProvider";
import { adminRpc, canDecide, useAdminListing, useAdminListings, type AdminListingRow } from "@/lib/admin/data";
import type { ListingStatus } from "@/lib/account/listings";
import { useAdmin } from "./AdminShell";
import { Chips, DecisionDialog, KeyValues, LoadError, Pill, SearchBox } from "./AdminUi";

type Decision = "approve" | "reject" | "remove";
const TABS: ListingStatus[] = ["pending", "online", "reserved", "paused", "draft", "sold", "archived"];

function title(r: { year: number | null; make: string | null; model: string | null; trim_level: string | null }, fallback: string) {
  return [r.year, r.make, r.model, r.trim_level].filter(Boolean).join(" ") || fallback;
}

export function AdminListings() {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const l = a.listings;
  const fmt = formatters(locale);
  const [status, setStatus] = useState<ListingStatus>("pending");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<AdminListingRow | null>(null);
  const [done, setDone] = useState(false);
  const { data, error, reload } = useAdminListings(status, search);

  return (
    <>
      <PageHead title={l.title} subtitle={l.subtitle} />
      {done && (
        <div className="mb-5">
          <Notice tone="success">{a.common.done}</Notice>
        </div>
      )}
      <div className="rounded-2xl border border-line bg-white">
        <div className="space-y-3 border-b border-line p-4">
          <SearchBox value={search} onChange={setSearch} placeholder={l.search} />
          <Chips
            label={t.admin.orgs.cols.status}
            value={status}
            onChange={(s) => {
              setStatus(s);
              setDone(false);
            }}
            options={TABS.map((s) => ({ key: s, label: t.dash.listings.status[s] }))}
          />
        </div>
        {error ? (
          <div className="p-4">
            <LoadError onRetry={reload} />
          </div>
        ) : !data ? (
          <p className="p-6 text-[14px] text-muted">{a.common.loading}</p>
        ) : data.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={IconCar} title={status === "pending" ? l.emptyPending : l.empty} />
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {data.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:gap-4">
                <span className="block aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl bg-paper-deep sm:w-32">
                  {r.coverUrl ? (
                    // URL signée temporaire (compartiment privé).
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.coverUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-muted">
                      <IconCar className="h-6 w-6" />
                    </span>
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{title(r, t.dash.listings.untitled)}</span>
                    <StatusBadge status={r.status} />
                    {r.organization_id && r.organization_verification !== "verified" && (
                      <Pill tone="red">{l.orgNotVerified}</Pill>
                    )}
                  </p>
                  <p className="mt-0.5 text-[13.5px] text-ink-soft">
                    {[
                      r.price ? fmt.money.format(r.price) : null,
                      r.mileage_km != null ? `${fmt.number.format(r.mileage_km)} km` : null,
                      r.city,
                      l.photos.replace("{n}", String(r.photos)),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-0.5 text-[13px] text-muted">
                    {l.seller} : {r.organization_name ?? l.personal} · {r.owner_name || r.owner_email}
                    {r.submitted_at && r.status === "pending" && <> · {l.submitted.replace("{date}", formatLocaleDate(r.submitted_at, locale))}</>}
                    {r.published_at && r.status !== "pending" && <> · {l.published.replace("{date}", formatLocaleDate(r.published_at, locale))}</>}
                  </p>
                  {r.moderation_note && (
                    <p className="mt-1 text-[13px] text-red-700">{l.previousNote.replace("{note}", r.moderation_note)}</p>
                  )}
                </div>
                <button type="button" className="btn-secondary shrink-0" onClick={() => setOpen(r)}>
                  {l.review}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ReviewDialog
        row={open}
        onClose={() => setOpen(null)}
        onDecided={() => {
          setOpen(null);
          setDone(true);
          reload();
        }}
      />
    </>
  );
}

function ReviewDialog({ row, onClose, onDecided }: { row: AdminListingRow | null; onClose: () => void; onDecided: () => void }) {
  const { t, locale } = useLanguage();
  const a = t.admin;
  const l = a.listings;
  const e = t.dash.editor;
  const fmt = formatters(locale);
  const { role } = useAdmin();
  const ref = useRef<HTMLDialogElement>(null);
  const { data } = useAdminListing(row?.id ?? null);
  const [decision, setDecision] = useState<Decision | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (row && !d.open) d.showModal();
    if (!row && d.open) d.close();
  }, [row]);

  const decisions: Decision[] = !row || !canDecide(role)
    ? []
    : row.status === "pending"
      ? ["approve", "reject"]
      : ["online", "reserved", "paused"].includes(row.status)
        ? ["remove"]
        : [];
  const blocked = row?.organization_id != null && row.organization_verification !== "verified";
  const listing = data?.listing;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={row ? title(row, t.dash.listings.untitled) : l.review}
      className="m-auto max-h-[92dvh] w-[min(60rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-line bg-white p-0 shadow-2xl backdrop:bg-[#070f22]/50"
    >
      {row && (
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <h2 className="font-display text-[1.25rem] font-bold text-ink">{title(row, t.dash.listings.untitled)}</h2>
              <p className="mt-0.5 text-[13.5px] text-muted">
                {l.seller} : {row.organization_name ?? l.personal} · {row.owner_email}
              </p>
            </div>
            <button type="button" className="btn-secondary shrink-0" onClick={onClose}>
              {l.close}
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {!data ? (
              <p className="text-[14px] text-muted">{a.common.loading}</p>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {data.photos.map((p, i) => (
                      <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="block aspect-[4/3] overflow-hidden rounded-xl bg-paper-deep">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.url} alt={`${i + 1}`} className="h-full w-full object-cover" />
                      </a>
                    ))}
                  </div>
                  {listing && (
                    <>
                      <p className="text-[1.3rem] font-bold text-ink tabular-nums">
                        {listing.price ? fmt.money.format(listing.price) : "—"}
                      </p>
                      <div>
                        <h3 className="mb-1 text-[14px] font-bold text-ink">{l.specs}</h3>
                        <KeyValues
                          rows={[
                            [e.year, listing.year],
                            [e.mileage, listing.mileage_km != null ? `${fmt.number.format(listing.mileage_km)} km` : null],
                            [e.body, listing.body_type ? tBodyType(t, listing.body_type) : null],
                            [e.fuel, listing.fuel ? tFuel(t, listing.fuel) : null],
                            [e.transmission, listing.transmission ? tTransmission(t, listing.transmission) : null],
                            [e.drivetrain, listing.drivetrain ? tDrivetrain(t, listing.drivetrain) : null],
                            [e.vin, listing.vin],
                            [e.condition, listing.condition ? e.conditions[listing.condition as keyof typeof e.conditions] : null],
                            [e.accidents, listing.accident_history ? e.accidentOptions[listing.accident_history as keyof typeof e.accidentOptions] : null],
                            [e.city, listing.city],
                          ]}
                        />
                      </div>
                      {listing.description && (
                        <div>
                          <h3 className="mb-1 text-[14px] font-bold text-ink">{l.description}</h3>
                          <p className="text-[14px] leading-relaxed whitespace-pre-line text-ink-soft">{listing.description}</p>
                        </div>
                      )}
                    </>
                  )}
                </div>
                {/* Téléphone : décision avant la fiche détaillée. */}
                <div className="order-first space-y-4 lg:order-none">
                  <div className="rounded-xl bg-paper p-4">
                    <h3 className="mb-2 text-[14px] font-bold text-ink">{l.checks}</h3>
                    <ul className="space-y-2">
                      {l.checkList.map((c) => (
                        <li key={c} className="flex gap-2 text-[13px] leading-relaxed text-ink-soft">
                          <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue" />
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                  {row.organization_id && (
                    <Link href={`/admin/entreprises/fiche?id=${row.organization_id}`} className="block text-[13.5px] font-semibold text-blue hover:underline">
                      {row.organization_name}
                    </Link>
                  )}
                  {blocked && row.status === "pending" && <Notice tone="error">{a.errors.organization_not_verified}</Notice>}
                  {decisions.length > 0 ? (
                    <div className="flex flex-col gap-2">
                      {decisions.map((d) => (
                        <button
                          key={d}
                          type="button"
                          disabled={d === "approve" && blocked}
                          onClick={() => setDecision(d)}
                          className={d === "approve" ? "btn-primary" : "btn-secondary text-red-700"}
                        >
                          {l[d]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    !canDecide(role) && <p className="text-[13px] text-muted">{a.readOnly}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <DecisionDialog
        open={decision !== null}
        title={decision ? l[decision] : ""}
        copy={decision ? l.confirm[decision] : ""}
        confirmLabel={decision ? l[decision] : a.common.confirm}
        danger={decision !== "approve"}
        noteLabel={decision && decision !== "approve" ? l.noteShown : undefined}
        noteRequired={decision !== "approve"}
        notePlaceholder={l.notePlaceholder}
        onClose={() => setDecision(null)}
        onConfirm={async (note) => {
          await adminRpc("admin_moderate_listing", { target: row!.id, decision, note: note || null });
          onDecided();
        }}
      />
    </dialog>
  );
}
