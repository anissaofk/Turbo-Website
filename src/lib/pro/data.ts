"use client";

import { getSupabase } from "@/lib/auth/client";
import type { OrgRole } from "@/lib/auth/AuthProvider";
import { withSignedUrls, type Listing, type ListingPhoto } from "@/lib/account/listings";
import { useRemote } from "@/lib/account/useRemote";

export type Organization = {
  id: string;
  kind: string;
  commercial_name: string;
  legal_name: string | null;
  neq: string | null;
  dealer_permit: string | null;
  website: string | null;
  /** Inventaire sur le site de l'entreprise */
  inventory_url: string | null;
  phone: string | null;
  email: string | null;
  verification: "pending" | "verified" | "rejected" | "suspended";
  verified_at: string | null;
  slug: string | null;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  services: string[];
  created_at: string;
};

export type Hours = Partial<Record<Day, [string, string]>>;
export const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Day = (typeof DAYS)[number];

export type Establishment = {
  id: string;
  organization_id: string;
  name: string;
  address: string | null;
  postal_code: string | null;
  city: string | null;
  province: string;
  phone: string | null;
  email: string | null;
  hours: Hours;
  is_main: boolean;
};

export const SERVICES = [
  "sales_new", "sales_used", "financing", "trade_in", "leasing", "rental", "maintenance",
  "repair", "bodywork", "inspection", "tires", "detailing", "parts", "delivery",
] as const;

export const ORG_MEDIA_BUCKET = "org-media";

export type InventoryItem = Listing & {
  stock_number: string | null;
  establishment_id: string | null;
  owner_id: string;
  cover: string | null;
  photoCount: number;
  views: number;
  favorites: number;
};

export function useOrganization(orgId: string) {
  return useRemote<{ org: Organization; establishments: Establishment[] }>(`org:${orgId}`, async () => {
    const supabase = getSupabase()!;
    const [org, est] = await Promise.all([
      supabase.from("organizations").select("*").eq("id", orgId).single(),
      supabase.from("establishments").select("*").eq("organization_id", orgId).order("is_main", { ascending: false }).order("name"),
    ]);
    if (org.error) throw org.error;
    return { org: org.data as Organization, establishments: (est.data ?? []) as Establishment[] };
  });
}

/** Inventaire de l'entreprise (lisible seulement si elle est vérifiée). */
export function useInventory(orgId: string, enabled: boolean) {
  return useRemote<InventoryItem[]>(enabled ? `inventory:${orgId}` : null, async () => {
    const supabase = getSupabase()!;
    const [{ data: rows, error }, { data: photos }, { data: counts }] = await Promise.all([
      supabase.from("listings").select("*").eq("organization_id", orgId).order("updated_at", { ascending: false }),
      supabase
        .from("listing_photos")
        .select("id, listing_id, path, position, listings!inner(organization_id)")
        .eq("listings.organization_id", orgId)
        .order("position"),
      supabase.rpc("org_listing_counts", { org: orgId }),
    ]);
    if (error) throw error;
    const photoRows = (photos ?? []) as unknown as ListingPhoto[];
    const covers = await withSignedUrls(
      (rows ?? [])
        .map((l) => photoRows.find((p) => p.listing_id === l.id))
        .filter((p): p is ListingPhoto => Boolean(p)),
    );
    const countRows = (counts ?? []) as { listing_id: string; views: number; favorites: number }[];
    return (rows as InventoryItem[]).map((l) => {
      const c = countRows.find((x) => x.listing_id === l.id);
      return {
        ...l,
        cover: covers.find((p) => p.listing_id === l.id)?.url ?? null,
        photoCount: photoRows.filter((p) => p.listing_id === l.id).length,
        views: Number(c?.views ?? 0),
        favorites: Number(c?.favorites ?? 0),
      };
    });
  });
}

export type TeamMember = {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: OrgRole;
  job_title: string | null;
  joined_at: string;
  is_me: boolean;
};

export function useTeam(orgId: string) {
  return useRemote<TeamMember[]>(`team:${orgId}`, async () => {
    const { data, error } = await getSupabase()!.rpc("org_team", { org: orgId });
    if (error) throw error;
    return (data ?? []) as TeamMember[];
  });
}

export type Stats = {
  since: string;
  online: number;
  sold: number;
  totals: {
    impressions: number;
    views: number;
    clicks: number;
    favorites: number;
    inquiries: number;
    /** Clics vers le site de l'entreprise, vers les annonces d'origine, sur le téléphone */
    site_clicks?: number;
    source_clicks?: number;
    phone_clicks?: number;
  };
  leads: { total: number; availability: number; test_drive: number; won: number };
  series: { day: string; views: number; favorites: number; inquiries: number }[];
  topViewed: StatListing[];
  topSaved: StatListing[];
  avgDaysOnline: number | null;
};
export type StatListing = {
  id: string;
  year: number | null;
  make: string | null;
  model: string | null;
  trim_level: string | null;
  stock_number: string | null;
  views: number;
  favorites: number;
  inquiries: number;
};

export function useStats(orgId: string, days: number, enabled: boolean) {
  return useRemote<Stats>(enabled ? `stats:${orgId}:${days}` : null, async () => {
    const { data, error } = await getSupabase()!.rpc("org_stats", { org: orgId, period_days: days });
    if (error) throw error;
    return data as Stats;
  });
}

export type LeadStatus = "new" | "contacted" | "appointment" | "negotiation" | "won" | "lost";
export const LEAD_STATUSES: LeadStatus[] = ["new", "contacted", "appointment", "negotiation", "won", "lost"];

export type Lead = {
  id: string;
  kind: string;
  status: LeadStatus;
  contact_name: string;
  contact_email: string | null;
  contact_phone: string | null;
  source: string;
  assigned_to: string | null;
  notes: string | null;
  listing_id: string | null;
  created_at: string;
};

export function useLeads(orgId: string, enabled: boolean) {
  return useRemote<Lead[]>(enabled ? `leads:${orgId}` : null, async () => {
    const { data, error } = await getSupabase()!
      .from("leads")
      .select("*")
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as Lead[];
  });
}

/**
 * Adresse publique d'un fichier du compartiment des logos et couvertures,
 * avec un paramètre de version pour contourner le cache après remplacement.
 */
export function orgMediaUrl(path: string) {
  const supabase = getSupabase();
  if (!supabase) return null;
  return `${supabase.storage.from(ORG_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
}
