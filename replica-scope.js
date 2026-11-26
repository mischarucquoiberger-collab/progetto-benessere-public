// All captured site routes now use the original local Vue router.
// A standalone page's arrival marker (pb/pb-page.js, top comment) never outlives a page load: removed here as well.
try { ['pb-arrive', 'pb-arrive-t', 'pb-arrive-img'].forEach(function (k) { window.sessionStorage.removeItem(k); }); } catch (e) {}
// Service pages (2026-11-27): the six treatments ARE the app's six chapter pages (build/site-gen/chapters.py). One helper
// maps an address to its treatment id, in both address forms: /treatments/<id>/ (the converted pages) and the old
// /chapters/<slug>/ (chapter order life, human, wellness, science, business, tech = treatments 1..6, ids from
// window.PB.treatments once pb-data.js is loaded, "treatment-N" before that); "/fr" in front for Italian; an article
// address below a page counts as that page. window.PBRoute.treatment(path?) -> the id, or '' (home, any other page).
// window.PBRoute.setCurrent() writes it to <body data-pb-current> (pb-menu.js marks that item; removed elsewhere).
(function () {
  try {
    var ORDER = ['life-story', 'human-story', 'wellness-story', 'science-story', 'business-story', 'tech-story'];
    function ids() {
      var out = [];
      try { var T = window.PB && window.PB.treatments; if (T) for (var i = 0; i < T.length; i++) out.push(T[i].id); } catch (e) {}
      return out;
    }
    function treatment(path) {
      var p = path == null ? location.pathname : String(path), list = ids(), m;
      m = /^\/(?:fr\/)?treatments\/([^\/?#]+)/.exec(p);
      if (m) return !list.length || list.indexOf(m[1]) >= 0 ? m[1] : '';
      m = /^\/(?:fr\/)?chapters\/([^\/?#]+)/.exec(p);
      if (m) { var i = ORDER.indexOf(m[1]); if (i >= 0) return list[i] || ('treatment-' + (i + 1)); }
      return '';
    }
    function setCurrent() {
      var b = document.body; if (!b) return '';
      var id = treatment();
      if (id) { if (b.getAttribute('data-pb-current') !== id) b.setAttribute('data-pb-current', id); }
      else if (b.hasAttribute('data-pb-current')) b.removeAttribute('data-pb-current');
      return id;
    }
    window.PBRoute = { treatment: treatment, setCurrent: setCurrent, order: ORDER };
    if (document.body) setCurrent(); else document.addEventListener('DOMContentLoaded', setCurrent);
    // the studio's own head tags on these pages too (pb/pb-head.js; the home's HTML already loads it)
    if (!document.querySelector('script[src*="/pb/pb-head.js"]')) {
      var s = document.createElement('script'); s.src = '/pb/pb-head.js'; s.async = true;
      (document.head || document.documentElement).appendChild(s);
    }
  } catch (e) {}
})();
// Home page, bottom card (2026-11-26, menu round): "the menu in miniature, alive" - six slices, one per treatment
// (word = PB.treatments[i][lang].short, numerals I-VI). The whole card AND the hero's "Read the book" pill open the
// Progetto Benessere menu (pb/pb-menu.js, window.PBMenu) instead of the app's chapters menu: both are intercepted in
// the capture phase so the app's own handler never runs. pb-data.js + pb-menu.js load once after hydration when the
// browser is idle; a click before that loads them at once and opens the menu as soon as it is ready.
(function () {
  try {
    function itNow() { return /^\/fr(\/|$)/.test(location.pathname); }
    function isHome() { return /^\/(fr\/?)?$/.test(location.pathname); }
    // a service page (window.PBRoute above): the app's "Chapters" toggle opens our menu there too
    function isService() { try { return !!(window.PBRoute && window.PBRoute.treatment()); } catch (e) { return false; } }
    function ours() { return isHome() || isService(); }
    var NUMS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', '']; // six treatments, then the studio (VII) and contact (arrow)
    var GO = { 6: 'about', 7: 'contact' };                     // these two slices open their page directly
    var ARROW = '<svg viewBox="0 0 10 10" aria-hidden="true" focusable="false"><path d="M1.5 8.5L8.5 1.5M3 1.5H8.5V7" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>';
    var NAME = { it: 'Menu: trattamenti, lo studio, prenotazione, contatti', en: 'Menu: treatments, the studio, booking, contact' };
    function words(lang) {
      var PB = window.PB, out = [];
      try { for (var i = 0; i < 6; i++) out.push(String(PB.treatments[i][lang].short || '').toUpperCase()); } catch (e) { return null; }
      out.push('STUDIO'); out.push(lang === 'it' ? 'CONTATTI' : 'CONTACT');
      return out;
    }
    function relabel(card) {
      var lang = itNow() ? 'it' : 'en', ws = words(lang), key = lang + (ws ? ':pb' : '');
      if (card.getAttribute('data-mini-lang') === key) return;
      var w = card.querySelectorAll('.home-louvre__word');
      for (var i = 0; i < w.length; i++) w[i].textContent = ws ? (ws[i] || '') : '';
      card.setAttribute('aria-label', NAME[lang]);
      card.setAttribute('data-mini-lang', key);
      fitWords(card);
    }
    // the word of the wide (active) slice must fit inside it: smaller letters for long words; when a word would need
    // less than 9.5px, no slice shows a word (the numerals stay)
    function fitWords(card) {
      try {
        var mini = card.querySelector('.home-louvre__mini');
        if (!mini || !mini.clientWidth) return;
        var ws = mini.querySelectorAll('.home-louvre__word');
        var narrow = innerWidth <= 400, g = narrow ? 3.2 : 2.6, pad = narrow ? 10 : 15;
        var n = ws.length || 6, gap = parseFloat(getComputedStyle(mini).columnGap) || 6;
        var activeW = (mini.clientWidth - (n - 1) * gap) * g / (g + n - 1), avail = activeW - pad - 3, off = false;
        for (var i = 0; i < ws.length; i++) {
          var w = ws[i];
          w.style.fontSize = '';
          if (!w.firstChild) continue;
          var base = parseFloat(getComputedStyle(w).fontSize) || 14;
          var r = document.createRange(); r.selectNodeContents(w);
          var need = r.getBoundingClientRect().width;
          if (need > avail) {
            var size = base * avail / need;
            if (size < 9.5) off = true;
            else w.style.fontSize = size.toFixed(2) + 'px';
          }
        }
        if (off) card.setAttribute('data-rs-nowords', ''); else card.removeAttribute('data-rs-nowords');
      } catch (e) {}
    }
    var POS = ['40% 30%', '45% 30%', '55% 30%', '55% 40%', '45% 30%', '62% 30%', '42% 45%', '50% 50%'];
    var STEP = 2600;
    var mqFine = window.matchMedia ? matchMedia('(hover: hover) and (pointer: fine)') : null;
    var mqReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    function reduced() { return !!(mqReduce && mqReduce.matches); }

    function setActive(mini, idx) {
      var s = mini.children;
      for (var i = 0; i < s.length; i++) s[i].classList.toggle('is-active', i === idx);
      mini.classList.toggle('is-live', idx >= 0);
      mini._active = idx;
    }

    function decorate(card) {
      if (card.querySelector('.home-louvre__mini')) { relabel(card); return; }
      var mini = document.createElement('div');
      mini.className = 'home-louvre__mini';
      mini.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < NUMS.length; i++) {
        var sl = document.createElement('span');
        sl.className = 'home-louvre__slice';
        var img = document.createElement('img');
        img.src = '/images/home/menu-' + (i + 1) + '.webp';
        img.alt = '';
        img.decoding = 'async';
        img.style.objectPosition = POS[i];
        var cap = document.createElement('span');
        cap.className = 'home-louvre__cap';
        var w = document.createElement('span');
        w.className = 'home-louvre__word';
        w.textContent = '';
        var n = document.createElement('span');
        n.className = 'home-louvre__num';
        if (NUMS[i]) n.textContent = NUMS[i]; else n.innerHTML = ARROW;
        if (GO[i]) sl.setAttribute('data-rs-go', GO[i]);
        cap.appendChild(w);
        cap.appendChild(n);
        sl.appendChild(img);
        sl.appendChild(cap);
        mini.appendChild(sl);
      }
      var plus = document.createElement('span');
      plus.className = 'home-louvre__plus';
      plus.setAttribute('aria-hidden', 'true');
      card.appendChild(mini);
      card.appendChild(plus);
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-haspopup', 'dialog');
      var hide = card.querySelectorAll('.home-louvre__copy, .home-louvre__text > .btn');
      for (var h = 0; h < hide.length; h++) {
        hide[h].setAttribute('aria-hidden', 'true');
        hide[h].setAttribute('tabindex', '-1');
      }
      card.setAttribute('data-mini', '');
      relabel(card);
      animate(card, mini);
    }

    function animate(card, mini) {
      var visible = false, hovering = false, timer = 0, idx = -1;
      function canRun() { return visible && !hovering && !document.hidden && !reduced() && !menuOpen(); }
      function stop() { if (timer) { clearInterval(timer); timer = 0; } }
      function tick() {
        if (!card.isConnected) { stop(); return; }
        idx = (idx + 1) % NUMS.length;
        setActive(mini, idx);
      }
      function sync() {
        if (reduced()) { stop(); setActive(mini, -1); return; }
        if (canRun()) {
          if (!timer) { if (mini._active < 0 || mini._active == null) tick(); timer = setInterval(tick, STEP); }
        } else stop();
      }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (es) {
          visible = es[es.length - 1].isIntersecting;
          if (visible) fitWords(card); // the card's final width is known once it is on screen
          sync();
        }).observe(card);
      } else { visible = true; }
      document.addEventListener('visibilitychange', sync);
      window.addEventListener('pb-menu-open', sync);
      window.addEventListener('pb-menu-close', sync);
      if (mqReduce && mqReduce.addEventListener) mqReduce.addEventListener('change', sync);
      mini.addEventListener('pointerover', function (e) {
        if (e.pointerType !== 'mouse' || !(mqFine && mqFine.matches) || reduced()) return;
        var sl = e.target.closest ? e.target.closest('.home-louvre__slice') : null;
        if (!sl) return;
        hovering = true; stop();
        var i = Array.prototype.indexOf.call(mini.children, sl);
        if (i !== mini._active) setActive(mini, i);
        idx = i;
      });
      card.addEventListener('pointerleave', function (e) {
        if (!hovering) return;
        hovering = false; sync();
      });
      sync();
    }

    function scan() {
      try {
        var cards = document.querySelectorAll('.home-louvre');
        for (var i = 0; i < cards.length; i++) decorate(cards[i]);
        if (ours()) whenIdle(loadMenu);
      } catch (e) {}
    }
    function refit() {
      var cards = document.querySelectorAll('.home-louvre[data-mini]');
      for (var i = 0; i < cards.length; i++) fitWords(cards[i]);
    }
    var rt = 0;
    window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(refit, 120); });
    // the words are measured in their own face (RoyaleWeb bold): measure again once it has loaded
    try {
      if (document.fonts) {
        if (document.fonts.load) document.fonts.load('600 14px RoyaleWeb').then(refit, function () {});
        if (document.fonts.ready) document.fonts.ready.then(refit, function () {});
        if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', refit);
      }
    } catch (e) {}

    // ---- the Progetto Benessere menu: load once, open from the pill and the card ------------------------
    function menuOpen() { return !!(window.PBMenu && window.PBMenu.isOpen()); }
    var loadState = 0, queued = null;
    function whenIdle(fn) {
      if (loadState) return;
      if (window.requestIdleCallback) requestIdleCallback(fn, { timeout: 2500 }); else setTimeout(fn, 600);
    }
    function addScript(src, cb) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      if (cb) s.onload = cb;
      document.head.appendChild(s);
    }
    function loadMenu() {
      if (loadState) return;
      loadState = 1;
      if (!document.querySelector('link[href*="/pb/pb-menu.css"]')) {
        var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/pb/pb-menu.css'; document.head.appendChild(l);
      }
      if (!window.PB && !document.querySelector('script[src*="/pb/pb-data.js"]')) addScript('/pb/pb-data.js', function () { var c = document.querySelectorAll('.home-louvre[data-mini]'); for (var i = 0; i < c.length; i++) relabel(c[i]); try { window.PBRoute.setCurrent(); } catch (e) {} });
      if (!window.PBMenu && !document.querySelector('script[src*="/pb/pb-menu.js"]')) addScript('/pb/pb-menu.js');
    }
    window.addEventListener('pb-menu-ready', function () {
      if (!queued) return;
      var o = queued; queued = null;
      if (ours()) window.PBMenu.open({ opener: o.isConnected ? o : null });
    });
    function openMenu(opener) {
      try { window.PBRoute.setCurrent(); } catch (e) {}
      if (window.PBMenu) { window.PBMenu.open({ opener: opener }); return; }
      queued = opener;
      loadMenu();
    }

    function cardOf(target) {
      var c = target && target.closest ? target.closest('.home-louvre') : null;
      return c && c.hasAttribute('data-mini') ? c : null;
    }
    // the hero pill "Read the book" (look unchanged), the app's "Chapters" toggle, and the Menu card; on a service page
    // only the toggle (the app's own chapters menu never opens there either)
    function triggerOf(target) {
      if (!target || !target.closest) return null;
      if (isHome()) return target.closest('.home-book .btn, .nav-toggle button') || cardOf(target);
      return isService() ? target.closest('.nav-toggle button') : null;
    }

    // pointerdown/up are left alone (the app opens its menu on click); click, Enter and Space all arrive here
    document.addEventListener('click', function (e) {
      // the last two slices of the Menu card (the studio, contact) open their page directly
      var go = isHome() && e.target && e.target.closest ? e.target.closest('.home-louvre__slice[data-rs-go]') : null;
      if (go && cardOf(e.target)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        var kind = go.getAttribute('data-rs-go'), lg = itNow() ? 'it' : 'en', href = '';
        try { href = window.PB[kind][lg].href; } catch (x) {}
        location.href = href || ((itNow() ? '/fr' : '') + '/' + kind + '/');
        return;
      }
      var t = triggerOf(e.target);
      if (!t) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openMenu(t);
    }, true);

    document.addEventListener('keydown', function (e) {
      var card = cardOf(e.target);
      if (!card || e.target !== card || !isHome()) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        if (!e.repeat) openMenu(card);
      }
    }, true);

    // Decorate only after Vue has hydrated (an extra node before that would be a hydration mismatch).
    var tries = 0;
    function start() {
      try {
        var root = document.getElementById('__nuxt');
        var app = root && root.__vue_app__;
        var nuxt = app && (app.$nuxt || (app.config && app.config.globalProperties && app.config.globalProperties.$nuxt));
        if (!root || !app || (nuxt && nuxt.isHydrating)) {
          if (++tries < 600) setTimeout(start, 50);
          return;
        }
        scan();
        if (window.__rsOnLang) window.__rsOnLang(scan);
        var raf1 = 0;
        new MutationObserver(function (list) {
          if (raf1 || !isHome()) return;
          for (var i = 0; i < list.length; i++) {
            if (list[i].addedNodes && list[i].addedNodes.length) { raf1 = requestAnimationFrame(function () { raf1 = 0; scan(); }); return; }
          }
        }).observe(root, { childList: true, subtree: true });
      } catch (e) {}
    }
    start();
  } catch (e) {}
})();

