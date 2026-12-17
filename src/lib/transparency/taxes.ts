/**
 * Taxes à l'achat d'un véhicule, par province : configuration centrale,
 * valeurs par défaut seulement, toujours affichées et modifiables.
 *
 * Pour mettre à jour un taux : modifier TAX_CONFIG (et sa date `updated`),
 * puis lancer `npm test`.
 *
 * Achat chez un commerçant inscrit : la TPS (ou la TVH) est calculée sur le
 * prix moins la valeur du véhicule d'échange. La plupart des provinces
 * appliquent le même crédit d'échange à leur taxe ; il est activé par défaut
 * et peut être désactivé ligne par ligne.
 *
 * Achat entre particuliers : pas de TPS/TVH. La taxe provinciale est payée à
 * l'immatriculation, sans crédit d'échange par défaut, et parfois sur une
 * valeur estimée (valeur de gros) plus élevée que le prix payé.
 *
 * Sources consultées (déc. 2026) : Revenu Québec et SAAQ ; ARC (taux de TPS/TVH,
 * TVH de la N.-É. à 14 % depuis le 1er avril 2025) ; ministère des Finances de
 * la C.-B., bulletins PST 308 et PST 116 (taux selon le prix avant échange,
 * l'échange réduit le montant taxable mais pas le taux) ; ICBC ; Ontario,
 * vente de véhicules d'occasion ; Manitoba, bulletin 054. Les sources ne
 * s'accordent pas toutes sur le crédit d'échange en Saskatchewan et au Manitoba :
 * d'où `verify` et l'interrupteur par ligne.
 */

export const PROVINCES = ["QC", "ON", "BC", "AB", "MB", "SK", "NS", "NB", "NL", "PE", "YT", "NT", "NU"] as const;
export type Province = (typeof PROVINCES)[number];

export type SaleType = "dealer" | "private";

/** gst = TPS, hst = TVH, qst = TVQ, pst = taxe de vente provinciale, rst = taxe de vente au détail */
export type TaxKind = "gst" | "hst" | "qst" | "pst" | "rst";

export interface TaxLine {
  kind: TaxKind;
  /** Taux en % (ex. 9,975) */
  rate: number;
  /** La valeur du véhicule d'échange réduit la base de cette taxe */
  tradeCredit: boolean;
}

/** Taux « bc-pst » : calculé selon le prix (voir bcPstRate) */
type RuleLine = Omit<TaxLine, "rate"> & { rate: number | "bc-pst" };

interface ProvinceRule {
  dealer: RuleLine[];
  private: RuleLine[];
  /** Le crédit d'échange sur la taxe provinciale reste à confirmer */
  verify?: true;
}

const GST: RuleLine = { kind: "gst", rate: 5, tradeCredit: true };
const hst = (rate: number, privateKind: TaxKind = "hst"): ProvinceRule => ({
  dealer: [{ kind: "hst", rate, tradeCredit: true }],
  private: [{ kind: privateKind, rate, tradeCredit: false }],
});

export const TAX_CONFIG: { updated: string; provinces: Record<Province, ProvinceRule> } = {
  updated: "2026-12",
  provinces: {
    QC: {
      dealer: [GST, { kind: "qst", rate: 9.975, tradeCredit: true }],
      private: [{ kind: "qst", rate: 9.975, tradeCredit: false }],
    },
    ON: hst(13, "rst"),
    NS: hst(14),
    NB: hst(15),
    NL: hst(15),
    PE: hst(15),
    BC: {
      dealer: [GST, { kind: "pst", rate: "bc-pst", tradeCredit: true }],
      private: [{ kind: "pst", rate: "bc-pst", tradeCredit: false }],
    },
    MB: {
      dealer: [GST, { kind: "rst", rate: 7, tradeCredit: true }],
      private: [{ kind: "rst", rate: 7, tradeCredit: false }],
      verify: true,
    },
    SK: {
      dealer: [GST, { kind: "pst", rate: 6, tradeCredit: true }],
      private: [{ kind: "pst", rate: 6, tradeCredit: false }],
      verify: true,
    },
    AB: { dealer: [GST], private: [] },
    YT: { dealer: [GST], private: [] },
    NT: { dealer: [GST], private: [] },
    NU: { dealer: [GST], private: [] },
  },
};

export const taxNeedsCheck = (province: Province) => TAX_CONFIG.provinces[province].verify === true;

/**
 * TVP de la C.-B. sur les véhicules de tourisme, selon le prix avant échange.
 * Commerçant : 7 % jusqu'à 55 000 $, puis 8, 9 et 10 %, 15 % dès 125 000 $,
 * 20 % dès 150 000 $. Vente privée : 12 %, puis 15 et 20 % aux mêmes seuils.
 */
export function bcPstRate(price: number, saleType: SaleType): number {
  if (price >= 150_000) return 20;
  if (price >= 125_000) return 15;
  if (saleType === "private") return 12;
  if (price >= 57_000) return 10;
  if (price >= 56_000) return 9;
  if (price >= 55_000) return 8;
  return 7;
}

export function defaultTaxes(province: Province, saleType: SaleType, price: number): TaxLine[] {
  return TAX_CONFIG.provinces[province][saleType].map((line) => ({
    ...line,
    rate: line.rate === "bc-pst" ? bcPstRate(price, saleType) : line.rate,
  }));
}

export interface TaxAmount extends TaxLine {
  base: number;
  amount: number;
}

const cents = (n: number) => Math.round(n * 100) / 100;
const pos = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/**
 * Montant de chaque taxe. La base est le prix plus les frais taxables, moins
 * la valeur d'échange quand la ligne y donne droit (jamais négative).
 */
export function computeTaxes(lines: TaxLine[], taxableAmount: number, tradeValue: number): TaxAmount[] {
  return lines.map((line) => {
    const base = cents(pos(pos(taxableAmount) - (line.tradeCredit ? pos(tradeValue) : 0)));
    return { ...line, base, amount: cents((base * pos(line.rate)) / 100) };
  });
}
