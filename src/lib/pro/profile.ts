import type { DealerProfile } from "@/data/dealers";
import { safeExternalUrl } from "@/lib/externalUrl";
import type { Establishment, Organization } from "./data";

/**
 * Profil public d'une entreprise Autiva Business, tel qu'il sera montré dans
 * ses fiches : adresse de l'établissement principal, liens validés, badge
 * seulement si Autiva a vérifié l'entreprise.
 */
export function dealerProfileOf(org: Organization, establishments: Establishment[]): DealerProfile {
  const main = establishments.find((e) => e.is_main) ?? establishments[0];
  const address = main
    ? [main.address, [main.city, main.province].filter(Boolean).join(" "), main.postal_code].filter(Boolean).join(", ")
    : "";
  return {
    name: org.commercial_name,
    address: main?.address ? address : undefined,
    website: safeExternalUrl(org.website) ?? undefined,
    inventoryUrl: safeExternalUrl(org.inventory_url) ?? undefined,
    logoUrl: safeExternalUrl(org.logo_url) ?? undefined,
    verified: org.verification === "verified",
  };
}
