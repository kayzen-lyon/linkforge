/**
 * Landing page staging:
 *  - the hero prism, loaded when the browser is idle so the title stays the
 *    largest paint (drawing: src/prisme/);
 *  - the capability stage, desktop only, which shows the response of the card being read.
 * Scrolling stays native: the position is read, never intercepted.
 */
import type { common } from '../i18n/fr/common';
import type { home } from '../i18n/fr/home';
import type { I18n } from '../i18n/runtime';
import type { Film } from '../prisme/film';
import type { Textes } from '../prisme/planche';
import { reducedMotion } from '../site/shared';

const desktop = window.matchMedia('(min-width: 1024px)');

/** A copy of a miniature whose images load at once (the originals are lazy). */
function copyOf(mini: Element, cls: string): HTMLElement {
  const copy = mini.cloneNode(true) as HTMLElement;
  copy.className = `cap-mini ${cls}`;
  for (const image of copy.querySelectorAll('img')) image.loading = 'eager';
  return copy;
}

type Key = keyof typeof common | keyof typeof home;

/** The hero prism: caption, buttons and the film itself. Without WebGL 2 the still image stays, without buttons. */
async function mountPrism(i18n: I18n<Key>): Promise<void> {
  const figure = document.querySelector<HTMLElement>('.prism');
  const scene = figure?.querySelector<HTMLElement>('.prism-scene');
  const canvas = scene?.querySelector('canvas');
  if (!figure || !scene || !canvas) return;
  const { lance } = await import('../prisme/film');
  const style = getComputedStyle(document.documentElement);
  const outputs = [...figure.querySelectorAll<HTMLElement>('.prism-output')];
  const toggle = figure.querySelector<HTMLElement>('.prism-pause');
  const texts = (): Textes => ({
    noms: [i18n.t('hero.prism.text'), i18n.t('hero.prism.shot'), i18n.t('hero.prism.pdf'), i18n.t('hero.prism.meta'), i18n.t('hero.prism.qr')],
    page: { titre: i18n.t('hero.prism.page.title'), lignes: i18n.t('hero.prism.page.lines').split('|'), editeur: i18n.t('hero.prism.page.site'), langue: i18n.lang() },
    titre: style.getPropertyValue('--font-display'),
    code: style.getPropertyValue('--font-mono'),
  });
  const film: Film | null = await lance(scene, canvas, texts(), reducedMotion, {
    pret: () => figure.classList.add('is-ready'),
    sortie: (number) => outputs.forEach((output, at) => (output.hidden = at !== number)),
    fige: () => toggle?.setAttribute('aria-pressed', 'true'),
    perdu: () => figure.classList.remove('is-ready'),
  });
  if (film === null) return;
  figure.addEventListener('click', (event) => {
    const button = (event.target as Element).closest<HTMLElement>('button');
    if (button === null) return;
    if (button.dataset['turn'] !== undefined) film.tourne(Number(button.dataset['turn']));
    else {
      const pressed = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(pressed));
      film.pause(pressed);
    }
  });
  i18n.onChange(() => film.textes(texts()));
}

function initStage(): void {
  const caps = document.querySelector<HTMLElement>('.im-caps');
  if (caps === null) return;
  const view = caps.querySelector<HTMLElement>('.im-stage-view');
  const tag = caps.querySelector<HTMLElement>('.im-stage-tag');
  const count = caps.querySelector<HTMLElement>('.im-stage-count');
  const title = caps.querySelector<HTMLElement>('.im-stage-title');
  if (view === null || tag === null || count === null || title === null) return;
  // Without this class (no script), the cards keep their grid.
  caps.classList.add('im-on');

  const items = (): HTMLElement[] =>
    [...caps.querySelectorAll<HTMLElement>('li[data-requires]')].filter((item) => !item.hidden && item.closest('.cap-group[hidden]') === null);
  let active: HTMLElement | null = null;

  const show = (item: HTMLElement, all: readonly HTMLElement[]): void => {
    if (item === active) return;
    active?.classList.remove('is-active');
    active = item;
    item.classList.add('is-active');
    const mini = item.querySelector('.cap-mini');
    view.replaceChildren(...(mini === null ? [] : [copyOf(mini, 'im-stage-mini')]));
    tag.textContent = item.querySelector('.tag')?.textContent ?? '';
    title.textContent = item.querySelector('h4')?.textContent ?? '';
    count.textContent = `${String(all.indexOf(item) + 1).padStart(2, '0')} / ${String(all.length).padStart(2, '0')}`;
  };

  /** The card whose middle is closest to the reading line, measured now (sections above load late). */
  const pick = (): void => {
    if (!desktop.matches) return;
    const all = items();
    const line = window.innerHeight * 0.42;
    let best: HTMLElement | undefined;
    let distance = Infinity;
    for (const item of all) {
      const box = item.getBoundingClientRect();
      const gap = Math.abs(box.top + box.height / 2 - line);
      if (gap < distance) {
        distance = gap;
        best = item;
      }
    }
    if (best !== undefined) show(best, all);
  };

  let queued = false;
  const schedule = (): void => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      pick();
    });
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule, { passive: true });
  desktop.addEventListener('change', schedule);
  caps.addEventListener('focusin', (event) => {
    const item = (event.target as Element).closest<HTMLElement>('li[data-requires]');
    if (item !== null && desktop.matches) show(item, items());
  });
  pick();
}

export function initImmersive(i18n: I18n<Key>): void {
  initStage();
  const idle = window.requestIdleCallback ?? ((run: () => void) => window.setTimeout(run, 200));
  // A short wait lets the graphics card finish painting the page first.
  const start = (): void => void window.setTimeout(() => idle(() => void mountPrism(i18n)), 600);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
}
