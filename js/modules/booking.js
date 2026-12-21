/**
 * Форма замовлення:
 *  - вибір пакета й опцій, живий підрахунок суми;
 *  - календар лише з вільними днями + кнопки вільного часу (розклад із services/api.js);
 *  - тривалість = пакет (+60 хв за «Додаткову годину») — від неї залежить, які слоти вільні;
 *  - відправка через services/orders.js; якщо час щойно зайняли — оновлюємо розклад і просимо обрати інший.
 */
import { $, $$, el, on, toast } from '../utils/dom.js';
import { money, humanDate, addDays, priceOf, currencyFor } from '../utils/format.js';
import { t } from '../i18n/index.js';
import { CONFIG } from '../config.js';
import { CATEGORIES, ADDONS, findPackage } from '../data/services.js';
import { getAvailability } from '../services/api.js';
import { freeSlots } from '../services/availability.js';
import { submitOrder, getOrders, orderToText, orderTitle, BookingError } from '../services/orders.js';
import { createCalendar } from './calendar.js';
import { createPhoneField } from './phone.js';
import { CITIES, getCity, setCity } from '../services/city.js';

const { booking: B } = CONFIG;
const EXTRA_HOUR_ADDON = 'extra-hour';
const AVAILABILITY_TTL = 60_000; // оновлювати розклад не частіше ніж раз на хвилину

