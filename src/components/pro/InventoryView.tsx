"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { IconCar, IconPencil, IconPlus, IconSearch } from "@/components/icons";
import { Notice } from "@/components/auth/AuthUi";
import { EmptyState, PageHead } from "@/components/account/AccountShell";
import { StatusBadge } from "@/components/account/ListingsDash";
import { formatters } from "@/components/search/activeFilters";
import { useLanguage } from "@/i18n/LanguageProvider";
import { deleteListing, listingTitle, missingFields, type ListingStatus } from "@/lib/account/listings";
import { getSupabase } from "@/lib/auth/client";
import { useInventory, type InventoryItem } from "@/lib/pro/data";
import { cn } from "@/lib/utils";
import { Locked, usePro } from "./ProShell";

const STATUSES: ListingStatus[] = ["draft", "pending", "online", "reserved", "sold", "paused", "archived"];

type Action = "submit" | "draft" | "online" | "reserve" | "pause" | "sold" | "archive" | "delete";

/** Changements de statut permis (la base applique les mêmes règles). */
function actionsFor(item: InventoryItem): Action[] {
  const live = Boolean(item.published_at);
  switch (item.status) {
    case "draft":
      return ["submit", "archive", "delete"];
    case "pending":
      return ["draft", "sold", "archive", "delete"];
    case "online":
      return ["reserve", "pause", "sold", "archive"];
    case "reserved":
      return [...(live ? (["online"] as Action[]) : []), "pause", "sold", "archive"];
    case "paused":
      return [...(live ? (["online"] as Action[]) : []), "draft", "sold", "archive"];
    case "sold":
      return ["archive"];
    case "archived":
      return ["submit", "delete"];
  }
}

const TARGET: Record<Exclude<Action, "delete">, ListingStatus> = {
  submit: "pending",
  draft: "draft",
  online: "online",
  reserve: "reserved",
  pause: "paused",
  sold: "sold",
  archive: "archived",
};

type Sort = "updated" | "priceAsc" | "priceDesc" | "mileage" | "year" | "views";

