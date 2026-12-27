/**
 * Shared page chrome as HTML strings: top banner, header, language selector,
 * mobile menu, footer, floating controls and the overlay shells (search and
 * commands, keyboard help, notifications).
 *
 * Injected into every page at build time by the Vite plugin. Text is not
 * written here: elements carry `data-i18n` keys that the plugin fills in the
 * page's language and the client can re-translate. Links are written for
 * French; the plugin localises them.
 */
import type { common } from '../i18n/fr/common.ts';
import { BRAND, LOCALES, PAGES, PUBLISHER, REPO_URL, localeOf, pagePath, type Lang, type PageId } from './config.ts';
import { APPS, COMPANY, MENU, WWW, WWW_PATH, wwwUrl, type MenuColumn, type MenuItem } from './group.ts';
import { icon } from './icons.ts';

type Key = keyof typeof common;

export const attr = (pairs: Readonly<Record<string, Key>>): string =>
  `data-i18n-attr="${Object.entries(pairs)
    .map(([name, key]) => `${name}:${key}`)
    .join(';')}"`;
const text = (key: Key): string => `data-i18n="${key}"`;

/**
 * The mark is decorative next to the live-text name, hence the empty alt.
 * Two files: the navy half of the artwork disappears on a dark header, so the
 * dark theme shows a variant with that half lifted (CSS picks one).
 */
function mark(height: number, onDark = false): string {
  const width = Math.round((height * 61) / 40);
  const image = (variant: string, cls: string, lazy: boolean): string =>
    `<img src="/logo-mark${variant}@1x.webp" srcset="/logo-mark${variant}@1x.webp 1x, /logo-mark${variant}@2x.webp 2x, /logo-mark${variant}@3x.webp 3x" alt="" width="${width}" height="${height}" decoding="async"${lazy ? ' loading="lazy"' : ''} class="brand-mark ${cls}" />`;
  return onDark ? image('-dark', '', true) : `${image('', 'mark-light', false)}${image('-dark', 'mark-dark', true)}`;
}

/** "Omnil" in ink, "link" in the brand orange, as in the artwork. One word for assistive tech. */
const wordmark = (cls: string): string =>
  `<span class="wordmark ${cls}" aria-hidden="true">Omnil<span>link</span></span><span class="sr-only">${BRAND}</span>`;

const flag = (code: string, lazy: boolean, extra = ''): string =>
  `<img src="/flags/${code}.svg" alt="" width="22" height="16" class="flag"${lazy ? ' loading="lazy"' : ''}${extra} />`;

interface NavLink {
  readonly href: string;
  readonly key: Key;
  readonly pages: readonly PageId[];
}

/** Liens de premier niveau, à droite du méga-menu « Omnillink ». */
const NAV: readonly NavLink[] = [
  { href: PAGES.playground, key: 'nav.playground', pages: ['playground'] },
  { href: PAGES.quickstart, key: 'nav.guides', pages: ['quickstart', 'self-hosting', 'sdk', 'ai-agents', 'recipes', 'errors', 'limits', 'security', 'glossary', 'roadmap', 'changelog'] },
  { href: PAGES.docs, key: 'nav.docs', pages: ['docs'] },
];

/** One entry per language: a real link to the same page in that language. */
function langItems(page: PageId, lang: Lang, cls: string, role: string): string {
  return LOCALES.map(
    (locale) =>
      `<a${role} class="${cls}" href="${pagePath(page, locale.code)}" data-lang="${locale.code}" lang="${locale.code}" hreflang="${locale.code}"${locale.code === lang ? ' aria-current="true"' : ''}>${flag(locale.flag, true)}<span class="flex-1">${locale.endonym}</span>${icon('check', 'lang-check size-4 shrink-0')}</a>`,
  ).join('\n              ');
}

/**
 * Language selector, as on kayzen-lyon.com: the flag alone is the trigger and
 * opens a panel of endonyms with a check mark on the current language. A flag
 * never names a language, so it is decorative and the button's accessible name
 * states the current language in words.
 */
