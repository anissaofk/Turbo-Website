"use client";

import { useEffect } from "react";
import { useAuth } from "@/lib/auth/AuthProvider";
import { getSupabase } from "@/lib/auth/client";
import { addPendingFavorite, readList, replaceList, setFavoritesRemote } from "@/lib/garage";
import { clearDraft } from "./simulations";
import {
  readSavedSearches,
  replaceSavedSearches,
  setSavedSearchesRemote,
  type SavedSearch,
} from "@/lib/savedSearches";

/*
 * Connecté, les favoris et les recherches sauvegardées sont enregistrés
 * dans le compte. Ce qui avait été mis de côté avant la connexion est
 * ajouté au compte. À la déconnexion, les copies locales sont effacées
 * (ordinateur partagé).
 */
const SYNC_KEY = "autiva-sync-user";

/** Catalogue chargé à la demande : il ne pèse pas sur toutes les pages. */
async function favoriteRows(ids: string[]) {
  const { getCarById } = await import("@/data");
  return ids.map((id) => favoriteRow(id, getCarById(id)));
}

function favoriteRow(id: string, car: ReturnType<typeof import("@/data").getCarById>) {
  return {
    listing_id: id,
    price_at_save: car && car.price > 0 ? Math.round(car.price) : null,
    title: car ? `${car.year} ${car.make} ${car.model}`.slice(0, 200) : null,
  };
}

async function syncAll(uid: string) {
  const supabase = getSupabase();
  if (!supabase) return;

  // Favoris
  const { data: favs } = await supabase
    .from("favorites")
    .select("listing_id")
    .order("created_at", { ascending: true });
  if (favs) {
    const remoteIds = favs.map((f) => f.listing_id as string);
    const localOnly = readList("favorites").filter((id) => !remoteIds.includes(id));
    if (localOnly.length) {
      await supabase.from("favorites").upsert(await favoriteRows(localOnly), { ignoreDuplicates: true });
    }
    replaceList("favorites", [...remoteIds, ...localOnly]);
  }

  // Recherches sauvegardées
  const { data: searches } = await supabase
    .from("saved_searches")
    .select("query, name, alerts_enabled, created_at")
    .order("created_at", { ascending: false });
  if (searches) {
    const remote: SavedSearch[] = searches.map((s) => ({
      query: s.query as string,
      savedAt: s.created_at as string,
      name: (s.name as string | null) ?? null,
      alerts: Boolean(s.alerts_enabled),
    }));
    const localOnly = readSavedSearches().filter((l) => !remote.some((r) => r.query === l.query));
    if (localOnly.length) {
      await supabase.from("saved_searches").upsert(
        localOnly.map((l) => ({ query: l.query, created_at: l.savedAt })),
        { onConflict: "user_id,query", ignoreDuplicates: true },
      );
    }
    replaceSavedSearches([...localOnly, ...remote]);
  }
  window.localStorage.setItem(SYNC_KEY, uid);
}

/**
 * Les requêtes Supabase ne partent que lorsqu'on les attend : `send` les
 * déclenche sans bloquer l'interface.
 */
function send(query: PromiseLike<unknown>) {
  void Promise.resolve(query).catch(() => undefined);
}

function connect() {
  const supabase = getSupabase();
  if (!supabase) return;
  setFavoritesRemote({
    add: (id) =>
      send(favoriteRows([id]).then((rows) => supabase.from("favorites").upsert(rows, { ignoreDuplicates: true }))),
    remove: (id) => send(supabase.from("favorites").delete().eq("listing_id", id)),
  });
  setSavedSearchesRemote({
    add: (entry) =>
      send(
        supabase
          .from("saved_searches")
          .upsert({ query: entry.query, created_at: entry.savedAt }, { onConflict: "user_id,query", ignoreDuplicates: true }),
      ),
    remove: (query) => send(supabase.from("saved_searches").delete().eq("query", query)),
    update: (query, patch) => {
      const row: Record<string, unknown> = {};
      if (patch.query !== undefined) row.query = patch.query;
      if (patch.name !== undefined) row.name = patch.name;
      if (patch.alerts !== undefined) row.alerts_enabled = patch.alerts;
      send(supabase.from("saved_searches").update(row).eq("query", query));
    },
  });
}

function disconnect() {
  setFavoritesRemote(null);
  setSavedSearchesRemote(null);
}

export function AccountSync() {
  const auth = useAuth();
  const uid = auth.user?.id ?? null;

  useEffect(() => {
    if (auth.status === "signedIn" && uid) {
      connect();
      void syncAll(uid).then(addPendingFavorite, addPendingFavorite);
      return disconnect;
    }
    if (auth.status === "signedOut") {
      // Fin de session : on retire les données du compte de ce navigateur.
      try {
        if (window.localStorage.getItem(SYNC_KEY)) {
          window.localStorage.removeItem(SYNC_KEY);
          replaceList("favorites", []);
          replaceSavedSearches([]);
          clearDraft();
        }
      } catch {
        /* ignore */
      }
    }
  }, [auth.status, uid]);

  return null;
}
