import { el } from './dom.js';

/** Теплі градієнти для заглушок замість фото — бежево-коричневі, в тон палітри сайту */
const GRADIENTS = [
  'linear-gradient(160deg, #ecdcc6, #a58465)',
  'linear-gradient(200deg, #dfcbb1, #7d6048)',
  'linear-gradient(150deg, #f1e4d2, #b8977a)',
  'linear-gradient(170deg, #ecd9bf, #96714f)',
  'linear-gradient(190deg, #d8c4ab, #6a5140)',
  'linear-gradient(140deg, #f3e8d9, #a88a6c)',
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
