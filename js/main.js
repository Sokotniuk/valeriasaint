/**
 * Точка входу. Тільки збирає модулі — логіки тут немає.
 * Порядок: переклади → контент (створює .reveal-елементи) → секції → reveal.
 */
import { $ } from './utils/dom.js';
import { initI18n } from './i18n/index.js';
import { initContent } from './modules/content.js';
import { initHeader } from './modules/header.js';
import { initViewfinder } from './modules/viewfinder.js';
import { initNewYear } from './modules/newyear.js';
import { initPortfolio } from './modules/portfolio.js';
import { initPricing } from './modules/pricing.js';
import { initBooking } from './modules/booking.js';
import { initReveal, initCounters } from './modules/reveal.js';

initI18n();
initContent();
initHeader();
initViewfinder($('[data-hero]'));
initNewYear();
initPortfolio();
initPricing();
initBooking();
initReveal();
initCounters();
