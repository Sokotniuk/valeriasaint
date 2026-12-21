import { CONFIG } from '../config.js';
import { getIntlLocale, getLang, t } from '../i18n/index.js';
import { getCity } from '../services/city.js';

/** Валюта поточної (або заданої) мови: uk → UAH, sk → EUR, en → USD */
export const currencyFor = (lang = getLang()) => CONFIG.currencies[lang] ?? 'UAH';

/**
 * Ціна пакета / опції у валюті та місті: priceOf(pkg) → 80 (для sk).
 * price — або { UAH, EUR, USD } (однакова для всіх міст),
 * або { kosice: { UAH, EUR, USD }, uzhhorod: { … } } (різна) — див. js/data/services.js
 */
export const priceOf = (item, currency = currencyFor(), city = getCity()) => (item.price[city] ?? item.price)[currency];

/** Чи є хоч одна ціна, що залежить від міста (тоді в прайсі з'являється перемикач міст) */
export const hasCityPrices = (items) => items.some((i) => CONFIG.cities.some((c) => i.price[c]));

const moneyFormatter = ({ locale = getIntlLocale(), currency = currencyFor() } = {}) => new Intl.NumberFormat(locale, {
  style: 'currency',
  currency,
  currencyDisplay: currency === 'USD' ? 'narrowSymbol' : 'symbol', // «$95», а не «US$95»
  maximumFractionDigits: 0,
});

/** 4000 → «4 000 грн»; 80 → «80 €»; 95 → «$95». За замовчуванням — мова й валюта сайту */
export const money = (value, opts) => moneyFormatter(opts).format(value);

/** Окремо число і символ валюти — для великої ціни в картці пакета */
export function moneyParts(value) {
  const parts = moneyFormatter().formatToParts(value);
  const currency = parts.filter((p) => p.type === 'currency').map((p) => p.value).join('');
  const amount = parts.filter((p) => !['currency', 'literal'].includes(p.type) || /\d/.test(p.value))
    .map((p) => p.value).join('').trim();
  const currencyFirst = parts.findIndex((p) => p.type === 'currency') < parts.findIndex((p) => p.type === 'integer');
  return { amount, currency, currencyFirst };
}

/** 90 → «1.5 год» / «1.5 h»; 30 → «30 хв» */
export function duration(minutes) {
  if (minutes < 60) return `${minutes} ${t('units.min')}`;
  const hours = new Intl.NumberFormat(getIntlLocale(), { maximumFractionDigits: 1 }).format(minutes / 60);
  return `${hours} ${t('units.h')}`;
}

/** '2026-12-24' → «24 грудня 2026 р.» / «24 December 2026» */
export function humanDate(iso, locale = getIntlLocale()) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Дата у форматі YYYY-MM-DD у локальному часі (не UTC, щоб не з'їхати на день) */
export function toISODate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date, days) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}
