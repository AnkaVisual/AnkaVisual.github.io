/* AnkaVisual — зимняя атмосфера: падающий снег + снег в конце страницы. */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Падающий снег — поверх окна.
  var canvas = document.createElement('canvas');
  canvas.id = 'anka-winter';
  canvas.setAttribute('aria-hidden', 'true');
  var style = canvas.style;
  style.position = 'fixed';
  style.inset = '0';
  style.width = '100%';
  style.height = '100%';
  style.pointerEvents = 'none';
  style.zIndex = '9998';
  style.opacity = '0.75';
  document.body.appendChild(canvas);

  // Лежащий снег — в самом конце документа (скроллится вместе со страницей).
  var bank = document.createElement('canvas');
  bank.id = 'anka-winter-bank';
  bank.setAttribute('aria-hidden', 'true');
  var bs = bank.style;
  bs.position = 'absolute';
  bs.left = '0';
  bs.width = '100%';
  bs.height = '70px';
  bs.pointerEvents = 'none';
  bs.zIndex = '9997';
  bs.opacity = '0.92';
  document.body.appendChild(bank);

  var ctx = canvas.getContext('2d');
  var bctx = bank.getContext('2d');
  var flakes = [];
  var bankPhase = 0;
  var sparkles = [];
  for (var s = 0; s < 26; s++) {
    sparkles.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2 });
  }
  var w = 0;
  var h = 0;
  var bh = 70;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bank.width = Math.floor(w * dpr);
    bank.height = Math.floor(bh * dpr);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var target = Math.max(35, Math.min(110, Math.floor((w * h) / 18000)));
    if (flakes.length > target) flakes.length = target;
    while (flakes.length < target) flakes.push(makeFlake(true));
  }

  function makeFlake(initial) {
    return {
      x: Math.random() * w,
      y: initial ? Math.random() * h : -12,
      r: 1 + Math.random() * 2.6,
      vy: 0.35 + Math.random() * 1.1,
      vx: (Math.random() - 0.5) * 0.45,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.008 + Math.random() * 0.02,
      alpha: 0.25 + Math.random() * 0.55
    };
  }

  function drawSnowBank() {
    bankPhase += 0.004;
    var docHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    bank.style.top = Math.max(0, docHeight - bh) + 'px';

    bctx.clearRect(0, 0, w, bh);
    var base = 18;
    var ridge = 20;
    var grad = bctx.createLinearGradient(0, bh - base - ridge, 0, bh);
    grad.addColorStop(0, 'rgba(240, 248, 255, 0.34)');
    grad.addColorStop(0.5, 'rgba(228, 240, 252, 0.58)');
    grad.addColorStop(1, 'rgba(206, 226, 245, 0.78)');

    bctx.beginPath();
    bctx.moveTo(0, bh);
    for (var x = 0; x <= w + 12; x += 12) {
      var y = bh - base
        - Math.sin(x * 0.008 + bankPhase) * ridge * 0.5
        - Math.sin(x * 0.021 - bankPhase * 0.7) * ridge * 0.35
        - Math.sin(x * 0.004 + bankPhase * 0.4) * ridge * 0.55;
      bctx.lineTo(x, y);
    }
    bctx.lineTo(w, bh);
    bctx.closePath();
    bctx.fillStyle = grad;
    bctx.fill();

    for (var i = 0; i < sparkles.length; i++) {
      var p = sparkles[i];
      var sx = p.x * w + Math.sin(bankPhase * 0.5 + p.phase) * 8;
      var sy = bh - base - ridge * 0.5 + p.y * ridge;
      bctx.beginPath();
      bctx.arc(sx, sy, p.r, 0, Math.PI * 2);
      bctx.fillStyle = 'rgba(255,255,255,' + (0.16 + 0.2 * (0.5 + 0.5 * Math.sin(bankPhase * 3 + p.phase))) + ')';
      bctx.fill();
    }
  }

  function frame() {
    if (document.visibilityState === 'hidden') {
      requestAnimationFrame(frame);
      return;
    }
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.sway += f.swaySpeed;
      f.x += f.vx + Math.sin(f.sway) * 0.35;
      f.y += f.vy;
      if (f.y > h + 10 || f.x < -20 || f.x > w + 20) {
        flakes[i] = makeFlake(false);
        continue;
      }
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(225, 240, 255, ' + f.alpha + ')';
      ctx.fill();
    }
    drawSnowBank();
    requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener('resize', resize, { passive: true });
  requestAnimationFrame(frame);
})();
