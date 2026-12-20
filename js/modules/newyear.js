/**
 * Сезонний блок «Новорічна студія»: переваги, поради, гірлянда,
 * кнопка «Новорічні пакети» відкриває потрібну вкладку прайсу (подія 'pricing:show').
 * Щоб прибрати блок після сезону — видаліть секцію #newyear з index.html.
 */
import { $, el, emit, on } from '../utils/dom.js';
import { photoFrame } from '../utils/placeholder.js';
import { t } from '../i18n/index.js';
import { NEWYEAR_PHOTO } from '../data/portfolio.js';

const CATEGORY_ID = 'newyear';
const BULBS = 28;

function renderGarland() {
  const root = $('[data-garland]');
  if (!root) return;
  root.replaceChildren(...Array.from({ length: BULBS }, (_, i) => el('span', {
    class: 'garland__bulb',
    style: { '--i': i, '--delay': `${(i * 0.37) % 2.4}s` },
  })));
}

function renderTexts() {
  $('[data-newyear-features]')?.replaceChildren(...t('newyear.features').map((f) => el('li', {},
    el('strong', {}, f.t),
    el('span', {}, f.d))));
  $('[data-newyear-tips]')?.replaceChildren(...t('newyear.tips').map((tip) => el('li', {}, tip)));
}

export function initNewYear() {
  if (!$('#newyear')) return;

  renderGarland();
  renderTexts();
  $('[data-newyear-photo]')?.replaceChildren(photoFrame({ src: NEWYEAR_PHOTO, alt: t('newyear.eyebrow'), seed: 3 }));

  $('[data-newyear-cta]')?.addEventListener('click', () => {
    emit('pricing:show', { categoryId: CATEGORY_ID });
    document.querySelector('#pricing').scrollIntoView({ behavior: 'smooth' });
  });

  // «Забронювати» — одразу підставити рекомендований новорічний пакет у форму
  $('[data-newyear-book]')?.addEventListener('click', () => emit('package:select', { packageId: 'ny-family' }));

  on('lang:change', renderTexts);
}
