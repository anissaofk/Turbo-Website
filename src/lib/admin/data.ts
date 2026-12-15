"use client";

import { getSupabase } from "@/lib/auth/client";
import type { OrgVerification } from "@/lib/auth/AuthProvider";
import type { Listing, ListingPhoto, ListingStatus } from "@/lib/account/listings";
import { withSignedUrls } from "@/lib/account/listings";
import { useRemote } from "@/lib/account/useRemote";
import type { Dictionary } from "@/i18n/dictionaries";

export type AdminRole = "superadmin" | "moderator" | "support";
export const ADMIN_ROLES: AdminRole[] = ["superadmin", "moderator", "support"];

/** Rôles autorisés à prendre des décisions (la base applique la même règle). */
export const canDecide = (role: AdminRole) => role === "superadmin" || role === "moderator";

/**
 * Appel d'une fonction serveur d'administration. Les erreurs connues
 * (motif manquant, transition interdite…) remontent avec leur code.
 */
export async function adminRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const supabase = getSupabase();
  if (!supabase) throw new AdminError("generic");
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new AdminError(error.message);
  return data as T;
}

const KNOWN = [
  "forbidden", "invalid_transition", "note_required", "note_too_long", "organization_not_verified",
  "cannot_target_self", "cannot_target_admin", "user_not_found", "user_not_eligible",
  "user_is_professional", "last_superadmin", "not_found",
] as const;
type Known = (typeof KNOWN)[number];

export class AdminError extends Error {
  code: Known | "generic";
  constructor(message: string) {
    super(message);
    this.code = (KNOWN as readonly string[]).includes(message) ? (message as Known) : "generic";
  }
}

export function adminErrorText(error: unknown, t: Dictionary) {
  const code = error instanceof AdminError ? error.code : "generic";
  return t.admin.errors[code];
}

// ─── Vue d'ensemble ─────────────────────────────────────────────────
export type Overview = {
  orgs_pending: number;
  orgs_verified: number;
  orgs_blocked: number;
  listings_pending: number;
  listings_online: number;
  users_total: number;
  users_suspended: number;
  users_new_7d: number;
};

export function useOverview() {
  return useRemote<Overview>("admin:overview", () => adminRpc<Overview>("admin_overview"));
}

// ─── Entreprises ────────────────────────────────────────────────────
export type AdminOrgRow = {
  id: string;
  commercial_name: string;
  legal_name: string | null;
  kind: string;
  neq: string | null;
  dealer_permit: string | null;
  city: string | null;
  verification: OrgVerification;
  verification_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  owner_name: string | null;
  owner_email: string | null;
  members: number;
  listings: number;
  slug: string | null;
};

export function useAdminOrgs(status: OrgVerification | null, search: string) {
  return useRemote<AdminOrgRow[]>(`admin:orgs:${status}:${search}`, () =>
    adminRpc<AdminOrgRow[]>("admin_organizations", { p_status: status, p_search: search || null }),
  );
}

export type AdminOrgDetail = {
  org: {
    id: string;
    kind: string;
    commercial_name: string;
    legal_name: string | null;
    neq: string | null;
    dealer_permit: string | null;
    website: string | null;
    phone: string | null;
    email: string | null;
    verification: OrgVerification;
    verification_note: string | null;
    verified_at: string | null;
    reviewed_at: string | null;
    created_at: string;
    slug: string | null;
    logo_url: string | null;
    description: string | null;
  };
  reviewer: string | null;
  establishments: {
    id: string;
    name: string;
    address: string | null;
    postal_code: string | null;
    city: string | null;
    province: string;
    phone: string | null;
    is_main: boolean;
  }[];
  members: {
    user_id: string;
    role: string;
    job_title: string | null;
    joined_at: string;
    name: string;
    email: string;
    phone: string | null;
    email_confirmed: boolean;
    mfa: boolean;
  }[];
  listings: Partial<Record<ListingStatus, number>>;
  history: { at: string; action: string; details: Record<string, unknown>; actor: string | null }[];
};

export function useAdminOrg(id: string | null) {
  return useRemote<AdminOrgDetail>(id ? `admin:org:${id}` : null, () =>
    adminRpc<AdminOrgDetail>("admin_organization", { org: id }),
  );
}

export type OrgDecision = "verified" | "rejected" | "suspended" | "pending";

/** Décisions possibles depuis chaque statut (mêmes règles que la base). */
export function orgDecisions(status: OrgVerification): { decision: OrgDecision; action: "verify" | "reject" | "suspend" | "reinstate" | "reopen" }[] {
  switch (status) {
    case "pending":
      return [{ decision: "verified", action: "verify" }, { decision: "rejected", action: "reject" }];
    case "rejected":
      return [{ decision: "verified", action: "verify" }, { decision: "pending", action: "reopen" }];
    case "verified":
      return [{ decision: "suspended", action: "suspend" }];
    case "suspended":
      return [{ decision: "verified", action: "reinstate" }];
  }
}

