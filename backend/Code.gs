/**
 * ValeriaSaint — бекенд бронювань на Google Apps Script.
 *
 * Google-таблиця = адмінка фотографа:
 *   «Тиждень»  — звичайний графік: години роботи для кожного дня тижня
 *   «Винятки»  — конкретні дати: вихідний, інші години або додатковий робочий день
 *   «Заявки»   — усі бронювання з сайту (і ручні — щоб зайняти час)
 *   «Відгуки»  — відгуки з сайту; на сайті видно лише ті, де статус «Опубліковано»
 *
 * Сайт:
 *   GET  ?action=availability  → робочі вікна + зайнятий час на найближчі дні
 *   GET  ?action=reviews        → 3 останні опубліковані відгуки
 *   POST (JSON заявки)          → перевірка, що час вільний, запис у «Заявки», лист на пошту
 *   POST { type: 'review', … }  → запис у «Відгуки» зі статусом «На перевірці», лист на пошту
 *
 * Інструкція з встановлення — backend/SETUP.md
 */

const SETTINGS = {
  OWNER_EMAIL: 'YOUR_EMAIL@gmail.com', // ← вставте свою пошту: сюди приходять листи про нові заявки
  TIMEZONE: 'Europe/Bratislava',
  DAYS_AHEAD: 90,      // на скільки днів уперед відкритий запис
  MIN_DAYS_AHEAD: 2,   // найближча дата для запису: сьогодні + N днів
  BUFFER_MIN: 30,      // перерва між зйомками (дорога, підготовка)
  MIN_DURATION: 15,
  REVIEWS_SHOWN: 3,              // скільки останніх відгуків показувати на сайті
  REVIEWS_AUTO_PUBLISH: false,   // true — відгук з'являється одразу, без перевірки
};

const SHEETS = { WEEK: 'Тиждень', EXCEPTIONS: 'Винятки', BOOKINGS: 'Заявки', REVIEWS: 'Відгуки' };
const WEEKDAYS = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота', 'Неділя'];
const STATUS = { NEW: 'Нова', CONFIRMED: 'Підтверджена', CANCELLED: 'Скасована' };
const BOOKING_HEADERS = [
  'Створено', 'Номер', 'Статус', 'Дата', 'Час', 'Тривалість, хв',
  'Зйомка', 'Пакет', 'Додатково', 'Сума', "Ім'я", 'Телефон', "Зв'язок", 'Побажання', 'Мова сайту', 'Місто',
];
const REVIEW_STATUS = { PENDING: 'На перевірці', PUBLISHED: 'Опубліковано', HIDDEN: 'Приховано' };
const REVIEW_HEADERS = ['Створено', 'Статус', "Ім'я", 'Оцінка', 'Зйомка', 'Відгук', 'Мова сайту'];

/* ======================== HTTP ======================== */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'availability';
  if (action === 'availability') return json_(getAvailability_());
  if (action === 'reviews') return json_({ reviews: getReviews_() });
  return json_({ ok: false, error: 'unknown_action' });
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad_request' });
  }

  if (data && data.type === 'review') return json_(addReview_(data));

  const problem = validate_(data);
  if (problem) return json_({ ok: false, error: problem });

  // Блокування: дві одночасні заявки на той самий час не пройдуть обидві
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const day = getAvailability_().days[data.date];
    if (!day || !isFree_(day, data.time, Number(data.durationMin))) {
      return json_({ ok: false, error: 'slot_taken' });
    }
    appendBooking_(data);
  } finally {
    lock.releaseLock();
  }

  try {
    sendEmail_(data);
  } catch (err) {
    // заявка вже записана в таблицю — лист не критичний
    console.error('Email failed', err);
  }
  return json_({ ok: true });
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function validate_(d) {
  if (!d || typeof d !== 'object') return 'bad_request';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) return 'bad_date';
  if (!/^\d{2}:\d{2}$/.test(d.time)) return 'bad_time';
  const dur = Number(d.durationMin);
  if (!(dur >= SETTINGS.MIN_DURATION && dur <= 12 * 60)) return 'bad_duration';
  if (!d.name || !d.phone) return 'bad_contact';
  return null;
}

/* ======================== Розклад ======================== */

