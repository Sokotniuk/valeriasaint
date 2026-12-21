/**
 * Місто зйомки (Кошице / Ужгород) — спільний стан для прайсу і форми замовлення.
 * Поки клієнт сам не обрав місто, воно залежить від мови сайту (CONFIG.cityByLang).
 * Зміна → подія 'city:change' { city } — прайс і форма перераховують ціни.
 */
import { CONFIG } from '../config.js';
import { getLang } from '../i18n/index.js';
import { emit } from '../utils/dom.js';

let chosen = null; // явний вибір клієнта (на цій сторінці)

export const CITIES = CONFIG.cities;

export const getCity = () => chosen ?? CONFIG.cityByLang[getLang()] ?? CITIES[0];

export function setCity(city) {
  if (!CITIES.includes(city)) return;
  const changed = city !== getCity();
  chosen = city;
  if (changed) emit('city:change', { city });
}
