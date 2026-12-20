/**
 * Міні-календар на місяць. Не знає нічого про бронювання:
 * які дні доступні — вирішує функція isAvailable(iso), яку передає booking.js.
 *
 *   const cal = createCalendar(root, { isAvailable, onSelect, minDate, maxDate });
 *   cal.render();          // перемалювати (зміна мови, розкладу, тривалості)
 *   cal.setSelected(iso);  // підсвітити обрану дату (або null)
 */
import { el } from '../utils/dom.js';
import { toISODate } from '../utils/format.js';
import { getIntlLocale, t } from '../i18n/index.js';

const monthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

export function createCalendar(root, { isAvailable, onSelect, minDate, maxDate }) {
  let view = monthStart(minDate);
  let selected = null;
  const todayIso = toISODate(new Date());

  function weekdayNames() {
    // 1 січня 2024 — понеділок; тиждень починається з понеділка
    const fmt = new Intl.DateTimeFormat(getIntlLocale(), { weekday: 'short' });
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2024, 0, 1 + i)));
  }

  function render() {
    const locale = getIntlLocale();
    const title = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(view);
    const canPrev = view > monthStart(minDate);
    const canNext = view < monthStart(maxDate);

    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
    const offset = (first.getDay() + 6) % 7; // пусті клітинки до 1-го числа

    const cells = [];
    for (let i = 0; i < offset; i++) cells.push(el('span', { class: 'cal__empty' }));
    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(view.getFullYear(), view.getMonth(), day);
      const iso = toISODate(date);
      const available = isAvailable(iso);
      cells.push(el('button', {
        type: 'button',
        class: ['cal__day', available && 'is-available', iso === selected && 'is-selected', iso === todayIso && 'is-today']
          .filter(Boolean).join(' '),
        disabled: !available,
        'aria-pressed': String(iso === selected),
        'aria-label': date.toLocaleDateString(locale, { day: 'numeric', month: 'long', weekday: 'long' }),
        onclick: () => { selected = iso; render(); onSelect(iso); },
      }, day));
    }

    root.replaceChildren(
      el('div', { class: 'cal__head' },
        el('button', { type: 'button', class: 'cal__nav', disabled: !canPrev, 'aria-label': t('booking.prevMonth'),
          onclick: () => { view = new Date(view.getFullYear(), view.getMonth() - 1, 1); render(); } }, '‹'),
        el('strong', { class: 'cal__title' }, title),
        el('button', { type: 'button', class: 'cal__nav', disabled: !canNext, 'aria-label': t('booking.nextMonth'),
          onclick: () => { view = new Date(view.getFullYear(), view.getMonth() + 1, 1); render(); } }, '›')),
      el('div', { class: 'cal__grid cal__weekdays', 'aria-hidden': 'true' }, weekdayNames().map((n) => el('span', {}, n))),
      el('div', { class: 'cal__grid' }, cells),
    );
  }

  return {
    render,
    setSelected(iso) { selected = iso; render(); },
    /** Перейти до місяця з першою доступною датою, якщо в поточному немає жодної */
    jumpToFirstAvailable(isoList) {
      const first = isoList.find(isAvailable);
      if (!first) return;
      const [y, m] = first.split('-').map(Number);
      const target = new Date(y, m - 1, 1);
      const hasInView = isoList.some((iso) => iso.startsWith(toISODate(view).slice(0, 7)) && isAvailable(iso));
      if (!hasInView) view = target;
      render();
    },
  };
}
