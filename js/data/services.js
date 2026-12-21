/**
 * Прайс: структура і ціни. Назви, описи та переваги пакетів —
 * у файлах перекладів (js/i18n/locales/*.js → packages / categories / addons).
 *
 * price — окремо для кожної валюти (не автоконвертація, а «круглі» ціни для ринку):
 *   UAH — українська версія сайту, EUR — словацька, USD — англійська
 *   (яка мова → яка валюта: CONFIG.currencies у js/config.js).
 *
 * Різні ціни для міст — замість { UAH, EUR, USD } напишіть так:
 *   price: { kosice: { UAH: 4000, EUR: 80, USD: 95 }, uzhhorod: { UAH: 3500, EUR: 70, USD: 85 } }
 * Тоді в прайсі сам з'явиться перемикач «Кошице / Ужгород».
 * duration — у хвилинах. featured: true — пакет підсвічується як «Найпопулярніший».
 */
export const CATEGORIES = [
  {
    id: 'individual',
    packages: [
      { id: 'ind-mini',     price: { UAH: 2500, EUR: 50,  USD: 60 },  duration: 30,  photos: 15 },
      { id: 'ind-standard', price: { UAH: 4000, EUR: 80,  USD: 95 },  duration: 60,  photos: 30, featured: true },
      { id: 'ind-premium',  price: { UAH: 6500, EUR: 130, USD: 155 }, duration: 120, photos: 50 },
    ],
  },
  {
    id: 'family',
    packages: [
      { id: 'fam-love',   price: { UAH: 4500, EUR: 90,  USD: 110 }, duration: 90,  photos: 40 },
      { id: 'fam-family', price: { UAH: 5000, EUR: 100, USD: 120 }, duration: 90,  photos: 50, featured: true },
      { id: 'fam-plus',   price: { UAH: 7500, EUR: 150, USD: 180 }, duration: 150, photos: 80 },
    ],
  },
];

export const ADDONS = [
  { id: 'extra-hour', price: { UAH: 1500, EUR: 30, USD: 35 } },
  { id: 'express',    price: { UAH: 1000, EUR: 20, USD: 25 } },
  { id: 'studio',     price: { UAH: 800,  EUR: 20, USD: 20 } },
  { id: 'retouch',    price: { UAH: 1200, EUR: 25, USD: 30 } },
  { id: 'mua',        price: { UAH: 2000, EUR: 40, USD: 50 } },
  { id: 'photobook',  price: { UAH: 2500, EUR: 50, USD: 60 } },
];

/** Пошук пакета за id по всіх категоріях */
export function findPackage(packageId) {
  for (const category of CATEGORIES) {
    const pkg = category.packages.find((p) => p.id === packageId);
    if (pkg) return { category, pkg };
  }
  return null;
}
