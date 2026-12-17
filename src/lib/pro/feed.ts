/*
 * Préparation des futures importations d'inventaire (XML, CSV ou API).
 *
 * Chaque fournisseur nomme ses champs à sa façon : on reconnaît ici les noms
 * usuels des liens et des coordonnées, puis on applique les mêmes règles que
 * la saisie manuelle (http ou https seulement). Un champ absent ou invalide
 * reste vide : aucune adresse n'est jamais reconstruite à partir d'une autre.
 */
import { safeExternalUrl } from "../externalUrl";

/** Noms de champs reconnus, en minuscules et sans séparateurs. */
export const FEED_FIELDS = {
  /** Fiche d'origine du véhicule chez le concessionnaire */
  sourceUrl: ["sourceurl", "vdpurl", "vdp", "listingurl", "vehicleurl", "detailurl", "url", "link", "lien"],
  /** Site officiel de l'entreprise */
  website: ["website", "dealerwebsite", "dealerurl", "siteweb", "site"],
  /** Inventaire sur le site de l'entreprise */
  inventoryUrl: ["inventoryurl", "inventorylink", "inventaire", "stockurl"],
  /** Logo de l'établissement */
  logoUrl: ["logourl", "dealerlogo", "logo"],
  phone: ["phone", "dealerphone", "telephone", "tel"],
  address: ["address", "dealeraddress", "adresse", "street"],
} as const;

export type FeedLinks = {
  sourceUrl: string | null;
  website: string | null;
  inventoryUrl: string | null;
  logoUrl: string | null;
  phone: string | null;
  address: string | null;
};

const key = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Liens et coordonnées d'une ligne d'inventaire importée (colonne CSV,
 * balise XML ou propriété JSON déjà lues en paires nom → valeur).
 */
export function feedLinks(row: Record<string, unknown>): FeedLinks {
  const values = new Map<string, string>();
  for (const [name, value] of Object.entries(row)) {
    if (typeof value === "string" && value.trim()) values.set(key(name), value.trim());
  }
  const pick = (names: readonly string[]) => {
    for (const n of names) {
      const v = values.get(n);
      if (v) return v;
    }
    return null;
  };
  const phone = pick(FEED_FIELDS.phone);
  const address = pick(FEED_FIELDS.address);
  return {
    sourceUrl: safeExternalUrl(pick(FEED_FIELDS.sourceUrl)),
    website: safeExternalUrl(pick(FEED_FIELDS.website)),
    inventoryUrl: safeExternalUrl(pick(FEED_FIELDS.inventoryUrl)),
    logoUrl: safeExternalUrl(pick(FEED_FIELDS.logoUrl)),
    phone: phone && /^\+?[0-9 ().-]{7,20}$/.test(phone) ? phone : null,
    address: address && address.length <= 300 ? address : null,
  };
}
