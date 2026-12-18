/*
 * Адрес API AnkaGuard.
 *
 * Локально сайт ходит на этот же компьютер, а с рабочего домена — на облачный
 * Worker. Меняется только эта строка.
 */
(function () {
  'use strict';

  var local = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  window.ANKA_API_BASE = local
    ? 'http://127.0.0.1:8724'
    : 'https://ankaguard.ankavisual.workers.dev';

  // Своя ссылка оплаты (если не используете платёжный API). Можно одну общую или по способам.
  // Пример: window.ANKA_PAYMENT_LINKS = { default: 'https://t.me/your_pay_bot', card: '', sbp: '', crypto: '' };
  window.ANKA_PAYMENT_LINKS = window.ANKA_PAYMENT_LINKS || {
    default: '', // сюда можно вставить свою ссылку
    card: '',
    sbp: '',
    crypto: ''
  };
})();