// Language pill (EN | IT): client-side switch through the app's own router (both languages are routes of
// the same single-page app). Fade #__nuxt out (.25 s), router.push(the link's path), wait until the route has
// changed, the page has rendered (two frames) and <html lang> / the main heading are in the new language,
// restore the chapter reader's position by RATIO of its scrollable length (both axes), fade in (.4 s).
// Fallback when the router is missing or the new page does not show the new language within 4 s: a plain
// reload with a sessionStorage marker (KEY, { t, entered, rx, ry, wy }; read once, removed at once, valid
// 20 s); there the page shows its normal load, the home passes its splash as soon as Enter is clickable, and a
// chapter gets its position back by ratio. No hidden hold anywhere.
// Top home card: the booking page opens as an overlay (iframe) above the home, so the home never unloads.
(function () {
  try {
    var KEY = 'replica-lang-switch';
    var EASE = 'cubic-bezier(.22,1,.36,1)';
    var mq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    function reduced() { return !!(mq && mq.matches); }
    function store() { try { return window.sessionStorage; } catch (e) { return null; } }
    function root() { return document.getElementById('__nuxt'); }
    function scroller() { return document.querySelector('div.chapter.lenis'); }
    function isIT(path) { return /^\/fr(\/|$)/.test(path == null ? location.pathname : path); }
    document.documentElement.removeAttribute('data-rs-hold');
    var entered = false;
    var state = null;
    try {
      var s0 = store();
      var raw = s0 && s0.getItem(KEY);
      if (raw) { s0.removeItem(KEY); state = JSON.parse(raw); }
      if (state && !(Date.now() - state.t < 20000)) state = null;
    } catch (e) { state = null; }
    // A reload in the middle of a service page (the app always starts its reader at 0): the position by ratio is
    // kept in sessionStorage at pagehide (RK, { t, path, rx, ry, wy }) and given back only when this load is a reload
    // of the same address, within 60 s. Read once, removed at once; never used by the language switch (its own KEY).
    var RK = 'rs-reload-pos';
    try {
      var s1 = store();
      var raw1 = s1 && s1.getItem(RK);
      if (raw1) s1.removeItem(RK);
      var nav = performance && performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
      var isReload = nav ? nav.type === 'reload' : !!(performance && performance.navigation && performance.navigation.type === 1);
      if (!state && raw1 && isReload) {
        var r1 = JSON.parse(raw1);
        // the next-treatment card leaves the address without its last slash; a reload is then redirected to the
        // address with it, so the saved and the loaded path are compared without trailing slashes
        var bare = function (p) { return String(p || '').replace(/\/+$/, ''); };
        if (r1 && bare(r1.path) === bare(location.pathname) && Date.now() - r1.t < 60000) state = { t: r1.t, rx: r1.rx, ry: r1.ry, wy: r1.wy };
      }
    } catch (e) {}
    window.addEventListener('pagehide', function () {
      try {
        if (switching || !scroller()) return;
        var r = ratios(), s = store();
        if (s && (r.rx > 0 || r.ry > 0)) s.setItem(RK, JSON.stringify({ t: Date.now(), path: location.pathname, rx: r.rx, ry: r.ry, wy: r.wy }));
      } catch (e) {}
    });

    // "entered" is a property of the tab session (sessionStorage "rs-entered"), whatever brings the visitor home
    var EK = 'rs-entered';
    function enteredFlag() { try { var s = store(); return !!(s && s.getItem(EK) === '1'); } catch (e) { return false; } }
    function setEnteredFlag() { try { var s = store(); if (s) s.setItem(EK, '1'); } catch (e) {} }
    function isHomePath() { return /^\/(fr\/?)?$/.test(location.pathname); }
    function heroEntered() {
      var c = document.querySelector('.home-cards');
      return !!(c && c.classList.contains('home-cards--visible') && !document.querySelector('.home-hero__wrapper'));
    }

    function vueApp() { var el = root(); return el && el.__vue_app__; }
    function nuxtApp() {
      try { if (typeof window.useNuxtApp === 'function') { var n = window.useNuxtApp(); if (n) return n; } } catch (e) {}
      var app = vueApp();
      return app && (app.$nuxt || (app.config && app.config.globalProperties && app.config.globalProperties.$nuxt)) || null;
    }
    function router() {
      var n = nuxtApp(); if (n && n.$router) return n.$router;
      var app = vueApp(); return app && app.config && app.config.globalProperties && app.config.globalProperties.$router || null;
    }
    function lenis() { var n = nuxtApp(); return n && n.$lenis || null; }
    function hydrated() {
      var app = vueApp();
      if (!app) return false;
      var nuxt = app.$nuxt || (app.config && app.config.globalProperties && app.config.globalProperties.$nuxt);
      return !(nuxt && nuxt.isHydrating);
    }

    // ---- positions by ratio -----------------------------------------------------------------------
    function ratios() {
      var sc = scroller(), r = { rx: 0, ry: 0, wy: 0 };
      if (sc) {
        var mx = sc.scrollWidth - sc.clientWidth, my = sc.scrollHeight - sc.clientHeight;
        r.rx = mx > 0 ? sc.scrollLeft / mx : 0; r.ry = my > 0 ? sc.scrollTop / my : 0;
      }
      var se = document.scrollingElement || document.documentElement, mw = se.scrollHeight - innerHeight;
      r.wy = mw > 0 ? (window.scrollY || 0) / mw : 0;
      return r;
    }
    function applyRatios(r, done) {
      var tries = 0;
      (function step() {
        var sc = scroller();
        var want = (r.rx || 0) > 0 || (r.ry || 0) > 0;
        if (sc && want) {
          var mx = sc.scrollWidth - sc.clientWidth, my = sc.scrollHeight - sc.clientHeight;
          if (mx > 0 || my > 0 || tries > 40) {
            if (mx > 0) sc.scrollLeft = Math.round(r.rx * mx);
            if (my > 0) sc.scrollTop = Math.round(r.ry * my);
            done(); return;
          }
        } else if (!want && (r.wy || 0) > 0) {
          var se = document.scrollingElement || document.documentElement, mw = se.scrollHeight - innerHeight;
          if (mw > 0 || tries > 40) { window.scrollTo(0, Math.round(r.wy * Math.max(0, mw))); done(); return; }
        } else if (!want || tries > 40) { done(); return; }
        tries++; setTimeout(step, 50);
      })();
    }

    // ---- reload fallback: the destination passes the splash itself -------------------------------
    var autoBusy = false;
    function autoEnter() {
      if (autoBusy) return;
      autoBusy = true;
      var t0 = Date.now();
      (function poll() {
        var btn = document.querySelector('.home-hero__cta button');
        // An early click() gave the splash back in WebKit (the app's timed intro re-applies it ~1.9 s
        // after load), so wait until the app makes the button clickable.
        if (btn && hydrated()) {
          var cs = getComputedStyle(btn);
          if (!btn.disabled && cs.visibility !== 'hidden' && cs.pointerEvents !== 'none' && parseFloat(cs.opacity || '1') > 0.5) { entered = true; autoBusy = false; btn.click(); return; }
        }
        if (!btn && heroEntered()) { entered = true; autoBusy = false; return; }
        if (Date.now() - t0 < 8000) setTimeout(poll, 50); else autoBusy = false;
      })();
    }
    // a home page whose splash is showing passes it when this tab has entered before
    function homeArrival() {
      if (isHomePath() && document.querySelector('.home-hero__cta button') && enteredFlag()) autoEnter();
    }
    function onReady() {
      if (state && document.querySelector('.home-hero__cta')) { if (state.entered) autoEnter(); }
      else if (state) applyRatios(state, function () {});
      homeArrival();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', onReady);
    else onReady();
    // record "entered" as soon as the app has removed the splash; pass it on in-app arrivals at the home
    var enterWatch = 0;
    (function watchEnter() {
      if (!hydrated()) { if (++enterWatch < 600) setTimeout(watchEnter, 50); return; }
      var r = root(); if (!r) return;
      var pend = 0;
      function look() {
        pend = 0;
        if (heroEntered()) { entered = true; setEnteredFlag(); }
        else homeArrival();
      }
      look();
      new MutationObserver(function () { if (!pend && isHomePath()) pend = setTimeout(look, 60); })
        .observe(r, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    })();

    window.addEventListener('pageshow', function (ev) {
      switching = false;
      if (ev.persisted) { var el = root(); if (el) { el.style.transition = ''; el.style.opacity = ''; } }
      if (ev.persisted && location.hash === '#book' && !layer) stripBookHash();
      homeArrival();
      safetyNet();
    });

    // ---- safety net (Firefox Back/Forward landed on the app's 404 / wrong language): reload once ---------
    function notFoundShown() {
      var h = document.querySelector('h1, .error, main');
      var t = (document.body && document.body.innerText || '').slice(0, 600);
      return /404\s*-?\s*Page not found/i.test(t) || !!(h && /^\s*404\b/.test(h.textContent || ''));
    }
    function wrongLang() {
      var want = isIT() ? 'it' : 'en', lang = (document.documentElement.lang || '').toLowerCase();
      return !!lang && lang.slice(0, 2) !== want;
    }
    function safetyNet() {
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        var url = location.pathname + location.search, gk = 'rs-reload:' + url, s = store();
        var bad = wrongLang(), nf = !bad && notFoundShown();
        if (!bad && !nf) { try { if (s) s.removeItem(gk); } catch (e) {} return; }
        if (!s) return; // without sessionStorage there is no loop guard: never reload
        var n = 0; try { n = parseInt(s.getItem(gk) || '0', 10) || 0; } catch (e) { return; }
        // reloaded once already: leave the page alone. The mark stays while the page is still wrong (it used to be
        // removed here, so the second run of the same load - pageshow and load each call this - reloaded again: a loop
        // on the app's own "404 - Page not found"); only a page that shows right clears it (above).
        if (n >= 1) return;
        function go() { try { s.setItem(gk, '1'); } catch (e) { return; } location.reload(); }
        if (bad) { go(); return; }
        try {
          fetch(location.href.split('#')[0], { method: 'HEAD', cache: 'no-store' }).then(function (res) {
            if (res && res.status === 200 && notFoundShown()) go();
          }, function () {});
        } catch (e) {}
      }); });
    }
    window.addEventListener('popstate', function () { safetyNet(); setTimeout(homeArrival, 0); });
    if (document.readyState === 'complete') setTimeout(safetyNet, 0); else window.addEventListener('load', function () { setTimeout(safetyNet, 600); });

    // "/fr" -> "/fr/": the static server would answer a path without its slash with a redirect
    function slashed(a) {
      var p = a.pathname || '/', last = p.slice(p.lastIndexOf('/') + 1);
      if (last && last.indexOf('.') < 0) p += '/';
      return a.origin + p + (a.search || '') + (a.hash || '');
    }
    function reloadTo(href, r) {
      try {
        var s = store();
        if (s) s.setItem(KEY, JSON.stringify({ t: Date.now(), entered: entered, rx: r.rx, ry: r.ry, wy: r.wy }));
      } catch (e) {}
      switching = true;
      location.assign(href);
    }

    // ---- client-side language switch (kept for page types verified correct; none yet) ------------
    function clientOK() { return false; }
    var switching = false;
    function fade(el, to, ms) {
      if (!el) return;
      if (reduced()) { el.style.transition = 'none'; el.style.opacity = to ? '' : '0'; return; }
      el.style.transition = 'opacity ' + (ms / 1000) + 's ' + EASE;
      el.style.opacity = to ? '1' : '0';
    }
    function headingText() {
      var h = document.querySelector('.home-hero__title, .chapter h1, main h1, h1');
      return h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
    }
    function pageText() {
      var m = document.querySelector('main') || root();
      return m ? m.textContent.replace(/\s+/g, ' ').slice(0, 3000) : '';
    }
    function switchLang(a) {
      var rt = router();
      var path = a.pathname + (a.search || '');
      var toIT = isIT(a.pathname);
      var r = ratios();
      var el = root();
      if (!rt || !el || typeof rt.push !== 'function') { reloadTo(a.href, r); return; }
      switching = true;
      var homeBefore = !!document.querySelector('.home-cards');
      var hBefore = headingText(), tBefore = pageText();
      var fromPath = location.pathname;
      fade(el, false, 250);
      var finished = false;
      function finish(ok) {
        if (finished) return; finished = true;
        if (!ok) { switching = false; reloadTo(a.href, r); return; }
        refreshLang();
        applyRatios(r, function () {
          requestAnimationFrame(function () {
            fade(el, true, 400);
            setTimeout(function () { if (el.style.opacity === '1' || el.style.opacity === '') { el.style.transition = ''; el.style.opacity = ''; } switching = false; }, 450);
          });
        });
      }
      setTimeout(function () {
        var p;
        try { p = rt.push(path); } catch (e) { finish(false); return; }
        // the push promise can stay pending through the page transition: poll the result instead
        var failed = false;
        Promise.resolve(p).then(function (failure) { if (failure && failure.type) failed = true; }, function () { failed = true; });
        (function () {
          var t0 = Date.now();
          (function check() {
            var lang = document.documentElement.lang || '';
            var okLang = toIT ? /^it/i.test(lang) : /^en/i.test(lang);
            var moved = location.pathname !== fromPath;
            var home = !!document.querySelector('.home-cards');
            var h = headingText();
            // the destination has rendered when its text differs from the page we left
            var okHead = (homeBefore ? home : true) && pageText() !== tBefore && (!hBefore || h !== hBefore || !h);
            var okErr = !/error response|404/i.test(h);
            if (failed) { finish(false); return; }
            if (moved && okLang && okHead && okErr) {
              requestAnimationFrame(function () { requestAnimationFrame(function () { finish(true); }); });
              return;
            }
            if (Date.now() - t0 > 4000) { finish(false); return; }
            setTimeout(check, 40);
          })();
        })();
      }, reduced() ? 0 : 250);
    }

    // labels our own scripts put on the page follow the current route's language
    var refreshers = [];
    window.__rsOnLang = function (fn) { refreshers.push(fn); };
    function refreshLang() {
      bookLinks();
      for (var i = 0; i < refreshers.length; i++) { try { refreshers[i](); } catch (e) {} }
    }

    // ---- booking overlay ----------------------------------------------------------------------------
    function bookHref() { return isIT() ? '/fr/book/' : '/book/'; }
    function svcId() { try { return (window.PBRoute && window.PBRoute.treatment()) || ''; } catch (e) { return ''; } }
    // the treatment a booking link carries: its own "?t=", else the service page it sits on (the home: none)
    function bookT(a) {
      var t = '';
      try { if (a && a.href) t = new URL(a.href, location.href).searchParams.get('t') || ''; } catch (e) {}
      return String(t || svcId()).replace(/[^a-z0-9,-]/gi, '');
    }
    function bookLinks() {
      try {
        var href = bookHref();
        var ls = document.querySelectorAll('.home-documentaries a.home-documentaries__link, .home-documentaries .home-documentaries__bottom a.btn');
        for (var i = 0; i < ls.length; i++) {
          var a = ls[i];
          if (a.getAttribute('href') !== href) a.setAttribute('href', href);
          if (a.hasAttribute('target')) a.removeAttribute('target');
          if (a.hasAttribute('rel')) a.removeAttribute('rel');
          a.setAttribute('data-rs-book', '');
        }
        // The app's footer writes target="_blank" on every "url" item: our own pages (treatments, studio, contact) open
        // in the same tab; off-site links (Instagram) keep the new tab.
        var fl = document.querySelectorAll('footer.footer a.footer__link[target]');
        for (var f = 0; f < fl.length; f++) {
          var fa = fl[f], fu = null;
          try { fu = new URL(fa.getAttribute('href') || '', location.href); } catch (e) { fu = null; }
          if (fu && fu.origin === location.origin) { fa.removeAttribute('target'); if (fa.hasAttribute('rel')) fa.removeAttribute('rel'); }
        }
        // A service page: its booking block (the app's podcast block; its button is inside the link) opens the same
        // layer with the page's treatment. The converted pages link /book/ (/fr/book/): that href is kept and gets
        // "?t=<id>" (a new tab then ticks it too); any other target (the old pages' podcast link) becomes that address.
        var id = svcId();
        if (!id) return;
        var ps = document.querySelectorAll('.chapter a.module-podcast__fig-wrapper');
        for (var j = 0; j < ps.length; j++) {
          var p = ps[j], u = null;
          try { u = new URL(p.getAttribute('href') || '', location.href); } catch (e) { u = null; }
          var want = (u && u.origin === location.origin && /^\/(fr\/)?book\/?$/.test(u.pathname) ? u.pathname : href)
            + '?t=' + encodeURIComponent(id);
          if (p.getAttribute('href') !== want) p.setAttribute('href', want);
          if (p.hasAttribute('target')) p.removeAttribute('target');
          if (p.hasAttribute('rel')) p.removeAttribute('rel');
          if (!p.hasAttribute('data-rs-book')) p.setAttribute('data-rs-book', '');
        }
      } catch (e) {}
    }
    // the language switch tells assistive technology which language is current
    function langA11y() {
      try {
        var ls = document.querySelectorAll(':is(.language-toggle, .top-bar) a.language-switch__link');
        var here = isIT();
        for (var i = 0; i < ls.length; i++) {
          var a = ls[i], it = isIT(a.pathname), code = it ? 'it' : 'en', name = it ? 'Italiano' : 'English';
          if (it === here) { if (a.getAttribute('aria-current') !== 'true') a.setAttribute('aria-current', 'true'); }
          else if (a.hasAttribute('aria-current')) a.removeAttribute('aria-current');
          if (a.getAttribute('lang') !== code) a.setAttribute('lang', code);
          if (a.getAttribute('hreflang') !== code) a.setAttribute('hreflang', code);
          if (a.getAttribute('aria-label') !== name) a.setAttribute('aria-label', name);
        }
      } catch (e) {}
    }
    var ht = 0;
    (function waitHydrated() {
      if (!hydrated()) { if (++ht < 600) setTimeout(waitHydrated, 50); return; }
      bookLinks(); langA11y();
      var r = root(), raf = 0;
      if (r) new MutationObserver(function (list) {
        if (raf) return;
        for (var i = 0; i < list.length; i++) {
          if (list[i].addedNodes && list[i].addedNodes.length) {
            raf = requestAnimationFrame(function () { raf = 0; if (isHomePath() || svcId()) bookLinks(); langA11y(); });
            return;
          }
        }
      }).observe(r, { childList: true, subtree: true });
    })();

    var layer = null, opener = null, closing = false, pushed = false, savedOverflow = null, savedY = null, inertWas = null;
    // The app's smooth scroll: our layer and our menu stop it while they are open and afterwards restart it only if it was
    // running before (a service page keeps it stopped by itself: the reader is its own scroller).
    function lenisStopped(l) {
      if (l && typeof l.isStopped === 'boolean') return l.isStopped;
      return document.documentElement.classList.contains('lenis-stopped');
    }
    function lenisHold(on, prev) {
      try {
        var l = lenis(); if (!l) return null;
        if (on) { var was = lenisStopped(l); if (!was && l.stop) l.stop(); return was; }
        if (prev === false && l.start) l.start();
      } catch (e) {}
      return null;
    }
    var lenisLayerWas = null, lenisMenuWas = null;
    function visibleBtn(link) {
      return document.querySelector('.home-documentaries .home-documentaries__bottom a.btn[data-rs-book]') || link;
    }
    function inertRoot(on) {
      var r = root(); if (!r) return;
      if (on) { inertWas = r.hasAttribute('inert'); r.setAttribute('inert', ''); }
      else if (inertWas !== null) { if (!inertWas) r.removeAttribute('inert'); inertWas = null; }
    }
    function lockScroll(on) {
      var h = document.documentElement, b = document.body;
      if (on) {
        savedOverflow = [h.style.overflow, b.style.overflow];
        h.style.overflow = 'hidden'; b.style.overflow = 'hidden';
        lenisLayerWas = lenisHold(true);
      } else {
        h.style.overflow = savedOverflow ? savedOverflow[0] : ''; b.style.overflow = savedOverflow ? savedOverflow[1] : '';
        savedOverflow = null;
        var was = lenisLayerWas; lenisLayerWas = null;
        lenisHold(false, was);
      }
    }
    var closeDone = null;
    var layerFrame = null; // the layer's own iframe (never found by child order: extensions insert nodes)
    // The form's page posts {type: 'pb-book-ready'} as early as it can. Without it 4 s after opening, or when the frame
    // shows a browser error page (no access to its document), a bar of our own lies over the layer: a message, a call
    // link and Close. The focus goes to the bar (Escape cannot reach a browser error page); an error page's frame is
    // made inert so it cannot take the focus back. A late ready message removes the bar.
    var READY_MS = 4000, bookReady = false, failTimer = 0, failBar = null;
    function failStrings() {
      return isIT() ? { msg: 'Il modulo non si è caricato.', close: 'Chiudi', call: 'Chiama 339 768 5944' }
        : { msg: 'The form did not load.', close: 'Close', call: 'Call 339 768 5944' };
    }
    function showFail(deadFrame) {
      if (!layer || closing || bookReady) return;
      if (deadFrame && layerFrame) layerFrame.setAttribute('inert', '');
      if (failBar) return;
      var S = failStrings();
      var bar = document.createElement('div');
      bar.className = 'rs-book__fail';
      bar.setAttribute('role', 'alert');
      var p = document.createElement('p');
      p.className = 'rs-book__fail-msg';
      p.textContent = S.msg;
      var call = document.createElement('a');
      call.className = 'rs-book__fail-call';
      call.href = 'tel:+393397685944';
      call.textContent = S.call;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rs-book__fail-close';
      btn.textContent = S.close;
      btn.addEventListener('click', function () { closeBook(false); });
      bar.appendChild(p); bar.appendChild(call); bar.appendChild(btn);
      layer.appendChild(bar);
      failBar = bar;
      // the layer is modal: a focus anywhere but on our own controls in it (the frame, the page behind, nowhere) moves here
      var a = document.activeElement;
      if (!a || a === layerFrame || !layer.contains(a)) {
        try { btn.focus({ preventScroll: true }); } catch (e) { try { btn.focus(); } catch (e2) {} }
      }
    }
    function hideFail() {
      clearTimeout(failTimer); failTimer = 0;
      if (layerFrame) layerFrame.removeAttribute('inert');
      if (!failBar) return;
      var had = failBar.contains(document.activeElement);
      if (failBar.parentNode) failBar.parentNode.removeChild(failBar);
      failBar = null;
      if (had && layerFrame) { try { layerFrame.focus(); var w = layerFrame.contentWindow; if (w) w.focus(); } catch (e) {} }
    }
    function bookIsReady() {
      if (!layer || closing) return;
      bookReady = true;
      hideFail();
    }
    function openBook(link, noPush, t, focusTo) {
      if (layer && closing && closeDone) closeDone();
      if (layer) return true;
      try {
        var it = isIT();
        var title = it ? 'Prenota un appuntamento' : 'Book an appointment';
        var d = document.createElement('div');
        d.className = 'rs-book';
        d.setAttribute('role', 'dialog');
        d.setAttribute('aria-modal', 'true');
        d.setAttribute('aria-label', title);
        var f = document.createElement('iframe');
        f.className = 'rs-book__frame';
        f.title = title;
        f.src = bookHref() + (t ? '?t=' + t : '');
        f.addEventListener('load', function () {
          if (layerFrame !== f) return;
          var doc = null;
          try { doc = f.contentWindow.document; } catch (e) { doc = null; }
          var url = '';
          try { url = doc ? String(doc.URL || '') : ''; } catch (e) {}
          if (url === 'about:blank') return; // the frame's first empty document, not the form's page
          if (!doc || /^(chrome-error|about:neterror|about:certerror)/i.test(url)) { showFail(true); return; } // a browser error page
          if (!failBar) { try { f.focus(); var w = f.contentWindow; if (w) w.focus(); } catch (e) {} }
          try { doc.addEventListener('keydown', onKey, true); } catch (e) {}
        });
        d.appendChild(f);
        document.body.appendChild(d);
        layer = d; layerFrame = f; opener = (focusTo && focusTo.isConnected) ? focusTo : visibleBtn(link); closing = false;
        bookReady = false; failBar = null; clearTimeout(failTimer);
        failTimer = setTimeout(function () { if (layerFrame === f) showFail(false); }, READY_MS);
        savedY = [window.scrollX || 0, window.scrollY || 0];
        lockScroll(true);
        inertRoot(true);
        if (reduced()) d.classList.add('is-in');
        else { void d.offsetWidth; requestAnimationFrame(function () { if (layer === d) d.classList.add('is-in'); }); }
        if (noPush) pushed = true;
        else { try { history.pushState({ rsBook: 1 }, '', location.href.split('#')[0] + '#book'); pushed = true; } catch (e) { pushed = false; } }
        return true;
      } catch (e) {
        try { if (layer && layer.parentNode) layer.parentNode.removeChild(layer); } catch (e2) {}
        layer = null; lockScroll(false); inertRoot(false);
        return false;
      }
    }
    function closeBook(fromPop) {
      if (!layer || closing) return;
      closing = true;
      clearTimeout(failTimer); failTimer = 0;
      var d = layer;
      if (!fromPop && pushed) { pushed = false; try { history.back(); } catch (e) {} }
      pushed = false;
      d.classList.remove('is-in');
      var fired = false, tm = 0;
      var done = function () {
        if (fired) return; fired = true; clearTimeout(tm);
        if (closeDone === done) closeDone = null;
        if (d.parentNode) d.parentNode.removeChild(d);
        if (layer === d) { layer = null; layerFrame = null; closing = false; failBar = null; bookReady = false; }
        lockScroll(false);
        inertRoot(false);
        var sy = savedY; savedY = null;
        if (sy && ((window.scrollY || 0) !== sy[1] || (window.scrollX || 0) !== sy[0])) window.scrollTo(sy[0], sy[1]);
        var o = opener; opener = null;
        if (o && o.isConnected) { try { o.focus({ preventScroll: true }); } catch (e) { o.focus(); } }
        if (location.hash === '#book' && !(history.state && history.state.rsBook)) stripBookHash();
      };
      closeDone = done;
      if (reduced()) done(); else tm = setTimeout(done, 460);
    }
    // The Progetto Benessere menu's BOOK cell opens this layer (window.__pbBook.open({ t, opener })): exactly what the
    // "Book now" pill does; opts.t (treatment ids, comma separated) goes into the layer's address as "?t=".
    window.__pbBook = {
      open: function (opts) {
        opts = opts || {};
        if (!isHomePath() && !svcId()) return false;
        var t = String(opts.t || svcId() || '').replace(/[^a-z0-9,-]/gi, '');
        var link = document.querySelector('a[data-rs-book]');
        try { return !!openBook(link, false, t, opts.opener || null); } catch (e) { return false; }
      }
    };
    // while the menu is open the app's smooth scroll is stopped (as the layer does it); closing it puts back what was
    // there before (a layer opened from the menu takes the state over: the menu was already closed)
    window.addEventListener('pb-menu-open', function () { if (lenisMenuWas === null) lenisMenuWas = lenisHold(true); });
    window.addEventListener('pb-menu-close', function () {
      var was = lenisMenuWas; lenisMenuWas = null;
      if (layer) { if (was === false && lenisLayerWas === true) lenisLayerWas = false; return; }
      lenisHold(false, was);
    });
    function stripBookHash() {
      try { history.replaceState(history.state && history.state.rsBook ? null : history.state, '', location.href.split('#')[0]); } catch (e) {}
    }
    // a "#book" left in the URL (reload, restored tab) never opens the layer
    if (location.hash === '#book') stripBookHash();
    function onKey(e) {
      if (!layer || !(e.key === 'Escape' || e.key === 'Esc')) return;
      var t = e.target;
      if (t && t.tagName === 'SELECT') return;
      if (t && t.tagName === 'INPUT' && /^(date|time|datetime-local|month|week|color)$/.test(t.type)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      closeBook(false);
    }
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Spacebar') return;
      var b = e.target && e.target.closest && e.target.closest('a[data-rs-book]');
      if (!b || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (!e.repeat && !layer) openBook(b, false, bookT(b));
    }, true);
    window.addEventListener('message', function (e) {
      if (!layer || e.origin !== location.origin || !e.data || (e.data.type !== 'pb-book-close' && e.data.type !== 'pb-book-ready')) return;
      var f = (layerFrame && layer.contains(layerFrame)) ? layerFrame : layer.querySelector('iframe.rs-book__frame');
      var w = null;
      try { w = f && f.contentWindow; } catch (x) {}
      var ok = false;
      if (w) ok = e.source === w;
      else { try { ok = !!e.source && e.source.parent === window; } catch (x) { ok = false; } }
      if (!ok) return;
      if (e.data.type === 'pb-book-ready') bookIsReady(); else closeBook(false);
    });
    // direct same-origin path from the frame, no postMessage involved (closeBook ignores repeats while closing)
    window.addEventListener('pb-book-close', function () { if (layer) closeBook(false); });
    window.addEventListener('pb-book-ready', function () { if (layer) bookIsReady(); });
    // The app's router never sees our "#book" entry (pushState bypasses it); if it saw Forward to it, the next
    // Back would be a hash removal for it and the app scrolls to the top. So these two steps stay ours.
    window.addEventListener('popstate', function (e) {
      if (layer && !closing && !(e.state && e.state.rsBook)) { pushed = false; e.stopImmediatePropagation(); closeBook(true); }
      else if (e.state && e.state.rsBook && (!layer || closing) && document.querySelector('a[data-rs-book]')) {
        // Forward after a close: mirror Back by reopening the layer on its own entry
        e.stopImmediatePropagation();
        var fb = document.querySelector('a[data-rs-book]');
        openBook(visibleBtn(fb), true, bookT(fb));
      }
    }, true);

    document.addEventListener('click', function (ev) {
      var t = ev.target;
      var cta = t && t.closest && t.closest('.home-hero__cta button');
      if (cta) { entered = true; return; }
      var b = t && t.closest && t.closest('a[data-rs-book]');
      if (b) {
        if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) {
          // let the browser open the page in a new tab, but keep the app's router out of it
          ev.stopImmediatePropagation();
          return;
        }
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (!openBook(b, false, bookT(b))) location.assign(b.href);
        return;
      }
      var a = t && t.closest && t.closest('a.language-switch__link');
      if (!a || ev.defaultPrevented) return;
      if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      if (a.target && a.target !== '_self') return;
      if (!a.href || a.origin !== location.origin) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (switching) return;
      if (isIT(a.pathname) === isIT()) return;
      // Client-side switch verified wrong on the home (2026-11-26, all three browsers): the top card keeps the
      // previous language's title and pill. Not yet verified on the other page types, so every page reloads.
      if (clientOK()) switchLang(a); else reloadTo(slashed(a), ratios());
    }, true);
    // middle-click (auxclick) on the booking card: browser default (new tab), never the router
    document.addEventListener('auxclick', function (ev) {
      var b = ev.target && ev.target.closest && ev.target.closest('a[data-rs-book]');
      if (b) ev.stopImmediatePropagation();
    }, true);
  } catch (e) {}
})();

