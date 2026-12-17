/**
 * Préremplissage des calculateurs à partir d'une annonce Autiva.
 * Seules les informations publiées dans l'annonce sont reprises : la
 * consommation, l'assurance ou la dépréciation n'y figurent pas et restent
 * vides, à compléter par l'utilisateur.
 */

import type { Car } from "@/types";
import type { Province, SaleType } from "./taxes";

/** Première lettre du code postal → province (X couvre deux territoires : inconnu) */
const POSTAL: Record<string, Province> = {
  A: "NL", B: "NS", C: "PE", E: "NB", G: "QC", H: "QC", J: "QC",
  K: "ON", L: "ON", M: "ON", N: "ON", P: "ON", R: "MB", S: "SK", T: "AB", V: "BC", Y: "YT",
};

export function provinceFromPostal(postalCode: string | undefined): Province | null {
  const c = postalCode?.trim().charAt(0).toUpperCase();
  return (c && POSTAL[c]) || null;
}

export type EnergyKind = "gas" | "phev" | "ev";

export interface ListingPrefill {
  id: string;
  name: string;
  make: string;
  model: string;
  year: number;
  price: number;
  mileage: number;
  isNew: boolean;
  province: Province | null;
  saleType: SaleType;
  energy: EnergyKind;
  /** Annonce « hybride » : rechargeable ou non, l'annonce ne le précise pas */
  hybridUnknown: boolean;
}

export function listingPrefill(car: Car): ListingPrefill {
  return {
    id: car.id,
    name: `${car.year} ${car.make} ${car.model}`,
    make: car.make,
    model: car.model,
    year: car.year,
    price: car.price,
    mileage: car.mileage,
    isNew: car.category === "neuf",
    province: provinceFromPostal(car.postalCode),
    saleType: car.seller.type === "Particulier" ? "private" : "dealer",
    energy: car.fuel === "Électrique" ? "ev" : "gas",
    hybridUnknown: car.fuel === "Hybride",
  };
}

/** Annonces comparables : un prix d'achat publié */
export function purchasable(car: Car): boolean {
  return car.price > 0 && (car.category === "neuf" || car.category === "usage");
}
