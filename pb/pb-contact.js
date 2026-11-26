/* Progetto Benessere: Contact page behaviour (/contact/, /fr/contact/). Plain script, no library.
   Runs after pb-page.js (both deferred). Everything here is an enhancement: without it the page shows the
   hours table, the static map with its pin, and every link works.
   1 open-now status (Europe/Rome, holidays, closures)  2 today's row in the hours table
   3 arrival from the menu (keeps the photo matched while the card flies in)  4 map: pin drop, mouse drag, centre
   5 copy the address  6 one scroll handler: map tilt + phone bar  7 back-forward cache */
(function () {
  'use strict';
  var d = document, w = window, html = d.documentElement, body = d.body;
  if (!body || !body.classList.contains('pb-page--contact')) return;
  var RM = html.classList.contains('pb-rm');
  try { if (w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches) RM = true; } catch (e) {}
  var raf = w.requestAnimationFrame ? w.requestAnimationFrame.bind(w) : function (f) { return setTimeout(f, 16); };
  function qs(s, r) { return (r || d).querySelector(s); }
  function qsa(s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function safe(fn) { try { fn(); } catch (e) { if (w.console && console.warn) console.warn('pb-contact:', e); } }
  var cfg = { s: {} };
  try { cfg = JSON.parse(d.getElementById('pbc-data').textContent); } catch (e) {}
  var S = cfg.s || {};

  /* ---------- 1. open now? always in the studio's own time zone ---------- */
  var fmt = null;
  try {
    fmt = new Intl.DateTimeFormat('en-GB', { timeZone: cfg.tz || 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false });
  } catch (e) { fmt = null; }
  var WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  function rome(now) {
    var p = {};
    fmt.formatToParts(now).forEach(function (x) { p[x.type] = x.value; });
    var h = parseInt(p.hour, 10) % 24;
    return { y: +p.year, m: +p.month, d: +p.day, dow: WD[p.weekday], min: h * 60 + parseInt(p.minute, 10) };
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(y, m, dd) { return y + '-' + pad(m) + '-' + pad(dd); }
  function addDays(t, n) {
    var x = new Date(Date.UTC(t.y, t.m - 1, t.d + n));
    return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), dow: x.getUTCDay() };
  }
  function easter(y) { // anonymous Gregorian algorithm
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return { y: y, m: month, d: day };
  }
  // Italian public holidays, plus 7 December (Sant'Ambrogio, Milan). 4 October (San Francesco) is a national holiday
  // again from 2026 (law 151 of 8 October 2025).
  var FIXED = ['01-01', '01-06', '04-25', '05-01', '06-02', '08-15', '10-04', '11-01', '12-07', '12-08', '12-25', '12-26'];
  function special(t) {
    var key = pad(t.m) + '-' + pad(t.d), date = iso(t.y, t.m, t.d);
    if (FIXED.indexOf(key) >= 0) return true;
    var ea = easter(t.y), em = addDays(ea, 1);
    if ((t.m === ea.m && t.d === ea.d) || (t.m === em.m && t.d === em.d)) return true;
    // page_contact.py writes closures as [from, to] pairs (both days included); a bare "YYYY-MM-DD" is one day, and a
    // bare pair of dates as the whole list (the build refuses it) is read as one range: "call first" is the safe side
    var cl = cfg.closures || [];
    if (cl.length === 2 && typeof cl[0] === 'string' && typeof cl[1] === 'string') cl = [cl];
    for (var i = 0; i < cl.length; i++) {
      var c = typeof cl[i] === 'string' ? [cl[i]] : cl[i];
      var from = c && c[0], to = c && (c[1] || c[0]);
      if (from && date >= from && date <= to) return true;
    }
    return false;
  }
  function toMin(s) { var p = String(s).split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function fill(tpl, o) { return String(tpl || '').replace(/\{(\w+)\}/g, function (_, k) { return o[k] == null ? '' : o[k]; }); }
  function statusOf(now) {
    var t = rome(now), week = cfg.week || [];
    var today = week[t.dow];
    if (today) {
      var o = toMin(today[0]), c = toMin(today[1]);
      // a holiday or closure on an opening day: "call first" until the usual closing time; after it, and on a day
      // that is closed anyway (a Sunday), the pill reads as on any other evening or Sunday, like today's row
      if (special(t)) { if (t.min < c) return { cls: 'is-call', text: S.st_call, t: t }; }
      else {
        if (t.min >= o && t.min < c) return { cls: 'is-open', text: fill(S.st_open, { t: today[1] }), t: t };
        if (t.min < o) return { cls: 'is-closed', text: fill(S.st_closed, { d: S.st_today, t: today[0] }), t: t };
      }
    }
    for (var n = 1; n <= 7; n++) {
      var day = addDays(t, n), hrs = week[day.dow];
      if (!hrs) continue;
      if (special(day)) return { cls: 'is-closed', text: S.st_closed_call, t: t };
      var name = n === 1 ? S.st_tomorrow : (S.days_lc || [])[day.dow];
      return { cls: 'is-closed', text: fill(S.st_closed, { d: name, t: hrs[0] }), t: t };
    }
    return { cls: 'is-closed', text: S.st_closed_call, t: t };
  }
  var live = qs('[data-pbc-live]'), liveText = live && qs('[data-pbc-live-text]', live);
  var hourRows = qsa('[data-pbc-hours] tbody tr');
  var timer = 0;
  function update() {
    if (!fmt) return;
    var st = statusOf(new Date());
    if (live && liveText && st.text) {
      if (liveText.textContent !== st.text) liveText.textContent = st.text;
      live.classList.remove('is-open', 'is-closed', 'is-call');
      live.classList.add(st.cls);
      live.hidden = false;
    }
    /* 2. today's row */
    hourRows.forEach(function (tr) {
      var on = +tr.getAttribute('data-dow') === st.t.dow;
      tr.classList.toggle('is-today', on);
      if (on) tr.setAttribute('aria-current', 'date'); else tr.removeAttribute('aria-current');
    });
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(function () { safe(update); schedule(); }, 60000 - (Date.now() % 60000) + 250);
  }
  safe(update);
  schedule();
  d.addEventListener('visibilitychange', function () { if (!d.hidden) { safe(update); schedule(); } });

  /* ---------- 2b. the four hero actions: one row when they fit, else two rows of two, else one column; never a pill
     left alone on a row. The pills are measured at their natural width (any language, any text size); without this
     script the stylesheet's wrapping row applies. ---------- */
  var actsEl = qs('[data-pbc-acts]'), wideMQ = null;
  try { wideMQ = w.matchMedia('(min-width: 560px)'); } catch (e) {}
  function fitActs() {
    if (!actsEl) return;
    var pills = qsa('.pbc-act', actsEl);
    if (pills.length !== 4) return;
    var W = actsEl.clientWidth;
    if (!W) return;
    actsEl.classList.remove('is-tight');
    actsEl.classList.add('is-measuring');
    var ws = pills.map(function (p) { return p.getBoundingClientRect().width; });
    var cs = getComputedStyle(actsEl), gap = parseFloat(cs.columnGap) || 0;
    // two rows of two may use a slimmer side padding (1.4rem, near the phones' 1.2rem) rather than fall to one column
    var pad = parseFloat(getComputedStyle(pills[0]).paddingLeft) || 0;
    var slim = Math.max(0, 2 * (pad - 1.4 * (parseFloat(getComputedStyle(html).fontSize) || 10)));
    actsEl.classList.remove('is-measuring');
    var wide = !wideMQ || wideMQ.matches, fit, tight = false, tol = 1;
    function two(s) { return Math.max(ws[0], ws[2]) + Math.max(ws[1], ws[3]) - 2 * s + gap <= W + tol; }
    if (wide && ws[0] + ws[1] + ws[2] + ws[3] + 3 * gap <= W + tol) fit = 'row';
    else if (wide ? two(0) : 2 * Math.max.apply(Math, ws) + gap <= W + tol) fit = 'two';
    else if (wide && slim > 0 && two(slim)) { fit = 'two'; tight = true; }
    else fit = 'one';
    if (actsEl.getAttribute('data-fit') !== fit) actsEl.setAttribute('data-fit', fit);
    actsEl.classList.toggle('is-tight', tight);
  }
  var fitRaf = 0;
  function refit() { if (!fitRaf) fitRaf = raf(function () { fitRaf = 0; safe(fitActs); }); }
  safe(fitActs);
  w.addEventListener('resize', refit);
  w.addEventListener('load', refit);
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(refit);
  if (w.ResizeObserver && actsEl && actsEl.parentNode) {
    try { new ResizeObserver(refit).observe(actsEl.parentNode); } catch (e) {}
  }

  /* ---------- 3. arrival: pb-page.js flies the hero card from full screen into place (settleArrival).
     The menu ended on the whole square photo covering the screen; the card shows a crop of it, so the photo
     inside starts at the size that matches and settles with the card. ---------- */
  var media = qs('[data-pb-hero-media]'), pic = media && qs('.pbc-hero__pic', media), img = pic && qs('img', pic);
  function arrive() {
    if (!media || !img || html.classList.contains('pbc-flying')) return;
    html.classList.add('pbc-flying');
    var W = media.offsetWidth, H = media.offsetHeight, vw = w.innerWidth, vh = w.innerHeight;
    var side = pic.offsetWidth || W;
    if (W && H && side) {
      var s = Math.max(vw / W, vh / H);
      var k = (Math.max(vw, vh) / s) / side;
      var dx = W / 2 - (pic.offsetLeft + side / 2), dy = H / 2 - (pic.offsetTop + side / 2);
      img.style.transition = 'none';
      img.style.transform = 'translate3d(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px,0) scale(' + k.toFixed(4) + ')';
      img.getBoundingClientRect();
      raf(function () {
        img.style.transition = 'transform 1.1s cubic-bezier(.22,1,.36,1)';
        img.style.transform = 'translate3d(0,0%,0) scale(1.06)';
      });
    }
    setTimeout(function () { img.style.transition = ''; html.classList.remove('pbc-flying'); }, 1400);
  }
  safe(function () {
    if (!media || !img || RM) return;
    if (media.classList.contains('is-flying')) { arrive(); return; }
    if (html.classList.contains('pb-arriving')) {
      if (!('MutationObserver' in w)) return;
      var mo = new MutationObserver(function () { if (media.classList.contains('is-flying')) { mo.disconnect(); safe(arrive); } });
      mo.observe(media, { attributes: true, attributeFilter: ['class'] });
      setTimeout(function () { mo.disconnect(); }, 4500); // pb-page.js may wait for pb.css (up to 4 s) and the photo
      return;
    }
    media.classList.add('pbc-settle'); // ordinary entrance: the photo settles while the card is revealed
  });

  /* ---------- 4. the map ---------- */
  var card = qs('[data-pbc-map]'), layer = card && qs('[data-pbc-layer]', card);
  var centreBtn = card && qs('[data-pbc-centre]', card), hint = card && qs('.pbc-map__hint', card);
  var px = 0, py = 0, drag = null, panRaf = 0;
  function drop(replay) {
    if (!card) return;
    if (replay && !RM) { card.classList.remove('is-dropped'); card.getBoundingClientRect(); }
    card.classList.add('is-dropped');
  }
  function bounds() {
    var lw = layer.offsetWidth, lh = layer.offsetHeight, cw = card.clientWidth, ch = card.clientHeight;
    return { x: Math.max(0, (lw - cw) / 2), y: Math.max(0, (lh - ch) / 2) };
  }
  function applyPan() {
    panRaf = 0;
    card.style.setProperty('--pbc-px', px.toFixed(1) + 'px');
    card.style.setProperty('--pbc-py', py.toFixed(1) + 'px');
    card.classList.toggle('is-centred', Math.abs(px) < 1 && Math.abs(py) < 1);
  }
  function pan(x, y) {
    var b = bounds();
    px = clamp(x, -b.x, b.x); py = clamp(y, -b.y, b.y);
    if (!panRaf) panRaf = raf(applyPan);
  }
  function centre(animate) {
    if (!card) return;
    if (animate && !RM) {
      card.classList.add('is-returning');
      setTimeout(function () { card.classList.remove('is-returning'); }, 950);
    }
    px = 0; py = 0; applyPan();
  }
  safe(function () {
    if (!card || !layer) return;
    if (RM || !('IntersectionObserver' in w)) drop();
    else {
      var io = new IntersectionObserver(function (en) {
        if (en[0] && en[0].isIntersecting) { drop(); io.disconnect(); }
      }, { threshold: 0.4 });
      io.observe(card);
    }
    // mouse only: a device that reports a hovering fine pointer, and never again once a finger has touched the screen
    // (some touch devices report a fine pointer; from the first touch the hint and the button stay hidden for good)
    var fine = w.matchMedia ? w.matchMedia('(hover: hover) and (pointer: fine)') : null, touched = false;
    function setMode() {
      var on = !!(fine && fine.matches) && !touched;
      card.classList.toggle('is-draggable', on);
      if (centreBtn) centreBtn.hidden = !on;
      if (hint) hint.hidden = !on;
      if (!on) centre(false);
    }
    setMode();
    if (fine) { if (fine.addEventListener) fine.addEventListener('change', setMode); else if (fine.addListener) fine.addListener(setMode); }
    function onTouch(e) {
      if (touched || (e.type === 'pointerdown' && e.pointerType !== 'touch')) return;
      touched = true;
      if (drag) end();
      setMode();
    }
    d.addEventListener('touchstart', onTouch, { capture: true, passive: true });
    d.addEventListener('pointerdown', onTouch, { capture: true, passive: true });
    applyPan();
    card.addEventListener('pointerdown', function (e) {
      // mouse only: touch and pen keep scrolling the page
      if (e.pointerType !== 'mouse' || e.button !== 0 || !card.classList.contains('is-draggable')) return;
      if (centreBtn && centreBtn.contains(e.target)) return;
      e.preventDefault();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, px: px, py: py, moved: false };
      try { card.setPointerCapture(e.pointerId); } catch (x) {}
      card.classList.remove('is-returning');
      card.classList.add('is-dragging');
    });
    card.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (e.buttons === 0) { end(e); return; } // the button came up where we never heard it: never stay stuck
      var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; card.classList.add('is-explored'); }
      pan(drag.px + dx, drag.py + dy);
    });
    function end(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      try { card.releasePointerCapture(drag.id); } catch (x) {}
      drag = null;
      card.classList.remove('is-dragging');
    }
    card.addEventListener('pointerup', end);
    card.addEventListener('pointercancel', end);
    card.addEventListener('lostpointercapture', end);
    w.addEventListener('pointerup', end);
    w.addEventListener('blur', function () { end(); });
    card.addEventListener('dragstart', function (e) { e.preventDefault(); });
    if (centreBtn) centreBtn.addEventListener('click', function () { centre(true); drop(true); });
    w.addEventListener('resize', function () { pan(px, py); });
  });

  /* ---------- 5. copy the address ---------- */
  safe(function () {
    var btn = qs('[data-pbc-copy]'), label = btn && qs('[data-pbc-copy-label]', btn), say = qs('[data-pbc-say]'), addr = qs('[data-pbc-addr]');
    if (!btn || !label) return;
    btn.hidden = false;
    var reset = 0;
    function tell(msg) {
      if (!say) return;
      say.textContent = '';
      setTimeout(function () { say.textContent = msg; }, 60); // a fresh change is announced again
    }
    function select() {
      if (!addr || !w.getSelection) return false;
      var sel = w.getSelection(), r = d.createRange();
      r.selectNodeContents(addr); sel.removeAllRanges(); sel.addRange(r);
      return true;
    }
    function legacy(text) { // the exact address through an off-screen field, then focus back on the button
      var ta = null, ok = false;
      try {
        if (!d.execCommand) return false;
        ta = d.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.setAttribute('aria-hidden', 'true'); ta.tabIndex = -1;
        ta.style.cssText = 'position:fixed;top:0;left:-9999px;width:1px;height:1px;opacity:0;font-size:16px';
        body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
        ok = !!d.execCommand('copy');
      } catch (e) { ok = false; }
      if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
      try { btn.focus({ preventScroll: true }); } catch (e) {}
      return ok;
    }
    function done() {
      clearTimeout(reset);
      btn.classList.add('is-done');
      label.textContent = S.copied || label.textContent;
      tell(S.said_copied || '');
      reset = setTimeout(restore, 2600);
    }
    function failed() { select(); tell(S.copy_fail || ''); }
    function restore() {
      btn.classList.remove('is-done'); label.textContent = S.copy || label.textContent;
      // the success line goes with the "Copied" label; a refusal stays, it tells the visitor what to do
      setTimeout(function () { if (say && say.textContent === S.said_copied) say.textContent = ''; }, 80);
    }
    btn.addEventListener('click', function () {
      var text = cfg.addr || (addr ? addr.textContent : '');
      try {
        if (navigator.clipboard && navigator.clipboard.writeText && w.isSecureContext !== false) {
          navigator.clipboard.writeText(text).then(done, function () { if (legacy(text)) done(); else failed(); });
          return;
        }
      } catch (e) {}
      if (legacy(text)) done(); else failed();
    });
    w.__pbcCopyReset = function () { clearTimeout(reset); restore(); if (say) say.textContent = ''; };
  });

  /* ---------- 6. one scroll handler: the map sheet settles flat; the phone bar comes and goes ---------- */
  var sheet = qs('[data-pbc-sheet]'), acts = qs('[data-pbc-acts]'), closing = qs('[data-pb-closing]'), bar = qs('[data-pbc-bar]');
  var barLinks = bar ? qsa('a', bar) : [];
  var barMQ = null;
  try { barMQ = w.matchMedia('(max-width: 767.98px) and (orientation: portrait), (max-width: 559.98px)'); } catch (e) {}
  var ticking = false, lastK = -1;
  function frame() {
    ticking = false;
    var vh = w.innerHeight;
    if (sheet && !RM) {
      var r = sheet.getBoundingClientRect();
      var k = clamp((vh - r.top) / (vh * 0.7), 0, 1);
      k = Math.round(k * 1000) / 1000;
      if (k !== lastK) { lastK = k; sheet.style.setProperty('--pbc-k', k); }
    }
    if (bar && acts && closing) {
      var on = (!barMQ || barMQ.matches) && acts.getBoundingClientRect().bottom < 0 && closing.getBoundingClientRect().top > vh;
      if (on !== bar.classList.contains('is-on')) {
        bar.classList.toggle('is-on', on);
        bar.setAttribute('aria-hidden', on ? 'false' : 'true');
        barLinks.forEach(function (a) { a.setAttribute('tabindex', on ? '0' : '-1'); });
        html.classList.toggle('pbc-bar-on', on);
      }
    }
  }
  function request() { if (!ticking) { ticking = true; raf(frame); } }
  // keyboard: a focused control never hides under the phone bar. Keyboard focus only, as pb-page.js does for its own
  // bar: never within 1 s of a pointer press or tap (and :focus-visible where supported), never <main>, body or html
  // (a tap on plain content focuses <main tabindex="-1">, in Safari also a tap on a link or button; the skip link
  // lands there), never a control in a fixed layer (skip link, header, menu, the bar itself). The page scrolls just
  // enough to bring the control clear of the bar's resting top edge, and never its top above 24 px.
  var mainEl = qs('main'), lastPointer = 0;
  ['pointerdown', 'mousedown', 'touchstart'].forEach(function (t) {
    d.addEventListener(t, function () { lastPointer = Date.now(); }, { capture: true, passive: true });
  });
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
  function clearOfBar(el) {
    if (!bar || !bar.classList.contains('is-on') || !el.isConnected || d.activeElement !== el || bar.contains(el)) return;
    var r = el.getBoundingClientRect(), top = w.innerHeight - bar.offsetHeight; // the bar's resting top edge
    if (r.bottom > top - 8 && r.top < w.innerHeight) w.scrollBy(0, Math.max(0, Math.min(r.top - 24, r.bottom - top + 16)));
  }
  d.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!bar || !el || el.nodeType !== 1 || el === mainEl || el === body || el === html || bar.contains(el)) return;
    if (byPointer(el) || inFixedLayer(el)) return;
    clearOfBar(el);
    raf(function () { clearOfBar(el); }); // the browser may scroll the control into view after this event
  });
  w.addEventListener('scroll', request, { passive: true });
  w.addEventListener('resize', request);
  safe(frame);

  /* ---------- 7. back-forward cache: come back clean and current ---------- */
  w.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    html.classList.remove('pbc-flying');
    if (img) img.style.transition = '';
    if (drag) { drag = null; }
    if (card) card.classList.remove('is-dragging', 'is-returning');
    if (w.__pbcCopyReset) safe(w.__pbcCopyReset);
    safe(update); schedule();
    safe(frame);
  });

  w.__pbcBooted = true;
})();
