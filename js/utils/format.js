import { CONFIG } from '../config.js';
import { getIntlLocale, t } from '../i18n/index.js';

const moneyFormatter = (locale = getIntlLocale()) => new Intl.NumberFormat(locale, {
  style: 'currency',
  currency: CONFIG.booking.currency,
  maximumFractionDigits: 0,
});

/** 4000 → «4 000 ₴» / «UAH 4,000» / «4 000 UAH» — залежно від мови */
export const money = (value, locale) => moneyFormatter(locale).format(value);

/** Окремо число і символ валюти — для великої ціни в картці пакета */
export function moneyParts(value) {
  const parts = moneyFormatter().formatToParts(value);
  const currency = parts.filter((p) => p.type === 'currency').map((p) => p.value).join('');
  const amount = parts.filter((p) => !['currency', 'literal'].includes(p.type) || /\d/.test(p.value))
    .map((p) => p.value).join('').trim();
  return { amount, currency };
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
