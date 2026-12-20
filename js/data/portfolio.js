/**
 * Портфоліо.
 * Щоб додати фото: покладіть файл у assets/img/portfolio/ і вкажіть шлях у src.
 * Поки src порожній — показується градієнтна заглушка.
 * ratio — пропорції кадру (ширина/висота), задає висоту плитки в сітці.
 * Назви фільтрів — у перекладах: portfolio.filters.<id>
 */
export const PORTFOLIO_FILTERS = ['all', 'newyear', 'individual', 'love', 'family', 'kids', 'nature'];

export const PORTFOLIO = [
  { id: 1,  category: 'love',     src: '', ratio: '4/5' },
  { id: 2,  category: 'nature',   src: '', ratio: '3/2' },
  { id: 3,  category: 'family',   src: '', ratio: '2/3' },
  { id: 4,  category: 'nature',   src: '', ratio: '1/1' },
  { id: 5,  category: 'kids',     src: '', ratio: '2/3' },
  { id: 6,  category: 'kids',     src: '', ratio: '4/5' },
  { id: 7,  category: 'individual', src: '', ratio: '3/2' },
  { id: 8,  category: 'individual', src: '', ratio: '4/5' },
  { id: 9,  category: 'love',     src: '', ratio: '3/4' },
  { id: 10, category: 'individual', src: '', ratio: '2/3' },
  { id: 11, category: 'love',     src: '', ratio: '1/1' },
  { id: 12, category: 'family',   src: '', ratio: '3/2' },
  { id: 13, category: 'newyear',  src: '', ratio: '4/5' },
  { id: 14, category: 'newyear',  src: '', ratio: '1/1' },
  { id: 15, category: 'newyear',  src: '', ratio: '2/3' },
];

/** Фото для блоку «Про мене» (шлях до файлу або порожньо) */
export const ABOUT_PHOTO = '';

/** Фото для блоку «Новорічна студія» */
export const NEWYEAR_PHOTO = '';