function langSwitcher(page: PageId, lang: Lang): string {
  const current = localeOf(lang);
  return `<div class="lang" data-lang-switcher>
            <button type="button" class="icon-btn" aria-haspopup="menu" aria-expanded="false" aria-labelledby="lang-label lang-name">
              <span id="lang-label" class="sr-only" ${text('lang.current')}></span>
              <span id="lang-name" class="sr-only" lang="${current.code}" data-lang-name>${current.endonym}</span>
              ${flag(current.flag, false, ' data-lang-flag')}
            </button>
            <div class="lang-panel" role="menu" ${attr({ 'aria-label': 'lang.menu' })} hidden>
              ${langItems(page, lang, 'lang-item', ' role="menuitem"')}
            </div>
          </div>`;
}

const NEW_TAB = (): string => `<span class="sr-only" ${text('newTab')}></span>`;
const isExternal = (href: string): boolean => /^https?:/.test(href);

/** Adresse d'une entrée de menu : page du site, adresse absolue, ou chemin de www dans la langue de la page. */
const menuHref = (item: MenuItem, lang: Lang): string => (item.www === true ? wwwUrl(item.href, lang) : item.href);
const itemLabel = (item: MenuItem): string => (item.name !== undefined ? item.name : `<span ${text(item.key as Key)}></span>`);

function megaColumn(column: MenuColumn, lang: Lang): string {
  const items = column.items
    .map((item) => {
      const href = menuHref(item, lang);
      return `<li><a href="${href}" class="mega-link" data-img="${item.img}" ${attr({ 'data-desc': `${item.key}.d` as Key })}${isExternal(href) ? ' rel="noopener" target="_blank"' : ''}>${itemLabel(item)}${isExternal(href) ? NEW_TAB() : ''}</a></li>`;
    })
    .join('');
  return `<div role="group" class="mega-col" ${attr({ 'aria-label': `mm.${column.id}.title` as Key })}>
            <p class="mega-title tone-${column.tone}">${icon(column.icon, 'size-4')}<span ${text(`mm.${column.id}.title` as Key)}></span></p>
            <ul>${items}</ul>
          </div>`;
}

function megaMenu(lang: Lang): string {
  const first = MENU[0]?.items[0];
  if (first === undefined) return '';
  return `<div id="mega-menu" class="mega" data-mega-menu hidden>
        <div class="mx-auto max-w-7xl px-6 py-8">
          <div class="mega-grid">
            <div class="mega-cols">${MENU.map((column) => megaColumn(column, lang)).join('')}</div>
            <div class="mega-preview" data-mega-preview aria-hidden="true">
              <div class="mega-shot"><img src="${first.img}" alt="" width="1400" height="875" loading="lazy" decoding="async" /></div>
              <p class="mega-preview-title" data-mp-title ${text(first.key as Key)}></p>
              <p class="mega-preview-desc" data-mp-desc ${text(`${first.key}.d` as Key)}></p>
            </div>
          </div>
          <div class="mega-foot">
            <a class="mega-all" href="${wwwUrl(WWW_PATH.produits, lang)}" rel="noopener" target="_blank"><span ${text('mm.all')}></span>${NEW_TAB()}</a>
            <a class="btn btn-primary btn-compact" href="${PAGES.playground}"><span ${text('nav.cta')}></span>${icon('arrowRight', 'size-4')}</a>
          </div>
        </div>
      </div>`;
}

