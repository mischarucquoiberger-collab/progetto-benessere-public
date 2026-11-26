/* Progetto Benessere standalone pages: entrance, arrival from the menu, reveals, header, accordion,
   reading line, photo drift, phone booking bar, next-page transition, language switch keeping the position.
   Plain script, no library. Works without pb-menu.js. Content is visible unless html.pb-js is set.

   The hand-off between pages (this file's Next block and pb-menu.js leave; settleArrival below arrives).
   Both halves meet on ONE frame: the whole screen in the destination's accent colour, the destination's photo where
   its card starts:
     a treatment     the hero card contained in the screen and centred: 3:4, or 4:5 with the photo from the top
                     where the hero is 4:5 (phones in portrait: max-width 767.98px portrait, or max-width 559.98px);
     about, contact  the photo covers the screen (contact a little above the centre).
   The leaving half stores, just before it navigates, sessionStorage "pb-arrive" = destination id, "pb-arrive-t" =
   Date.now() and "pb-arrive-img" = the photo it showed. The inline head script reads them once and removes them on
   every page load, whatever their value; html.pb-arriving tells this script the page is an arrival, and
   .pb-arriving .pb-body::after (pb.css) shows that photo in the hand-off frame until the hero card takes over. */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement, body = d.body;
  if (!body || !body.classList.contains('pb-body')) return;
  // pb.css must be applied before anything is measured: Safari can run this deferred script before the sheet has
  // loaded on a slow connection (the arrival then measured an unstyled page)
  function cssReady() { try { return getComputedStyle(html).getPropertyValue('--pb-css').trim() === '1'; } catch (e) { return true; } }
  if (cssReady()) main();
  else { var t0 = Date.now(); (function wait() { if (cssReady() || Date.now() - t0 > 4000) main(); else setTimeout(wait, 25); })(); }
  function main() {
  var RM = html.classList.contains('pb-rm');
  var current = body.getAttribute('data-pb-current') || '';
  var EASE = 'cubic-bezier(.22,1,.36,1)';
  var PHONE_HERO = '(max-width: 767.98px) and (orientation: portrait), (max-width: 559.98px)';
  var HERO_SIZES = '(min-width: 768px) min(58.5vh, 44vw), (orientation: landscape) and (min-width: 560px) min(58.5vh, 44vw), calc(100vw - 32px)';
  var ss = {
    get: function (k) { try { return w.sessionStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { w.sessionStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { w.sessionStorage.removeItem(k); } catch (e) {} }
  };
  function qs(s, r) { return (r || d).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  var raf = w.requestAnimationFrame || function (f) { return setTimeout(f, 16); };

  /* ---------- language switch: keep the reading position ---------- */
  qsa('[data-pb-lang]').forEach(function (a) {
    a.addEventListener('click', function () {
      var max = Math.max(1, d.documentElement.scrollHeight - w.innerHeight);
      ss.set('pb-scroll', JSON.stringify({ path: a.getAttribute('href').split('?')[0], r: Math.min(1, w.scrollY / max) }));
    });
  });
  // The new page applies the stored position once, then again while fonts and photos settle the height (350 ms,
  // fonts.ready, load), but never after the reader has scrolled, wheeled, tapped, clicked or pressed a key, and not at
  // all when the reader was already moving before this script ran. history.scrollRestoration is left to the browser,
  // so Back, Forward and reload keep their own positions.
  function restore() {
    var raw = ss.get('pb-scroll');
    if (!raw) return;
    var v; try { v = JSON.parse(raw); } catch (e) { ss.del('pb-scroll'); return; }
    if (!v || v.path !== location.pathname) return;
    ss.del('pb-scroll');
    if (!(v.r > 0.002)) return;
    if (w.scrollY > 2) return; // the reader scrolled before this script arrived (a slow connection): stay there
    var live = true, at = -1, INPUT = ['wheel', 'touchstart', 'pointerdown', 'mousedown', 'keydown'];
    function stop() {
      if (!live) return;
      live = false;
      INPUT.forEach(function (t) { w.removeEventListener(t, stop, true); });
      w.removeEventListener('scroll', moved);
    }
    // a scroll the page did not make (a scrollbar drag, find in page, a reader's gesture the input events missed)
    function moved() { if (at >= 0 && Math.abs(w.scrollY - at) > 40) stop(); }
    INPUT.forEach(function (t) { w.addEventListener(t, stop, { capture: true, passive: true }); });
    w.addEventListener('scroll', moved, { passive: true });
    html.classList.add('pb-restoring');
    function go() {
      if (!live) return;
      var max = Math.max(0, d.documentElement.scrollHeight - w.innerHeight);
      w.scrollTo(0, Math.round(v.r * max));
      at = w.scrollY;
      // everything the reader lands on is revealed immediately
      qsa('[data-r]').forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < w.innerHeight) el.classList.add('is-in'); });
    }
    go();
    if (d.fonts && d.fonts.ready) d.fonts.ready.then(go);
    if (d.readyState === 'complete') setTimeout(stop, 400);
    else w.addEventListener('load', function () { go(); setTimeout(stop, 400); });
    setTimeout(go, 350);
  }

  /* ---------- header: hides on scroll down, returns on scroll up, never covers the keyboard focus ---------- */
  var header = qs('[data-pb-header]');
  var mainEl = qs('main');
  var lastY = w.scrollY, ticking = false;
  // Keyboard focus only (Tab, a screen reader, a script after a key): never a pointer click or tap, never <main> (the
  // skip link's target, also focused by a click on plain content), never a control in a fixed layer (skip link, menu,
  // phone bar). focusEl is that element while it has the focus; focusHid says the header moved away for it and comes
  // back by itself once that element no longer needs the room (focus moves on or leaves, a pointer is used, a scroll
  // takes it out from under the header).
  var focusEl = null, focusHid = false, lastPointer = 0;
  function byPointer(el) {
    if (Date.now() - lastPointer < 1000) return true;
    try { return !el.matches(':focus-visible'); } catch (e) { return false; }
  }
  function inFixedLayer(el) {
    for (var n = el; n && n.nodeType === 1 && n !== body; n = n.parentNode) {
      if (getComputedStyle(n).position === 'fixed') return true;
    }
    return false;
  }
  function headerRoom() { return header.offsetHeight + 12; } // the header's resting height, whatever its transform
  function underHeader(el) {
    if (!el || !el.isConnected || d.activeElement !== el) return false;
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < headerRoom();
  }
  function showHeader() { focusHid = false; if (header) header.classList.remove('is-hidden'); }
  function syncFocus() {
    if (!header) return;
    if (focusEl && underHeader(focusEl)) { header.classList.add('is-hidden'); focusHid = true; }
    else if (focusHid) showHeader();
  }
  function onScrollHeader() {
    if (!header) return;
    var y = w.scrollY, dy = y - lastY;
    if (y < 40) showHeader();
    else if (dy > 6) { header.classList.add('is-hidden'); focusHid = false; }
    else if (dy < -6) { if (focusEl && underHeader(focusEl)) { header.classList.add('is-hidden'); focusHid = true; } else showHeader(); }
    else if (focusHid) syncFocus();
    header.classList.toggle('is-over', y > 8);
    lastY = y;
  }
  // the phone booking bar never covers the keyboard focus either: the page scrolls the control clear of it
  function clearOfBar(el) {
    if (!bar || !bar.classList.contains('is-on') || !el.isConnected || d.activeElement !== el || bar.contains(el)) return;
    var r = el.getBoundingClientRect(), top = w.innerHeight - bar.offsetHeight; // the bar's resting top edge
    if (r.bottom > top - 8 && r.top < w.innerHeight) w.scrollBy(0, Math.max(0, Math.min(r.top - 24, r.bottom - top + 16)));
  }
  ['pointerdown', 'mousedown', 'touchstart'].forEach(function (t) {
    d.addEventListener(t, function () { lastPointer = Date.now(); focusEl = null; if (focusHid) showHeader(); }, { capture: true, passive: true });
  });
  d.addEventListener('focusin', function (e) {
    if (!header) return;
    var el = e.target;
    if (header.contains(el)) { focusEl = null; showHeader(); return; }
    focusEl = el && el.nodeType === 1 && el !== mainEl && el !== body && el !== html && !byPointer(el) && !inFixedLayer(el) ? el : null;
    syncFocus();
    if (focusEl) {
      clearOfBar(focusEl);
      // the browser may scroll the control into view after this event: check again on the next frame
      var el2 = focusEl;
      raf(function () { if (focusEl !== el2) return; frame(); syncFocus(); clearOfBar(el2); });
    }
  });
  d.addEventListener('focusout', function (e) {
    if (e.relatedTarget) return;
    setTimeout(function () {
      var a = d.activeElement;
      if (!a || a === body || a === mainEl) { focusEl = null; if (focusHid) showHeader(); }
    }, 0);
  });

  /* ---------- header fit: with very large text the three groups may not fit on one row ---------- */
  function fitHeader() {
    if (!header) return;
    header.classList.remove('is-tight', 'is-stacked');
    var m = qs('.pb-header__menu', header), br = qs('.pb-brand', header), en = qs('.pb-header__end', header);
    if (!m || !br || !en) return;
    function clash() {
      var a = m.getBoundingClientRect(), b = br.getBoundingClientRect(), c = en.getBoundingClientRect();
      if (Math.abs(a.top - b.top) > a.height) return false; // already on two rows (phones)
      return a.right > b.left - 8 || c.left < b.right - 8 + 16 || c.right > w.innerWidth;
    }
    if (clash()) { header.classList.add('is-tight'); if (clash()) header.classList.add('is-stacked'); }
  }
  fitHeader();
  w.addEventListener('resize', fitHeader);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitHeader);

  /* ---------- reading line + photo drift + phone bar ---------- */
  var progress = qsa('[data-pb-progress]');
  var hero = qs('[data-pb-hero]');
  var heroImg = qs('[data-pb-hero-media] img');
  var heroBook = qs('[data-pb-hero-book]');
  var closing = qs('[data-pb-closing]');
  var bar = qs('[data-pb-bar]');
  var barPill = bar && qs('a', bar);
  var drift = !RM && hero && heroImg; // the treatment hero (pages with their own hero keep their photo's motion)
  function driftAt(k) { return 'translate3d(0,' + (k * 6).toFixed(2) + '%,0) scale(1.06)'; }
  function frame() {
    ticking = false;
    var vh = w.innerHeight, y = w.scrollY;
    var max = Math.max(1, d.documentElement.scrollHeight - vh);
    var p = Math.min(1, Math.max(0, y / max));
    for (var i = 0; i < progress.length; i++) progress[i].style.setProperty('--p', p.toFixed(4));
    if (drift && hero && !heroImg.closest('.is-flying')) {
      var hr = hero.getBoundingClientRect();
      if (hr.bottom > 0 && hr.top < vh) {
        var k = Math.min(1, Math.max(0, -hr.top / Math.max(1, hr.height)));
        heroImg.style.transform = driftAt(k);
      }
    }
    if (bar && heroBook && closing) {
      var hb = heroBook.getBoundingClientRect();
      var on = (hb.bottom < 0 || (hb.height > 0 && hb.top > vh)) && closing.getBoundingClientRect().top > vh; /* an empty marker (About) only counts once it is scrolled past */
      if (on !== bar.classList.contains('is-on')) {
        bar.classList.toggle('is-on', on);
        bar.setAttribute('aria-hidden', on ? 'false' : 'true');
        if (barPill) barPill.setAttribute('tabindex', on ? '0' : '-1');
      }
    }
    onScrollHeader();
  }
  function request() { if (!ticking) { ticking = true; raf(frame); } }
  w.addEventListener('scroll', request, { passive: true });
  w.addEventListener('resize', request);

  /* ---------- section reveals (once) ---------- */
  var revealEls = qsa('[data-r]');
  var path = qs('[data-pb-path]');
  if (RM || !('IntersectionObserver' in w)) {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
    if (path) path.classList.add('is-drawn');
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
    revealEls.forEach(function (el) { io.observe(el); });
    qsa('.pb-step').forEach(function (el) { io.observe(el); });
    if (path) {
      var pio = new IntersectionObserver(function (entries) {
        if (entries[0].isIntersecting) { path.classList.add('is-drawn'); pio.disconnect(); }
      }, { rootMargin: '0px 0px -20% 0px' });
      pio.observe(path);
    }
    // a fast scroll can carry a block through the window between two frames, so the observer never fires:
    // anything whose bottom edge is already above the window counts as revealed
    var sweepAt = 0, sweepT = 0;
    var pending = revealEls.concat(qsa('.pb-step'));
    function sweep() {
      sweepAt = Date.now(); sweepT = 0;
      pending = pending.filter(function (el) {
        if (el.classList.contains('is-in')) return false;
        if (el.getBoundingClientRect().bottom < 0) { el.classList.add('is-in'); io.unobserve(el); return false; }
        return true;
      });
      if (path && !path.classList.contains('is-drawn')) {
        var sec = path.closest('section') || path;
        if (sec.getBoundingClientRect().bottom < 0) { path.classList.add('is-drawn'); if (pio) pio.disconnect(); }
      }
      if (!pending.length && (!path || path.classList.contains('is-drawn'))) {
        w.removeEventListener('scroll', onSweep); w.removeEventListener('scrollend', sweep);
      }
    }
    function onSweep() {
      if (sweepT) return;
      var wait = 150 - (Date.now() - sweepAt);
      if (wait <= 0) sweep(); else sweepT = setTimeout(sweep, wait);
    }
    w.addEventListener('scroll', onSweep, { passive: true });
    w.addEventListener('scrollend', sweep);
  }
  if (RM) qsa('.pb-step').forEach(function (el) { el.classList.add('is-in'); });

  /* ---------- accordion: open without script; closed and animated with it ---------- */
  qsa('[data-pb-acc]').forEach(function (acc) {
    qsa('.pb-acc__btn', acc).forEach(function (btn) {
      var panel = d.getElementById(btn.getAttribute('aria-controls'));
      if (!panel) return;
      btn.setAttribute('aria-expanded', 'false');
      panel.classList.add('is-closed');
      btn.addEventListener('click', function () {
        var open = btn.getAttribute('aria-expanded') === 'true';
        btn.setAttribute('aria-expanded', open ? 'false' : 'true');
        panel.classList.toggle('is-closed', open);
      });
      btn.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { btn.click(); }
      });
    });
    acc.classList.add('is-ready');
  });
  w.addEventListener('beforeprint', function () {
    qsa('.pb-acc__panel').forEach(function (p) { p.classList.remove('is-closed'); }); qsa('.pb-acc__btn').forEach(function (b) { b.setAttribute('aria-expanded', 'true'); });
    qsa('img[loading="lazy"]').forEach(function (i) { i.loading = 'eager'; }); // photos not yet scrolled to
  });

  /* ---------- hand-off geometry (the same rules in pb-menu.js) ---------- */
  // a photo of ratio (w/h) fitted into box (cover or contain) and placed at object-position px, py (0..1)
  function fitRect(box, ratio, cover, px, py) {
    var pw, ph;
    if ((box.w / box.h > ratio) === !!cover) { pw = box.w; ph = box.w / ratio; } else { ph = box.h; pw = box.h * ratio; }
    return { x: box.x + (box.w - pw) * px, y: box.y + (box.h - ph) * py, w: pw, h: ph };
  }
  function handoff(id, ratio, W, H) {
    var scr = { x: 0, y: 0, w: W, h: H };
    if (id === 'about' || id === 'contact') return { photo: fitRect(scr, ratio, true, 0.5, id === 'contact' ? 0.45 : 0.5), win: scr };
    var phone = !!(w.matchMedia && w.matchMedia(PHONE_HERO).matches);
    var win = fitRect(scr, phone ? 0.8 : 0.75, false, 0.5, 0.5);
    return { photo: fitRect(win, ratio, true, 0.5, phone ? 0 : 0.5), win: win };
  }
  // object-position of a replaced element as fractions of the free space
  function objPos(img, box, photo) {
    var v = (getComputedStyle(img).objectPosition || '50% 50%').split(/\s+/), out = [0.5, 0.5];
    var free = [box.w - photo.w, box.h - photo.h], kw = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
    for (var i = 0; i < 2; i++) {
      var s = v[i] || '50%';
      if (s in kw) out[i] = kw[s];
      else if (/%$/.test(s)) out[i] = parseFloat(s) / 100;
      else if (/px$/.test(s)) out[i] = free[i] ? parseFloat(s) / free[i] : 0.5;
    }
    return out;
  }
  function ratioOf(img) { return img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 0.75; }
  function insetOf(r, W, H, round) {
    return 'inset(' + r.y + 'px ' + (W - r.x - r.w) + 'px ' + (H - r.y - r.h) + 'px ' + r.x + 'px' + (round != null ? ' round ' + round + 'px' : '') + ')';
  }

  /* ---------- next item: its photo grows to cover the screen, then we go ---------- */
  function markArrival(id, src) {
    ss.set('pb-arrive', id);
    ss.set('pb-arrive-t', String(Date.now()));
    if (src) ss.set('pb-arrive-img', src); else ss.del('pb-arrive-img');
  }
  function samePath(src) { try { var u = new URL(src, location.href); return u.origin === location.origin ? u.pathname : ''; } catch (e) { return ''; } }
  qsa('[data-pb-next]').forEach(function (a) {
    var id = a.getAttribute('data-pb-next');
    var media = qs('[data-pb-next-media]', a);
    var img = media && qs('img', media);
    var source = media && qs('source', media);
    var heroLike = id !== 'about' && id !== 'contact';
    // the destination's hero picks its file from the same srcset with the hero's sizes: fetch that file on intent,
    // so the leaving photo and the arriving card are the same picture, already in the cache
    var hi = null;
    function warm() {
      if (hi || RM || !heroLike || !source) return;
      hi = new Image();
      hi.decoding = 'async';
      hi.sizes = HERO_SIZES;
      hi.srcset = source.getAttribute('srcset') || '';
      if (!hi.srcset) hi = null;
    }
    ['pointerenter', 'pointerdown', 'touchstart', 'focus'].forEach(function (t) { a.addEventListener(t, warm, { passive: true }); });
    a.addEventListener('click', function (e) {
      if (a.__pbGo) { a.__pbGo = false; return; } // our own click at the end of the transition: the browser follows the link
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var href = a.getAttribute('href');
      var low = img && img.complete && img.naturalWidth ? samePath(img.currentSrc || img.src) : '';
      if (RM || !low) { markArrival(id, ''); return; } // plain navigation
      e.preventDefault();
      var gone = false, shown = low;
      // leave through the link itself, not location.href: Firefox restores a page left by a script navigation from
      // its back-forward cache with a stale scroll state, and the next change of overflow on html (the menu's scroll
      // lock) then throws the page to the top. A click on the link is an ordinary link navigation.
      function go() {
        if (gone) return; gone = true; markArrival(id, shown);
        a.__pbGo = true;
        try { a.click(); } catch (x) { a.__pbGo = false; location.href = href; }
      }
      var timer = setTimeout(go, 700);
      try {
        warm();
        var W = w.innerWidth, H = w.innerHeight;
        var box = media.getBoundingClientRect();
        var clip = { x: Math.max(0, box.left), y: Math.max(0, box.top) };
        clip.w = Math.max(0, Math.min(W, box.right) - clip.x); clip.h = Math.max(0, Math.min(H, box.bottom) - clip.y);
        var ratio = ratioOf(img);
        var ib = img.getBoundingClientRect(), ibox = { x: ib.left, y: ib.top, w: ib.width, h: ib.height };
        var p0 = fitRect(ibox, ratio, true, 0.5, 0.5), pos = objPos(img, ibox, p0);
        var start = fitRect(ibox, ratio, true, pos[0], pos[1]);
        var end = handoff(id, ratio, W, H);
        var cover = d.createElement('div');
        cover.className = 'pb-cover';
        cover.setAttribute('aria-hidden', 'true');
        cover.style.background = getComputedStyle(media).backgroundColor;
        var ph = d.createElement('div');
        ph.className = 'pb-cover__photo';
        ph.style.width = end.photo.w + 'px'; ph.style.height = end.photo.h + 'px';
        var c = d.createElement('img');
        c.alt = ''; c.decoding = 'sync'; c.src = low;
        ph.appendChild(c);
        if (hi && hi.srcset) {
          var c2 = d.createElement('img');
          c2.alt = ''; c2.decoding = 'sync'; c2.className = 'pb-cover__hi';
          c2.sizes = HERO_SIZES; c2.srcset = hi.srcset;
          var showHi = function () { if (c2.naturalWidth) { c2.style.opacity = '1'; shown = samePath(c2.currentSrc || c2.src) || shown; } };
          if (c2.complete) showHi(); else c2.addEventListener('load', showHi);
          ph.appendChild(c2);
        }
        cover.appendChild(ph);
        var k = start.w / end.photo.w;
        var from = 'translate(' + start.x + 'px,' + start.y + 'px) scale(' + k + ')';
        var to = 'translate(' + end.photo.x + 'px,' + end.photo.y + 'px) scale(1)';
        var wi = end.win, pe = end.photo;
        var winTo = 'inset(' + Math.max(0, wi.y - pe.y) + 'px ' + Math.max(0, pe.x + pe.w - wi.x - wi.w) + 'px ' + Math.max(0, pe.y + pe.h - wi.y - wi.h) + 'px ' + Math.max(0, wi.x - pe.x) + 'px)';
        var winFrom = 'inset(0px 0px 0px 0px)';
        var clipFrom = insetOf(clip, W, H, 0), clipTo = 'inset(0px 0px 0px 0px round 0px)';
        cover.style.clipPath = clipFrom; cover.style.webkitClipPath = clipFrom;
        ph.style.transform = from; ph.style.clipPath = winFrom; ph.style.webkitClipPath = winFrom;
        body.appendChild(cover);
        if (cover.animate) {
          var o = { duration: 450, easing: EASE, fill: 'forwards' };
          var a1 = cover.animate([{ clipPath: clipFrom, webkitClipPath: clipFrom }, { clipPath: clipTo, webkitClipPath: clipTo }], o);
          ph.animate([{ transform: from, clipPath: winFrom, webkitClipPath: winFrom }, { transform: to, clipPath: winTo, webkitClipPath: winTo }], o);
          a1.onfinish = go;
        } else {
          cover.getBoundingClientRect();
          cover.style.transition = ph.style.transition = 'clip-path .45s ' + EASE + ', -webkit-clip-path .45s ' + EASE + ', transform .45s ' + EASE;
          cover.style.clipPath = clipTo; cover.style.webkitClipPath = clipTo;
          ph.style.transform = to; ph.style.clipPath = winTo; ph.style.webkitClipPath = winTo;
          setTimeout(go, 450);
        }
      } catch (err) { clearTimeout(timer); go(); }
    });
  });
  // coming back with the browser's back button (back-forward cache): no cover left behind, nothing stored
  w.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    qsa('.pb-cover').forEach(function (n) { n.parentNode.removeChild(n); });
    ss.del('pb-arrive'); ss.del('pb-arrive-t'); ss.del('pb-arrive-img');
    html.classList.remove('pb-arriving', 'pb-arrive-go', 'pb-arrive-fly', 'pb-arrive-cover');
  });

  /* ---------- entrance / arrival ---------- */
  function entrance() { raf(function () { body.classList.add('pb-in'); }); }
  function settleArrival(media) {
    // FLIP: the card starts where the leaving half put the photo (see the top of this file) and settles into its
    // place while the texts come in; the photo inside goes from its full size to the resting 6% drift zoom
    var r = media.getBoundingClientRect(), W = w.innerWidth, H = w.innerHeight;
    var coverK = current === 'about' || current === 'contact';
    var s = coverK ? Math.max(W / r.width, H / r.height) : Math.min(W / r.width, H / r.height);
    var tx = (W - r.width * s) / 2 - r.left, ty = (H - r.height * s) * (current === 'contact' ? 0.45 : 0.5) - r.top;
    media.style.transition = 'none';
    media.style.transformOrigin = '0 0';
    media.style.borderRadius = '0px';
    media.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
    media.classList.add('is-flying');
    if (drift) { heroImg.style.animation = 'none'; heroImg.style.transition = 'none'; heroImg.style.transform = 'none'; }
    media.getBoundingClientRect();
    // our card sits above the veil (.pb-hero__media.is-flying) and replaces the hand-off photo at once; a page's own
    // hero below the veil lets that photo fade with the veil instead
    html.classList.add('pb-arrive-go');
    if (media.classList.contains('pb-hero__media')) html.classList.add('pb-arrive-fly');
    raf(function () {
      var t = 'transform 1.1s ' + EASE + ', border-radius 1.1s ' + EASE;
      media.style.transition = t;
      media.style.transform = '';
      media.style.borderRadius = '';
      if (drift) { heroImg.style.transition = 'transform 1.1s ' + EASE; heroImg.style.transform = driftAt(0); }
      body.classList.add('pb-in');
    });
    var done = false;
    function end() {
      if (done) return; done = true;
      media.classList.remove('is-flying');
      media.style.transition = '';
      media.style.transformOrigin = '';
      if (drift) heroImg.style.transition = '';
      html.classList.remove('pb-arriving', 'pb-arrive-go', 'pb-arrive-fly', 'pb-arrive-cover');
      request();
    }
    media.addEventListener('transitionend', function (e) { if (e.target === media && e.propertyName === 'transform') end(); });
    setTimeout(end, 1500);
  }
  function normalFromArrival() {
    html.classList.add('pb-arrive-go');
    setTimeout(function () { html.classList.remove('pb-arriving', 'pb-arrive-go', 'pb-arrive-cover'); }, 400);
    entrance();
  }
  // the head script has read and removed "pb-arrive" (every load); remove it here too in case that script did not run
  var arriving = html.classList.contains('pb-arriving');
  ss.del('pb-arrive'); ss.del('pb-arrive-t'); ss.del('pb-arrive-img');
  var media = qs('[data-pb-hero-media]');
  if (arriving && media && heroImg && !RM) {
    // our hero card flies from the hand-off frame; a page's own full-screen hero (the studio) already rests where the
    // hand-off photo is, so the veil and that photo simply fade over it
    var arrive = media.classList.contains('pb-hero__media') ? function () { settleArrival(media); } : normalFromArrival;
    if (w.scrollY > 4) { normalFromArrival(); }
    else if (heroImg.complete && heroImg.naturalWidth) arrive();
    else {
      // the hand-off frame (with the leaving photo, pb.css) holds while the card's own photo arrives; a slow photo
      // gets the normal entrance instead
      var decided = false;
      var t = setTimeout(function () { if (!decided) { decided = true; normalFromArrival(); } }, 250);
      heroImg.addEventListener('load', function () { if (!decided) { decided = true; clearTimeout(t); arrive(); } });
    }
  } else {
    if (arriving) normalFromArrival(); else entrance();
  }

  restore(); // after the accordion has closed, so the page height is final
  w.__pbBooted = true;
  frame();
  }
})();
