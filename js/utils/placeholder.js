import { el } from './dom.js';

/** Теплі градієнти для заглушок замість фото — рожево-кавові, в тон палітри сайту */
const GRADIENTS = [
  'linear-gradient(160deg, #f0d2cc, #9a6460)',
  'linear-gradient(200deg, #e6c3bb, #6b4440)',
  'linear-gradient(150deg, #f3d9d6, #b4707e)',
  'linear-gradient(170deg, #f4d2cb, #ad5269)',
  'linear-gradient(190deg, #dcc4bd, #4d2f30)',
  'linear-gradient(140deg, #f2ddd6, #a8686a)',
];

/**
 * Рамка під фото: якщо є src — справжнє зображення,
 * інакше градієнтна заглушка з іконкою камери (без тексту).
 */
export function photoFrame({ src, alt = '', seed = 0 }) {
  if (src) {
    return el('div', { class: 'photo-frame' },
      el('img', { src, alt, loading: 'lazy', decoding: 'async' }));
  }
  return el('div', {
    class: 'photo-frame photo-frame--empty',
    style: { '--ph-bg': GRADIENTS[seed % GRADIENTS.length] },
    role: 'img',
    'aria-label': alt,
  });
}