// ─── Annonces ───────────────────────────────────────────────────────
export type AdminListingRow = {
  id: string;
  status: ListingStatus;
  year: number | null;
  make: string | null;
  model: string | null;
  trim_level: string | null;
  price: number | null;
  mileage_km: number | null;
  city: string | null;
  vin: string | null;
  stock_number: string | null;
  submitted_at: string | null;
  published_at: string | null;
  updated_at: string;
  moderation_note: string | null;
  owner_name: string | null;
  owner_email: string;
  organization_id: string | null;
  organization_name: string | null;
  organization_verification: OrgVerification | null;
  photos: number;
  cover: string | null;
  coverUrl?: string;
};

export function useAdminListings(status: ListingStatus, search: string) {
  return useRemote<AdminListingRow[]>(`admin:listings:${status}:${search}`, async () => {
    const rows = await adminRpc<AdminListingRow[]>("admin_listings", { p_status: status, p_search: search || null });
    const covers = await withSignedUrls(
      rows.filter((r) => r.cover).map((r) => ({ id: r.id, listing_id: r.id, path: r.cover!, position: 0 })),
    );
    const urls = new Map(covers.map((c) => [c.listing_id, c.url]));
    return rows.map((r) => ({ ...r, coverUrl: urls.get(r.id) }));
  });
}

/** Annonce complète et ses photos, pour l'examen. */
export function useAdminListing(id: string | null) {
  return useRemote<{ listing: Listing; photos: ListingPhoto[] }>(id ? `admin:listing:${id}` : null, async () => {
    const supabase = getSupabase()!;
    const [listing, photos] = await Promise.all([
      supabase.from("listings").select("*").eq("id", id!).single(),
      supabase.from("listing_photos").select("id, listing_id, path, position").eq("listing_id", id!).order("position"),
    ]);
    if (listing.error) throw listing.error;
    return { listing: listing.data as Listing, photos: await withSignedUrls((photos.data ?? []) as ListingPhoto[]) };
  });
}

// ─── Utilisateurs ───────────────────────────────────────────────────
export const USER_FILTERS = ["all", "individual", "professional", "admin", "suspended", "unconfirmed"] as const;
export type UserFilter = (typeof USER_FILTERS)[number];

export type AdminUser = {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  account_type: "individual" | "professional" | null;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed: boolean;
  suspended: boolean;
  mfa: boolean;
  organizations: string | null;
  admin: AdminRole | null;
  listings: number;
  total: number;
};

export function useAdminUsers(filter: UserFilter, search: string, pages: number) {
  return useRemote<AdminUser[]>(`admin:users:${filter}:${search}:${pages}`, async () => {
    const all: AdminUser[] = [];
    for (let page = 0; page < pages; page++) {
      const rows = await adminRpc<AdminUser[]>("admin_users", { p_filter: filter, p_search: search || null, p_offset: page * 50 });
      all.push(...rows);
      if (rows.length < 50) break;
    }
    return all;
  });
}

// ─── Permissions ────────────────────────────────────────────────────
export type AdminMember = {
  user_id: string;
  email: string;
  name: string;
  role: AdminRole;
  granted_at: string;
  mfa: boolean;
  is_me: boolean;
};

export function useAdminTeam() {
  return useRemote<AdminMember[]>("admin:team", () => adminRpc<AdminMember[]>("admin_team"));
}

// ─── Journal ────────────────────────────────────────────────────────
export const AUDIT_FILTERS = ["all", "organization", "listing", "user", "admin", "account"] as const;
export type AuditFilter = (typeof AUDIT_FILTERS)[number];

export type AuditRow = {
  id: number;
  created_at: string;
  action: string;
  target_table: string | null;
  target_id: string | null;
  target_label: string | null;
  details: Record<string, unknown>;
  actor_email: string | null;
  total: number;
};

export function useAudit(filter: AuditFilter, pages: number) {
  return useRemote<AuditRow[]>(`admin:audit:${filter}:${pages}`, async () => {
    const all: AuditRow[] = [];
    for (let page = 0; page < pages; page++) {
      const rows = await adminRpc<AuditRow[]>("admin_audit", {
        p_prefix: filter === "all" ? null : `${filter}.`,
        p_offset: page * 50,
      });
      all.push(...rows);
      if (rows.length < 50) break;
    }
    return all;
  });
}
