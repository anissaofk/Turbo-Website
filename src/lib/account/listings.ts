"use client";

import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { useRemote } from "./useRemote";

export type ListingStatus = "draft" | "pending" | "online" | "reserved" | "sold" | "paused" | "archived";

export type Listing = {
  id: string;
  status: ListingStatus;
  vin: string | null;
  year: number | null;
  make: string | null;
  model: string | null;
  trim_level: string | null;
  body_type: string | null;
  mileage_km: number | null;
  engine: string | null;
  transmission: string | null;
  drivetrain: string | null;
  power_hp: number | null;
  fuel: string | null;
  exterior_color: string | null;
  interior_color: string | null;
  features: string[];
  condition: string | null;
  accident_history: string | null;
  certified: boolean;
  warranty: string | null;
  maintenance_notes: string | null;
  price: number | null;
  description: string | null;
  sale_terms: string | null;
  city: string | null;
  postal_code: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  published_at: string | null;
  sold_at: string | null;
  /** Motif communiqué par Autiva quand l'annonce est renvoyée ou retirée. */
  moderation_note: string | null;
  organization_id: string | null;
  stock_number: string | null;
  /** Fiche d'origine chez le concessionnaire (annonces d'entreprise) */
  source_url?: string | null;
  establishment_id: string | null;
  /** Formulaire de vente (refonte de la publication) */
  is_new: boolean;
  cylinders: number | null;
  doors: number | null;
  seats: number | null;
  title_status: "clean" | "rebuilt" | "salvage" | null;
  carfax_url: string | null;
  price_negotiable: boolean;
  contact_methods: ContactMethod[];
};

export type ContactMethod = "phone" | "sms" | "email";
export const CONTACT_METHODS: ContactMethod[] = ["phone", "sms", "email"];

export type ListingPhoto = {
  id: string;
  listing_id: string;
  path: string;
  position: number;
  /** Cadrage facultatif dans les cartes (0 à 1) ; null = photo entière */
  focus_x?: number | null;
  focus_y?: number | null;
  url?: string;
};

export const PHOTO_BUCKET = "listing-photos";
export const MAX_PHOTOS = 20;

/** URL signées (1 h) : le compartiment est privé tant que la modération n'existe pas. */
export async function withSignedUrls(photos: ListingPhoto[]): Promise<ListingPhoto[]> {
  const supabase = getSupabase();
  if (!supabase || photos.length === 0) return photos;
  const { data } = await supabase.storage
    .from(PHOTO_BUCKET)
    .createSignedUrls(photos.map((p) => p.path), 3600);
  return photos.map((p, i) => ({ ...p, url: data?.[i]?.signedUrl ?? undefined }));
}

export type ListingWithCover = Listing & { cover: string | null; photoCount: number };

export function useMyListings() {
  const auth = useAuth();
  return useRemote<ListingWithCover[]>(auth.user ? `listings:${auth.user.id}` : null, async () => {
    const supabase = getSupabase();
    if (!supabase) return [];
    const [{ data: rows, error }, { data: photos }] = await Promise.all([
      supabase.from("listings").select("*").is("organization_id", null).order("updated_at", { ascending: false }),
      supabase
        .from("listing_photos")
        .select("id, listing_id, path, position, listings!inner(organization_id)")
        .is("listings.organization_id", null)
        .order("position"),
    ]);
    if (error) throw error;
    const photoRows = (photos ?? []) as unknown as ListingPhoto[];
    const covers = await withSignedUrls(
      (rows ?? [])
        .map((l) => photoRows.find((p) => p.listing_id === l.id))
        .filter((p): p is ListingPhoto => Boolean(p)),
    );
    return (rows as Listing[]).map((l) => ({
      ...l,
      cover: covers.find((c) => c.listing_id === l.id)?.url ?? null,
      photoCount: photoRows.filter((p) => p.listing_id === l.id).length,
    }));
  });
}

/** Champs manquants renvoyés par la base lors d'une soumission incomplète. */
export function missingFields(message: string | undefined): string[] {
  const m = message?.match(/listing_incomplete:([a-z_,]+)/);
  return m ? m[1].split(",") : [];
}

export function listingTitle(l: Pick<Listing, "year" | "make" | "model" | "trim_level">, fallback: string) {
  const parts = [l.year, l.make, l.model, l.trim_level].filter(Boolean);
  return parts.length ? parts.join(" ") : fallback;
}

/** Supprime l'annonce et ses fichiers (les lignes photo partent en cascade). */
export async function deleteListing(id: string, photos: { path: string }[]) {
  const supabase = getSupabase();
  if (!supabase) return false;
  if (photos.length) await supabase.storage.from(PHOTO_BUCKET).remove(photos.map((p) => p.path));
  const { error } = await supabase.from("listings").delete().eq("id", id);
  return !error;
}