// Top home card, "Book now" pill (2026-11-26): (1) a twin of the diagonal arrow inside the same svg for the hover
// swap (CSS .rs-arrows / path.rs-arr); (2) one soft pulse each time the playing clip reaches its closing logo frame
// (active video's currentTime passes 7.2 s): [data-rs-pulse] on the pill for 0.9 s. Once per loop; never while the
// pointer is over the pill, the appointment overlay is open, the card is off screen, the tab is hidden, or under
// prefers-reduced-motion. A 100 ms timer runs only while a card is on the page.
(function () {
  try {
    var AT = 7.2, MS = 900, SEL = '.home-cards .home-documentaries .home-documentaries__bottom a.btn';
    var mqR = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    var timer = 0, lastV = null, lastT = 0, pill = null, offT = 0;
    function arrows(a) {
      try {
        var svg = a.querySelector('svg.btn__svg');
        if (!svg || svg.querySelector('path.rs-arr')) return;
        var p = svg.querySelector('path');
        if (!p) return;
        var c = p.cloneNode(true);
        c.setAttribute('class', 'rs-arr');
        c.setAttribute('aria-hidden', 'true');
        svg.appendChild(c);
        svg.classList.add('rs-arrows');
      } catch (e) {}
    }
    function onScreen(el) {
      var r = el.getBoundingClientRect();
      return r.width > 0 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
    }
    function pulse(a) {
      try {
        var w = a.offsetWidth, h = a.offsetHeight;
        var g = innerWidth <= 420 ? 16 : 28;
        if (w && h) { a.style.setProperty('--rs-sx', (w / (w + g)).toFixed(4)); a.style.setProperty('--rs-sy', (h / (h + g)).toFixed(4)); }
        a.removeAttribute('data-rs-pulse');
        void a.offsetWidth;
        a.setAttribute('data-rs-pulse', '');
        window.__rsPulses = (window.__rsPulses || 0) + 1;
        clearTimeout(offT);
        offT = setTimeout(function () { try { a.removeAttribute('data-rs-pulse'); } catch (e) {} }, MS + 50);
      } catch (e) {}
    }
    function tick() {
      try {
        var a = document.querySelector(SEL);
        if (!a) { clearInterval(timer); timer = 0; lastV = null; pill = null; return; }
        if (a !== pill) { pill = a; arrows(a); }
        var v = document.querySelector('.home-documentaries figure.home-documentaries__fig--active video');
        if (!v) { lastV = null; return; }
        var t = v.currentTime || 0;
        if (v !== lastV) { lastV = v; lastT = t; return; }
        var crossed = lastT < AT && t >= AT;
        lastT = t;
        if (!crossed) return;
        if (document.hidden || (mqR && mqR.matches) || document.querySelector('.rs-book')) return;
        if (window.PBMenu && window.PBMenu.isOpen()) return;
        if (a.matches(':hover') || !onScreen(a)) return;
        pulse(a);
      } catch (e) {}
    }
    function scan() {
      try {
        var a = document.querySelector(SEL);
        if (!a) return;
        arrows(a);
        if (!timer) timer = setInterval(tick, 100);
      } catch (e) {}
    }
    var n = 0;
    (function start() {
      try {
        var root = document.getElementById('__nuxt');
        var app = root && root.__vue_app__;
        var nuxt = app && (app.$nuxt || (app.config && app.config.globalProperties && app.config.globalProperties.$nuxt));
        if (!root || !app || (nuxt && nuxt.isHydrating)) { if (++n < 600) setTimeout(start, 50); return; }
        scan();
        var raf = 0;
        new MutationObserver(function (list) {
          if (raf || !/^\/(fr\/?)?$/.test(location.pathname)) return;
          for (var i = 0; i < list.length; i++) if (list[i].addedNodes && list[i].addedNodes.length) { raf = requestAnimationFrame(function () { raf = 0; scan(); }); return; }
        }).observe(root, { childList: true, subtree: true });
      } catch (e) {}
    })();
  } catch (e) {}
})();

