/**
 * Поле телефону, як на більшості сайтів: вибір країни з прапором і кодом,
 * пошук країни, підказка-приклад номера, форматування під час введення
 * і сувора перевірка за правилами конкретної країни (бібліотека intl-tel-input
 * з даними Google libphonenumber, підвантажується з CDN jsDelivr).
 *
 *   const phone = await createPhoneField(input);
 *   phone.validate()  → '' або текст помилки поточною мовою
 *   phone.value()     → '+421 900 123 456' (міжнародний формат)
 *   phone.reset(); phone.relocalize();
 *
 * Якщо CDN недоступний — звичайне поле з простою перевіркою (≥ 9 цифр), форма працює далі.
 */
import { t, getLang, getIntlLocale } from '../i18n/index.js';

const VERSION = '29.5.13';
const CDN = `https://cdn.jsdelivr.net/npm/intl-tel-input@${VERSION}/dist`;

// Країна за замовчуванням залежно від мови сайту; угорі списку — найчастіші для Валерії
const COUNTRY_BY_LANG = { uk: 'ua', sk: 'sk', en: 'sk' };
const COUNTRY_ORDER = ['sk', 'ua', 'cz', 'hu', 'pl', 'at', 'de'];
// Переклади інтерфейсу бібліотеки (пошук, «нічого не знайдено»…); англійська вбудована
const UI_LOCALES = { uk: 'uk', sk: 'sk' };

const ERROR_KEYS = { TOO_SHORT: 'phoneShort', TOO_LONG: 'phoneLong', INVALID_COUNTRY_CODE: 'phoneCountry' };

function loadCss() {
  if (document.querySelector('link[data-iti-css]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `${CDN}/css/intlTelInput.min.css`;
  link.dataset.itiCss = '';
  // перед нашими стилями, щоб наші перевизначення (css/components.css) мали пріоритет
  document.head.querySelector('link[rel="stylesheet"]').before(link);
}

export async function createPhoneField(input) {
  let intlTelInput = null;
  const uiCache = {};
  try {
    loadCss();
    ({ default: intlTelInput } = await import(`${CDN}/js/intlTelInputWithUtils.mjs`));
  } catch (err) {
    console.warn('Поле телефону: бібліотека не завантажилась, працюємо без неї', err);
  }

  async function uiTranslations(lang) {
    const code = UI_LOCALES[lang];
    if (!code) return {};
    if (!uiCache[code]) {
      try { uiCache[code] = (await import(`${CDN}/js/locale/${code}.js`)).default; } catch { uiCache[code] = {}; }
    }
    return uiCache[code];
  }

  let iti = null;
  async function mount(country, number = '') {
    if (!intlTelInput) return;
    const lang = getLang();
    iti?.destroy();
    iti = intlTelInput(input, {
      initialCountry: country || COUNTRY_BY_LANG[lang] || 'sk',
      countryOrder: COUNTRY_ORDER,
      countryNameLocale: getIntlLocale(),
      uiTranslations: await uiTranslations(lang),
      separateDialCode: true,
      strictMode: true,
      containerClass: 'phone',
    });
    if (number) iti.setNumber(number);
  }

  input.removeAttribute('placeholder'); // тоді бібліотека покаже приклад номера обраної країни
  await mount();

  return {
    /** '' — номер правильний, інакше текст помилки */
    validate() {
      if (!input.value.trim()) return t('booking.errors.phone');
      if (!iti) return input.value.replace(/\D/g, '').length < 9 ? t('booking.errors.phone') : '';
      if (iti.isValidNumberPrecise()) return '';
      const key = ERROR_KEYS[iti.getValidationError()] || 'phone';
      return t(`booking.errors.${key}`);
    },
    value: () => (iti ? iti.getNumber('INTERNATIONAL') : input.value.trim()),
    reset: () => (iti ? iti.setNumber('') : (input.value = '')),
    /** Після зміни мови — назви країн і пошук новою мовою, номер і країна зберігаються */
    async relocalize() {
      if (!iti) return;
      const country = iti.getSelectedCountry()?.iso2;
      await mount(country, iti.getNumber('E164'));
    },
  };
}
