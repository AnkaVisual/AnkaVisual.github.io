/* AnkaVisual — зимняя атмосфера: реалистичный снег и сугроб в конце страницы. */
(function () {
  'use strict';

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Падающий снег — поверх окна.
  var canvas = document.createElement('canvas');
  canvas.id = 'anka-winter';
  canvas.setAttribute('aria-hidden', 'true');
  var cs = canvas.style;
  cs.position = 'fixed';
  cs.inset = '0';
  cs.width = '100%';
  cs.height = '100%';
  cs.pointerEvents = 'none';
  cs.zIndex = '9998';
  cs.opacity = '0.9';
  document.body.appendChild(canvas);

  // Сугроб — в конце документа, скроллится вместе со страницей.
  var bank = document.createElement('canvas');
  bank.id = 'anka-winter-bank';
  bank.setAttribute('aria-hidden', 'true');
  var bs = bank.style;
  bs.position = 'absolute';
  bs.left = '0';
  bs.width = '100%';
  bs.height = '96px';
  bs.pointerEvents = 'none';
  bs.zIndex = '9997';
  bs.opacity = '0.95';
  document.body.appendChild(bank);

  var ctx = canvas.getContext('2d');
  var bctx = bank.getContext('2d');
  var flakes = [];
  var sparkles = [];
  for (var s = 0; s < 34; s++) {
    sparkles.push({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 1.2,
      phase: Math.random() * Math.PI * 2 });
  }
  var w = 0, h = 0, bh = 96;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var phase = 0;
  var sprites = [];

  function makeSprite(kind, size) {
    var pad = 4;
    var c = document.createElement('canvas');
    c.width = c.height = size * 2 + pad * 2;
    var g = c.getContext('2d');
    var mid = c.width / 2;
    if (kind === 'dot') {
      var rg = g.createRadialGradient(mid, mid, 0, mid, mid, size);
      rg.addColorStop(0, 'rgba(255,255,255,0.95)');
      rg.addColorStop(0.35, 'rgba(245,251,255,0.55)');
      rg.addColorStop(1, 'rgba(235,246,255,0)');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(mid, mid, size, 0, Math.PI * 2);
      g.fill();
    } else {
      g.translate(mid, mid);
      g.strokeStyle = 'rgba(255,255,255,0.9)';
      g.lineWidth = Math.max(0.7, size * 0.16);
      g.lineCap = 'round';
      for (var i = 0; i < 6; i++) {
        g.rotate(Math.PI / 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, size);
        g.stroke();
        g.beginPath();
        g.moveTo(0, size * 0.55);
        g.lineTo(-size * 0.24, size * 0.76);
        g.moveTo(0, size * 0.55);
        g.lineTo(size * 0.24, size * 0.76);
        g.stroke();
      }
    }
    return c;
  }

  function buildSprites() {
    sprites = [
      [makeSprite('dot', 2), makeSprite('dot', 3), makeSprite('dot', 4)],
      [makeSprite('crystal', 5), makeSprite('crystal', 7), makeSprite('crystal', 9)]
    ];
  }

  function makeFlake(initial, depth) {
    return {
      x: Math.random() * w,
      y: initial ? Math.random() * h : -20,
      depth: depth,
      size: 0.6 + depth * 2.6,
      vy: 0.18 + depth * 1.45,
      vx: (Math.random() - 0.5) * (0.15 + depth * 0.35),
      sway: Math.random() * Math.PI * 2,
      swaySpeed: 0.006 + Math.random() * 0.018,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.02,
      alpha: 0.18 + depth * 0.6,
      crystal: depth > 0.72 && Math.random() > 0.35
    };
  }

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bank.width = Math.floor(w * dpr);
    bank.height = Math.floor(bh * dpr);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var target = Math.max(45, Math.min(105, Math.floor((w * h) / 16000)));
    if (flakes.length > target) flakes.length = target;
    while (flakes.length < target) {
      var d = 0.15 + Math.random() * 0.85;
      flakes.push(makeFlake(true, d));
    }
  }

  function drawSnowBank() {
    phase += 0.0016;
    var docHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    bank.style.top = Math.max(0, docHeight - bh) + 'px';
    bctx.clearRect(0, 0, w, bh);

    var layers = [
      { amp: 14, base: 34, speed: 0.75, color: 'rgba(228,240,252,0.30)', edge: 'rgba(255,255,255,0.16)' },
      { amp: 11, base: 22, speed: 1.0, color: 'rgba(236,246,255,0.48)', edge: 'rgba(255,255,255,0.28)' },
      { amp: 8, base: 12, speed: 1.35, color: 'rgba(248,252,255,0.72)', edge: 'rgba(255,255,255,0.5)' }
    ];
    for (var l = 0; l < layers.length; l++) {
      var L = layers[l];
      var p = phase * L.speed;
      bctx.beginPath();
      bctx.moveTo(0, bh);
      for (var x = 0; x <= w + 14; x += 14) {
        var y = bh - L.base
          - Math.sin(x * 0.006 + p) * L.amp * 0.55
          - Math.sin(x * 0.017 - p * 0.8) * L.amp * 0.3
          - Math.sin(x * 0.003 + p * 0.5) * L.amp * 0.5;
        bctx.lineTo(x, y);
      }
      bctx.lineTo(w, bh);
      bctx.closePath();
      var g = bctx.createLinearGradient(0, bh - L.base - L.amp, 0, bh);
      g.addColorStop(0, L.color);
      g.addColorStop(1, 'rgba(210,230,248,0.86)');
      bctx.fillStyle = g;
      bctx.fill();
      bctx.strokeStyle = L.edge;
      bctx.lineWidth = 1;
      bctx.stroke();
    }

    for (var i = 0; i < sparkles.length; i++) {
      var sp = sparkles[i];
      var sx = sp.x * w + Math.sin(phase * 2 + sp.phase) * 7;
      var sy = bh - 16 - sp.y * 26;
      var a = 0.12 + 0.32 * (0.5 + 0.5 * Math.sin(phase * 7 + sp.phase));
      bctx.beginPath();
      bctx.arc(sx, sy, sp.r, 0, Math.PI * 2);
      bctx.fillStyle = 'rgba(255,255,255,' + a + ')';
      bctx.fill();
    }
  }

  function frame(now) {
    if (document.visibilityState === 'hidden') {
      requestAnimationFrame(frame);
      return;
    }
    var wind = Math.sin(now * 0.00022) * 0.32 + Math.sin(now * 0.00071) * 0.14;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.sway += f.swaySpeed;
      f.rot += f.rotSpeed;
      f.x += f.vx + Math.sin(f.sway) * (0.18 + f.depth * 0.3) + wind * f.depth;
      f.y += f.vy;
      if (f.y > h + 16 || f.x < -24 || f.x > w + 24) {
        flakes[i] = makeFlake(false, f.depth);
        continue;
      }
      var set = sprites[f.crystal ? 1 : 0];
      var idx = f.size < 1.5 ? 0 : (f.size < 2.8 ? 1 : 2);
      var sp = set[idx];
      ctx.globalAlpha = f.alpha;
      if (f.crystal) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.drawImage(sp, -sp.width / 2, -sp.height / 2);
        ctx.restore();
      } else {
        ctx.drawImage(sp, f.x - sp.width / 2, f.y - sp.height / 2);
      }
    }
    ctx.globalAlpha = 1;
    drawSnowBank();
    requestAnimationFrame(frame);
  }

  buildSprites();
  resize();
  window.addEventListener('resize', resize, { passive: true });
  requestAnimationFrame(frame);
})();
