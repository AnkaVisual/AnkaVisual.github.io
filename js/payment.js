/* AnkaVisual — полноценная оплата (СБП / карта / криптовалюта).
 * Триггеры: [data-pay="plus|beta"], [data-pay-item] с data-pay-name / data-pay-price.
 * Контракт API (ankaguard):
 *   POST /api/payments/create  {kind,days?,itemId?,contact?,method,returnUrl}
 *     -> {ok, order, paymentUrl?|confirmationUrl?|url?, demo?}
 *   GET  /api/payments/status?orderId=... -> {ok, order, purchase?}
 *   GET  /api/payments/my -> {ok, orders, purchases}
 */
(function () {
  'use strict';

  var API = String(window.ANKA_API_BASE || 'https://ankaguard.ankavisual.workers.dev').replace(/\/+$/, '');
  var TOKEN_KEY = 'ankavisual.account.token';
  var PENDING_KEY = 'ankavisual.payment.pending';
  var MIN_DAYS = 30, MAX_DAYS = 365, MIN_PRICE = 119, MAX_PRICE = 699;

  var overlay = null, titleNode = null, termBox = null, itemBox = null;
  var itemNameNode = null, itemPriceNode = null, daysRange = null, daysNum = null;
  var termLabel = null, totalLabel = null, contactInput = null, msgNode = null;
  var actionsNode = null, successNode = null, successText = null, submitBtn = null;
  var methodInputs = [];

  var kind = 'plus', itemId = '', itemPrice = 0, itemName = '';
  var selectedDays = MIN_DAYS, lastFocus = null, pendingOrder = null, pollTimer = null;

  function token() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function headers(json) {
    var h = { Accept: 'application/json' };
    if (json) h['Content-Type'] = 'application/json';
    var t = token(); if (t) h.Authorization = 'Bearer ' + t;
    return h;
  }
  function esc(s) { return String(s == null ? '' : s); }
  function setMsg(text, bad) {
    if (!msgNode) return;
    msgNode.textContent = text || '';
    msgNode.hidden = !text;
    msgNode.className = 'pay-msg' + (text ? (bad ? ' is-bad' : ' is-ok') : '');
  }
  function pluralDays(n) {
    var m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'день';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'дня';
    return 'дней';
  }
  function priceFor(days) {
    if (days >= MAX_DAYS) return MAX_PRICE;
    var d = Math.max(MIN_DAYS, Math.min(MAX_DAYS, days));
    return Math.round(MIN_PRICE + (d - MIN_DAYS) * (MAX_PRICE - MIN_PRICE) / (MAX_DAYS - MIN_DAYS));
  }
  function currentAmount() {
    if (kind === 'shop_item') return itemPrice;
    if (kind === 'beta') return 199;
    return selectedDays === 0 ? MAX_PRICE : priceFor(selectedDays);
  }
  function currentLabel() {
    if (kind === 'plus') return selectedDays === 0 ? 'AnkaVisual Plus · навсегда' : 'AnkaVisual Plus · ' + selectedDays + ' ' + pluralDays(selectedDays);
    if (kind === 'beta') return 'Бета-Версия';
    return itemName || 'Товар магазина';
  }
  function selectedMethod() {
    for (var i = 0; i < methodInputs.length; i++) if (methodInputs[i].checked) return methodInputs[i].value;
    return 'card';
  }
  function configuredPayLink(method, order) {
    var links = window.ANKA_PAYMENT_LINKS || {};
    var raw = links[method] || links.default || window.ANKA_PAYMENT_URL || '';
    if (!raw) return '';
    var url = String(raw);
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    var params = 'order=' + encodeURIComponent(order.id || '') + '&amount=' + encodeURIComponent(order.amount || currentAmount()) + '&kind=' + encodeURIComponent(kind) + '&method=' + encodeURIComponent(method);
    if (kind === 'plus') params += '&days=' + encodeURIComponent(String(selectedDays));
    if (kind === 'shop_item') params += '&itemId=' + encodeURIComponent(itemId);
    return url + sep + params;
  }
  function methodName(m) {
    return m === 'sbp' ? 'СБП' : m === 'crypto' ? 'Криптовалюта' : 'Банковская карта';
  }
  function renderDays(value, syncNumber) {
    var days = Math.round(Number(value));
    if (!isFinite(days)) days = MIN_DAYS;
    days = Math.max(MIN_DAYS, Math.min(MAX_DAYS, days));
    selectedDays = days >= MAX_DAYS ? 0 : days;
    if (daysRange && Number(daysRange.value) !== days) daysRange.value = String(days);
    if (syncNumber && daysNum && Number(daysNum.value) !== days) daysNum.value = String(days);
    if (termLabel) termLabel.textContent = days >= MAX_DAYS ? 'навсегда' : (days + ' ' + pluralDays(days));
    if (totalLabel) totalLabel.textContent = (days >= MAX_DAYS ? MAX_PRICE : priceFor(days)) + ' ₽';
  }

  function build() {
    if (document.getElementById('payModal')) return;
    var wrap = document.createElement('div');
    wrap.className = 'pay-modal';
    wrap.id = 'payModal';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="pay-modal-backdrop" data-pay-close></div>' +
      '<section class="pay-modal-card" role="dialog" aria-modal="true" aria-labelledby="payModalTitle">' +
        '<button type="button" class="pay-modal-close" data-pay-close aria-label="Закрыть">×</button>' +
        '<span class="pay-modal-kicker">Безопасная оплата</span>' +
        '<h2 id="payModalTitle">Оплата</h2>' +
        '<p class="pay-modal-lede">Выберите способ оплаты и перейдите к оплате. После подтверждения платежа доступ зачислится автоматически.</p>' +
        '<div class="pay-term" id="payTermBox" hidden>' +
          '<div class="pay-term-head"><span>Срок подписки</span>' +
            '<label class="pay-days"><input id="payDaysNum" type="number" min="30" max="365" step="1" value="30"><span>дн.</span></label>' +
          '</div>' +
          '<input id="payDays" class="pay-range" type="range" min="30" max="365" step="1" value="30">' +
          '<div class="pay-scale"><span>30 дней · 119 ₽</span><span>навсегда · 699 ₽</span></div>' +
          '<div class="pay-total"><span id="payTermLabel">30 дней</span><b id="payTotal">119 ₽</b></div>' +
        '</div>' +
        '<div class="pay-item" id="payItemBox" hidden>' +
          '<span>Товар</span><b id="payItemName">—</b><strong id="payItemPrice">—</strong>' +
        '</div>' +
        '<div class="pay-methods" id="payMethods">' +
          '<span class="pay-label">Способ оплаты</span>' +
          '<div class="pay-method-grid">' +
            '<label class="pay-method"><input type="radio" name="payMethod" value="card" checked><span class="pay-method-body"><b>Карта</b><small>Visa / MasterCard / МИР</small></span></label>' +
            '<label class="pay-method"><input type="radio" name="payMethod" value="sbp"><span class="pay-method-body"><b>СБП</b><small>Быстрый платёж по QR</small></span></label>' +
            '<label class="pay-method"><input type="radio" name="payMethod" value="crypto"><span class="pay-method-body"><b>Крипта</b><small>USDT / TON / BTC</small></span></label>' +
          '</div>' +
        '</div>' +
        '<label class="auth-field">' +
          '<span class="pay-label">Почта для чека / связи</span>' +
          '<input id="payContact" type="text" class="pay-input" maxlength="120" placeholder="you@example.com" autocomplete="email">' +
        '</label>' +
        '<p id="payMsg" class="pay-msg" role="status" hidden></p>' +
        '<div id="payActions">' +
          '<button type="button" class="pay-submit" id="paySubmit">Перейти к оплате</button>' +
          '<p class="pay-secure-note">Нажимая кнопку, вы перейдёте на защищённую страницу оплаты. Данные карты вводятся на стороне платёжного сервиса.</p>' +
        '</div>' +
        '<div id="paySuccess" class="pay-success" hidden>' +
          '<b id="paySuccessTitle">Оплата</b>' +
          '<p id="paySuccessText"></p>' +
          '<div class="pay-success-actions">' +
            '<a id="payOpenLink" class="pay-submit pay-submit-link" href="#" target="_blank" rel="noopener" hidden>Открыть оплату</a>' +
            '<button type="button" class="pay-submit pay-submit-ghost" id="payCheckStatus" hidden>Проверить статус</button>' +
            '<button type="button" class="pay-submit pay-submit-ghost" data-pay-close>Закрыть</button>' +
          '</div>' +
        '</div>' +
      '</section>';
    document.body.appendChild(wrap);
    overlay = wrap;
    titleNode = document.getElementById('payModalTitle');
    termBox = document.getElementById('payTermBox');
    itemBox = document.getElementById('payItemBox');
    itemNameNode = document.getElementById('payItemName');
    itemPriceNode = document.getElementById('payItemPrice');
    daysRange = document.getElementById('payDays');
    daysNum = document.getElementById('payDaysNum');
    termLabel = document.getElementById('payTermLabel');
    totalLabel = document.getElementById('payTotal');
    contactInput = document.getElementById('payContact');
    msgNode = document.getElementById('payMsg');
    actionsNode = document.getElementById('payActions');
    successNode = document.getElementById('paySuccess');
    successText = document.getElementById('paySuccessText');
    submitBtn = document.getElementById('paySubmit');
    methodInputs = Array.prototype.slice.call(wrap.querySelectorAll('input[name="payMethod"]'));

    wrap.addEventListener('click', function (e) { if (e.target.closest('[data-pay-close]')) close(); });
    if (daysRange) daysRange.addEventListener('input', function () { renderDays(daysRange.value, true); });
    if (daysNum) {
      daysNum.addEventListener('input', function () { var n = parseInt(daysNum.value, 10); if (!isNaN(n)) renderDays(n, false); });
      daysNum.addEventListener('change', function () { var n = parseInt(daysNum.value, 10); renderDays(isNaN(n) ? MIN_DAYS : n, true); });
    }
    if (submitBtn) submitBtn.addEventListener('click', submitPayment);
    var checkBtn = document.getElementById('payCheckStatus');
    if (checkBtn) checkBtn.addEventListener('click', function () { if (pendingOrder) pollStatus(pendingOrder.id, true); });
    renderDays(MIN_DAYS, true);
  }

  function prefillContact() {
    if (!contactInput || contactInput.value || !token()) return;
    fetch(API + '/api/auth/me', { headers: headers(false), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (data) {
        var a = data && data.account;
        if (a && contactInput && !contactInput.value) contactInput.value = a.email || a.username || '';
      }).catch(function () {});
  }

  function open(options) {
    build();
    if (!overlay) return;
    lastFocus = document.activeElement;
    kind = options.kind || 'plus';
    itemId = options.itemId || '';
    itemPrice = Number(options.price) || 0;
    itemName = options.name || 'Товар';
    pendingOrder = null;
    clearPoll();
    if (titleNode) titleNode.textContent = kind === 'plus' ? 'AnkaVisual Plus' : kind === 'beta' ? 'Бета-Версия' : itemName;
    if (termBox) termBox.hidden = kind !== 'plus';
    if (itemBox) itemBox.hidden = kind !== 'shop_item';
    if (itemNameNode) itemNameNode.textContent = itemName;
    if (itemPriceNode) itemPriceNode.textContent = itemPrice + ' ₽';
    if (kind === 'plus') renderDays(MIN_DAYS, true);
    if (actionsNode) actionsNode.hidden = false;
    if (successNode) successNode.hidden = true;
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Перейти к оплате'; }
    setMsg('', false);
    prefillContact();
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    if (contactInput) window.setTimeout(function () { contactInput.focus(); }, 40);
  }

  function close() {
    if (overlay) overlay.hidden = true;
    document.body.style.overflow = '';
    clearPoll();
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function clearPoll() { if (pollTimer) { clearTimeout(pollTimer); pollTimer = null; } }
  function savePending(order) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify({ id: order.id, kind: kind, label: currentLabel(), amount: order.amount, ts: Date.now() })); } catch (e) {}
  }

  function submitPayment() {
    if (!contactInput) return;
    var contact = String(contactInput.value || '').trim();
    if (!token() && contact.length < 3) { setMsg('Укажите почту для чека и связи по заказу.', true); return; }
    var method = selectedMethod();
    var body = { kind: kind, method: method, returnUrl: location.origin + location.pathname + '?payment=return&order=' };
    if (kind === 'plus') body.days = selectedDays;
    if (kind === 'shop_item') body.itemId = itemId;
    if (contact) body.contact = contact;

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Создаём платёж…'; }
    setMsg('', false);

    fetch(API + '/api/payments/create', {
      method: 'POST', headers: headers(true), body: JSON.stringify(body), cache: 'no-store'
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        if (!r.ok) throw new Error(data.message || data.error || 'Не удалось создать платёж');
        return data;
      });
    }).then(function (data) {
      var order = data.order || {};
      var payUrl = data.paymentUrl || data.confirmationUrl || data.url || (data.confirmation && data.confirmation.confirmation_url) || '';
      pendingOrder = order;
      savePending(order);

      var ownLink = configuredPayLink(method, order);
      if (payUrl) {
        setMsg('Перенаправляем на страницу оплаты…', false);
        window.location.href = payUrl;
        return;
      }
      if (ownLink) {
        showPending(order, ownLink, 'Заказ ' + esc(order.id) + ' создан на ' + esc(order.amount) + ' ₽. Нажмите «Открыть оплату» для перехода к оплате (' + methodName(method) + '). После оплаты нажмите «Проверить статус».');
        window.open(ownLink, '_blank', 'noopener');
        return;
      }

      if (data.demo) {
        showPending(order, '', 'Заказ ' + esc(order.id) + ' создан. Платёжная ссылка пока не настроена. Сохраните номер заказа и свяжитесь с поддержкой для подтверждения.');
        return;
      }

      if (order.status === 'paid' || (data.ok === true && data.paid)) {
        showPaid(order, data.purchase);
        return;
      }

      var own = configuredPayLink(method, order);
      showPending(order, own, 'Заказ ' + esc(order.id) + ' создан. ' + (own ? 'Перейдите по ссылке для оплаты.' : 'Ожидаем подтверждение оплаты.'));
      pollStatus(order.id, false);
    }).catch(function (err) {
      setMsg((err && err.message) || 'Не удалось создать платёж. Попробуйте позже.', true);
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Перейти к оплате'; }
    });
  }

  function showPending(order, payUrl, text) {
    if (actionsNode) actionsNode.hidden = true;
    if (successNode) successNode.hidden = false;
    var t = document.getElementById('paySuccessTitle');
    if (t) t.textContent = 'Ожидаем оплату';
    if (successText) successText.textContent = text || ('Заказ ' + esc(order.id) + ' на ' + esc(order.amount) + ' ₽. После оплаты доступ зачислится автоматически.');
    var link = document.getElementById('payOpenLink');
    if (link) { if (payUrl) { link.href = payUrl; link.hidden = false; } else { link.hidden = true; } }
    var check = document.getElementById('payCheckStatus');
    if (check) check.hidden = !order.id;
    setMsg('', false);
  }

  function showPaid(order, purchase) {
    clearPoll();
    if (actionsNode) actionsNode.hidden = true;
    if (successNode) successNode.hidden = false;
    var t = document.getElementById('paySuccessTitle');
    if (t) t.textContent = 'Оплата подтверждена';
    if (successText) successText.textContent = currentLabel() + ' · заказ ' + esc(order.id) + ' · ' + esc(order.amount) + ' ₽. Спасибо!';
    var link = document.getElementById('payOpenLink'); if (link) link.hidden = true;
    var check = document.getElementById('payCheckStatus'); if (check) check.hidden = true;
    setMsg('', false);
    try { localStorage.removeItem(PENDING_KEY); } catch (e) {}
    document.dispatchEvent(new CustomEvent('ankapay:paid', { detail: { kind: kind, itemId: itemId, order: order, purchase: purchase } }));
    loadMyPayments();
  }

  function pollStatus(orderId, manual) {
    if (!orderId) return;
    if (manual) setMsg('Проверяем статус платежа…', false);
    fetch(API + '/api/payments/status?orderId=' + encodeURIComponent(orderId), { headers: headers(false), cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        var d = res.d || {};
        var order = d.order || {};
        if (res.ok && (order.status === 'paid' || d.paid === true)) { showPaid(order, d.purchase); return; }
        if (res.ok && order.status === 'canceled') {
          setMsg('Платёж отменён. Можно попробовать снова.', true);
          if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = 'Перейти к оплате'; }
          if (actionsNode) actionsNode.hidden = false;
          if (successNode) successNode.hidden = true;
          return;
        }
        if (manual) setMsg('Платёж ещё не подтверждён. Если вы уже оплатили — подождите немного и проверьте снова.', false);
        clearPoll();
        pollTimer = setTimeout(function () { pollStatus(orderId, false); }, 5000);
      }).catch(function () {
        if (manual) setMsg('Не удалось проверить статус. Попробуйте ещё раз.', true);
        clearPoll();
        pollTimer = setTimeout(function () { pollStatus(orderId, false); }, 7000);
      });
  }

  function fmtDate(unix) { var n = Number(unix) || 0; if (!n) return '—'; return new Date(n * 1000).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function statusName(s) { return s === 'paid' ? 'оплачен' : s === 'pending' ? 'ожидает оплаты' : s === 'canceled' ? 'отменён' : (s || '—'); }

  function loadMyPayments() {
    var ordersNode = document.getElementById('payOrdersList');
    var purchasesNode = document.getElementById('payPurchasesList');
    if (!ordersNode || !token()) return;
    fetch(API + '/api/payments/my', { headers: headers(false), cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (data) {
        var orders = Array.isArray(data.orders) ? data.orders : [];
        var purchases = Array.isArray(data.purchases) ? data.purchases : [];
        ordersNode.textContent = '';
        orders.forEach(function (order) {
          var row = document.createElement('div');
          row.className = 'pay-row';
          row.innerHTML = '<b></b><span></span>';
          row.querySelector('b').textContent = order.amount + ' ₽ · ' + (order.kind === 'plus' ? 'Plus' : order.kind === 'beta' ? 'Бета' : 'Товар');
          row.querySelector('span').textContent = fmtDate(order.created) + ' · ' + statusName(order.status) + ' · ' + order.id;
          ordersNode.appendChild(row);
        });
        if (!orders.length) ordersNode.textContent = 'Пока нет заказов.';
        if (purchasesNode) {
          purchasesNode.textContent = '';
          purchases.forEach(function (p) {
            var row = document.createElement('div');
            row.className = 'pay-row';
            row.innerHTML = '<b></b><span></span>';
            var name = p.kind === 'plus' ? 'AnkaVisual Plus' : p.kind === 'beta' ? 'Бета-Версия' : (p.itemName || p.itemId || 'Товар');
            row.querySelector('b').textContent = name;
            row.querySelector('span').textContent = p.expires ? 'до ' + fmtDate(p.expires) : (p.kind === 'plus' ? 'навсегда' : 'разово');
            purchasesNode.appendChild(row);
          });
          if (!purchases.length) purchasesNode.textContent = 'Пока нет покупок.';
        }
      }).catch(function () {});
  }

  function handleReturn() {
    var params = new URLSearchParams(location.search);
    if (params.get('payment') !== 'return') return;
    var orderId = params.get('order') || '';
    if (!orderId) {
      try { var p = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null'); if (p && p.id) orderId = p.id; } catch (e) {}
    }
    if (!orderId) return;
    open({ kind: 'plus' });
    pendingOrder = { id: orderId };
    showPending({ id: orderId, amount: '' }, '', 'Проверяем оплату заказа ' + orderId + '…');
    pollStatus(orderId, true);
  }

  document.addEventListener('click', function (event) {
    var payButton = event.target.closest('[data-pay]');
    if (payButton) {
      event.preventDefault();
      open({ kind: payButton.getAttribute('data-pay') === 'beta' ? 'beta' : 'plus' });
      return;
    }
    var itemButton = event.target.closest('[data-pay-item]');
    if (itemButton) {
      event.preventDefault();
      open({ kind: 'shop_item', itemId: itemButton.getAttribute('data-pay-item'), name: itemButton.getAttribute('data-pay-name') || 'Товар', price: Number(itemButton.getAttribute('data-pay-price')) || 0 });
    }
  });

  document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && overlay && !overlay.hidden) close(); });
  if (document.getElementById('payOrdersList')) loadMyPayments();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', handleReturn); else handleReturn();
})();
