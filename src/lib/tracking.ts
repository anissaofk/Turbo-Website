"use client";

import { getSupabase } from "@/lib/auth/client";

/**
 * Statistiques commerciales des annonces d'entreprise : un événement anonyme
 * par action (vue, clic vers le site, vers l'annonce d'origine, sur le
 * téléphone, demande). Seuls l'annonce et le type d'action sont transmis :
 * ni identifiant du visiteur, ni adresse, ni contenu de la demande. La base
 * n'enregistre que les annonces en ligne d'une entreprise vérifiée ou d'un
 * particulier (record_listing_event).
 *
 * Les annonces des inventaires importés (identifiants non UUID) n'ont pas
 * encore de compte Autiva Business : rien n'est envoyé pour elles.
 */
export type ListingEvent = "view" | "inquiry" | "dealer_site_click" | "source_click" | "phone_click";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Vues déjà comptées pendant cette visite (une par annonce) */
const viewed = new Set<string>();

export function trackListingEvent(listingId: string, kind: ListingEvent) {
  if (!UUID.test(listingId)) return;
  if (kind === "view") {
    if (viewed.has(listingId)) return;
    viewed.add(listingId);
  }
  const supabase = getSupabase();
  if (!supabase) return;
  // Sans attente ni nouvelle tentative : une statistique ne bloque jamais l'utilisateur
  void supabase.rpc("record_listing_event", { target: listingId, kind }).then(
    () => undefined,
    () => undefined,
  );
}