export function InventoryView() {
  const { t, locale } = useLanguage();
  const inv = t.pro.inventory;
  const { org, role, verified } = usePro();
  const list = useInventory(org.id, verified);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ListingStatus | "all">("all");
  const [sort, setSort] = useState<Sort>("updated");
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const canEdit = role === "owner" || role === "manager" || role === "inventory";
  const canDelete = role === "owner" || role === "manager";
  const fmt = formatters(locale);
  const dateFmt = new Intl.DateTimeFormat(locale === "fr" ? "fr-CA" : locale === "es" ? "es-CA" : "en-CA", { dateStyle: "medium" });

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: list.data?.length ?? 0 };
    for (const item of list.data ?? []) c[item.status] = (c[item.status] ?? 0) + 1;
    return c;
  }, [list.data]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = (list.data ?? []).filter((item) => {
      if (status !== "all" && item.status !== status) return false;
      if (!q) return true;
      return [item.year, item.make, item.model, item.trim_level, item.stock_number, item.vin]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
    const num = (v: number | null, empty: number) => (v === null ? empty : v);
    const sorters: Record<Sort, (a: InventoryItem, b: InventoryItem) => number> = {
      updated: (a, b) => b.updated_at.localeCompare(a.updated_at),
      priceAsc: (a, b) => num(a.price, Infinity) - num(b.price, Infinity),
      priceDesc: (a, b) => num(b.price, -Infinity) - num(a.price, -Infinity),
      mileage: (a, b) => num(a.mileage_km, Infinity) - num(b.mileage_km, Infinity),
      year: (a, b) => num(b.year, -Infinity) - num(a.year, -Infinity),
      views: (a, b) => b.views - a.views,
    };
    return [...filtered].sort(sorters[sort]);
  }, [list.data, query, status, sort]);

  async function run(item: InventoryItem, action: Action) {
    setNotice(null);
    if (action === "delete") {
      if (!window.confirm(t.dash.listings.deleteConfirm)) return;
      const { data: photos } = await getSupabase()!.from("listing_photos").select("path").eq("listing_id", item.id);
      const ok = await deleteListing(item.id, photos ?? []);
      setNotice(ok ? { tone: "success", text: inv.deleted } : { tone: "error", text: t.auth.errors.generic });
      list.reload();
      return;
    }
    const { error } = await getSupabase()!.from("listings").update({ status: TARGET[action] }).eq("id", item.id);
    if (error) {
      const missing = missingFields(error.message);
      const l = t.dash.listings;
      setNotice({
        tone: "error",
        text: missing.length
          ? l.incomplete.replace("{fields}", missing.map((f) => l.fields[f as keyof typeof l.fields] ?? f).join(", "))
          : t.auth.errors.generic,
      });
      return;
    }
    setNotice({ tone: "success", text: inv.updated });
    list.reload();
  }

  const head = (
    <PageHead
      title={inv.title}
      subtitle={inv.subtitle}
      action={
        verified && canEdit ? (
          <Link href="/pro/inventaire/editer" className="btn-primary">
            <IconPlus className="h-4 w-4" />
            {inv.add}
          </Link>
        ) : undefined
      }
    />
  );

  if (!verified) return (<>{head}<Locked title={t.pro.locked.title} copy={t.pro.locked.copy} /></>);

  return (
    <>
      {head}
      <div className="mb-4 space-y-4">
        <Notice tone="info">{inv.moderationNote}</Notice>
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      </div>

      {list.error && <Notice>{t.auth.errors.generic}</Notice>}
      {list.loading && <p className="text-[14px] text-muted">{t.dash.loading}</p>}

      {list.data && list.data.length === 0 && (
        <EmptyState
          icon={IconCar}
          title={inv.emptyTitle}
          copy={inv.emptyCopy}
          action={canEdit && <Link href="/pro/inventaire/editer" className="btn-primary"><IconPlus className="h-4 w-4" />{inv.add}</Link>}
        />
      )}

      {list.data && list.data.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          {/* Recherche, filtre et tri */}
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
            <label className="relative flex-1">
              <span className="sr-only">{inv.search}</span>
              <IconSearch className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={inv.search} className="field !pl-9" />
            </label>
            <label className="flex items-center gap-2 text-[13.5px] text-muted">
              <span className="shrink-0">{inv.sortLabel}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field !py-2">
                {(Object.keys(inv.sort) as Sort[]).map((k) => (
                  <option key={k} value={k}>{inv.sort[k]}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2.5">
            {(["all", ...STATUSES] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                aria-pressed={status === s}
                className={cn(
                  "flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors",
                  status === s ? "bg-blue-navy text-white" : "text-ink-soft hover:bg-paper",
                )}
              >
                {s === "all" ? inv.all : t.dash.listings.status[s]}
                <span className={cn("tabular-nums", status === s ? "text-white/70" : "text-muted")}>{counts[s] ?? 0}</span>
              </button>
            ))}
          </div>

          {rows.length === 0 ? (
            <p className="px-4 py-10 text-center text-[14px] text-muted">{inv.noMatch}</p>
          ) : (
            <>
              {/* Ordinateur : tableau */}
              <div className="hidden overflow-x-auto xl:block">
                <table className="w-full text-[13.5px]">
                  <thead className="bg-paper text-left text-[12px] font-semibold tracking-wide text-muted uppercase">
                    <tr>
                      <th className="px-4 py-2.5">{inv.cols.vehicle}</th>
                      <th className="px-3 py-2.5">{inv.cols.stock}</th>
                      <th className="px-3 py-2.5">{inv.cols.vin}</th>
                      <th className="px-3 py-2.5 text-right">{inv.cols.mileage}</th>
                      <th className="px-3 py-2.5 text-right">{inv.cols.price}</th>
                      <th className="px-3 py-2.5">{inv.cols.published}</th>
                      <th className="px-3 py-2.5 text-right">{inv.cols.views}</th>
                      <th className="px-3 py-2.5 text-right">{inv.cols.favorites}</th>
                      <th className="px-3 py-2.5">{inv.cols.status}</th>
                      <th className="px-4 py-2.5 text-right">
                        <span className="sr-only">{inv.cols.actions}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((item) => (
                      <tr key={item.id} className="border-t border-line align-middle hover:bg-paper/60">
                        <td className="min-w-[15rem] px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <Thumb item={item} />
                            <div className="min-w-0">
                              <p className="max-w-[16rem] truncate font-semibold text-ink">
                                {[item.year, item.make, item.model].filter(Boolean).join(" ") || t.dash.listings.untitled}
                              </p>
                              {item.trim_level && <p className="truncate text-[12.5px] text-muted">{item.trim_level}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-ink-soft">{item.stock_number ?? "—"}</td>
                        <td className="px-3 py-2.5 font-mono text-[12px] text-ink-soft">{item.vin ?? "—"}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{item.mileage_km != null ? `${fmt.number.format(item.mileage_km)} km` : "—"}</td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{item.price ? fmt.money.format(item.price) : "—"}</td>
                        <td className="px-3 py-2.5 text-ink-soft">{item.published_at ? dateFmt.format(new Date(item.published_at)) : "—"}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{item.views}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{item.favorites}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <StatusBadge status={item.status} />
                          {item.moderation_note && item.status === "draft" && (
                            <p className="mt-1 text-[12px] font-semibold text-red-700" title={item.moderation_note}>
                              {t.dash.listings.returnedShort}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <RowActions item={item} canEdit={canEdit} canDelete={canDelete} onRun={run} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Téléphone et tablette : cartes */}
              <ul className="divide-y divide-line xl:hidden">
                {rows.map((item) => (
                  <li key={item.id} className="flex gap-3 p-4">
                    <Thumb item={item} large />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 font-semibold text-ink">{listingTitle(item, t.dash.listings.untitled)}</p>
                        <RowActions item={item} canEdit={canEdit} canDelete={canDelete} onRun={run} />
                      </div>
                      <p className="mt-0.5 font-semibold text-ink tabular-nums">{item.price ? fmt.money.format(item.price) : t.dash.listings.noPrice}</p>
                      <p className="mt-1 text-[12.5px] text-muted">
                        {[
                          item.stock_number && `#${item.stock_number}`,
                          item.mileage_km != null && `${fmt.number.format(item.mileage_km)} km`,
                          inv.viewsFavs.replace("{v}", String(item.views)).replace("{f}", String(item.favorites)),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <div className="mt-2"><StatusBadge status={item.status} /></div>
                      {item.moderation_note && item.status === "draft" && (
                        <p className="mt-1.5 text-[12.5px] text-red-700">{t.dash.listings.returned.replace("{note}", item.moderation_note)}</p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <p className="mt-4 text-[12.5px] leading-relaxed text-muted">{inv.importNote}</p>
    </>
  );
}

function Thumb({ item, large }: { item: InventoryItem; large?: boolean }) {
  const size = large ? "h-16 w-24" : "h-10 w-14";
  return item.cover ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={item.cover} alt="" className={cn(size, "shrink-0 rounded-lg object-cover")} />
  ) : (
    <span className={cn(size, "flex shrink-0 items-center justify-center rounded-lg bg-paper-deep text-muted")}>
      <IconCar className="h-4 w-4" />
    </span>
  );
}

function RowActions({
  item,
  canEdit,
  canDelete,
  onRun,
}: {
  item: InventoryItem;
  canEdit: boolean;
  canDelete: boolean;
  onRun: (item: InventoryItem, action: Action) => void;
}) {
  const t = useLanguage().t;
  const a = t.pro.inventory.actions;
  // Menu positionné par rapport à la fenêtre : jamais rogné par le tableau défilant.
  const [open, setOpen] = useState<{ top: number; right: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const dismiss = () => setOpen(null);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  if (!canEdit) return null;
  const actions = actionsFor(item).filter((x) => x !== "delete" || canDelete);

  return (
    <div ref={ref} className="relative flex shrink-0 items-center justify-end gap-1">
      <Link href={`/pro/inventaire/editer?id=${item.id}`} className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-paper hover:text-ink" title={a.edit}>
        <IconPencil className="h-4 w-4" />
        <span className="sr-only">{a.edit}</span>
      </Link>
      <button
        type="button"
        onClick={(e) => {
          if (open) return setOpen(null);
          const r = e.currentTarget.getBoundingClientRect();
          // Ouvre vers le haut s'il manque de place sous le bouton.
          const below = window.innerHeight - r.bottom > 340;
          setOpen({ top: below ? r.bottom + 4 : Math.max(8, r.top - 4 - 320), right: window.innerWidth - r.right });
        }}
        aria-haspopup="menu"
        aria-expanded={Boolean(open)}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-[18px] leading-none font-bold text-ink-soft hover:bg-paper hover:text-ink"
      >
        <span aria-hidden>⋯</span>
        <span className="sr-only">{a.more}</span>
      </button>
      {open && (
        <div role="menu" style={{ top: open.top, right: open.right }} className="fixed z-50 w-56 rounded-xl border border-line bg-white p-1.5 shadow-[0_18px_40px_-20px_rgba(10,31,68,0.4)]">
          {actions.map((action) => (
            <button
              key={action}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(null);
                onRun(item, action);
              }}
              className={cn(
                "flex w-full rounded-lg px-3 py-2 text-left text-[14px] hover:bg-paper",
                action === "delete" ? "text-red-700" : "text-ink",
              )}
            >
              {a[action]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
