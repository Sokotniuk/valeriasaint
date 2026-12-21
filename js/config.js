/**
 * Глобальні налаштування сайту.
 * Тут міняються ім'я, контакти, розклад і куди відправляти заявки.
 * Тексти сторінки — у js/i18n/locales/*.js
 */
export const CONFIG = {
  brand: {
    name: 'ValeriaSaint',          // великий заголовок у hero
    short: ['Valeria', 'Saint'],   // логотип: [основна частина, курсив]
    yearsOfWork: 'n',              // досвід у бейджі біля фото
  },

  contacts: {
    instagram: 'valeriia_photografer', // без @
    phone: '+421 950 624 615',         // кнопка «Зателефонувати» і футер
  },

  /** Зимовий декор: гірлянда, сніг у hero, ялинкові кульки. Після сезону — false */
  winter: true,

  /** Міста зйомки (назви — у перекладах: cities.*) і місто за замовчуванням для кожної мови */
  cities: ['kosice', 'uzhhorod'],
  cityByLang: { uk: 'uzhhorod', sk: 'kosice', en: 'kosice' },

  /** Валюта цін для кожної мови сайту (ціни — js/data/services.js) */
  currencies: { uk: 'UAH', sk: 'EUR', en: 'USD' },

  booking: {

    /**
     * Адреса бекенду на Google Apps Script (див. backend/SETUP.md).
     * Графік роботи, зайнятий час і заявки живуть у Google-таблиці фотографа,
     * листи про нові заявки надсилає той самий скрипт.
     *
     * null → ДЕМО-РЕЖИМ: графік береться з demoWeekly нижче,
     * заявки зберігаються лише в цьому браузері, листи не надсилаються.
     */
    apiUrl: 'https://script.google.com/macros/s/AKfycbySu4Igc6GY1uHBNOwLxmnQpYZoLUZ8ZH6Fa7BkqOqY6LzfossECdC84V1VdsrB5o0I/exec',

    slotStepMin: 30,   // варіанти часу початку: кожні 30 хв
    // Мова тексту заявки в листі й таблиці (для фотографа), незалежно від мови сайту клієнта
    notifyLang: 'uk',

    /** Тільки для демо-режиму — справжні налаштування в Code.gs і в таблиці */
    demo: {
      // Пн … Нд; порожньо = вихідний; кілька вікон через кому
      weekly: ['10:00-18:00', '10:00-18:00', '', '10:00-18:00', '10:00-13:00, 15:00-19:00', '10:00-15:00', ''],
      daysAhead: 90,
      minDaysAhead: 2,
      bufferMin: 30,
    },
  },
};
