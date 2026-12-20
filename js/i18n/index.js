/**
 * Переклади сайту (UA / EN / SK).
 *
 *  - Статичний текст у HTML позначається атрибутами:
 *      data-i18n="nav.about"              → textContent
 *      data-i18n-html="about.title"       → innerHTML (для <em> тощо)
 *      data-i18n-placeholder="..."        → placeholder
 *      data-i18n-aria="..."               → aria-label
 *  - Динамічні модулі викликають t('ключ') і перемальовуються
 *    на подію 'lang:change'.
 *  - Вибір мови зберігається в localStorage.
 */
import { $, $$, el, emit } from '../utils/dom.js';
import { CONFIG } from '../config.js';
import uk from './locales/uk.js';
import en from './locales/en.js';
import sk from './locales/sk.js';

export const LANGS = [
  { code: 'uk', label: 'UA', intl: 'uk-UA', dict: uk },
  { code: 'en', label: 'EN', intl: 'en-GB', dict: en },
  { code: 'sk', label: 'SK', intl: 'sk-SK', dict: sk },
];

const STORAGE_KEY = 'photo-site:lang';
const FALLBACK = 'uk';

let current = detectLang();

function detectLang() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (LANGS.some((l) => l.code === saved)) return saved;
  const browser = (navigator.language || '').slice(0, 2).toLowerCase();
  if (browser === 'sk' || browser === 'cs') return 'sk';
  if (browser === 'uk' || browser === 'ru') return 'uk';
  return browser === 'en' ? 'en' : FALLBACK;
}

const langInfo = (code = current) => LANGS.find((l) => l.code === code);

export const getLang = () => current;
/** Локаль для Intl (дати, числа, валюта) */
export const getIntlLocale = (lang = current) => (langInfo(lang) ?? langInfo(FALLBACK)).intl;

function lookup(dict, key) {
  return key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict);
}

/**
 * t('pricing.selected', { name: '…' })
 * Підставляє {змінні}. Якщо ключа немає в поточній мові — бере українську.
 * Може повертати масиви/об'єкти (наприклад, списки переваг пакетів).
 */
export function t(key, vars) {
  return tIn(current, key, vars);
}

/** Те саме, що t(), але конкретною мовою (напр., лист фотографу — завжди українською) */
export function tIn(lang, key, vars) {
  let value = lookup((langInfo(lang) ?? langInfo(FALLBACK)).dict, key);
  if (value === undefined) value = lookup(langInfo(FALLBACK).dict, key);
  if (value === undefined) return key;
  if (typeof value !== 'string' || !vars) return value;
  return value.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? vars[name] : `{${name}}`));
}

/** Проставити переклади в усі елементи з data-i18n* */
export function applyStatic(root = document) {
  const brand = CONFIG.brand.name;
  $$('[data-i18n]', root).forEach((n) => { n.textContent = t(n.dataset.i18n, { brand }); });
  $$('[data-i18n-html]', root).forEach((n) => { n.innerHTML = t(n.dataset.i18nHtml, { brand }); });
  $$('[data-i18n-placeholder]', root).forEach((n) => { n.placeholder = t(n.dataset.i18nPlaceholder); });
  $$('[data-i18n-aria]', root).forEach((n) => n.setAttribute('aria-label', t(n.dataset.i18nAria)));
  document.documentElement.lang = current;
  document.title = t('meta.title', { brand });
  $('meta[name="description"]')?.setAttribute('content', t('meta.description'));
}

export function setLang(code) {
  if (code === current || !langInfo(code)) return;
  current = code;
  localStorage.setItem(STORAGE_KEY, code);
  applyStatic();
  renderSwitcher();
  emit('lang:change', { lang: code });
}

/** Перемикач UA | EN | SK у хедері */
function renderSwitcher() {
  const root = $('[data-lang-switch]');
  if (!root) return;
  root.replaceChildren(...LANGS.map((l) => el('button', {
    type: 'button',
    class: `lang__btn${l.code === current ? ' is-active' : ''}`,
    'aria-pressed': String(l.code === current),
    lang: l.code,
    onclick: () => setLang(l.code),
  }, l.label)));
}

export function initI18n() {
  applyStatic();
  renderSwitcher();
}
