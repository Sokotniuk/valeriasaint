/**
 * Сервіс замовлень — єдине місце, де заявки створюються і зберігаються.
 * UI (booking.js) нічого не знає про те, куди йдуть дані.
 *
 *  1. Надсилає заявку на бекенд (services/api.js → Google-таблиця + лист фотографу).
 *     Бекенд ще раз перевіряє, що час вільний; якщо ні — кидає BookingError('slot_taken').
 *  2. Зберігає копію в localStorage клієнта — для списку «Мої заявки».
 *
 * Номер заявки клієнту не показується — він потрібен лише фотографу (таблиця, лист).
 */
import { CONFIG } from '../config.js';
import { t, tIn, getLang, getIntlLocale, LANGS } from '../i18n/index.js';
import { money, humanDate } from '../utils/format.js';
import { createBooking } from './api.js';

const STORAGE_KEY = 'photo-site:orders';

export class BookingError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

function generateId() {
  const d = new Date();
  const datePart = `${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const rnd = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `VS-${datePart}-${rnd}`;
}

export function getOrders() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? [];
  } catch {
    return [];
  }
}

function saveOrders(orders) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  } catch {
    /* приватний режим / переповнене сховище — не критично */
  }
}

/** Дані для таблиці та листа — мовою фотографа (notifyLang), незалежно від мови сайту */
function toPayload(order) {
  const lang = CONFIG.booking.notifyLang;
  const locale = getIntlLocale(lang);
  const tr = (key, vars) => tIn(lang, key, vars);
  const packageName = tr(`packages.${order.packageId}.name`);
  const cityName = tr(`cities.${order.city}`);
  const categoryName = tr(`categories.${order.categoryId}`);
  const date = humanDate(order.date, locale);
  const extras = order.addonIds.map((id) => tr(`addons.${id}`)).join(', ');
  const cur = { locale, currency: order.currency };
  const totalText = money(order.total, cur);
  const messenger = order.messenger === 'call' ? tr('booking.call') : order.messenger;

  return {
    // для перевірки зайнятості й таблиці
    id: order.id,
    date: order.date,
    time: order.time,
    durationMin: order.durationMin,
    categoryName,
    city: cityName,
    packageName,
    extras,
    totalText,
    name: order.name,
    phone: order.phone,
    messenger,
    comment: order.comment,
    lang: LANGS.find((l) => l.code === order.lang)?.label ?? order.lang,
    // для листа
    subject: tr('email.subject', { id: order.id, package: `${packageName} · ${cityName}`, date: `${date}, ${order.time}` }),
    summary: [
      [tr('email.number'), order.id],
      [tr('email.city'), cityName],
      [tr('email.shoot'), categoryName],
      [tr('email.package'), `${packageName} (${money(order.packagePrice, cur)})`],
      [tr('email.datetime'), `${date}, ${order.time}`],
      [tr('email.duration'), `${order.durationMin} ${tr('units.min')}`],
      [tr('email.location'), order.location || '—'],
      [tr('email.extras'), extras || '—'],
      [tr('email.total'), totalText],
      [tr('email.name'), order.name],
      [tr('email.phone'), order.phone],
      [tr('email.messenger'), messenger],
      [tr('email.comment'), order.comment || '—'],
      [tr('email.siteLang'), LANGS.find((l) => l.code === order.lang)?.label ?? order.lang],
    ],
  };
}

/**
 * @param {object} data — дані з форми (вже провалідовані)
 * @returns {Promise<object>} збережене замовлення
 * @throws {BookingError} 'slot_taken' — час щойно зайняли; інші коди — помилки сервера
 */
export async function submitOrder(data) {
  const order = {
    ...data,
    id: generateId(),
    status: 'new',
    lang: getLang(),
    createdAt: new Date().toISOString(),
  };

  const result = await createBooking(toPayload(order));
  if (!result?.ok) throw new BookingError(result?.error || 'unknown');

  saveOrders([order, ...getOrders()].slice(0, 20));
  return order;
}

const packageName = (order) => {
  const key = `packages.${order.packageId}.name`;
  const name = t(key);
  return name === key ? order.packageId : name;
};
const messengerName = (value) => (value === 'call' ? t('booking.call') : value);

/** Рядок для «Мої заявки» — без номера */
export const orderTitle = (order) => [packageName(order), order.city && t(`cities.${order.city}`), `${humanDate(order.date)}, ${order.time}`]
  .filter(Boolean).join(' · ');

/** Текст заявки поточною мовою — клієнт може скопіювати й надіслати в Instagram */
export function orderToText(order) {
  const lines = [
    t('order.title'),
    `${t(`categories.${order.categoryId}`)} — ${packageName(order)}`,
    order.city && `${t('order.city')}: ${t(`cities.${order.city}`)}`,
    `${t('order.date')}: ${humanDate(order.date)}, ${order.time}`,
    order.location && `${t('order.location')}: ${order.location}`,
    order.addonIds.length && `${t('order.extras')}: ${order.addonIds.map((id) => t(`addons.${id}`)).join(', ')}`,
    `${t('order.total')}: ${money(order.total, { currency: order.currency })}`,
    `${t('order.contact')}: ${order.name}, ${t('order.phone')} ${order.phone} (${messengerName(order.messenger)})`,
    order.comment && `${t('order.wishes')}: ${order.comment}`,
  ];
  return lines.filter(Boolean).join('\n');
}
