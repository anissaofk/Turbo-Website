import type { Car } from "@/types";

/**
 * Profil public d'un concessionnaire, tel qu'il apparaît dans les fiches.
 * Chaque champ absent reste absent : le bouton correspondant est masqué.
 */
export type DealerProfile = {
  name: string;
  /** Adresse complète, seulement si elle est confirmée */
  address?: string;
  /** Site officiel */
  website?: string;
  /** Inventaire sur leur site */
  inventoryUrl?: string;
  logoUrl?: string;
  /** Entreprise vérifiée par Autiva (jamais pour un inventaire importé) */
  verified: boolean;
};

/**
 * Concessionnaires des inventaires importés. Sources : les sites d'où
 * proviennent leurs annonces (scripts/fetch-*.js) et, pour l'adresse d'Alix
 * Toyota, CAA-Québec et leurs propres offres d'emploi. Aucune adresse
 * confirmée pour Courtier Auto Laval ni pour Financement Auto HM, et aucun
 * site connu pour ce dernier : ces champs restent vides.
 * Aucun n'a de compte Autiva Business vérifié.
 */
const DIRECTORY: Record<string, DealerProfile> = {
  "Alix Toyota": {
    name: "Alix Toyota",
    address: "8445, avenue Papineau, Montréal (Québec) H2M 2G2",
    website: "https://www.alixtoyota.com/",
    inventoryUrl: "https://www.alixtoyota.com/occasion",
    verified: false,
  },
  "Courtier Auto Laval": {
    name: "Courtier Auto Laval",
    website: "https://www.autolaval.com/",
    inventoryUrl: "https://www.autolaval.com/fr/vehicles/",
    verified: false,
  },
  "Financement Auto HM": {
    name: "Financement Auto HM",
    verified: false,
  },
};

/** Profil du vendeur professionnel d'une annonce ; null pour un particulier. */
export function dealerFor(car: Car): DealerProfile | null {
  if (car.seller.type === "Particulier") return null;
  return DIRECTORY[car.seller.name] ?? { name: car.seller.name, verified: false };
}
