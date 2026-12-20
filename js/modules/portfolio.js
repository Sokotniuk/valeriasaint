/** Портфоліо: фільтри по категоріях, masonry-сітка, лайтбокс з клавіатурою */
import { $, el, on } from '../utils/dom.js';
import { photoFrame } from '../utils/placeholder.js';
import { t } from '../i18n/index.js';
import { PORTFOLIO, PORTFOLIO_FILTERS } from '../data/portfolio.js';

const filterTitle = (id) => t(`portfolio.filters.${id}`);

export function initPortfolio() {
  const filtersRoot = $('[data-portfolio-filters]');
  const grid = $('[data-portfolio-grid]');
  if (!grid) return;

  let current = 'all';
  let visible = PORTFOLIO;
  const lightbox = createLightbox(() => visible);

  function renderGrid() {
    visible = current === 'all' ? PORTFOLIO : PORTFOLIO.filter((p) => p.category === current);
    grid.replaceChildren(
      ...visible.map((item, i) => {
        const tile = el('button', {
          type: 'button',
          class: 'gallery__item',
          'data-category': filterTitle(item.category),
          'aria-label': `${t('portfolio.open')}: ${filterTitle(item.category)}`,
          style: { animationDelay: `${i * 50}ms` },
          onclick: () => lightbox.open(i),
        }, photoFrame({ src: item.src, alt: filterTitle(item.category), seed: item.id }));
        tile.firstChild.style.aspectRatio = item.ratio;
        return tile;
      }),
    );
  }

  function renderFilters() {
    filtersRoot.replaceChildren(
      ...PORTFOLIO_FILTERS.map((id) => el('button', {
        type: 'button',
        role: 'tab',
        class: `tab${id === current ? ' is-active' : ''}`,
        'aria-selected': String(id === current),
        onclick: () => {
          current = id;
          renderFilters();
          renderGrid();
        },
      }, filterTitle(id))),
    );
  }

  renderFilters();
  renderGrid();
  on('lang:change', () => { renderFilters(); renderGrid(); });
}

/* ---------- Лайтбокс ---------- */
function createLightbox(getItems) {
  const root = $('[data-lightbox]');
  const media = $('[data-lb-media]', root);
  const caption = $('[data-lb-caption]', root);
  let index = 0;
  let lastFocus = null;

  function show() {
    const items = getItems();
    const item = items[index];
    const frame = photoFrame({ src: item.src, alt: filterTitle(item.category), seed: item.id });
    frame.style.setProperty('--ratio', item.ratio);
    media.replaceChildren(frame);
    caption.textContent = `${index + 1} / ${items.length}`;
  }

  const go = (step) => {
    const n = getItems().length;
    index = (index + step + n) % n;
    show();
  };

  function open(i) {
    index = i;
    lastFocus = document.activeElement;
    show();
    root.hidden = false;
    document.body.style.overflow = 'hidden';
    $('[data-lb-close]', root).focus();
  }

  function close() {
    root.hidden = true;
    document.body.style.overflow = '';
    lastFocus?.focus();
  }

  $('[data-lb-close]', root).addEventListener('click', close);
  $('[data-lb-prev]', root).addEventListener('click', () => go(-1));
  $('[data-lb-next]', root).addEventListener('click', () => go(1));
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  document.addEventListener('keydown', (e) => {
    if (root.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });

  return { open, close };
}
