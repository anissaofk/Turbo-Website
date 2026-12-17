/**
 * NIV / VIN. Le décodage automatique (année, marque, modèle, version à partir
 * du NIV) n'est pas encore branché : `VinDecoder` décrit le contrat qu'un
 * futur service devra respecter, et `vinDecoder` reste null tant qu'aucun
 * service n'est choisi. L'interface n'affiche donc aucun bouton de décodage.
 */
export const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;

export type DecodedVin = {
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  bodyType?: string;
  fuel?: string;
  drivetrain?: string;
  cylinders?: number;
};

export type VinDecoder = (vin: string) => Promise<DecodedVin | null>;

/** Aucun service de décodage pour l'instant. */
export const vinDecoder: VinDecoder | null = null;

const VALUES: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

/**
 * Chiffre de contrôle (9e caractère) des NIV nord-américains. Un échec n'est
 * qu'un avertissement : certains véhicules importés n'en ont pas.
 */
export function vinCheckDigitOk(vin: string): boolean {
  if (!VIN_RE.test(vin)) return false;
  const sum = [...vin].reduce((total, ch, i) => {
    const value = /\d/.test(ch) ? Number(ch) : VALUES[ch];
    return total + value * WEIGHTS[i];
  }, 0);
  const rest = sum % 11;
  return vin[8] === (rest === 10 ? "X" : String(rest));
}