// Home after Enter (2026-11-26, fix round): (1) the app's old chapters menu - nav.nav (its rail with a round home link,
// "Close chapters navigation" and the studio link; six chapter links with their "Read" buttons) and the "Chapters"
// toggle (.nav-toggle, which the app shows only on chapter pages) - is never seen on the home but was reachable by Tab
// and by screen readers, as was the header's round home link (opacity 0 on the home); Firefox also stopped on the top
// card's two background clips (now tabindex -1, aria-hidden). Each of the others is made inert while it is
// not shown (the inert attribute: out of the tab order and the accessibility tree, nothing painted changes); the
// app's own state lifts it (an open chapters list, a visible toggle, a home link with opacity). The toggle opens our
// menu on the home (first block above), so it is named for that. (2) The only h1 belongs to the splash and goes with
// it: once no other h1 is left on the home, a visually hidden one names the studio (the same in both languages).
// Service pages (2026-11-27, window.PBRoute): nav.nav stays usable (it also holds the visible rail), but its chapter list
// (.nav__wrapper) and the rail's "close" button are inert while that list is closed (it never opens: the toggle opens our
// menu, so the toggle gets the same name as on the home); <body data-pb-current> follows every in-app step. On every
// app page the rail's studio logo link opens the home of the page's language in the same tab, under our own name.
(function () {
  try {
    var H1 = 'Progetto Benessere, Estetica Dermatologica, Milano';
    var TOGGLE = { it: 'Apri il menu', en: 'Open the menu' };
    var LOGO = 'Progetto Benessere, home';
    var SR = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap';
    function isHome() { return /^\/(fr\/?)?$/.test(location.pathname); }
    function itNow() { return /^\/fr(\/|$)/.test(location.pathname); }
    function inert(el, on) {
      if (!el) return;
      if (on) { if (!el.hasAttribute('inert')) { el.setAttribute('inert', ''); el.setAttribute('data-rs-inert', ''); } }
      else if (el.hasAttribute('data-rs-inert')) { el.removeAttribute('inert'); el.removeAttribute('data-rs-inert'); }
    }
    function unseen(el) {
      var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return !r.width || !r.height || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05;
    }
    var h1 = null;
    function apply() {
      var home = isHome(), rt = document.getElementById('__nuxt');
      if (!rt) return;
      var svc = '';
      try { svc = window.PBRoute ? window.PBRoute.setCurrent() : ''; } catch (e) {}
      var nav = rt.querySelector('nav.nav');
      inert(nav, home && !(nav && nav.querySelector('.nav__wrapper--open')));
      var wrap = nav && nav.querySelector('.nav__wrapper');
      var listOpen = !!(wrap && wrap.classList.contains('nav__wrapper--open'));
      inert(wrap, !!svc && !listOpen);
      inert(nav && nav.querySelector('.nav-aside__toggle'), !!svc && !listOpen);
      var ext = nav && nav.querySelector('a.nav-aside__external');
      if (ext) {
        var hh = itNow() ? '/fr/' : '/';
        if (ext.hasAttribute('target')) ext.removeAttribute('target');
        if (ext.getAttribute('href') !== hh) ext.setAttribute('href', hh);
        if (ext.getAttribute('aria-label') !== LOGO) ext.setAttribute('aria-label', LOGO);
      }
      var tg = rt.querySelector('.nav-toggle');
      inert(tg, home && !(tg && tg.classList.contains('nav-toggle--visible')));
      var b = tg && tg.querySelector('button');
      if (b) {
        if (home || svc) {
          var name = TOGGLE[itNow() ? 'it' : 'en'];
          if (!b.hasAttribute('data-rs-label')) b.setAttribute('data-rs-label', b.getAttribute('aria-label') || '');
          if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name);
          if (b.getAttribute('aria-haspopup') !== 'dialog') b.setAttribute('aria-haspopup', 'dialog');
        } else if (b.hasAttribute('data-rs-label')) {
          b.setAttribute('aria-label', b.getAttribute('data-rs-label'));
          b.removeAttribute('data-rs-label'); b.removeAttribute('aria-haspopup');
        }
      }
      var hl = rt.querySelector('header .header-home-link');
      if (hl) inert(hl, home && unseen(hl));
      // the top card's clips are its moving background (under the card's own link): no tab stop (Firefox made two)
      if (home) {
        var vs = rt.querySelectorAll('.home-documentaries video');
        for (var v = 0; v < vs.length; v++) {
          if (vs[v].getAttribute('tabindex') !== '-1') vs[v].setAttribute('tabindex', '-1');
          if (vs[v].getAttribute('aria-hidden') !== 'true') vs[v].setAttribute('aria-hidden', 'true');
        }
      }
      // the visually hidden h1
      var others = 0, hs = document.querySelectorAll('h1');
      for (var i = 0; i < hs.length; i++) if (hs[i] !== h1) others++;
      var main = rt.querySelector('main');
      if (home && !others && main) {
        if (!h1) {
          h1 = document.createElement('h1');
          h1.setAttribute('data-rs-h1', '');
          h1.setAttribute('lang', 'it');
          h1.style.cssText = SR;
          h1.textContent = H1;
        }
        if (h1.parentNode !== main) main.insertBefore(h1, main.firstChild);
      } else if (h1 && h1.parentNode) h1.parentNode.removeChild(h1);
    }
    var raf = 0;
    function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; try { apply(); } catch (e) {} }); }
    var n = 0;
    (function start() {
      try {
        var rt = document.getElementById('__nuxt');
        var app = rt && rt.__vue_app__;
        var nuxt = app && (app.$nuxt || (app.config && app.config.globalProperties && app.config.globalProperties.$nuxt));
        if (!rt || !app || (nuxt && nuxt.isHydrating)) { if (++n < 600) setTimeout(start, 50); return; }
        apply();
        new MutationObserver(later).observe(rt, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
        window.addEventListener('popstate', later);
        window.addEventListener('pageshow', later);
      } catch (e) {}
    })();
  } catch (e) {}
})();