export function header(page: PageId, lang: Lang): string {
  const current = (link: NavLink): string => (link.pages.includes(page) ? ' aria-current="page"' : '');
  const desktop = NAV.map((link) => `<a class="nav-link" href="${link.href}"${current(link)} ${text(link.key)}></a>`).join(
    '\n          ',
  );
  const chips = [...NAV.map((link) => `<a class="chip-link" href="${link.href}"${current(link)} ${text(link.key)}></a>`), `<a class="chip-link" href="${PAGES.status}" ${text('nav.status')}></a>`, `<a class="chip-link" href="${WWW}" rel="noopener" target="_blank"><span ${text('nav.agency')}></span>${NEW_TAB()}</a>`].join('');
  const cards = MENU.map((column) => {
    const items = column.items
      .map((item) => {
        const href = menuHref(item, lang);
        return `<li><a class="mobile-card-link" href="${href}"${isExternal(href) ? ' rel="noopener" target="_blank"' : ''}><span class="mobile-card-name">${itemLabel(item)}${isExternal(href) ? NEW_TAB() : ''}</span><span class="mobile-card-desc" ${text(`${item.key}.d` as Key)}></span></a></li>`;
      })
      .join('');
    return `<div class="mobile-card">
            <div class="mobile-card-shot"><img src="${column.img}" alt="" width="1400" height="875" loading="lazy" decoding="async" /></div>
            <p class="mega-title tone-${column.tone}" ${text(`mm.${column.id}.title` as Key)}></p>
            <ul>${items}</ul>
          </div>`;
  }).join('');

  return `<a class="skip-link" href="#main" ${text('skip')}></a>
    <aside class="top-banner" id="top-banner" ${attr({ 'aria-label': 'banner.label' })}>
      <div class="mx-auto flex w-full max-w-7xl items-center justify-center gap-3 px-4 text-xs sm:px-6 md:text-sm">
        <a class="banner-pill" href="${wwwUrl(WWW_PATH.tarifs, lang)}" rel="noopener"><span dir="ltr" ${text('banner.pct')}></span><span class="hidden md:inline" ${text('banner.pill')}></span><span class="sr-only md:hidden" ${text('banner.pill')}></span></a>
        <span class="truncate banner-text"><span class="hidden sm:inline" ${text('banner.text')}></span><span class="sm:hidden" ${text('banner.short')}></span></span>
        <a class="banner-link" href="${wwwUrl(WWW_PATH.devis, lang)}" rel="noopener"><span ${text('banner.quote')}></span>${icon('arrowRight', 'size-3')}</a>
      </div>
    </aside>
    <div class="scroll-progress" id="scroll-progress" aria-hidden="true"></div>
    <header class="site-chrome" id="site-header">
      <nav class="mx-auto flex h-(--header-h) max-w-7xl items-center justify-between gap-3 px-4 transition-[height] duration-300 sm:px-6" ${attr({ 'aria-label': 'nav.label' })}>
        <a href="/" class="brand" ${attr({ 'aria-label': 'brand.home' })}>${mark(40)}${wordmark('text-xl sm:text-[1.375rem]')}</a>
        <div class="hidden items-center gap-5 lg:flex xl:gap-6">
          <div class="relative" data-mega-wrap>
            <a class="nav-link nav-mega" href="/#features" data-mega-trigger aria-expanded="false" aria-controls="mega-menu"><span>${BRAND}</span>${icon('chevron', 'mega-chevron size-3.5')}</a>
          </div>
          ${desktop}
          <a class="btn btn-primary btn-compact header-cta" href="${PAGES.playground}"><span ${text('nav.cta')}></span>${icon('arrowRight', 'size-4')}</a>
        </div>
        <div class="flex items-center gap-0.5 sm:gap-1.5">
          <button type="button" class="icon-btn" data-open-search aria-haspopup="dialog" ${attr({ 'aria-label': 'search.open' })}>${icon('search', 'size-5')}</button>
          ${langSwitcher(page, lang)}
          <button type="button" id="theme-toggle" class="icon-btn" aria-pressed="false" ${attr({ 'aria-label': 'theme.dark' })}>${icon('moon', 'icon-moon size-5')}${icon('sun', 'icon-sun size-5')}</button>
          <button type="button" id="menu-toggle" class="icon-btn icon-btn-strong lg:hidden" aria-expanded="false" aria-controls="mobile-menu" ${attr({ 'aria-label': 'nav.menu' })}>${icon('menu', 'icon-menu size-6')}${icon('close', 'icon-close size-6')}</button>
        </div>
      </nav>
      ${megaMenu(lang)}
    </header>
    <div id="mobile-menu" class="mobile-menu" role="dialog" aria-modal="true" ${attr({ 'aria-label': 'menu.label' })} hidden>
      <div class="mx-auto flex max-w-5xl flex-col gap-6 px-5 py-6">
        <div class="flex flex-wrap gap-2">${chips}</div>
        <a class="btn btn-primary" href="${PAGES.playground}"><span ${text('nav.cta')}></span>${icon('arrowRight', 'size-4')}</a>
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">${cards}</div>
      </div>
    </div>`;
}

/** One-line location trail for inner pages. `trail` lists intermediate pages. */
export function breadcrumb(titleKey: string, trail: ReadonlyArray<readonly [string, Key]> = []): string {
  const middle = trail.map(([href, key]) => `<li><a href="${href}" ${text(key)}></a></li>`).join('');
  return `<nav class="crumbs" ${attr({ 'aria-label': 'crumb.label' })}>
          <ol>
            <li><a href="/" ${text('crumb.home')}></a></li>${middle}
            <li aria-current="page" data-i18n="${titleKey}"></li>
          </ol>
        </nav>`;
}

