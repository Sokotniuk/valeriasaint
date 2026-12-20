/**
 * Прайс: структура і ціни. Назви, описи та переваги пакетів —
 * у файлах перекладів (js/i18n/locales/*.js → packages / categories / addons).
 * duration — у хвилинах. featured: true — пакет підсвічується як «Найпопулярніший».
 */
export const CATEGORIES = [
  {
    id: 'individual',
    packages: [
      { id: 'ind-mini',     price: 2500, duration: 30,  photos: 15 },
      { id: 'ind-standard', price: 4000, duration: 60,  photos: 30, featured: true },
      { id: 'ind-premium',  price: 6500, duration: 120, photos: 50 },
    ],
  },
  {
    id: 'family',
    packages: [
      { id: 'fam-love',   price: 4500, duration: 90,  photos: 40 },
      { id: 'fam-family', price: 5000, duration: 90,  photos: 50, featured: true },
      { id: 'fam-plus',   price: 7500, duration: 150, photos: 80 },
    ],
  },
  {
    // Новорічна студія — сезонні короткі сесії (ціни — орієнтовні, уточніть)
    id: 'newyear',
    packages: [
      { id: 'ny-mini',    price: 1500, duration: 15, photos: 10 },
      { id: 'ny-family',  price: 2500, duration: 30, photos: 20, featured: true },
      { id: 'ny-premium', price: 3500, duration: 45, photos: 30 },
    ],
  },
];

export const ADDONS = [
  { id: 'extra-hour', price: 1500 },
  { id: 'express',    price: 1000 },
  { id: 'studio',     price: 800 },
  { id: 'retouch',    price: 1200 },
  { id: 'mua',        price: 2000 },
  { id: 'photobook',  price: 2500 },
];

/** Пошук пакета за id по всіх категоріях */
export function findPackage(packageId) {
  for (const category of CATEGORIES) {
    const pkg = category.packages.find((p) => p.id === packageId);
    if (pkg) return { category, pkg };
  }
  return null;
}
