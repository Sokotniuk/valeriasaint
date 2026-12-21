/**
 * Зв'язок з бекендом (Google Apps Script — backend/Code.gs).
 *
 *   getAvailability() → { days: { 'YYYY-MM-DD': { windows, busy } }, bufferMin }
 *   createBooking(p)  → { ok: true } | { ok: false, error: 'slot_taken' | … }
 *
 * Якщо CONFIG.booking.apiUrl не заданий — ДЕМО-РЕЖИМ: розклад з config.demo,
 * зайнятий час — із заявок, збережених у цьому браузері.
 */
import { CONFIG } from '../config.js';
import { toISODate, addDays } from '../utils/format.js';
import { parseHours, isFree } from './availability.js';

const { booking: B } = CONFIG;
export const isDemo = !B.apiUrl;

export async function getAvailability() {
  if (isDemo) return demoAvailability();
  const res = await fetch(`${B.apiUrl}?action=availability`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function createBooking(payload) {
  if (isDemo) return demoBooking(payload);
  // text/plain — щоб браузер не робив CORS-preflight (Apps Script його не підтримує)
  const res = await fetch(B.apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/* ---------------- Демо-режим ---------------- */

const DEMO_KEY = 'photo-site:demo-bookings';

const demoBusy = () => {
  try { return JSON.parse(localStorage.getItem(DEMO_KEY)) ?? []; } catch { return []; }
};

function demoAvailability() {
  const { weekly, daysAhead, minDaysAhead, bufferMin } = B.demo;
  const busy = demoBusy();
  const days = {};
  const today = new Date();
  for (let i = minDaysAhead; i <= daysAhead; i++) {
    const date = addDays(today, i);
    const windows = parseHours(weekly[(date.getDay() + 6) % 7]); // 0 = понеділок
    if (!windows.length) continue;
    const iso = toISODate(date);
    days[iso] = { windows, busy: busy.filter((b) => b.date === iso).map(({ start, duration }) => ({ start, duration })) };
  }
  return { days, bufferMin, demo: true };
}

function demoBooking(p) {
  const day = demoAvailability().days[p.date];
  if (!day || !isFree(day, p.time, p.durationMin, B.demo.bufferMin)) return { ok: false, error: 'slot_taken' };
  localStorage.setItem(DEMO_KEY, JSON.stringify([...demoBusy(), { date: p.date, start: p.time, duration: p.durationMin }]));
  return { ok: true, demo: true };
}

/* ---------------- Відгуки ---------------- */

/** 3 останні опубліковані відгуки: [{ name, rating, shoot, text, date }] */
export async function getReviews() {
  if (isDemo) return demoReviews().slice(0, 3);
  const res = await fetch(`${B.apiUrl}?action=reviews`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).reviews ?? [];
}

/** → { ok: true, status: 'pending' | 'published' } | { ok: false, error } */
export async function sendReview(review) {
  if (isDemo) {
    localStorage.setItem(DEMO_REVIEWS_KEY, JSON.stringify([{ ...review, date: toISODate(new Date()) }, ...demoReviews()]));
    return { ok: true, status: 'published', demo: true };
  }
  return createBooking({ type: 'review', ...review }); // той самий POST, бекенд розрізняє за type
}

const DEMO_REVIEWS_KEY = 'photo-site:demo-reviews';
const demoReviews = () => {
  try { return JSON.parse(localStorage.getItem(DEMO_REVIEWS_KEY)) ?? []; } catch { return []; }
};