function a11yPanel(): string {
  const toggle = (id: string, key: Key, name: Parameters<typeof icon>[0], inner = ''): string =>
    `<button type="button" id="${id}" class="a11y-option" aria-pressed="false">${icon(name, 'size-4 shrink-0')}<span class="text-left"><span ${text(key)}></span>${inner}</span></button>`;
  const theme = (value: string, key: Key, name: Parameters<typeof icon>[0]): string =>
    `<label><input type="radio" name="a11y-theme" value="${value}" /><span>${icon(name, 'size-4')}<span ${text(key)}></span></span></label>`;

  return `<div class="a11y-dock" id="a11y-dock">
      <button type="button" id="a11y-toggle" class="a11y-toggle" aria-expanded="false" aria-controls="a11y-panel" ${attr({ 'aria-label': 'a11y.toggle' })}>${icon('person', 'size-5')}</button>
      <div id="a11y-panel" class="a11y-panel" role="group" ${attr({ 'aria-label': 'a11y.toggle' })} hidden>
        <p class="font-display text-sm font-bold text-foreground" ${text('a11y.title')}></p>
        <fieldset class="flex flex-col gap-2">
          <legend class="a11y-label" ${text('a11y.theme')}></legend>
          <div class="segmented segmented-fill">
            ${theme('light', 'theme.light', 'sun')}
            ${theme('dark', 'theme.darkShort', 'moon')}
            ${theme('system', 'theme.system', 'monitor')}
          </div>
        </fieldset>
        <div class="flex flex-col gap-2">
          <p class="a11y-label" id="a11y-size-label" ${text('a11y.size')}></p>
          <div class="flex items-center gap-2" role="group" aria-labelledby="a11y-size-label">
            <button type="button" id="a11y-size-down" class="a11y-step" ${attr({ 'aria-label': 'a11y.size.down' })}>${icon('minus', 'size-4')}</button>
            <p id="a11y-size-value" class="flex-1 text-center text-sm font-semibold text-foreground" aria-live="polite" ${text('a11y.size.0')}></p>
            <button type="button" id="a11y-size-up" class="a11y-step" ${attr({ 'aria-label': 'a11y.size.up' })}>${icon('plus', 'size-4')}</button>
          </div>
        </div>
        <div class="grid gap-2">
          ${toggle('a11y-contrast', 'a11y.contrast', 'eye')}
          ${toggle('a11y-font', 'a11y.font', 'type')}
          ${toggle('a11y-spacing', 'a11y.spacing', 'rows')}
          ${toggle('a11y-underline', 'a11y.underline', 'underline')}
          ${toggle('a11y-motion', 'a11y.motion', 'pause')}
          ${toggle('a11y-keys', 'a11y.keys', 'keyboard')}
          ${toggle('a11y-oled', 'a11y.oled', 'moon', `<span id="a11y-oled-hint" class="a11y-hint" ${text('a11y.oled.hint')}></span>`)}
        </div>
        <a class="a11y-reset" href="${PAGES.accessibility}" ${text('a11y.statement')}></a>
        <button type="button" id="a11y-reset" class="a11y-reset" ${text('a11y.reset')}></button>
      </div>
    </div>
    <button type="button" id="to-top" class="to-top" tabindex="-1" aria-hidden="true" ${attr({ 'aria-label': 'top' })}>
      <svg class="to-top-ring" viewBox="0 0 44 44" aria-hidden="true" focusable="false"><circle class="track" cx="22" cy="22" r="20" /><circle class="bar" cx="22" cy="22" r="20" pathLength="100" /></svg>
      ${icon('arrowUp', 'size-5')}
    </button>`;
}

