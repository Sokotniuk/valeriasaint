/** Контент, що не має власної логіки: бренд, Instagram, фото «Про мене», правила (відгуки — js/modules/reviews.js) */
import { $, $$, el, on } from '../utils/dom.js';
import { photoFrame } from '../utils/placeholder.js';
import { t } from '../i18n/index.js';
import { CONFIG } from '../config.js';
import { ABOUT_PHOTO } from '../data/portfolio.js';

const INSTAGRAM_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>';

function renderBrand() {
  const { brand } = CONFIG;
  $$('[data-brand], [data-brand-plain]').forEach((n) => { n.textContent = brand.name; });
  $$('[data-brand-short]').forEach((n) => n.replaceChildren(brand.short[0], el('span', {}, brand.short[1])));
  $$('[data-years]').forEach((n) => { n.textContent = brand.yearsOfWork; });
  $$('[data-year]').forEach((n) => { n.textContent = new Date().getFullYear(); });
}

function renderInstagram() {
  const user = CONFIG.contacts.instagram;
  const link = $('[data-instagram]');
  if (link) {
    link.href = `https://instagram.com/${user}`;
    // SVG вставляємо розміткою (el() створює лише HTML-елементи), нік — як текст
    link.innerHTML = INSTAGRAM_ICON;
    link.append(`@${user}`);
  }
  // кнопка в модалці — одразу в Direct
  const dm = $('[data-instagram-dm]');
  if (dm) dm.href = `https://ig.me/m/${user}`;
}

const PHONE_ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>';
const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

/** Телефон у футері + закріплені кнопки «Instagram» і «Зателефонувати» в кутку екрана */
function renderContacts() {
  const { instagram, phone } = CONFIG.contacts;
  const footerPhone = $('[data-phone]');
  if (footerPhone) {
    footerPhone.href = telHref(phone);
    footerPhone.innerHTML = PHONE_ICON;
    footerPhone.append(phone);
  }

  const dock = $('[data-contact-dock]');
  if (!dock) return;
  const button = (cls, href, icon, label, value, external) => {
    const a = el('a', { class: `dock__btn ${cls}`, href, 'aria-label': `${label}: ${value}`, ...(external && { target: '_blank', rel: 'noopener' }) });
    a.innerHTML = icon;
    a.append(el('span', { class: 'dock__label' }, el('small', {}, label), value));
    return a;
  };
  dock.replaceChildren(
    button('dock__btn--insta', `https://instagram.com/${instagram}`, INSTAGRAM_ICON, 'Instagram', `@${instagram}`, true),
    button('dock__btn--phone', telHref(phone), PHONE_ICON, t('contacts.call'), phone, false),
  );
}

function renderAboutPhoto() {
  $('[data-about-photo]')?.replaceWith(photoFrame({ src: ABOUT_PHOTO, alt: CONFIG.brand.name, seed: 3 }));
}

function renderRules() {
  // іконки в порядку правил: календар, перенесення, повернення, скасування, оплата/файли
  const icons = [
    '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    '<path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 13a8 8 0 0 0 14.5 4.5L20 16"/><path d="M4 4v4h4M20 20v-4h-4"/>',
    '<path d="M5 12.5l4.5 4.5L19 7"/>',
    '<path d="M6 6l12 12M18 6L6 18"/>',
    '<rect x="3" y="6" width="14" height="13" rx="2"/><path d="M7 3h14v13"/><path d="M3 15l4-4 4 4 2-2 4 4"/>',
  ];
  const items = t('rules.items');
  $('[data-rules]')?.replaceChildren(...items.map((html, i) => {
    const li = el('li', { class: 'rules__item' },
      el('span', { class: 'rules__icon-sm' }),
      el('p', {}));
    li.firstChild.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[i] ?? icons[0]}</svg>`;
    li.lastChild.innerHTML = html; // тексти правил містять <strong> з файлу перекладу
    return li;
  }));
}


export function initContent() {
  renderBrand();
  renderInstagram();
  renderContacts();
  renderAboutPhoto();
  renderRules();
  on('lang:change', () => { renderRules(); renderContacts(); });
}
