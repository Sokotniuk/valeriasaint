/**
 * Прайс: картки пакетів, блок «Додаткова інформація» (+ доп. опції з ціною, якщо є).
 * Кнопка «Обрати пакет» шле подію 'package:select' — її ловить booking.js.
 */
import { $, el, emit, on } from '../utils/dom.js';
import { money, moneyParts, duration, priceOf, hasCityPrices } from '../utils/format.js';
import { CITIES, getCity, setCity } from '../services/city.js';
import { t } from '../i18n/index.js';
import { PACKAGES, ADDONS } from '../data/services.js';

function priceCard(pkg) {
  const text = t(`packages.${pkg.id}`);
  const { amount, currency, currencyFirst } = moneyParts(priceOf(pkg));
  return el('article', { class: `price-card${pkg.featured ? ' price-card--featured' : ''}` },
    pkg.featured && el('span', { class: 'price-card__badge' }, t('pricing.popular')),
    el('h3', { class: 'price-card__name' }, text.name),
    text.desc && el('p', { class: 'price-card__desc' }, text.desc),
    el('div', { class: `price-card__price${currencyFirst ? ' is-prefix' : ''}` },
      el('strong', {}, amount),
      el('span', {}, currency)),
    el('div', { class: 'price-card__meta' },
      el('span', {}, `⏱ ${pkg.flexibleDuration ? t('units.flexible') : duration(pkg.duration)}`),
      el('span', {}, `📷 ${t('units.photos', { n: pkg.photos })}`)),
    el('ul', { class: 'price-card__list' }, text.features.map((f) => el('li', {}, f))),
    text.outro && el('p', { class: 'price-card__outro' }, text.outro),
    text.note && el('p', { class: 'price-card__note' }, text.note),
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
  const grid = $('[data-pricing-grid]');
  const infoList = $('[data-pricing-info]');
  const addonsList = $('[data-addons-list]');
  if (!grid) return;

  function renderGrid() {
    grid.replaceChildren(...PACKAGES.map(priceCard));
    [...grid.children].forEach((card, i) => { card.style.animationDelay = `${i * 90}ms`; });
  }

  function renderInfo() {
    infoList.replaceChildren(...t('pricing.info').map((line) => el('li', {}, line)));
    addonsList.hidden = ADDONS.length === 0;
    addonsList.replaceChildren(
      ...ADDONS.map((a) => el('li', {}, el('span', {}, t(`addons.${a.id}`)), el('strong', {}, `+${money(priceOf(a))}`))),
    );
  }

  // Перемикач міст — лише якщо хоч одна ціна залежить від міста
  const citiesRoot = $('[data-pricing-cities]');
  const allItems = [...PACKAGES, ...ADDONS];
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

  const renderAll = () => { renderCities(); renderGrid(); renderInfo(); };
  renderAll();
  on('lang:change', renderAll);
  on('city:change', renderAll);
}