/** Dialog shells; their content is built by the client when they first open. */
function overlays(): string {
  const key = (label: string): string => `<kbd>${label}</kbd>`;
  const row = (keys: string, k: Key): string => `<div><dt>${keys}</dt><dd ${text(k)}></dd></div>`;
  const or = `<span class="px-1" ${text('keys.or')}></span>`;
  return `<dialog id="search-dialog" class="overlay overlay-top" ${attr({ 'aria-label': 'search.label' })}>
      <div class="search-box">
        <div class="search-field">
          ${icon('search', 'size-5 shrink-0')}
          <input id="search-input" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="search-results" aria-autocomplete="list" ${attr({ 'aria-label': 'search.label', placeholder: 'search.placeholder' })} />
          <button type="button" class="icon-btn" data-close-dialog ${attr({ 'aria-label': 'close' })}>${icon('close', 'size-5')}</button>
        </div>
        <div id="search-results" class="search-results" role="listbox" ${attr({ 'aria-label': 'search.label' })}></div>
        <p class="search-foot"><span ${text('search.hint')}></span><span id="search-count" role="status"></span></p>
      </div>
    </dialog>
    <dialog id="keys-dialog" class="overlay" aria-labelledby="keys-title">
      <div class="keys-box">
        <div class="flex items-center justify-between gap-4">
          <h2 id="keys-title" class="text-xl!" ${text('keys.title')}></h2>
          <button type="button" class="icon-btn" data-close-dialog ${attr({ 'aria-label': 'close' })}>${icon('close', 'size-5')}</button>
        </div>
        <dl class="keys-list">
          ${row(`${key('Ctrl')}${key('K')}${or}${key('/')}`, 'keys.search')}
          ${row(key('?'), 'keys.help')}
          ${row(`${key('←')}${key('→')}`, 'keys.tabs')}
          ${row(`${key('Ctrl')}${key('↵')}`, 'keys.run')}
          ${row(key('Esc'), 'keys.escape')}
        </dl>
        <p class="text-sm text-muted-foreground" ${text('keys.note')}></p>
      </div>
    </dialog>
    <div id="toasts" class="toasts" role="status" aria-live="polite" ${attr({ 'aria-label': 'toast.label' })}></div>`;
}

const LINKEDIN =
  '<svg class="size-[18px]" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>';
const X_MARK =
  '<svg class="size-4" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';

/**
 * Pied de page en ligne, comme celui de www : contact sur une ligne, six applications
 * phares en vignettes, trois colonnes de liens, barre légale en bas.
 */
