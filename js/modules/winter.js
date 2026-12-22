/**
 * Зимовий декор для всього сайту (вмикається CONFIG.winter у js/config.js):
 *  - гірлянда, що мерехтить, під шапкою;
 *  - м'який сніг у hero (canvas під видошукачем);
 *  - ялинкові кульки, що погойдуються, у кількох секціях.
 * Після сезону: winter: false — і нічого з цього не з'явиться.
 */
import { $, el, prefersReducedMotion } from '../utils/dom.js';

const BULBS = 34;
const BAUBLE_SPOTS = [
  // секція, бік, кульки: [довжина нитки px, розмір px, колір]
  ['#about',   'right', [[70, 34, 'cocoa'], [120, 26, 'gold'], [48, 20, 'cream']]],
  ['#reviews', 'left',  [[90, 30, 'gold'], [50, 22, 'cocoa']]],
  ['#booking', 'right', [[60, 28, 'cream'], [110, 34, 'cocoa']]],
];

function garland(header) {
  header.append(el('div', { class: 'garland', 'aria-hidden': 'true' },
    Array.from({ length: BULBS }, (_, i) => el('span', {
      class: 'garland__bulb',
      style: { '--i': i, '--delay': `${((i * 0.37) % 2.4).toFixed(2)}s` },
    }))));
}

function baubles() {
  for (const [selector, side, items] of BAUBLE_SPOTS) {
    const section = $(selector);
    if (!section) continue;
    section.classList.add('has-baubles');
    section.append(el('div', { class: `baubles baubles--${side}`, 'aria-hidden': 'true' },
      items.map(([len, size, tone], i) => el('span', {
        class: `bauble bauble--${tone}`,
        style: { '--len': `${len}px`, '--size': `${size}px`, '--delay': `${-i * 1.3}s` },
      }, el('i')))));
  }
}

/* ---------- Сніг ---------- */
function snow(hero) {
  const canvas = el('canvas', { class: 'snow', 'aria-hidden': 'true' });
  hero.prepend(canvas);
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, flakes = [], raf = null, running = false;

  const flake = (initial) => {
    const z = Math.random();                       // глибина: ближні більші й швидші
    return {
      x: Math.random() * w,
      y: initial ? Math.random() * h : -10,
      r: 0.6 + z * 2.4,
      vy: 0.25 + z * 0.9,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.005 + Math.random() * 0.015,
      alpha: 0.25 + z * 0.55,
    };
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.min(160, Math.round((w * h) / 9000));
    while (flakes.length < count) flakes.push(flake(true));
    flakes.length = count;
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) {
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = '#fff7e8';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function frame() {
    for (const f of flakes) {
      f.sway += f.swaySpeed;
      f.y += f.vy;
      f.x += Math.sin(f.sway) * 0.4;
      if (f.y > h + 10) Object.assign(f, flake(false));
    }
    draw();
    if (running) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize);
  if (prefersReducedMotion()) { draw(); return; }

  const start = () => { if (!running) { running = true; raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
}

export function initWinter() {
  document.documentElement.classList.add('is-winter');
  const header = $('[data-header]');
  const hero = $('[data-hero]');
  if (header) garland(header);
  if (hero) snow(hero);
  baubles();
}
