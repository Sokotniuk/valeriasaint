/** Хедер: зміна фону при скролі + мобільне меню */
import { $, $$ } from '../utils/dom.js';

export function initHeader() {
  const header = $('[data-header]');
  const burger = $('[data-burger]');
  const nav = $('[data-nav]');
  if (!header) return;

  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
  update();
  window.addEventListener('scroll', update, { passive: true });

  const setOpen = (open) => {
    nav.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', String(open));
    header.classList.toggle('is-scrolled', open || window.scrollY > 40);
  };

  burger?.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  // закривати меню після кліку по пункту
  $$('a', nav).forEach((link) => link.addEventListener('click', () => setOpen(false)));
}