export function footer(lang: Lang): string {
  const item = (href: string, label: string, external = false, badge = ''): string =>
    `<li><a class="footer-link" href="${href}"${external ? ' rel="noopener" target="_blank"' : ''}><span class="link-grow">${label}</span>${badge}${external ? `${icon('arrowUpRight', 'size-3 text-white/50')}${NEW_TAB()}` : ''}</a></li>`;
  const own = (href: string, key: Key): string => item(href, `<span ${text(key)}></span>`);
  const group = (path: string, key: Key): string => item(wwwUrl(path, lang), `<span ${text(key)}></span>`, true);
  const mit = '<span class="footer-badge" translate="no">MIT</span>';
  const thumbs = APPS.map(
    (app) => `<li><a class="app-thumb" href="${app.href}" rel="noopener" target="_blank">
              <span class="app-thumb-shot"><img src="/apps/${app.img}.webp" alt="" width="320" height="200" loading="lazy" decoding="async" /></span>
              <span class="app-thumb-name">${icon(app.icon, 'size-4 shrink-0 text-gold')}<span>${app.name}</span>${icon('arrowUpRight', 'app-thumb-arrow size-3.5')}${NEW_TAB()}</span>
            </a></li>`,
  ).join('');
  const column = (label: Key | string, items: string[], literal = false): string =>
    `<nav class="footer-col" aria-label="${literal ? label : ''}" ${literal ? '' : attr({ 'aria-label': label as Key })}>
            <p class="footer-col-title" ${literal ? '' : text(label as Key)}>${literal ? label : ''}</p>
            <ul>${items.join('')}</ul>
          </nav>`;

  return `<footer class="site-footer">
      <div class="footer-contact">
        <div class="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
          <p class="max-w-3xl text-sm text-white/80"><strong class="text-white" ${text('footer.avis.free')}></strong> <span ${text('footer.avis.ask')}></span></p>
          <a class="footer-google shrink-0" href="https://www.kayzen-lyon.com/avis-google" rel="noopener" target="_blank"><span class="link-grow" ${text('footer.avis.cta')}></span>${icon('arrowUpRight', 'size-3.5')}${NEW_TAB()}</a>
        </div>
      </div>
      <div class="footer-contact">
        <div class="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8 lg:flex-row lg:items-center lg:justify-between">
          <div class="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-8">
            <a class="footer-mail" href="mailto:${COMPANY.email}">${COMPANY.email}</a>
            <a class="footer-phone" href="${COMPANY.phoneHref}">${COMPANY.phone}</a>
          </div>
          <a class="btn btn-primary footer-cta" href="${PAGES.playground}"><span ${text('nav.cta')}></span>${icon('arrowRight', 'size-4')}</a>
        </div>
      </div>
      <div class="mx-auto max-w-7xl px-6 pt-12 pb-8">
        <nav ${attr({ 'aria-label': 'footer.apps.label' })}>
          <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p class="footer-apps-title" ${text('footer.apps.title')}></p>
              <p class="footer-apps-lead" ${text('footer.apps.lead')}></p>
            </div>
            <a class="footer-all" href="${wwwUrl(WWW_PATH.produits, lang)}" rel="noopener" target="_blank"><span class="link-grow" ${text('footer.apps.all')}></span>${icon('arrowRight', 'size-3.5')}${NEW_TAB()}</a>
          </div>
          <ul class="footer-apps">${thumbs}</ul>
        </nav>
        <div class="footer-grid">
          <div class="footer-about">
            <a href="/" class="brand brand-on-dark" ${attr({ 'aria-label': 'brand.home' })}>${mark(40, true)}${wordmark('text-xl')}</a>
            <p class="footer-about-text" ${text('footer.about')}></p>
            <div class="flex flex-wrap items-center gap-2">
              <a class="footer-social" href="${COMPANY.linkedin}" rel="noopener" target="_blank" ${attr({ 'aria-label': 'footer.linkedin' })}>${LINKEDIN}</a>
              <a class="footer-social" href="${COMPANY.x}" rel="noopener" target="_blank" ${attr({ 'aria-label': 'footer.x' })}>${X_MARK}</a>
            </div>
            <ul class="footer-facts">
              <li>${icon('mapPin', 'mt-0.5 size-4 shrink-0 text-gold')}<span ${text('footer.place')}></span></li>
              <li>${icon('clock', 'mt-0.5 size-4 shrink-0 text-gold')}<span ${text('footer.hours')}></span></li>
            </ul>
            <a class="footer-google" href="${COMPANY.google}" rel="noopener" target="_blank"><span class="link-grow" ${text('footer.google')}></span>${icon('arrowUpRight', 'size-3.5')}${NEW_TAB()}</a>
          </div>
          <div class="footer-cols">
            ${column(BRAND, [own(PAGES.playground, 'footer.playground'), own('/#features', 'footer.features'), own(PAGES.quickstart, 'footer.quickstart'), own(PAGES.docs, 'footer.docs'), own('/api/v1/openapi.json', 'footer.openapi'), own('/#self-host', 'footer.selfHost'), own('/#faq', 'footer.faq'), own(PAGES.status, 'footer.status')], true)}
            ${column(PUBLISHER, [item(WWW, `<span ${text('footer.k.agency')}></span>`, true), group(WWW_PATH.produits, 'footer.k.apps'), group(WWW_PATH.portfolio, 'footer.k.work'), group(WWW_PATH.methode, 'footer.k.method'), group(WWW_PATH.tarifs, 'footer.k.pricing'), group(WWW_PATH.rdv, 'mm.with.rdv'), group(WWW_PATH.contact, 'footer.k.contact')], true)}
            ${column('footer.free', [item(REPO_URL, `<span ${text('footer.source')}></span>`, true, mit), item('https://eu-web-compliance.kayzen-lyon.com/', 'EU Web Compliance', true, mit), item('https://kreate.kayzen-lyon.com/', 'Kreate', true, mit)])}
          </div>
        </div>
        <div class="footer-bar">
          <p>© ${new Date().getFullYear()} ${COMPANY.name}</p>
          <ul>
            <li><a class="footer-legal" href="${PAGES.legal}"><span class="link-grow" ${text('footer.legal')}></span></a></li>
            <li><a class="footer-legal" href="${PAGES.accessibility}"><span class="link-grow" ${text('footer.accessibility')}></span></a></li>
          </ul>
        </div>
      </div>
      <div class="im-filigrane" aria-hidden="true" data-mark="${PUBLISHER}"></div>
    </footer>
    ${a11yPanel()}
    ${overlays()}`;
}
