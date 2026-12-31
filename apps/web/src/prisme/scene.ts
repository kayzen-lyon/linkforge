/**
 * Le prisme du héros : mesures de la scène et film. Tout se déduit du temps `t`, donc la boucle est sans saut
 * et n'importe quel instant peut être dessiné seul.
 */
export type V3 = readonly [number, number, number];

/** Les cinq résultats, dans l'ordre des faces du prisme. Chacun est une réponse qui existe dans l'API. */
export const SORTIES = 5;

/** Le film : la lampe s'allume, la page part dans le faisceau, le prisme s'éclaire, puis tourne d'une face à l'autre. */
export const DUREE = 19.6;
const OUVERT = 4.5;
const PAS = 2.6;
/** Instant de l'image fixe : tous les rayons sont ouverts, la capture est au centre. */
export const FIXE = OUVERT + PAS + 1.6;

export const MUR = -3.2;
export const PRISME: V3 = [0, 3.3, 0];
export const HAUTEUR = 2.6;
/** Plaque de verre où la page est posée, plus près du prisme quand la toile est étroite. */
export const plaque = (petit: boolean): V3 => [petit ? -1.42 : -1.84, 2.5, 4.5];

const borne = (x: number): number => Math.min(1, Math.max(0, x));
export const passe = (a: number, b: number, x: number): number => {
  const k = borne((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const mele = (a: number, b: number, k: number): number => a + (b - a) * k;

export interface Instant {
  /** Lumière de la lampe derrière la page. */
  lampe: number;
  /** Tête du faisceau, de la plaque (0) au prisme (1). */
  tete: number;
  /** Éclat du prisme. */
  eclat: number;
  /** Ouverture des rayons, du centre vers les côtés. */
  rayons: number;
  /** Résultat mis en avant (nombre continu pendant que le prisme tourne). */
  choix: number;
}

export function instant(t: number): Instant {
  const fin = 1 - passe(OUVERT + PAS * SORTIES + 0.3, DUREE - 0.4, t);
  const tour = Math.max(0, (t - OUVERT) / PAS);
  const face = Math.min(SORTIES, Math.floor(tour));
  // Le prisme attend, puis tourne avec une mise en route douce et un léger dépassement.
  const k = borne((tour - face - 0.7) / 0.3);
  const choix = face >= SORTIES ? 0 : face + passe(0, 1, k) + Math.sin(k * Math.PI * 2) * -0.035;
  return {
    lampe: passe(0.15, 1.1, t) * fin,
    tete: Math.pow(borne((t - 1.1) / 1.35), 1.7),
    eclat: passe(2.3, 2.9, t) * fin,
    rayons: passe(2.55, OUVERT, t) * fin,
    choix,
  };
}

/** Instant où un résultat donné est bien en place. */
export const instantDe = (sortie: number): number => OUVERT + PAS * sortie + 0.1;

export interface Projection {
  x: number;
  y: number;
  /** Largeur sur le mur ; la hauteur vaut les trois quarts. */
  large: number;
  force: number;
}
/** Place d'une projection sur le mur selon son écart au centre (0 : au centre ; 1, 2 : sur les côtés ; 3 : sortie). */
const GRAND = [
  [0, 6.95, 4.25, 1],
  [3.55, 5.75, 2.4, 0.72],
  [3.75, 3.5, 2.0, 0.6],
  [3.3, 1.4, 1.5, 0],
] as const;
const PETIT = [
  [0, 6.62, 5.5, 1],
  [3.1, 3.3, 2.6, 0.72],
  [4.1, 1.6, 2.1, 0],
  [3.4, 0.8, 1.5, 0],
] as const;
/** Demi-largeur de mur à montrer pour que les projections tiennent. */
export const demiMur = (petit: boolean): number => (petit ? 4.55 : 5.55);

export function projection(ecart: number, petit: boolean): Projection {
  const table = petit ? PETIT : GRAND;
  const e = Math.min(2.999, Math.abs(ecart));
  const i = Math.floor(e);
  const k = passe(0, 1, e - i);
  const a = table[i]!;
  const b = table[i + 1]!;
  return { x: Math.sign(ecart) * mele(a[0], b[0], k), y: mele(a[1], b[1], k), large: mele(a[2], b[2], k), force: mele(a[3], b[3], k) };
}

/** Écart d'un résultat au résultat choisi, ramené entre -2,5 et 2,5. */
export function ecartDe(sortie: number, choix: number): number {
  const e = (((sortie - choix) % SORTIES) + SORTIES) % SORTIES;
  return e > SORTIES / 2 ? e - SORTIES : e;
}
