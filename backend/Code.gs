/**
 * ValeriaSaint — бекенд бронювань на Google Apps Script.
 *
 * Google-таблиця = адмінка фотографа:
 *   «Тиждень»  — звичайний графік: години роботи для кожного дня тижня
 *   «Винятки»  — конкретні дати: вихідний, інші години або додатковий робочий день
 *   «Заявки»   — усі бронювання з сайту (і ручні — щоб зайняти час)
 *
 * Сайт:
 *   GET  ?action=availability  → робочі вікна + зайнятий час на найближчі дні
 *   POST (JSON заявки)          → перевірка, що час вільний, запис у «Заявки», лист на пошту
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
};

const SHEETS = { WEEK: 'Тиждень', EXCEPTIONS: 'Винятки', BOOKINGS: 'Заявки' };
const WEEKDAYS = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота', 'Неділя'];
const STATUS = { NEW: 'Нова', CONFIRMED: 'Підтверджена', CANCELLED: 'Скасована' };
const BOOKING_HEADERS = [
  'Створено', 'Номер', 'Статус', 'Дата', 'Час', 'Тривалість, хв',
  'Зйомка', 'Пакет', 'Додатково', 'Сума', "Ім'я", 'Телефон', "Зв'язок", 'Побажання', 'Мова сайту',
];

/* ======================== HTTP ======================== */

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'availability';
  if (action === 'availability') return json_(getAvailability_());
  return json_({ ok: false, error: 'unknown_action' });
}

function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad_request' });
  }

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
  sh.appendRow([
    new Date(), d.id || '', STATUS.NEW, d.date, d.time, Number(d.durationMin),
    d.categoryName || '', d.packageName || '', d.extras || '', d.totalText || '',
    d.name, d.phone, d.messenger || '', d.comment || '', d.lang || '',
  ]);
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
