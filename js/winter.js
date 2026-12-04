/* AnkaVisual — зимняя атмосфера: мягкий снег поверх сайта. */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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

  var ctx = canvas.getContext('2d');
  var flakes = [];
  var bankPhase = 0;
  var sparkles = [];
  for (var s = 0; s < 26; s++) {
    sparkles.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2 });
  }
  var w = 0;
  var h = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    var base = 16;
    var ridge = 10;
    var grad = ctx.createLinearGradient(0, h - base - ridge, 0, h);
    grad.addColorStop(0, 'rgba(240, 248, 255, 0.42)');
    grad.addColorStop(0.45, 'rgba(228, 240, 252, 0.62)');
    grad.addColorStop(1, 'rgba(206, 226, 245, 0.8)');

    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var x = 0; x <= w + 12; x += 12) {
      var y = h - base
        - Math.sin(x * 0.008 + bankPhase) * ridge * 0.5
        - Math.sin(x * 0.021 - bankPhase * 0.7) * ridge * 0.35
        - Math.sin(x * 0.004 + bankPhase * 0.4) * ridge * 0.5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    for (var i = 0; i < sparkles.length; i++) {
      var p = sparkles[i];
      var sx = p.x * w + Math.sin(bankPhase * 0.5 + p.phase) * 8;
      var sy = h - base - ridge * 0.55 + p.y * ridge;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,' + (0.18 + 0.18 * (0.5 + 0.5 * Math.sin(bankPhase * 3 + p.phase))) + ')';
      ctx.fill();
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
