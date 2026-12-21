/**
 * Відгуки:
 *  - показує 3 останні опубліковані відгуки з Google-таблиці (аркуш «Відгуки»);
 *    поки справжніх немає — заглушки з перекладів (reviews.items);
 *  - кнопка «Залишити відгук» → форма в модалці → services/api.js → таблиця + лист фотографу.
 *    Новий відгук з'являється на сайті, коли фотограф поставить статус «Опубліковано».
 */
import { $, el, on, toast } from '../utils/dom.js';
import { t, tIn, getLang, LANGS } from '../i18n/index.js';
import { CONFIG } from '../config.js';
import { humanDate } from '../utils/format.js';
import { CATEGORIES } from '../data/services.js';
import { getReviews, sendReview } from '../services/api.js';

const stars = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);
const staffLang = CONFIG.booking.notifyLang; // мова таблиці фотографа

/** Тип зйомки зберігається мовою фотографа — на сайті показуємо мовою відвідувача */
const shootLabel = (name) => {
  const cat = CATEGORIES.find((c) => tIn(staffLang, `categories.${c.id}`) === name);
  return cat ? t(`categories.${cat.id}`) : name;
};

export function initReviews() {
  const grid = $('[data-reviews]');
  if (!grid) return;

  let real = null; // null — ще не завантажено / помилка → заглушки

  function card(r, visible) {
    return el('article', { class: `card review reveal${visible ? ' is-visible' : ''}` },
      el('div', { class: 'review__stars', 'aria-label': t('reviews.starsOf', { n: r.rating }) }, stars(r.rating)),
      el('p', { class: 'review__text' }, r.text),
      el('div', { class: 'review__author' },
        el('span', { class: 'review__avatar' }, (r.name.trim()[0] || '★').toUpperCase()),
        el('div', {},
          el('strong', {}, r.name),
          el('small', {}, [r.shoot && shootLabel(r.shoot), r.date && humanDate(r.date)].filter(Boolean).join(' · ')))));
  }

  function render(visible = false) {
    // заглушки: тип зйомки вже перекладений, тож shootLabel його не змінить
    const list = real?.length ? real : t('reviews.items').map((r) => ({ name: r.name, shoot: r.type, text: r.text, rating: 5 }));
    grid.replaceChildren(...list.slice(0, 3).map((r) => card(r, visible)));
  }

  async function load() {
    try {
      real = await getReviews();
    } catch (err) {
      console.warn('Відгуки не завантажились — показую заглушки', err);
    }
    render(true);
  }

  /* ---------- Форма ---------- */
  const modal = $('[data-review-modal]');
  const form = $('[data-review-form]', modal);
  const submit = $('[data-review-submit]', form);
  let rating = 5;

  function renderStars() {
    const root = $('[data-stars]', form);
    const legend = root.querySelector('legend');
    root.replaceChildren(legend, el('div', { class: 'stars-input__row' },
      [1, 2, 3, 4, 5].map((n) => el('button', {
        type: 'button',
        class: `star${n <= rating ? ' is-on' : ''}`,
        'aria-label': t('reviews.starsOf', { n }),
        'aria-pressed': String(n === rating),
        onclick: () => { rating = n; renderStars(); },
      }, '★'))));
  }

  function fillShoot() {
    const select = $('[data-review-shoot]', form);
    const value = select.value;
    select.replaceChildren(
      el('option', { value: '' }, '—'),
      ...CATEGORIES.map((c) => el('option', { value: c.id }, t(`categories.${c.id}`))),
    );
    select.value = value;
  }

  function setError(input, message) {
    const field = input.closest('.field');
    field.classList.toggle('has-error', Boolean(message));
    field.querySelector('.field__error').textContent = message;
    return !message;
  }

  function validate() {
    const { name, text } = form.elements;
    const a = setError(name, name.value.trim().length < 2 ? t('reviews.errors.name') : '');
    const b = setError(text, text.value.trim().length < 10 ? t('reviews.errors.text') : '');
    return a && b;
  }

  const open = () => { modal.hidden = false; form.elements.name.focus(); };
  const close = () => { modal.hidden = true; };

  $('[data-review-open]').addEventListener('click', open);
  $('[data-review-close]', modal).addEventListener('click', close);
  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) close(); });
  form.addEventListener('input', (e) => { if (e.target.closest('.has-error')) setError(e.target, ''); });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) return;
    const { name, shoot, text, website } = form.elements;
    submit.disabled = true;
    submit.textContent = t('booking.sending');
    try {
      const result = await sendReview({
        name: name.value.trim(),
        rating,
        // назва зйомки — мовою фотографа (українською), як і в заявках
        shoot: shoot.value ? tIn(staffLang, `categories.${shoot.value}`) : '',
        text: text.value.trim(),
        lang: LANGS.find((l) => l.code === getLang())?.label ?? getLang(),
        website: website.value,
      });
      if (!result?.ok) throw new Error(result?.error || 'unknown');
      close();
      form.reset();
      rating = 5;
      renderStars();
      toast(result.status === 'published' ? t('reviews.thanksPublished') : t('reviews.thanks'), 5000);
      if (result.status === 'published') load();
    } catch (err) {
      console.error(err);
      toast(t('reviews.sendError'), 6000);
    } finally {
      submit.disabled = false;
      submit.textContent = t('reviews.send');
    }
  });

  on('lang:change', () => { render(true); renderStars(); fillShoot(); });

  render();
  renderStars();
  fillShoot();
  load();
}
