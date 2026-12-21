/**
 * Прайс: таби категорій, картки пакетів, список доп. опцій.
 * Кнопка «Обрати пакет» шле подію 'package:select' — її ловить booking.js.
 */
import { $, el, emit, on } from '../utils/dom.js';
import { money, moneyParts, duration, priceOf, hasCityPrices } from '../utils/format.js';
import { CITIES, getCity, setCity } from '../services/city.js';
import { t } from '../i18n/index.js';
import { CATEGORIES, ADDONS } from '../data/services.js';

function priceCard(pkg) {
  const text = t(`packages.${pkg.id}`);
  const { amount, currency, currencyFirst } = moneyParts(priceOf(pkg));
  return el('article', { class: `price-card${pkg.featured ? ' price-card--featured' : ''}` },
    pkg.featured && el('span', { class: 'price-card__badge' }, t('pricing.popular')),
    el('h3', { class: 'price-card__name' }, text.name),
    el('p', { class: 'price-card__desc' }, text.desc),
    el('div', { class: `price-card__price${currencyFirst ? ' is-prefix' : ''}` },
      el('strong', {}, amount),
      el('span', {}, currency)),
    el('div', { class: 'price-card__meta' },
      el('span', {}, `⏱ ${duration(pkg.duration)}`),
      el('span', {}, `📷 ${t('units.photos', { n: pkg.photos })}`)),
    el('ul', { class: 'price-card__list' }, text.features.map((f) => el('li', {}, f))),
    el('button', {
      type: 'button',
      class: `btn btn--block ${pkg.featured ? 'btn--gold' : 'btn--outline'}`,
      onclick: () => {
        emit('package:select', { packageId: pkg.id });
        document.querySelector('#booking').scrollIntoView({ behavior: 'smooth' });
      },
    }, t('pricing.choose')),
  );
}

export function initPricing() {
  const tabsRoot = $('[data-pricing-tabs]');
  const grid = $('[data-pricing-grid]');
  const addonsList = $('[data-addons-list]');
  if (!grid) return;

  let current = CATEGORIES[0].id;

  function renderGrid() {
    const cat = CATEGORIES.find((c) => c.id === current);
    grid.replaceChildren(...cat.packages.map(priceCard));
    [...grid.children].forEach((card, i) => { card.style.animationDelay = `${i * 90}ms`; });
  }

  function renderTabs() {
    tabsRoot.replaceChildren(
      ...CATEGORIES.map((cat) => el('button', {
        type: 'button',
        role: 'tab',
        class: `tab${cat.id === current ? ' is-active' : ''}`,
        'aria-selected': String(cat.id === current),
        onclick: () => { current = cat.id; renderTabs(); renderGrid(); },
      }, t(`categories.${cat.id}`))),
    );
  }

  function renderAddons() {
    addonsList.replaceChildren(
      ...ADDONS.map((a) => el('li', {}, el('span', {}, t(`addons.${a.id}`)), el('strong', {}, `+${money(priceOf(a))}`))),
    );
  }

  // Перемикач міст — лише якщо хоч одна ціна залежить від міста
  const citiesRoot = $('[data-pricing-cities]');
  const allItems = [...CATEGORIES.flatMap((c) => c.packages), ...ADDONS];
  function renderCities() {
    citiesRoot.hidden = !hasCityPrices(allItems);
    if (citiesRoot.hidden) return;
    citiesRoot.replaceChildren(...CITIES.map((id) => el('button', {
      type: 'button',
      role: 'tab',
      class: `tab${id === getCity() ? ' is-active' : ''}`,
      'aria-selected': String(id === getCity()),
      onclick: () => setCity(id),
    }, t(`cities.${id}`))));
  }

  const renderAll = () => { renderCities(); renderTabs(); renderGrid(); renderAddons(); };
  renderAll();
  on('lang:change', renderAll);
  on('city:change', renderAll);
}