/**
 * { days: { 'YYYY-MM-DD': { windows: [['10:00','18:00']], busy: [{ start:'12:00', duration: 90 }] } },
 *   bufferMin, generatedAt }
 * Повертає лише робочі дні. Особисті дані клієнтів не віддаються — тільки зайнятий час.
 */
function getAvailability_() {
  const ss = SpreadsheetApp.getActive();
  const weekly = readWeekly_(ss);
  const exceptions = readExceptions_(ss);
  const busy = readBusy_(ss);

  const days = {};
  const now = Date.now();
  for (let i = SETTINGS.MIN_DAYS_AHEAD; i <= SETTINGS.DAYS_AHEAD; i++) {
    const d = new Date(now + i * 864e5);
    const iso = Utilities.formatDate(d, SETTINGS.TIMEZONE, 'yyyy-MM-dd');
    const weekday = Number(Utilities.formatDate(d, SETTINGS.TIMEZONE, 'u')) - 1; // 0 = понеділок
    const hours = Object.prototype.hasOwnProperty.call(exceptions, iso) ? exceptions[iso] : weekly[weekday];
    const windows = parseHours_(hours);
    if (!windows.length) continue;
    days[iso] = { windows: windows, busy: busy[iso] || [] };
  }
  return { days: days, bufferMin: SETTINGS.BUFFER_MIN, generatedAt: new Date().toISOString() };
}

function readWeekly_(ss) {
  const rows = sheet_(ss, SHEETS.WEEK).getRange(2, 1, 7, 2).getDisplayValues();
  return rows.map(function (r) { return r[1]; });
}

