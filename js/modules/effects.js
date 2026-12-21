/**
 * Дрібні ефекти оформлення (стилі — css/effects.css):
 *  - прогрес прокрутки: CSS-змінна --scroll (0…1) для лінії під шапкою.
 */
export function initEffects() {
  const root = document.documentElement;
  let ticking = false;
  const update = () => {
    const max = root.scrollHeight - window.innerHeight;
    root.style.setProperty('--scroll', max > 0 ? (window.scrollY / max).toFixed(4) : 0);
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}
