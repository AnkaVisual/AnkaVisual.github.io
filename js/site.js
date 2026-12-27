/* AnkaVisual — лендинг: интро заголовка, шапка, появление блоков, FAQ. */
(() => {
  'use strict';

  const root = document.documentElement;
  const title = document.getElementById('heroTitle');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- шапка ---------- */
  const header = document.querySelector('.site-header');
  const onScroll = () => {
    if (header) header.classList.toggle('scrolled', window.scrollY > 12);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- появление при прокрутке ---------- */
  let revealsStarted = false;
  const startReveals = () => {
    if (revealsStarted) return;
    revealsStarted = true;

    const reveals = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      for (const el of reveals) el.classList.add('in');
      return;
    }
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    for (const el of reveals) io.observe(el);
  };

  /* ---------- интро: заголовок собирается по буквам ---------- */
  const splitTitle = (el) => {
    let index = 0;
    const words = [];

    const build = (parent) => {
      const frag = document.createDocumentFragment();
      for (const node of Array.from(parent.childNodes)) {
        if (node.nodeType === Node.TEXT_NODE) {
          for (const chunk of node.data.split(/(\s+)/)) {
            if (!chunk) continue;
            if (/^\s+$/.test(chunk)) {
              frag.appendChild(document.createTextNode(' '));
              continue;
            }
            const word = document.createElement('span');
            word.className = 'ht-word';
            for (const ch of Array.from(chunk)) {
              const span = document.createElement('span');
              span.className = 'ht-ch';
              span.style.setProperty('--i', index++);
              span.textContent = ch;
              word.appendChild(span);
            }
            frag.appendChild(word);
            words.push(chunk);
          }
        } else if (node.nodeName === 'BR') {
          frag.appendChild(document.createElement('br'));
        }
      }
      return frag;
    };

    const fragment = build(el);
    el.setAttribute('aria-label', words.join(' '));
    el.replaceChildren(fragment);
    return { chars: index, words: words.length };
  };

  let introRunning = false;
  const skipIntro = () => {
    root.classList.add('app-ready');
    root.classList.remove('intro');
    startReveals();
  };

  if (title && !reduced && !window.location.hash) {
    const info = splitTitle(title);
    if (info.words > 1) {
      title.classList.add('ht-ready');

      const begin = () => {
        const mobile = window.innerWidth < 760;
        const step = mobile ? 0.02 : 0.026;
        const start = mobile ? 0.1 : 0.12;
        const last = start + Math.max(0, info.chars - 1) * step;
        const revealAt = (last + 0.55) * 1000;
        const endAt = revealAt + 900;

        window.setTimeout(() => root.classList.add('app-ready'), revealAt);
        window.setTimeout(startReveals, revealAt + 40);
        window.setTimeout(() => root.classList.remove('intro'), endAt);
        window.setTimeout(() => {
          root.classList.add('app-ready');
          root.classList.remove('intro');
          startReveals();
        }, endAt + 3200);
      };

      /* браузер может восстановить прокрутку после загрузки — тогда интро не нужно */
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (window.scrollY > 20) { skipIntro(); return; }
        introRunning = true;
        begin();
      }));
    } else {
      skipIntro();
    }
  } else {
    skipIntro();
  }

  /* ---------- FAQ ---------- */
  for (const item of document.querySelectorAll('.faq-item')) {
    const button = item.querySelector('.faq-q');
    if (!button) continue;
    button.addEventListener('click', () => {
      const open = item.classList.toggle('open');
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- вошедший пользователь в шапке ---------- */
  (function headerUser() {
    const login = document.querySelector('.header-actions .login');
    if (!login) return;
    let siteToken = '';
    try { siteToken = localStorage.getItem('ankavisual.account.token') || ''; } catch (ignored) { /* приватный режим */ }
    if (!siteToken) return;

    const base = String(window.ANKA_API_BASE || 'https://ankaguard.ankavisual.workers.dev').replace(/\/+$/, '');
    fetch(base + '/api/auth/me', {
      headers: { Authorization: 'Bearer ' + siteToken, Accept: 'application/json' },
      cache: 'no-store'
    }).then((response) => response.ok ? response.json() : null)
      .then((data) => {
        const account = data && data.account;
        if (!account) return;

        const labels = {
          owner: 'Владелец', coowner: 'Со-владелец', admin: 'Админ',
          support: 'Поддержка', beta: 'Бета-тестер'
        };
        const rawPrefix = String(account.prefix || '').toLowerCase();
        const label = labels[rawPrefix] || '';

        const chip = document.createElement('a');
        chip.className = 'user-chip';
        chip.href = '/account/';

        const avatar = document.createElement('span');
        avatar.className = 'user-chip-ava';
        const src = String(account.avatar || '');
        if (src) {
          avatar.style.backgroundImage = 'url("' + src + '")';
          avatar.classList.add('has-avatar');
        } else {
          avatar.textContent = String(account.username || '?').charAt(0).toUpperCase();
        }

        const name = document.createElement('span');
        name.className = 'user-chip-name';
        name.textContent = account.username || 'Аккаунт';

        chip.append(avatar, name);
        if (label) {
          const prefix = document.createElement('span');
          prefix.className = 'user-chip-prefix pf-' + rawPrefix;
          prefix.textContent = label;
          chip.appendChild(prefix);
        }
        login.replaceWith(chip);
      })
      .catch(() => { /* гостевой режим — оставляем «Войти» */ });
  })();

  /* ---------- мобильное меню ---------- */
  (function mobileMenu() {
    const header = document.querySelector('.site-header');
    const inner = header && header.querySelector('.header-inner');
    const nav = header && header.querySelector('.nav-links');
    const actions = header && header.querySelector('.header-actions');
    if (!header || !inner || !nav || !actions) return;
    if (inner.querySelector('.menu-toggle')) return;

    const btn = document.createElement('button');
    btn.className = 'menu-toggle';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Открыть меню');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'mobile-nav');
    btn.innerHTML = '<span></span><span></span>';
    actions.insertBefore(btn, actions.firstChild);

    const panel = document.createElement('div');
    panel.className = 'mobile-nav';
    panel.id = 'mobile-nav';
    panel.hidden = true;
    const navClone = nav.cloneNode(true);
    navClone.className = 'mobile-nav-links';
    navClone.removeAttribute('aria-label');
    panel.appendChild(navClone);
    const cta = actions.querySelector('a.btn');
    if (cta) {
      const ctaWrap = document.createElement('div');
      ctaWrap.className = 'mobile-nav-cta';
      const c = cta.cloneNode(true);
      c.classList.remove('btn-sm');
      ctaWrap.appendChild(c);
      panel.appendChild(ctaWrap);
    }
    header.appendChild(panel);

    const setOpen = (open) => {
      header.classList.toggle('menu-open', open);
      btn.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      panel.hidden = !open;
      document.body.classList.toggle('nav-lock', open);
    };
    btn.addEventListener('click', () => setOpen(!header.classList.contains('menu-open')));
    panel.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
    window.addEventListener('resize', () => { if (window.innerWidth > 760) setOpen(false); }, { passive: true });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
    document.addEventListener('click', (e) => { if (header.classList.contains('menu-open') && !header.contains(e.target)) setOpen(false); });
  })();

  /* ---------- 3D tilt карточек ---------- */
  (function tilt() {
    if (reduced) return;
    const cards = document.querySelectorAll('.feature, .plan');
    for (const card of cards) {
      card.addEventListener('mousemove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        const rx = (0.5 - py) * 7;
        const ry = (px - 0.5) * 7;
        card.style.transform = `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-6px)`;
      });
      card.addEventListener('mouseleave', () => { card.style.transform = ''; });
    }
  })();

  /* ---------- 3D перелистывание страниц ---------- */
  (function pageFlip() {
    if (reduced) return;
    const body = document.body;
    const main = document.querySelector('main');
    const target = main || body;
    if (!target) return;

    // вход страницы (на главной с интро не накладываем flip-in)
    const isMainIntro = !!title && !window.location.hash;
    const playIn = () => {
      target.classList.add('page-flip-in');
      window.setTimeout(() => target.classList.remove('page-flip-in'), 900);
    };
    if (!isMainIntro) {
      playIn();
    }

    document.addEventListener('click', (e) => {
      if (e.defaultPrevented) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest('a[href]');
      if (!a) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      const href = a.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) return;
      let url;
      try { url = new URL(a.href, window.location.href); } catch (_) { return; }
      if (url.origin !== window.location.origin) return;
      // same-page hash navigation
      if (url.pathname === window.location.pathname && url.search === window.location.search && url.hash) return;
      // don't flip on file downloads
      if (/\.(zip|exe|msi|png|jpg|webp|pdf)$/i.test(url.pathname)) return;
      e.preventDefault();
      if (target.classList.contains('page-flip-out')) return;
      target.classList.add('page-flip-out');
      window.setTimeout(() => { window.location.href = url.href; }, 420);
    });

    // handle bfcache/back
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) {
        target.classList.remove('page-flip-out');
        playIn();
      }
    });
  })();
})();
