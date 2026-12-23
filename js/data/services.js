/**
 * Прайс: структура і ціни. Назви, описи та переваги пакетів —
 * у файлах перекладів (js/i18n/locales/*.js → packages / categories).
 *
 * price — окремо для кожної валюти (не автоконвертація, а «круглі» ціни для ринку):
 *   UAH — українська версія сайту, EUR — словацька, USD — англійська
 *   (яка мова → яка валюта: CONFIG.currencies у js/config.js).
 *
 * Різні ціни для міст — замість { UAH, EUR, USD } напишіть так:
 *   price: { kosice: { UAH: 3000, EUR: 80, USD: 95 }, uzhhorod: { UAH: 2800, EUR: 75, USD: 90 } }
 * Тоді в прайсі сам з'явиться перемикач «Кошице / Ужгород».
 *
 * duration — у хвилинах: стільки часу займе зйомка в календарі.
 * flexibleDuration: true — у прайсі замість часу пишемо «індивідуально».
 * photos — кількість фото в обробці (для значка на картці).
 * featured: true — пакет підсвічується як «Найпопулярніший».
 */
export const PACKAGES = [
  { id: 'full',     price: { UAH: 3000, EUR: 80,  USD: 95 },  duration: 60,  photos: 50, featured: true },
  { id: 'express',  price: { UAH: 1700, EUR: 45,  USD: 55 },  duration: 30,  photos: 25 },
  { id: 'creative', price: { UAH: 8000, EUR: 200, USD: 235 }, duration: 180, photos: 100, flexibleDuration: true },
];

/** Тип зйомки — обирає клієнт у формі (на ціну не впливає) */
export const SHOOT_TYPES = ['individual', 'love', 'family'];

/**
 * Додаткові опції з ціною (поки немає). Приклад:
 *   { id: 'studio', price: { UAH: 800, EUR: 20, USD: 20 } }
 * + назва в перекладах: addons: { studio: 'Оренда студії (1 год)' }.
 * Коли список не порожній — опції самі з'являться в прайсі та у формі.
 */
export const ADDONS = [];

/** Пошук пакета за id */
export const findPackage = (packageId) => PACKAGES.find((p) => p.id === packageId) ?? null;