export function initBooking() {
  const form = $('[data-booking-form]');
  if (!form) return;

  const catSelect = $('[data-category-select]', form);
  const pkgSelect = $('[data-package-select]', form);
  const addonsRoot = $('[data-addons-checks]', form);
  const slotsRoot = $('[data-slots]', form);
  const note = $('[data-schedule-note]', form);
  const submitBtn = $('[data-submit]', form);
  const { date: dateInput, time: timeInput } = form.elements;

  // Телефон: вибір країни + перевірка за правилами країни (js/modules/phone.js)
  let phone = null;
  createPhoneField(form.elements.phone).then((field) => { phone = field; });

  /* ---------- Розклад ---------- */
  const schedule = { status: 'loading', days: {}, bufferMin: 30, loadedAt: 0 };

  const durationMin = () => {
    const { pkg } = findPackage(pkgSelect.value);
    const extra = form.querySelector(`input[name="addons"][value="${EXTRA_HOUR_ADDON}"]`)?.checked ? 60 : 0;
    return pkg.duration + extra;
  };
  const slotsFor = (iso) => freeSlots(schedule.days[iso], durationMin(), { step: B.slotStepMin, bufferMin: schedule.bufferMin });
  const isAvailable = (iso) => schedule.status === 'ready' && slotsFor(iso).length > 0;

  const today = new Date();
  const calendar = createCalendar($('[data-calendar]', form), {
    isAvailable,
    minDate: today,
    maxDate: addDays(today, 120),
    onSelect: (iso) => {
      dateInput.value = iso;
      timeInput.value = '';
      clearError(dateInput);
      renderSlots();
      renderSummary();
    },
  });

  async function loadSchedule({ force = false } = {}) {
    if (!force && schedule.status === 'ready' && Date.now() - schedule.loadedAt < AVAILABILITY_TTL) return;
    if (schedule.status !== 'ready') schedule.status = 'loading';
    renderSchedule();
    try {
      const data = await getAvailability();
      Object.assign(schedule, { status: 'ready', days: data.days ?? {}, bufferMin: data.bufferMin ?? 30, loadedAt: Date.now() });
      calendar.jumpToFirstAvailable(Object.keys(schedule.days).sort());
    } catch (err) {
      console.error('Не вдалося завантажити розклад', err);
      schedule.status = 'error';
    }
    syncSelection();
    renderSchedule();
  }

  /** Якщо обрані дата/час більше не підходять (змінився пакет чи розклад) — скинути */
  function syncSelection() {
    if (dateInput.value && !isAvailable(dateInput.value)) {
      dateInput.value = '';
      timeInput.value = '';
      calendar.setSelected(null);
    } else if (timeInput.value && !slotsFor(dateInput.value).includes(timeInput.value)) {
      timeInput.value = '';
    }
  }

  function renderSchedule() {
    calendar.render();
    renderSlots();
    note.hidden = schedule.status === 'ready';
    note.textContent = schedule.status === 'loading' ? t('booking.loading') : t('booking.loadError');
    note.classList.toggle('is-error', schedule.status === 'error');
  }

  function renderSlots() {
    if (schedule.status !== 'ready' || !dateInput.value) {
      slotsRoot.replaceChildren(el('p', { class: 'slots__hint' }, t('booking.pickDateFirst')));
      return;
    }
    const slots = slotsFor(dateInput.value);
    if (!slots.length) {
      slotsRoot.replaceChildren(el('p', { class: 'slots__hint' }, t('booking.noSlots')));
      return;
    }
    slotsRoot.replaceChildren(
      el('p', { class: 'slots__date' }, humanDate(dateInput.value)),
      el('div', { class: 'slots__list' }, slots.map((time) => el('button', {
        type: 'button',
        class: `slot${time === timeInput.value ? ' is-selected' : ''}`,
        'aria-pressed': String(time === timeInput.value),
        onclick: () => { timeInput.value = time; clearError(timeInput); renderSlots(); renderSummary(); },
      }, time))),
    );
  }

  /* ---------- Поля, що залежать від мови (зберігаємо вибір при перемальовуванні) ---------- */
  function fillCities() {
    $('[data-city-radios]', form).replaceChildren(...CITIES.map((id) => el('label', {},
      el('input', {
        type: 'radio', name: 'city', value: id, checked: id === getCity(),
        onchange: () => setCity(id),
      }),
      el('span', {}, t(`cities.${id}`)))));
  }

  function fillCategories() {
    const selected = catSelect.value || CATEGORIES[0].id;
    catSelect.replaceChildren(...CATEGORIES.map((c) => el('option', { value: c.id }, t(`categories.${c.id}`))));
    catSelect.value = selected;
  }

  function fillPackages(selectedId) {
    const cat = CATEGORIES.find((c) => c.id === catSelect.value);
    pkgSelect.replaceChildren(
      ...cat.packages.map((p) => el('option', { value: p.id }, `${t(`packages.${p.id}.name`)} — ${money(priceOf(p))}`)),
    );
    const fallback = cat.packages.find((p) => p.featured) ?? cat.packages[0];
    pkgSelect.value = cat.packages.some((p) => p.id === selectedId) ? selectedId : fallback.id;
  }

  function fillAddons() {
    const checked = new Set($$('input[name="addons"]:checked', form).map((i) => i.value));
    addonsRoot.replaceChildren(
      ...ADDONS.map((a) => el('label', { class: 'check' },
        el('input', { type: 'checkbox', name: 'addons', value: a.id, checked: checked.has(a.id) }),
        el('span', {}, t(`addons.${a.id}`), el('small', {}, `+${money(priceOf(a))}`)))),
    );
  }

  /* ---------- Розрахунок ---------- */
  function collect() {
    const { category, pkg } = findPackage(pkgSelect.value);
    const addonIds = $$('input[name="addons"]:checked', form).map((i) => i.value);
    const currency = currencyFor();
    const city = getCity();
    const addonsSum = addonIds.reduce((sum, id) => sum + priceOf(ADDONS.find((a) => a.id === id), currency, city), 0);
    const fd = new FormData(form);
    return {
      categoryId: category.id,
      packageId: pkg.id,
      currency,
      city,
      packagePrice: priceOf(pkg, currency, city),
      addonIds,
      total: priceOf(pkg, currency, city) + addonsSum,
      durationMin: durationMin(),
      date: fd.get('date'),
      time: fd.get('time'),
      location: fd.get('location').trim(),
      name: fd.get('name').trim(),
      phone: phone ? phone.value() : fd.get('phone').trim(),
      messenger: fd.get('messenger'),
      comment: fd.get('comment').trim(),
    };
  }

  function renderSummary() {
    const o = collect();
    const when = o.date ? `${humanDate(o.date)}${o.time ? `, ${o.time}` : ''}` : '—';
    const rows = [
      [t('booking.summaryShoot'), t(`categories.${o.categoryId}`)],
      [t('booking.city'), t(`cities.${o.city}`)],
      [t('booking.summaryPackage'), `${t(`packages.${o.packageId}.name`)} · ${money(o.packagePrice)}`],
      [t('booking.summaryDate'), when],
      ...o.addonIds.map((id) => [t(`addons.${id}`), `+${money(priceOf(ADDONS.find((a) => a.id === id)))}`]),
    ];
    $('[data-summary-list]').replaceChildren(...rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)]));
    $('[data-summary-total]').textContent = money(o.total);
  }

  /* ---------- Валідація ---------- */
  function setError(input, message) {
    const field = input.closest('.field');
    field?.classList.toggle('has-error', Boolean(message));
    const slot = field?.querySelector('.field__error');
    if (slot) slot.textContent = message || '';
    return !message;
  }
  const clearError = (input) => setError(input, '');

  function validate() {
    const { name, agree } = form.elements;
    const phoneInput = form.elements.phone;
    let ok = true;
    ok = setError(name, name.value.trim().length < 2 ? t('booking.errors.name') : '') && ok;
    const phoneError = phone ? phone.validate() : (phoneInput.value.replace(/\D/g, '').length < 9 ? t('booking.errors.phone') : '');
    ok = setError(phoneInput, phoneError) && ok;
    ok = setError(dateInput, dateInput.value ? '' : t('booking.errors.date')) && ok;
    ok = setError(timeInput, !dateInput.value || timeInput.value ? '' : t('booking.errors.time')) && ok;
    $('[data-agree-error]', form).textContent = agree.checked ? '' : t('booking.errors.agree');
    return agree.checked && ok;
  }

  const hasErrors = () => $$('.has-error', form).length > 0 || $('[data-agree-error]', form).textContent;

  /* ---------- Мої заявки ---------- */
  function renderMyOrders() {
    const orders = getOrders();
    $('[data-my-orders]').hidden = orders.length === 0;
    $('[data-my-orders-list]').replaceChildren(
      ...orders.slice(0, 5).map((o) => el('li', {},
        el('span', {}, orderTitle(o)),
        el('span', { class: 'order-status' }, t(`booking.status.${o.status}`)))),
    );
  }

  /* ---------- Модалка ---------- */
  const modal = $('[data-modal]');
  let lastOrder = null;

  function openModal(order) {
    lastOrder = order;
    $('[data-order-when]', modal).textContent = orderTitle(order);
    modal.hidden = false;
    $('[data-copy-order]', modal).focus();
  }
  const closeModal = () => { modal.hidden = true; };

  $('[data-modal-close]', modal).addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modal.hidden) closeModal(); });
  $('[data-copy-order]', modal).addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(orderToText(lastOrder));
      toast(t('modal.copied'));
    } catch {
      toast(t('modal.copyFail'));
    }
  });

  /* ---------- Події ---------- */
  // Тривалість змінилась (пакет / «Додаткова година») → інші вільні дні та слоти
  const onDurationChange = () => { syncSelection(); renderSchedule(); renderSummary(); };

  catSelect.addEventListener('change', () => { fillPackages(); onDurationChange(); });
  pkgSelect.addEventListener('change', onDurationChange);
  addonsRoot.addEventListener('change', onDurationChange);
  form.addEventListener('input', (e) => {
    if (e.target.closest('.field.has-error')) clearError(e.target);
    renderSummary();
  });

  // Клік «Обрати пакет» у прайсі
  on('package:select', ({ packageId }) => {
    const found = findPackage(packageId);
    if (!found) return;
    catSelect.value = found.category.id;
    fillPackages(packageId);
    onDurationChange();
    toast(t('pricing.selected', { name: t(`packages.${packageId}.name`) }));
  });

  // Місто змінилось (тут або в прайсі) — інші ціни
  on('city:change', () => {
    const pkg = pkgSelect.value;
    fillCities();
    fillPackages(pkg);
    fillAddons();
    renderSummary();
  });

  // Зміна мови: перекласти опції, календар, підсумок, список заявок і вже показані помилки
  on('lang:change', () => {
    phone?.relocalize();
    const pkg = pkgSelect.value;
    fillCities();
    fillCategories();
    fillPackages(pkg);
    fillAddons();
    renderSchedule();
    renderSummary();
    renderMyOrders();
    if (hasErrors()) validate();
  });

  // Свіжий розклад, коли клієнт доходить до форми
  new IntersectionObserver(([entry]) => { if (entry.isIntersecting) loadSchedule(); }, { rootMargin: '200px' })
    .observe(form);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validate()) {
      form.querySelector('.has-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    submitBtn.disabled = true;
    submitBtn.textContent = t('booking.sending');
    try {
      const order = await submitOrder(collect());
      openModal(order);
      form.reset();
      phone?.reset();
      dateInput.value = '';
      timeInput.value = '';
      calendar.setSelected(null);
      fillPackages();
      renderSummary();
      renderMyOrders();
      loadSchedule({ force: true }); // щойно зайнятий час зникне з календаря
    } catch (err) {
      if (err instanceof BookingError && err.code === 'slot_taken') {
        toast(t('booking.errors.slotTaken'), 5000);
        timeInput.value = '';
        await loadSchedule({ force: true });
        setError(timeInput, t('booking.errors.slotTaken'));
      } else {
        console.error(err);
        toast(t('booking.errors.send', { msg: err.message }), 6000);
      }
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = t('booking.submit');
    }
  });

  fillCities();
  fillCategories();
  fillPackages();
  fillAddons();
  renderSchedule();
  renderSummary();
  renderMyOrders();
}