function readExceptions_(ss) {
  const sh = sheet_(ss, SHEETS.EXCEPTIONS);
  const out = {};
  if (sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(function (r) {
    const iso = toIsoDate_(r[0]);
    if (iso) out[iso] = r[1];
  });
  return out;
}

function readBusy_(ss) {
  const sh = sheet_(ss, SHEETS.BOOKINGS);
  const out = {};
  if (sh.getLastRow() < 2) return out;
  sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(function (r) {
    if (String(r[2]).trim() === STATUS.CANCELLED) return;
    const iso = toIsoDate_(r[3]);
    const time = toTime_(r[4]);
    const duration = Number(r[5]) || 60;
    if (!iso || !time) return;
    (out[iso] = out[iso] || []).push({ start: time, duration: duration });
  });
  return out;
}

/** «10:00-14:00, 16:00-19:00» → [['10:00','14:00'], ['16:00','19:00']]; порожньо / «вихідний» → [] */
function parseHours_(value) {
  if (value === null || value === undefined) return [];
  return String(value)
    .split(/[,;]/)
    .map(function (part) {
      const m = part.match(/(\d{1,2})[:.](\d{2})\s*[-–—]\s*(\d{1,2})[:.](\d{2})/);
      return m ? [pad_(m[1]) + ':' + m[2], pad_(m[3]) + ':' + m[4]] : null;
    })
    .filter(Boolean);
}

/** Чи вільний старт time на duration хв у цей день (та сама логіка, що на сайті: js/services/availability.js) */
function isFree_(day, time, duration) {
  const s = toMin_(time);
  const e = s + duration;
  const inWindow = day.windows.some(function (w) { return s >= toMin_(w[0]) && e <= toMin_(w[1]); });
  if (!inWindow) return false;
  return day.busy.every(function (b) {
    const bs = toMin_(b.start);
    const be = bs + b.duration;
    return e + SETTINGS.BUFFER_MIN <= bs || s >= be + SETTINGS.BUFFER_MIN;
  });
}

/* ======================== Заявки ======================== */

function appendBooking_(d) {
  const sh = sheet_(SpreadsheetApp.getActive(), SHEETS.BOOKINGS);
  ensureHeaders_(sh, BOOKING_HEADERS); // таблиці, створені раніше, отримають нову колонку «Місто»
  sh.appendRow([
    new Date(), d.id || '', STATUS.NEW, d.date, d.time, Number(d.durationMin),
    text_(d.categoryName), text_(d.packageName), text_(d.extras), text_(d.totalText),
    text_(d.name), text_(d.phone), text_(d.messenger), text_(d.comment), text_(d.lang), text_(d.city),
  ]);
}

/**
 * Текст від клієнта записуємо як текст, а не як формулу:
 * «+421 900 …» таблиця інакше сприймає як формулу і показує #ERROR!.
 * Заодно захист від «формул» у полях форми (=, +, -, @ на початку).
 */
function text_(v) {
  const s = v == null ? '' : String(v);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function sendEmail_(d) {
  const rows = (d.summary || []).map(function (r) {
    return '<tr><td style="padding:6px 12px;color:#785f59;border-bottom:1px solid #eee">' + esc_(r[0]) +
      '</td><td style="padding:6px 12px;border-bottom:1px solid #eee"><b>' + esc_(r[1]) + '</b></td></tr>';
  }).join('');
  const link = SpreadsheetApp.getActive().getUrl();
  MailApp.sendEmail({
    to: SETTINGS.OWNER_EMAIL,
    subject: d.subject || ('Нова заявка ' + d.date + ' ' + d.time),
    name: 'ValeriaSaint — сайт',
    htmlBody:
      '<table style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">' + rows + '</table>' +
      '<p style="font-family:Arial,sans-serif;font-size:13px">Усі заявки: <a href="' + link + '">Google-таблиця</a></p>',
  });
}

/* ======================== Відгуки ======================== */

/** Останні опубліковані відгуки — лише ім'я, оцінка, зйомка, текст і дата (без телефонів тощо) */
function getReviews_() {
  const sh = reviewsSheet_();
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, REVIEW_HEADERS.length).getValues()
    .filter(function (r) { return String(r[1]).trim() === REVIEW_STATUS.PUBLISHED && String(r[5]).trim(); })
    .sort(function (a, b) { return new Date(b[0]) - new Date(a[0]); })
    .slice(0, SETTINGS.REVIEWS_SHOWN)
    .map(function (r) {
      return {
        name: String(r[2]).replace(/^'/, ''),
        rating: Math.min(5, Math.max(1, Number(r[3]) || 5)),
        shoot: String(r[4]).replace(/^'/, ''),
        text: String(r[5]).replace(/^'/, ''),
        date: r[0] instanceof Date ? Utilities.formatDate(r[0], SETTINGS.TIMEZONE, 'yyyy-MM-dd') : '',
      };
    });
}

function addReview_(d) {
  // «пастка» для ботів: приховане поле, яке людина не заповнює
  if (d.website) return { ok: true };
  const name = String(d.name || '').trim();
  const text = String(d.text || '').trim();
  const rating = Math.round(Number(d.rating));
  if (name.length < 2 || name.length > 60) return { ok: false, error: 'bad_name' };
  if (text.length < 10 || text.length > 1500) return { ok: false, error: 'bad_text' };
  if (!(rating >= 1 && rating <= 5)) return { ok: false, error: 'bad_rating' };

  const status = SETTINGS.REVIEWS_AUTO_PUBLISH ? REVIEW_STATUS.PUBLISHED : REVIEW_STATUS.PENDING;
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    reviewsSheet_().appendRow([new Date(), status, text_(name), rating, text_(String(d.shoot || '').slice(0, 60)), text_(text), text_(d.lang)]);
  } finally {
    lock.releaseLock();
  }

  try {
    const link = SpreadsheetApp.getActive().getUrl();
    MailApp.sendEmail({
      to: SETTINGS.OWNER_EMAIL,
      subject: 'Новий відгук на сайті · ' + '★'.repeat(rating) + ' · ' + name,
      name: 'ValeriaSaint — сайт',
      htmlBody:
        '<p style="font-family:Arial,sans-serif;font-size:14px"><b>' + esc_(name) + '</b> · ' + '★'.repeat(rating) +
        (d.shoot ? ' · ' + esc_(d.shoot) : '') + '</p>' +
        '<p style="font-family:Arial,sans-serif;font-size:14px;white-space:pre-wrap">' + esc_(text) + '</p>' +
        '<p style="font-family:Arial,sans-serif;font-size:13px">' +
        (status === REVIEW_STATUS.PENDING
          ? 'Щоб відгук з\'явився на сайті, поставте статус «' + REVIEW_STATUS.PUBLISHED + '» на аркуші «' + SHEETS.REVIEWS + '»: '
          : 'Відгук уже на сайті. Приховати — статус «' + REVIEW_STATUS.HIDDEN + '»: ') +
        '<a href="' + link + '">Google-таблиця</a></p>',
    });
  } catch (err) {
    console.error('Email failed', err);
  }
  return { ok: true, status: status === REVIEW_STATUS.PUBLISHED ? 'published' : 'pending' };
}

/** Аркуш «Відгуки» створюється сам при першому відгуку — setup повторно запускати не треба */
function reviewsSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(SHEETS.REVIEWS);
  if (sh) return sh;
  sh = ss.insertSheet(SHEETS.REVIEWS);
  sh.getRange(1, 1, 1, REVIEW_HEADERS.length).setValues([REVIEW_HEADERS])
    .setFontWeight('bold').setBackground('#f3e3de');
  sh.setFrozenRows(1);
  sh.getRange('B2:B').setDataValidation(
    SpreadsheetApp.newDataValidation()
      .requireValueInList([REVIEW_STATUS.PENDING, REVIEW_STATUS.PUBLISHED, REVIEW_STATUS.HIDDEN], true).build(),
  );
  sh.setColumnWidth(6, 420);
  sh.getRange('F:F').setWrap(true);
  return sh;
}

/** Дописати відсутні заголовки в кінець першого рядка (для таблиць, створених старішою версією) */
function ensureHeaders_(sh, headers) {
  const lastCol = Math.max(sh.getLastColumn(), 1);
  const current = sh.getRange(1, 1, 1, lastCol).getValues()[0];
  headers.forEach(function (h, i) {
    if (current[i] !== h && i >= current.filter(String).length) sh.getRange(1, i + 1).setValue(h).setFontWeight('bold').setBackground('#f3e3de');
  });
}

/* ======================== Первинне налаштування ======================== */

/** Запустіть один раз (Виконати → setup): створить аркуші, заголовки, підказки і випадаючі списки. */
function setup() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(SETTINGS.TIMEZONE);

  const week = sheet_(ss, SHEETS.WEEK, true);
  if (week.getLastRow() < 2) {
    week.getRange(1, 1, 1, 3).setValues([['День', 'Години роботи', 'Підказка']]);
    week.getRange(2, 1, 7, 2).setValues(WEEKDAYS.map(function (day, i) {
      return [day, i < 5 ? '10:00-18:00' : (i === 5 ? '10:00-15:00' : '')];
    }));
    week.getRange(2, 3).setValue('Формат: 10:00-18:00. Перерва: 10:00-13:00, 15:00-19:00. Порожньо = вихідний.');
  }
  week.getRange('B:B').setNumberFormat('@');

  const exc = sheet_(ss, SHEETS.EXCEPTIONS, true);
  if (exc.getLastRow() < 1) {
    exc.getRange(1, 1, 1, 3).setValues([['Дата', 'Години роботи', 'Коментар']]);
    exc.getRange(2, 1, 1, 3).setValues([['2026-12-31', '', 'Приклад: вихідний (години порожні)']]);
  }
  exc.getRange('A:A').setNumberFormat('yyyy-mm-dd');
  exc.getRange('B:B').setNumberFormat('@');

  const book = sheet_(ss, SHEETS.BOOKINGS, true);
  if (book.getLastRow() < 1) book.getRange(1, 1, 1, BOOKING_HEADERS.length).setValues([BOOKING_HEADERS]);
  book.getRange('D:E').setNumberFormat('@');
  book.getRange('C2:C').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList([STATUS.NEW, STATUS.CONFIRMED, STATUS.CANCELLED], true).build(),
  );

  reviewsSheet_();

  [week, exc, book].forEach(function (sh) {
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#f3e3de');
    sh.autoResizeColumns(1, sh.getLastColumn());
  });
}

/* ======================== Утиліти ======================== */

function sheet_(ss, name, create) {
  return ss.getSheetByName(name) || (create ? ss.insertSheet(name) : (function () { throw new Error('Немає аркуша «' + name + '». Запустіть setup.'); })());
}
function toIsoDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SETTINGS.TIMEZONE, 'yyyy-MM-dd');
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return m[1] + '-' + pad_(m[2]) + '-' + pad_(m[3]);
  m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/); // 31.12.2026
  if (m) return m[3] + '-' + pad_(m[2]) + '-' + pad_(m[1]);
  return null;
}
function toTime_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, SETTINGS.TIMEZONE, 'HH:mm');
  const m = String(v).trim().match(/^(\d{1,2})[:.](\d{2})/);
  return m ? pad_(m[1]) + ':' + m[2] : null;
}
function toMin_(hhmm) { const p = hhmm.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function pad_(n) { return String(n).padStart(2, '0'); }
function esc_(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
