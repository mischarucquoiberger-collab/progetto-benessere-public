/* Progetto Benessere, About page ("Lo studio" / "The studio"). Markup: build/site-gen/page_about.py; styles: pb-about.css.
   - hero: the studio photo is pinned for a short scroll (CSS) and closes into a rounded card while the title lifts
     away (progress written here); html.pba-nopin when the hero text does not fit the window
   - since 2006: the ghost numeral drifts sideways; rooms: the two photos drift in opposite directions
   - method: the four cards pin and stack (pure CSS); this script only adds depth (--c) and turns the stack into a
     plain list when a card would not fit the window (.is-flat)
   - services: the two moving lines pause while off screen
   One rAF-throttled passive scroll handler writes CSS variables; the page is complete and at rest without it.
   Works beside pb-page.js (arrival, reveals, header, bar, Next transition), never instead of it. */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement, body = d.body;
  if (!body || !body.classList.contains('pb-page--about')) return;
  function qs(s, r) { return (r || d).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  var raf = w.requestAnimationFrame ? function (f) { return w.requestAnimationFrame(f); } : function (f) { return setTimeout(f, 16); };
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return html.classList.contains('pb-rm') || !!(mq && mq.matches); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function put(el, name, v) {
    var s = v.toFixed(4);
    if (!el.__pba) el.__pba = {};
    if (el.__pba[name] === s) return;
    el.__pba[name] = s;
    el.style.setProperty(name, s);
  }
  function drop(el, name) { if (el && el.__pba && name in el.__pba) { delete el.__pba[name]; el.style.removeProperty(name); } }

  var hero = qs('[data-pba-hero]');
  var stage = hero && qs('[data-pba-stage]', hero);
  var run = hero && qs('.pba-hero__run', hero);
  var story = qs('[data-pba-story]');
  var rooms = qs('[data-pba-rooms]');
  var cardsWrap = qs('[data-pba-cards]');
  var cards = cardsWrap ? qsa('.pba-card', cardsWrap) : [];
  var marquee = qs('[data-pba-marquee]');

  var motion = false, pin = false, stacked = false, cardStep = 0, runLen = 1, ticking = false;

  function layout() {
    motion = !reduced();
    var vh = w.innerHeight;
    // hero pin: CSS pins the stage (script + motion + a window at least 521 px tall); never hold words behind it
    if (hero && stage && run) {
      html.classList.remove('pba-nopin');
      var sticky = getComputedStyle(stage).position === 'sticky';
      if (sticky && stage.offsetHeight > vh + 2) { html.classList.add('pba-nopin'); sticky = false; }
      pin = sticky && motion;
      if (!pin) { drop(hero, '--pba-h'); drop(hero, '--pba-t'); }
      runLen = Math.max(1, run.offsetHeight);
    }
    // method cards: CSS pins them; keep the stack only if every card fits under its sticky top
    if (cardsWrap && cards.length > 1) {
      cardsWrap.classList.remove('is-flat');
      stacked = getComputedStyle(cards[0]).position === 'sticky';
      if (stacked) {
        var tops = cards.map(function (c) { return parseFloat(getComputedStyle(c).top) || 0; });
        cardStep = tops[1] - tops[0];
        for (var i = 0; i < cards.length - 1; i++) {
          var tab = qs('.pba-card__tab', cards[i]);
          if (tops[i] + cards[i].offsetHeight > vh - 8 || (tab && tab.offsetHeight > cardStep + 1)) { stacked = false; break; }
        }
        if (!stacked) cardsWrap.classList.add('is-flat');
      }
      if (!stacked || !motion) cards.forEach(function (c) { drop(c, '--c'); });
    }
    if (!motion) { drop(story, '--pba-s'); drop(rooms, '--pba-r'); }
    frame();
  }

  function centred(el, vh) {
    // -1 (element below the window) .. 0 (centred) .. 1 (above); null when out of view
    var r = el.getBoundingClientRect();
    if (r.bottom < -40 || r.top > vh + 40) return null;
    return clamp((vh / 2 - (r.top + r.height / 2)) / (vh / 2 + r.height / 2), -1, 1);
  }

  function frame() {
    ticking = false;
    if (!motion) return;
    var vh = w.innerHeight, v;
    if (pin) {
      var p = clamp(-hero.getBoundingClientRect().top / runLen, 0, 1);
      put(hero, '--pba-h', smooth(p));
      // title: held for the first 15% of the run, then fades out by 75% (before the photo has closed into its card)
      put(hero, '--pba-t', smooth(clamp((p - 0.15) / 0.6, 0, 1)));
    }
    if (story && (v = centred(story, vh)) !== null) put(story, '--pba-s', v);
    if (rooms && (v = centred(rooms, vh)) !== null) put(rooms, '--pba-r', v);
    if (stacked) {
      var rs = cards.map(function (c) { return c.getBoundingClientRect(); });
      for (var i = 0; i < rs.length - 1; i++) {
        var a = rs[i], b = rs[i + 1];
        put(cards[i], '--c', clamp((a.bottom - b.top) / Math.max(1, a.height - cardStep), 0, 1));
      }
    }
  }
  function request() { if (!ticking) { ticking = true; raf(frame); } }

  // the two moving lines pause while off screen (and on hover, in CSS)
  if (marquee && 'IntersectionObserver' in w) {
    var mio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { marquee.classList.toggle('is-off', !en.isIntersecting); });
    }, { rootMargin: '60px 0px' });
    mio.observe(marquee);
  }

  w.addEventListener('scroll', request, { passive: true });
  var rt = 0;
  w.addEventListener('resize', function () { request(); clearTimeout(rt); rt = setTimeout(layout, 140); });
  if (mq) {
    if (mq.addEventListener) mq.addEventListener('change', layout);
    else if (mq.addListener) mq.addListener(layout);
  }
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(layout);
  w.addEventListener('load', layout);
  // printing: lazy photos that were never scrolled to are fetched now
  w.addEventListener('beforeprint', function () { qsa('img[loading="lazy"]').forEach(function (i) { i.loading = 'eager'; }); });
  // back / forward cache: measure again, nothing stays half-way
  w.addEventListener('pageshow', function (e) { if (e.persisted) layout(); });
  layout();
})();
