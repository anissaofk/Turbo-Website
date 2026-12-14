"use client";

import { useMemo } from "react";
import { filterCars, getCarById, parseFilters } from "@/data";
import { searchTitle, toRecord } from "@/components/search/activeFilters";
import type { Dictionary } from "@/i18n/dictionaries";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { useFavorites } from "@/lib/garage";
import { useSavedSearches } from "@/lib/savedSearches";
import type { Car } from "@/types/car";
import { useRemote } from "./useRemote";

export type FavoriteRow = {
  listing_id: string;
  price_at_save: number | null;
  title: string | null;
  created_at: string;
};

/** Favoris du compte (prix et titre au moment de l'ajout). */
export function useFavoriteRows() {
  const auth = useAuth();
  const favorites = useFavorites();
  const key = auth.user ? `${auth.user.id}:${favorites.ids.join(",")}` : null;
  return useRemote<FavoriteRow[]>(key, async () => {
    const supabase = getSupabase();
    if (!supabase) return [];
    const { data, error } = await supabase
      .from("favorites")
      .select("listing_id, price_at_save, title, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as FavoriteRow[];
  });
}

export type Alert =
  | { kind: "newListings"; id: string; title: string; count: number; href: string }
  | { kind: "priceDrop"; id: string; car: Car; from: number; to: number }
  | { kind: "unavailable"; id: string; title: string };

/*
 * Alertes calculées à partir de données réelles uniquement :
 * - annonces ajoutées au catalogue depuis la sauvegarde d'une recherche ;
 * - prix actuel inférieur au prix au moment de l'ajout aux favoris ;
 * - favori retiré du catalogue.
 */
export function useAlerts(t: Dictionary) {
  const auth = useAuth();
  const prefs = auth.profile?.notification_prefs;
  const searches = useSavedSearches();
  const rows = useFavoriteRows();

  const alerts = useMemo(() => {
    const out: Alert[] = [];
    if (!prefs) return out;
    if (prefs.newListings) {
      for (const s of searches.list) {
        if (!s.alerts) continue;
        const params = new URLSearchParams(s.query);
        const since = Date.parse(s.savedAt);
        const count = filterCars(parseFilters(toRecord(params))).filter(
          (c) => Date.parse(c.createdAt) > since,
        ).length;
        if (count > 0) {
          out.push({
            kind: "newListings",
            id: `s:${s.query}`,
            title: s.name || searchTitle(params, t),
            count,
            href: `/search?${s.query}`,
          });
        }
      }
    }
    for (const row of rows.data ?? []) {
      const car = getCarById(row.listing_id);
      if (!car) {
        if (prefs.unavailable) {
          out.push({ kind: "unavailable", id: `u:${row.listing_id}`, title: row.title ?? row.listing_id });
        }
      } else if (
        prefs.priceDrops &&
        row.price_at_save != null &&
        car.price > 0 &&
        car.price < row.price_at_save
      ) {
        out.push({ kind: "priceDrop", id: `p:${row.listing_id}`, car, from: row.price_at_save, to: car.price });
      }
    }
    return out;
  }, [prefs, searches.list, rows.data, t]);

  return { alerts, loading: rows.loading || !prefs };
}
