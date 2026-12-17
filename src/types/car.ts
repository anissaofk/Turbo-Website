/** Types du marché automobile Autiva */

export type FuelType = "Essence" | "Diesel" | "Hybride" | "Électrique";
export type Transmission = "Manuelle" | "Automatique";
export type BodyType =
  | "Berline"
  | "VUS"
  | "Compacte"
  | "Coupé"
  | "Familiale"
  | "Cabriolet"
  | "Sportive"
  | "Pick-up"
  | "Minifourgonnette";

export type Drivetrain =
  | "Traction avant"
  | "Propulsion"
  | "Intégral"
  | "4x4";

export type ColorFamily =
  | "Blanc"
  | "Noir"
  | "Gris"
  | "Argent"
  | "Bleu"
  | "Rouge"
  | "Bordeaux"
  | "Vert"
  | "Beige"
  | "Brun"
  | "Or"
  | "Jaune"
  | "Orange"
  | "Violet"
  | "Rose"
  | "Autre";

export type SellerType = "Concessionnaire" | "Particulier" | "Garage";

/** Catégorie d'annonce (données véhicule) */
export type ListingCategory =
  | "neuf"
  | "usage"
  | "location"
  | "lease-takeover"
  | "inspection"
  | "location-particulier";

/** Cases de navigation du site */
export type SiteCaseId =
  | "buy"
  | "vendre"
  | "location"
  | "lease-takeover"
  | "inspection"
  | "location-particulier";

export interface Seller {
  name: string;
  type: SellerType;
  city: string;
  phone: string;
  rating: number;
}

export interface Car {
  id: string;
  make: string;
  model: string;
  year: number;
  /** Prix d'achat (CAD) — 0 si location/lease uniquement */
  price: number;
  /** Paiement mensuel estimé (CAD) */
  monthlyPayment?: number;
  /** Tarif à la journée (CAD) — location particulier */
  dailyRate?: number;
  /** Mise de fonds requise (CAD) */
  downPayment?: number;
  mileage: number;
  fuel: FuelType;
  transmission: Transmission;
  bodyType: BodyType;
  powerHp: number;
  color: string;
  doors: number;
  seats: number;
  /** Rouage / entraînement */
  drivetrain: Drivetrain;
  description: string;
  features: string[];
  tags: string[];
  images: string[];
  location: string;
  /** Code postal canadien de l'annonce */
  postalCode: string;
  seller: Seller;
  category: ListingCategory;
  /** Score fiabilité 1–5 (utilisé par la recherche intelligente) */
  reliability: number;
  /** Offre spéciale (neuf / promotions) */
  offer?: boolean;
  /** Prix affiché auparavant par le concessionnaire (réduction publiée) */
  previousPrice?: number;
  /** Lien vers l'annonce d'origine chez le concessionnaire */
  sourceUrl?: string;
  /** Véhicule certifié concessionnaire */
  certified?: boolean;
  /** Annonce véhicule endommagé / salvage */
  damaged?: boolean;
  featured?: boolean;
  createdAt: string;
}

/**
 * Données complémentaires publiées par le concessionnaire (voir
 * scripts/import-details.js). Chaque champ est omis s'il est inconnu.
 */
export interface CarDetails {
  /** Cylindrée en litres */
  displacementL?: number;
  cylinders?: { count: number; layout?: "inline" | "V" };
  /** Portes et places, seulement si la source les publie */
  doors?: number;
  seats?: number;
  /** Numéro d'identification du véhicule (NIV / VIN) */
  vin?: string;
  stockNumber?: string;
  /** Couleur intérieure, telle que publiée */
  interiorColor?: string;
}

export interface CarFilters {
  /** Case / filtre : buy = neuf + usage */
  category?: ListingCategory | "buy";

  make?: string;
  model?: string;
  /** Version / finition (recherche dans le nom du modèle) */
  version?: string;
  priceMin?: number;
  priceMax?: number;
  monthlyMax?: number;
  downPaymentMax?: number;
  yearMin?: number;
  yearMax?: number;
  mileageMin?: number;
  mileageMax?: number;
  /** Constructeurs d'un pays (ex. « allemande ») */
  origin?: MakeOrigin;
  /** Motorisation électrifiée */
  ev?: "electric" | "hybrid" | "electrified";
  fuel?: FuelType;
  transmission?: Transmission;
  bodyType?: BodyType;
  drivetrain?: Drivetrain;
  color?: ColorFamily;
  sellerType?: SellerType;
  doors?: number;
  seats?: number;
  powerMin?: number;
  powerMax?: number;
  /** Équipements requis (tous doivent être présents) */
  features?: string[];
  /** Exclure les véhicules endommagés (défaut AutoHebdo) */
  excludeDamaged?: boolean;
  certified?: boolean;
  /** Annonces publiées depuis N jours */
  listedWithinDays?: number;
  location?: string;
  postalCode?: string;
  /** Rayon de recherche en km autour du code postal */
  radiusKm?: number;
  offer?: boolean;
  reliable?: boolean;
  sporty?: boolean;
  q?: string;
  intent?: string;

  /*
   * Sélections multiples (paramètres répétés dans l'adresse). Quand elles
   * sont présentes, elles remplacent le champ simple correspondant.
   */
  makes?: string[];
  models?: string[];
  versions?: string[];
  bodyTypes?: string[];
  /** Essence, Diesel, Hybride, Hybride rechargeable, Électrique, Autre */
  fuels?: string[];
  transmissions?: string[];
  drivetrains?: string[];
  colors?: string[];
  /** Couleur intérieure publiée (famille de couleur) */
  interiors?: string[];
  doorsList?: number[];
  seatsList?: number[];
  cylinders?: number[];
  /** Disposition des cylindres publiée : en ligne ou en V */
  engines?: string[];
  sellerTypes?: string[];
  /** Inventaire d'un vendeur professionnel (nom commercial exact) */
  dealers?: string[];
  /** Cylindrée publiée, en litres */
  displacementMin?: number;
  displacementMax?: number;
  /** Province (code à deux lettres), d'après le code postal de l'annonce */
  province?: string;
  sort?:
    | "relevance"
    | "year-asc"
    | "distance"
    | "price-asc"
    | "price-desc"
    | "monthly-asc"
    | "mileage-asc"
    | "mileage-desc"
    | "year-desc"
    | "newest"
    | "oldest";
}

export interface CategoryMeta {
  id: SiteCaseId;
  title: string;
  short: string;
  description: string;
  href: string;
}

export interface SmartIntent {
  raw: string;
  monthlyMax?: number;
  downPaymentMax?: number;
  noDownPayment?: boolean;
  sporty?: boolean;
  reliable?: boolean;
  fuel?: FuelType;
  bodyType?: BodyType;
  category?: ListingCategory | "buy";
  priceMax?: number;
  make?: string;
  powerMin?: number;
  mileageMax?: number;
  yearMin?: number;
  origin?: MakeOrigin;
}

/** Pays d'origine des constructeurs (recherche intelligente) */
export type MakeOrigin =
  | "allemande"
  | "japonaise"
  | "americaine"
  | "coreenne"
  | "italienne"
  | "britannique"
  | "suedoise";
