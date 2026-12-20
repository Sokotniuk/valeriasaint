/**
 * Розрахунок вільного часу. Чиста логіка без DOM і мережі.
 *
 * day = { windows: [['10:00','18:00'], …], busy: [{ start: '12:00', duration: 90 }, …] }
 * Та сама перевірка дублюється на сервері (backend/Code.gs → isFree_),
 * тож навіть якщо сайт покаже застарілий розклад, подвійного бронювання не буде.
 */

export const toMin = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

export const fromMin = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** «10:00-14:00, 16:00-19:00» → [['10:00','14:00'], ['16:00','19:00']] */
export function parseHours(value) {
  if (!value) return [];
  return String(value).split(/[,;]/).map((part) => {
    const m = part.match(/(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/);
    return m ? [`${m[1].padStart(2, '0')}:${m[2]}`, `${m[3].padStart(2, '0')}:${m[4]}`] : null;
  }).filter(Boolean);
}

/** Чи можна почати зйомку тривалістю duration хв о time */
export function isFree(day, time, duration, bufferMin) {
  const s = toMin(time);
  const e = s + duration;
  const inWindow = day.windows.some(([from, to]) => s >= toMin(from) && e <= toMin(to));
  if (!inWindow) return false;
  return day.busy.every((b) => {
    const bs = toMin(b.start);
    const be = bs + b.duration;
    return e + bufferMin <= bs || s >= be + bufferMin;
  });
}

/** Усі варіанти часу початку в цей день для зйомки тривалістю duration */
export function freeSlots(day, duration, { step, bufferMin }) {
  if (!day) return [];
  const slots = [];
  for (const [from, to] of day.windows) {
    for (let s = toMin(from); s + duration <= toMin(to); s += step) {
      const time = fromMin(s);
      if (isFree(day, time, duration, bufferMin)) slots.push(time);
    }
  }
  return slots;
}
