/**
 * Liens et données communs aux sites du groupe KAYZEN : adresses de www, offre
 * en cours, applications phares du pied de page, colonnes du méga-menu.
 * Les textes affichés sont des clés de dictionnaire (`common`), pas des chaînes ici,
 * sauf les noms propres (JURIS LIMEN, Kayzen Kloud…), qui ne se traduisent pas.
 */
import { PAGES, type Lang } from './config.ts';
import type { IconName } from './icons.ts';

export const WWW = 'https://www.kayzen-lyon.com';

/** Adresse d'une page de www dans la langue de la page (www préfixe l'anglais par `/en`). */
export function wwwUrl(path: string, lang: Lang): string {
  if (lang === 'fr') return `${WWW}${path}`;
  if (path.startsWith('/#')) return `${WWW}/en${path.slice(1)}`;
  return `${WWW}/en${path === '/' ? '' : path}`;
}

/** Pages de www vers lesquelles pointent le bandeau, le méga-menu et le pied de page. */
export const WWW_PATH = {
  rdv: '/rendez-vous',
  devis: '/#devis',
  tarifs: '/tarifs',
  produits: '/produits',
  portfolio: '/portfolio',
  methode: '/expertise',
  contact: '/contact',
  logiciels: '/services/solutions-metiers-ia',
} as const;

/** Offre en cours sur www (src/data/promo.ts) : le bandeau la rappelle jusqu'à la fin du 31/12/2026, heure de Paris. */
export const PROMO_END = '2027-01-01T00:00:00+01:00';

export const COMPANY = {
  name: 'KAYZEN EI',
  email: 'contact@kayzen-lyon.fr',
  phone: '+33 4 87 77 68 61',
  phoneHref: 'tel:+33487776861',
  google: 'https://maps.google.com/?cid=13733496944041442777',
  linkedin: 'https://www.linkedin.com/in/kayzen-lyon/',
  x: 'https://x.com/KayzenLyon',
} as const;

const REF = '?ref=omnillink';

/** Les neuf applications phares du pied de page de www (vignettes dans `public/apps/`). */
export const APPS: ReadonlyArray<{ readonly name: string; readonly href: string; readonly img: string; readonly icon: IconName }> = [
  { name: 'Em@il by KAYZEN', href: `https://email.kayzen-lyon.com/${REF}`, img: 'email', icon: 'mail' },
  { name: 'UptoSell', href: `https://uptosell.kayzen-lyon.com/${REF}`, img: 'uptosell', icon: 'search' },
  { name: 'JURIS LIMEN', href: `https://juris.kayzen-lyon.com/${REF}`, img: 'juris', icon: 'scale' },
  { name: 'KAYZEN CRM', href: `https://crm.kayzen-lyon.com/${REF}`, img: 'crm', icon: 'refresh' },
  { name: 'KAYZEN Inbox', href: `${WWW}/portfolio/kayzen-inbox${REF}`, img: 'inbox', icon: 'mail' },
  { name: 'Kleaner by KAYZEN', href: `https://kleaner.kayzen-lyon.com/${REF}`, img: 'kleaner', icon: 'shield' },
  { name: 'K. Zip', href: `https://zip.kayzen-lyon.com/${REF}`, img: 'zip', icon: 'stack' },
  { name: 'KAYZ', href: `https://assistant.kayzen-lyon.com/${REF}`, img: 'kayz', icon: 'send' },
  { name: 'Kayzen Kloud', href: `https://kloud.kayzen-lyon.com/${REF}`, img: 'kloud', icon: 'hardDrive' },
];

export type Tone = 'violet' | 'cyan' | 'rose' | 'primary';

export interface MenuItem {
  /** Clé du libellé ; la description est `<clé>.d`. Vide : `name` est un nom propre, non traduit. */
  readonly key: string;
  readonly name?: string;
  /** Page du site (français, localisée au build), adresse absolue, ou chemin de www. */
  readonly href: string;
  readonly www?: boolean;
  readonly img: string;
}

export interface MenuColumn {
  readonly id: string;
  readonly tone: Tone;
  readonly icon: IconName;
  readonly img: string;
  readonly items: readonly MenuItem[];
}

const SHOT = { home: '/samples/site-home.webp', play: '/samples/site-playground.webp', docs: '/samples/site-docs.webp' } as const;

/** Colonnes du méga-menu et du menu mobile. `img` : vignette de l'aperçu. */
export const MENU: readonly MenuColumn[] = [
  {
    id: 'prod',
    tone: 'violet',
    icon: 'link',
    img: SHOT.play,
    items: [
      { key: 'mm.prod.playground', href: PAGES.playground, img: SHOT.play },
      { key: 'mm.prod.features', href: '/#features', img: SHOT.home },
      { key: 'mm.prod.quickstart', href: PAGES.quickstart, img: SHOT.docs },
      { key: 'mm.prod.selfhost', href: PAGES['self-hosting'], img: SHOT.docs },
    ],
  },
  {
    id: 'dev',
    tone: 'cyan',
    icon: 'code',
    img: SHOT.docs,
    items: [
      { key: 'mm.dev.docs', href: PAGES.docs, img: SHOT.docs },
      { key: 'mm.dev.sdk', href: PAGES.sdk, img: SHOT.docs },
      { key: 'mm.dev.agents', href: PAGES['ai-agents'], img: SHOT.docs },
      { key: 'mm.dev.status', href: PAGES.status, img: SHOT.home },
    ],
  },
  {
    id: 'apps',
    tone: 'rose',
    icon: 'stack',
    img: '/apps/kloud.webp',
    items: [
      { key: 'mm.apps.email', name: 'Em@il by KAYZEN', href: `https://email.kayzen-lyon.com/${REF}`, img: '/apps/email.webp' },
      { key: 'mm.apps.uptosell', name: 'UptoSell', href: `https://uptosell.kayzen-lyon.com/${REF}`, img: '/apps/uptosell.webp' },
      { key: 'mm.apps.juris', name: 'JURIS LIMEN', href: `https://juris.kayzen-lyon.com/${REF}`, img: '/apps/juris.webp' },
      { key: 'mm.apps.kloud', name: 'Kayzen Kloud', href: `https://kloud.kayzen-lyon.com/${REF}`, img: '/apps/kloud.webp' },
      { key: 'mm.apps.kleaner', name: 'Kleaner by KAYZEN', href: `https://kleaner.kayzen-lyon.com/${REF}`, img: '/apps/kleaner.webp' },
      { key: 'mm.apps.zip', name: 'K. Zip', href: `https://zip.kayzen-lyon.com/${REF}`, img: '/apps/zip.webp' },
      { key: 'mm.apps.all', href: WWW_PATH.produits, www: true, img: '/apps/kayz.webp' },
    ],
  },
  {
    id: 'with',
    tone: 'primary',
    icon: 'doc',
    img: '/apps/juris.webp',
    items: [
      { key: 'mm.with.custom', href: WWW_PATH.logiciels, www: true, img: '/apps/juris.webp' },
      { key: 'mm.with.pricing', href: WWW_PATH.tarifs, www: true, img: '/apps/crm.webp' },
      { key: 'mm.with.work', href: WWW_PATH.portfolio, www: true, img: '/apps/inbox.webp' },
      { key: 'mm.with.rdv', href: WWW_PATH.rdv, www: true, img: '/apps/kayz.webp' },
    ],
  },
];
