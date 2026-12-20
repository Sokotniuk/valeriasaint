/**
 * Видошукач камери в hero.
 *
 *  1. При завантаженні — автофокус «шукає» різкість: рамка навколо імені
 *     стискається/розтискається, ім'я з розмитого стає різким, кути світяться.
 *  2. Кожні ~9 с — легке перефокусування і «замір експозиції»:
 *     f/…, витримка, ISO та стрілка експонометра трохи змінюються.
 *  3. Клік по порожньому місцю hero — «знімок»: спалах і мінус кадр у лічильнику.
 *
 * Пауза, коли hero поза екраном; при prefers-reduced-motion — одразу різкий стан без анімацій.
 */
import { $, prefersReducedMotion } from '../utils/dom.js';

const APERTURES = ['f/1.8', 'f/2', 'f/2.2', 'f/2.8'];
const SHUTTERS = ['1/160', '1/200', '1/250', '1/320'];
const ISOS = ['ISO 100', 'ISO 125', 'ISO 160', 'ISO 200'];
const REFOCUS_MS = 9000;

const pick = (list) => list[(Math.random() * list.length) | 0];

export function initViewfinder(hero) {
  const vf = $('[data-viewfinder]', hero);
  const focus = $('[data-focus]', hero);
  if (!vf || !focus) return;

  const subject = $('.focus__subject', focus);
  const frame = $('.focus__frame', focus);
  const needle = $('[data-vf-needle]', vf);
  const flash = $('[data-vf-flash]', vf);
  const field = (name) => $(`[data-vf="${name}"]`, vf);

  const lock = () => { focus.classList.add('is-locked'); vf.setAttribute('data-locked', ''); };
  const unlock = () => { focus.classList.remove('is-locked'); vf.removeAttribute('data-locked'); };

  if (prefersReducedMotion()) {
    lock();
    return;
  }

  let busy = false;

  /** Пошук фокусу: strong — перший, «глибокий» прохід; інакше — легке підстроювання */
  function hunt(strong = false) {
    if (busy) return Promise.resolve();
    busy = true;
    unlock();
    const opts = { duration: strong ? 1700 : 900, easing: 'cubic-bezier(.3, .7, .3, 1)', fill: 'forwards' };
    const s = strong ? 1 : 0.3;
    frame.animate([
      { transform: `scale(${1 + 0.4 * s})`, opacity: strong ? 0 : 1 },
      { transform: `scale(${1 - 0.1 * s})`, opacity: 1, offset: 0.45 },
      { transform: `scale(${1 + 0.05 * s})`, offset: 0.72 },
      { transform: 'scale(1)', opacity: 1 },
    ], opts);
    const anim = subject.animate([
      { filter: `blur(${14 * s}px)`, opacity: strong ? 0.35 : 1 },
      { filter: `blur(${3 * s}px)`, offset: 0.45 },
      { filter: `blur(${5 * s}px)`, offset: 0.72 },
      { filter: 'blur(0px)', opacity: 1 },
    ], opts);
    return anim.finished.then(() => {
      // знімаємо filter, щоб не перекривати тінь заголовка
      anim.cancel();
      lock();
      busy = false;
    });
  }

  /** «Камера заміряє світло» — параметри трохи змінюються */
  function meter() {
    for (const [name, list] of [['aperture', APERTURES], ['shutter', SHUTTERS], ['iso', ISOS]]) {
      const el = field(name);
      const value = pick(list);
      if (el.textContent === value) continue;
      el.textContent = value;
      el.classList.add('is-changed');
      setTimeout(() => el.classList.remove('is-changed'), 900);
    }
    needle.style.left = `${50 + (Math.random() - 0.5) * 30}%`;
  }

  function shoot() {
    flash.animate([{ opacity: 0.75 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
    const shots = field('shots');
    shots.textContent = Math.max(0, Number(shots.textContent) - 1);
    hunt(false);
  }

  // Клік по порожньому місцю (не по кнопках і посиланнях)
  hero.addEventListener('click', (e) => {
    if (!e.target.closest('a, button')) shoot();
  });

  // Періодичне перефокусування — лише коли hero видно
  let timer = null;
  const start = () => {
    if (timer) return;
    timer = setInterval(() => { if (!document.hidden) { meter(); hunt(false); } }, REFOCUS_MS);
  };
  const stop = () => { clearInterval(timer); timer = null; };
  new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop())).observe(hero);

  hunt(true);
}
