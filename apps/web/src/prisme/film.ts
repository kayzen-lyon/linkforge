/** Fait vivre le prisme : lecture, pause, rotation à la main, thème, arrêt hors écran, carte graphique trop lente. */
import type { Textes } from './planche';
import { creeRendu } from './rendu';
import { DUREE, FIXE, SORTIES, instant, instantDe, type Instant } from './scene';

export interface Film {
  pause(oui: boolean): void;
  /** Tourne le prisme d'une ou plusieurs faces et met le film en pause. */
  tourne(faces: number): void;
  textes(textes: Textes): void;
}
interface Suivi {
  pret(): void;
  /** Résultat au centre. */
  sortie(numero: number): void;
  /** Le film s'est arrêté : main du visiteur, ou carte graphique trop lente. */
  fige(): void;
  /** La carte graphique a rendu la main : l'image fixe revient. */
  perdu(): void;
}

export async function lance(scene: HTMLElement, toile: HTMLCanvasElement, textes: Textes, calme: () => boolean, suivi: Suivi): Promise<Film | null> {
  await Promise.all([700, 400].map((gras) => document.fonts.load(`${gras} 40px ${textes.titre}`))).catch(() => null);
  let densite = 1.5;
  const rendu = await creeRendu(toile, textes, densite);
  if (rendu === null) return null;

  const racine = document.documentElement;
  const nuit = (): boolean => racine.dataset['theme'] === 'dark';
  let temps = FIXE;
  let avant = 0;
  let image = 0;
  let enPause = false;
  let visible = false;
  let mesure = { somme: 0, nombre: 0 };
  let numero = -1;
  /** Face où le visiteur amène le prisme (`null` : c'est le film qui tourne), position actuelle, doigt posé. */
  let cible: number | null = null;
  let choix = 0;
  let ouverture = 0;
  let saisie: { x: number; choix: number; bouge: boolean } | null = null;

  rendu.taille(densite);
  // La pièce est calculée avant d'être montrée : l'image fixe reste affichée pendant ce temps.
  while (!rendu.prepare(nuit())) await new Promise(requestAnimationFrame);

  const montre = (): void => {
    const f = instant(calme() && cible === null ? FIXE : temps);
    const o = ouverture;
    const vu: Instant =
      cible === null ? f : { lampe: Math.max(f.lampe, o), tete: Math.max(f.tete, o), eclat: Math.max(f.eclat, o), rayons: Math.max(f.rayons, o), choix };
    rendu.dessine(vu, nuit());
    const n = ((Math.round(vu.choix) % SORTIES) + SORTIES) % SORTIES;
    if (n !== numero) suivi.sortie((numero = n));
  };
  const pose = (): boolean => cible === null || (saisie === null && ouverture === 1 && Math.abs(cible - choix) < 0.001);

  const surveille = (ecart: number): void => {
    if (ecart > 200) return;
    mesure.somme += ecart;
    mesure.nombre += 1;
    if (mesure.nombre < 60) return;
    const moyenne = mesure.somme / 60;
    mesure = { somme: 0, nombre: 0 };
    if (densite > 1 && moyenne > 26) rendu.taille((densite = 1));
    else if (densite === 1 && moyenne > 60 && !enPause) {
      enPause = true;
      suivi.fige();
    }
  };

  const joue = (n: number): void => {
    // L'heure de l'image peut précéder de peu celle du lancement.
    const ecart = Math.min(Math.max(0, n - avant), 100);
    surveille(n - avant);
    avant = n;
    if (cible === null) temps = (temps + ecart / 1000) % DUREE;
    else {
      ouverture = Math.min(1, ouverture + ecart / 450);
      if (saisie === null) choix += (cible - choix) * (1 - Math.exp(-ecart / 130));
    }
    montre();
    if (!enPause || !pose() || !rendu.prepare(nuit())) image = requestAnimationFrame(joue);
  };

  const accorde = (): void => {
    cancelAnimationFrame(image);
    rendu.taille(densite);
    if (!visible || document.hidden) return;
    if (calme()) {
      if (cible !== null) {
        ouverture = 1;
        if (saisie === null) choix = cible;
      }
      while (!rendu.prepare(nuit()));
      montre();
    } else {
      avant = performance.now();
      image = requestAnimationFrame(joue);
    }
  };

  /** Le visiteur prend le prisme en main : le film s'arrête où il est. */
  const prend = (): void => {
    if (cible === null) {
      choix = instant(calme() ? FIXE : temps).choix;
      cible = Math.round(choix);
      ouverture = 0;
    }
    if (!enPause) {
      enPause = true;
      suivi.fige();
    }
  };

  scene.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    saisie = { x: e.clientX, choix: 0, bouge: false };
    scene.setPointerCapture(e.pointerId);
  });
  scene.addEventListener('pointermove', (e) => {
    if (saisie === null) return;
    const ecart = (e.clientX - saisie.x) / (scene.clientWidth * 0.22);
    if (!saisie.bouge) {
      if (Math.abs(e.clientX - saisie.x) < 6) return;
      prend();
      saisie.bouge = true;
      saisie.choix = choix + ecart;
    }
    choix = saisie.choix - ecart;
    accorde();
  });
  const lache = (): void => {
    if (saisie?.bouge === true) cible = Math.round(choix);
    saisie = null;
    if (cible !== null) accorde();
  };
  scene.addEventListener('pointerup', lache);
  scene.addEventListener('pointercancel', lache);

  document.addEventListener('visibilitychange', accorde);
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', accorde);
  toile.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(image);
    suivi.perdu();
  });
  // Thème et réglage « moins de mouvement » du site
  new MutationObserver(accorde).observe(racine, { attributes: true, attributeFilter: ['data-theme', 'class'] });
  new ResizeObserver(accorde).observe(toile);
  new IntersectionObserver((entrees) => {
    visible = entrees.at(-1)?.isIntersecting ?? false;
    accorde();
  }).observe(toile);
  montre();
  suivi.pret();

  return {
    pause(oui) {
      enPause = oui;
      mesure = { somme: 0, nombre: 0 };
      if (!oui && cible !== null) {
        temps = instantDe(((cible % SORTIES) + SORTIES) % SORTIES);
        cible = null;
      }
      accorde();
    },
    tourne(faces) {
      prend();
      cible = (cible ?? 0) + faces;
      accorde();
    },
    textes(nouveaux) {
      rendu.textes(nouveaux);
      accorde();
    },
  };
}
