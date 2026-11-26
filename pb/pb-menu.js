/* Progetto Benessere menu. One self-contained script (no library), used on the home and on every standalone page.
   window.PBMenu = { open(opts), close(opts), toggle(opts), isOpen() }
     opts.opener   element that gets the focus back on close (default: the element focused at open)
     opts.instant  open / close without the choreography
   Any [data-pb-menu-open] element opens it (document, capture), with Enter, Space or a click; it carries
   aria-haspopup="dialog" and aria-expanded (a link stays a link, so it works without this script).
   Events on window: "pb-menu-open", "pb-menu-close".
   Reads window.PB (loads /pb/pb-data.js itself when missing) and /pb/pb-menu.css, which is requested as soon as this
   script starts. The menu opens only once that sheet has applied (the --pbm-css token); when the sheet or the data is
   missing for CSS_WAIT_MS after a click, nothing is locked or made inert and the trigger's own link is followed
   (/treatments/ or /fr/treatments/ for a trigger without one).
   Scrolling is locked with overflow on html / body; the page's scroll position is put back whenever the browser moved
   it on locking or unlocking (Firefox does after a back-forward cache restore).
   Desktop hover: only a real movement of the mouse (its window and screen positions differ from the last known ones)
   opens a column;
   the scroll that shows a column the pointer opened keeps that column under the pointer; after any scroll of the list
   by itself, the pointer must move SETTLE_PX away from where it rested before another column opens.
   Items: I-VI treatments, VII the studio (about), then one column split in BOOK (cream) over CONTACT (black).
   Every item is a real <a href>. A plain click on an item that is not the current page grows its photo over the
   menu (0.45 s) to the hand-off frame the destination starts from (pb-page.js, top comment: the destination's colour,
   a treatment's photo where its hero card starts, the studio's / door's photo covering the screen), then stores
   sessionStorage "pb-arrive" = item id, "pb-arrive-t" = time, "pb-arrive-img" = the photo shown, and navigates
   (a 700 ms timer always navigates). The current page's item is marked (aria-current, hollow numeral). On a treatment
   page BOOK carries it: /book/?t=<id>.
   Treatments are the compiled app's chapter pages (2026-11-27, build/site-gen/chapters.py): nothing there continues the
   growing photo, so an item that leads to a treatment fades the screen to the item's colour and on to black (the first
   frame of those pages), then navigates; nothing is stored, the page's own entrance plays. The studio, BOOK and CONTACT
   keep the hand-off above. On an app page the current item is read from the address (window.PBRoute, replica-scope.js)
   into <body data-pb-current>, and the menu is built again when it changed since the last build (an in-app step). */
(function () {
  'use strict';
  if (window.PBMenu) return;

  var STR = {
    it: { close: 'Chiudi il menu', discover: 'Scopri', rail: 'Estetica Dermatologica', label: 'Menu del sito', home: 'Progetto Benessere, home', contactPill: 'Contatti' },
    en: { close: 'Close menu', discover: 'View', rail: 'Estetica Dermatologica', label: 'Site menu', home: 'Progetto Benessere, home', contactPill: 'Contact' }
  };
  /* the app's heavy italic numerals (NavItemNumber), VII composed from the same glyphs */
  var NUM = {
    I: ['0 0 30 65', 'M16.116 65H.906L14.586.92h15.21z'],
    II: ['0 0 64 65', 'M16.155 65H.945L14.625.92h15.21zm33.961 0h-15.21L48.586.92h15.21z'],
    III: ['0 0 98 65', 'M16.179 65H.969L14.649.92h15.21zm33.961 0H34.93L48.61.92h15.21zm33.96 0H68.89L82.57.92h15.21z'],
    IV: ['0 0 107 65', 'M15.5 65H.29L13.97.92h15.21zm60.066-35.91L90.146.92h16.2L71.336 65h-18.09L42.806.92h15.75l4.05 28.17q1.26 10.53 1.98 22.5 5.58-12.06 10.98-22.5'],
    V: ['0 0 65 65', 'M33.72 29.09 48.3.92h16.2L29.49 65H11.4L.96.92h15.75l4.05 28.17q1.26 10.53 1.98 22.5 5.58-12.06 10.98-22.5'],
    VI: ['0 0 93 65', 'M32.87 29.09 47.45.92h16.2L28.64 65H10.55L.11.92h15.75l4.05 28.17q1.26 10.53 1.98 22.5 5.58-12.06 10.98-22.5M78.78 65H63.57L77.25.92h15.21z'],
    VII: ['0 0 127 65', 'M32.87 29.09 47.45.92h16.2L28.64 65H10.55L.11.92h15.75l4.05 28.17q1.26 10.53 1.98 22.5 5.58-12.06 10.98-22.5M78.78 65H63.57L77.25.92h15.21zM112.78 65H97.57L111.25.92h15.21z']
  };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var ARROW = 'm1 7 6-6m0 4.5V1H2.5';
  var CLOSE_D = 'M9 1 1 9m0-8 8 8';
  var DOOR = { base: '/images/pb/door-plaque', w: [480, 800, 1200], ratio: 1 };
  var CSS_HREF = '/pb/pb-menu.css', DATA_SRC = '/pb/pb-data.js';
  var OPEN_MS = 1600, CLOSE_MS = 1600, LEAVE_MS = 450, SAFETY_MS = 700, CSS_WAIT_MS = 1500, SETTLE_PX = 24;
  // where the treatment hero is 4:5 (phones in portrait), and its sizes (gen.py HERO_SIZES): keep in sync
  var PHONE_HERO = '(max-width: 767.98px) and (orientation: portrait), (max-width: 559.98px)';
  var HERO_SIZES = '(min-width: 768px) min(58.5vh, 44vw), (orientation: landscape) and (min-width: 560px) min(58.5vh, 44vw), calc(100vw - 32px)';
  var ARRIVE_KEYS = ['pb-arrive', 'pb-arrive-t', 'pb-arrive-img'];

  var mqDesk = window.matchMedia ? matchMedia('(min-width: 1024px) and (hover: hover) and (pointer: fine)') : null;
  var mqReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  function desktop() { return !!(mqDesk && mqDesk.matches); }
  function reduced() { return !!(mqReduce && mqReduce.matches); }
  function langNow() { return /^it/i.test(document.documentElement.lang || '') ? 'it' : 'en'; }
  function store() { try { return window.sessionStorage; } catch (e) { return null; } }

  var root = null, list = null, track = null, closeBtn = null, lis = [], links = [];
  var built = false, builtLang = null, builtCur = null, phase = 'closed', opener = null, closeTimer = 0, openTimer = 0;
  var active = 0, inertSaved = null, overflowSaved = null, scrollSaved = null, imagesOn = false, leaving = false, prefetched = {};
  var pendingOpen = null, loadingData = false, bailing = false;
  // the mouse: last known window position (from load on, so a menu built later has a baseline; trackPtr), whether the
  // current pointermove is a real movement, and the position at which the list last scrolled by itself
  var ptr = null, ptrReal = false, settle = null, pointerShow = null, shiftUntil = 0;

  // ---- helpers ------------------------------------------------------------------------------------
  function el(tag, cls, attrs) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    return e;
  }
  function svg(viewBox, d, cls, stroke) {
    var s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', viewBox);
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('focusable', 'false');
    if (cls) s.setAttribute('class', cls);
    var p = document.createElementNS(SVGNS, 'path');
    p.setAttribute('d', d);
    if (stroke) {
      s.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-linecap', stroke === 'round' ? 'round' : 'square');
      if (stroke === 'round') { p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-width', '1.1'); }
    } else s.setAttribute('fill', 'currentColor');
    s.appendChild(p);
    return s;
  }
  function decode(s) { var t = document.createElement('textarea'); t.innerHTML = s; return t.value; }
  function fire(name) { try { window.dispatchEvent(new CustomEvent(name)); } catch (e) { try { var ev = document.createEvent('Event'); ev.initEvent(name, false, false); window.dispatchEvent(ev); } catch (e2) {} } }
  function focusEl(e) { if (!e) return; try { e.focus({ preventScroll: true }); } catch (x) { try { e.focus(); } catch (y) {} } }

  // a title "Cicatrici <br />da <br /><em>acne</em>" -> stacked lines; only <br> and <em> are honoured
  function titleEl(html, delay0) {
    var t = el('span', 'pbm-t');
    var parts = String(html || '').split(/<br\s*\/?>/i), n = 0;
    for (var i = 0; i < parts.length; i++) {
      var raw = parts[i].replace(/^\s+|\s+$/g, '');
      if (!raw) continue;
      var line = el('span', 'pbm-t__l');
      line.style.transitionDelay = (delay0 + n * 0.06).toFixed(2) + 's';
      var inn = el('span', 'pbm-t__in');
      var m = raw.match(/^([\s\S]*?)<em>([\s\S]*?)<\/em>([\s\S]*)$/i);
      if (m) {
        if (m[1]) inn.appendChild(document.createTextNode(decode(m[1].replace(/<[^>]*>/g, ''))));
        var em = document.createElement('em'); em.textContent = decode(m[2].replace(/<[^>]*>/g, '')); inn.appendChild(em);
        if (m[3]) inn.appendChild(document.createTextNode(decode(m[3].replace(/<[^>]*>/g, ''))));
        if (!m[1].trim() && !m[3].trim()) line.className += ' pbm-t__l--em';
      } else inn.textContent = decode(raw.replace(/<[^>]*>/g, ''));
      line.appendChild(inn);
      t.appendChild(line);
      n++;
    }
    t._lines = n;
    return t;
  }
  function up(node, delay) { node.classList.add('pbm-up'); node.style.transitionDelay = delay.toFixed(2) + 's'; return node; }
  function srcset(img) { var o = []; for (var i = 0; i < img.w.length; i++) o.push(img.base + '-' + img.w[i] + '.webp ' + img.w[i] + 'w'); return o.join(', '); }
  function bigSrc(img) {
    var w = img.w.slice().sort(function (a, b) { return a - b; }), want = Math.max(innerWidth, innerHeight) * Math.min(window.devicePixelRatio || 1, 2) * (img.ratio === '16/9' ? 1 : 0.8);
    for (var i = 0; i < w.length; i++) if (w[i] >= want) return img.base + '-' + w[i] + '.webp';
    return img.base + '-' + w[w.length - 1] + '.webp';
  }
  function ratioOf(img) {
    if (typeof img.ratio === 'number') return img.ratio;
    var m = String(img.ratio || '3/4').split('/'); var a = parseFloat(m[0]), b = parseFloat(m[1]);
    return a > 0 && b > 0 ? a / b : 0.75;
  }
  function samePath(src) { try { var u = new URL(src, location.href); return u.origin === location.origin ? u.pathname : ''; } catch (e) { return ''; } }
  // the current page: <body data-pb-current>; on an app page it follows the address first (in-app steps keep the body)
  function curNow() {
    var b = document.body;
    if (!b) return '';
    try {
      if (window.PBRoute && typeof window.PBRoute.setCurrent === 'function' && document.getElementById('__nuxt')) window.PBRoute.setCurrent();
    } catch (e) {}
    return b.getAttribute('data-pb-current') || '';
  }
  function isTreatment(id) { var PB = window.PB; if (!PB || !PB.treatments) return false; for (var i = 0; i < PB.treatments.length; i++) if (PB.treatments[i].id === id) return true; return false; }
  // the destination hero's own file (same srcset, the hero's sizes), fetched on intent: the leaving photo and the
  // arriving card are then the same picture, already in the cache
  function warm(li) {
    // a treatment is an app page now (its pictures come from its own data): nothing to warm (see leave())
    if (!li || li._warm || !isTreatment(li._id) || reduced() || appPage(li._id)) return;
    li._warm = new Image();
    li._warm.decoding = 'async';
    li._warm.sizes = HERO_SIZES;
    li._warm.srcset = srcset(li._img);
  }

  // ---- build -----------------------------------------------------------------------------------------
  function figure(img, alt, accent, sizes, pill) {
    var wrap = el('span', 'pbm-item__figwrap');
    var fig = el('span', 'pbm-item__fig');
    if (accent) fig.style.backgroundColor = accent;
    var im = el('img', 'pbm-item__img', { alt: alt || '', decoding: 'async', draggable: 'false', sizes: sizes });
    im._srcset = srcset(img);
    im._src = img.base + '-' + (img.jpg || img.w[0]) + (img.jpg ? '.jpg' : '.webp');
    fig.appendChild(im);
    wrap.appendChild(fig);
    if (pill) {
      var cta = el('span', 'pbm-item__cta', { 'aria-hidden': 'true' });
      var lab = el('span', 'pbm-item__cta-label'); lab.textContent = pill;
      cta.appendChild(lab);
      cta.appendChild(svg('0 0 8 8', ARROW, null, 'round'));
      wrap.appendChild(cta);
    }
    return wrap;
  }
  function numEl(n) {
    var d = NUM[n] || NUM.I;
    var wrap = el('span', 'pbm-num', { 'aria-hidden': 'true' });
    wrap.appendChild(svg(d[0], d[1]));
    return wrap;
  }
  function arrowEl() {
    var a = el('span', 'pbm-cell__arrow', { 'aria-hidden': 'true' });
    a.appendChild(svg('0 0 8 8', ARROW, null, 'round'));
    a.appendChild(svg('0 0 8 8', ARROW, null, 'round'));
    return a;
  }

  var DESK_SIZES = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';
  function build() {
    var PB = window.PB, L = langNow(), S = STR[L];
    if (root && root.parentNode) root.parentNode.removeChild(root);
    lis = []; links = []; imagesOn = false;
    root = el('div', 'pbm', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pbm-label', lang: L === 'it' ? 'it' : 'en', 'data-lenis-prevent': '' }); /* data-lenis-prevent: on the home the app's smooth scrolling is stopped while the menu is open and would otherwise swallow every touch inside the menu */
    root.hidden = true;
    var lab = el('h2', null, { id: 'pbm-label', style: 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0' });
    lab.textContent = S.label;
    root.appendChild(lab);

    var rail = el('div', 'pbm__rail');
    closeBtn = el('button', 'pbm__close', { type: 'button', 'aria-label': S.close });
    closeBtn.appendChild(svg('0 0 10 10', CLOSE_D, null, 'square'));
    rail.appendChild(closeBtn);
    var title = el('p', 'pbm__title', { 'aria-hidden': 'true' }); title.textContent = S.rail;
    rail.appendChild(title);
    var logo = el('a', 'pbm__logo', { href: L === 'it' ? '/fr/' : '/', 'aria-label': S.home });
    var ls = document.createElementNS(SVGNS, 'svg');
    ls.setAttribute('viewBox', '0 0 74 20'); ls.setAttribute('fill', 'currentColor'); ls.setAttribute('aria-hidden', 'true');
    ls.innerHTML = '<text x="37" y="12.6" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="12.8" font-weight="400" letter-spacing="0.05">PROGETTO</text><text x="37" y="19" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="4.4" font-weight="500" letter-spacing="1.5">BENESSERE</text>';
    logo.appendChild(ls);
    rail.appendChild(logo);
    root.appendChild(rail);

    var wrap = el('div', 'pbm__wrap');
    wrap.appendChild(el('div', 'pbm__bg'));
    list = el('div', 'pbm__list');
    track = el('ul', 'pbm__track');
    list.appendChild(track);
    wrap.appendChild(list);
    root.appendChild(wrap);

    var labels = (PB.labels && PB.labels[L]) || {};
    var cur = curNow();
    var all = PB.treatments.slice();
    all.push(PB.about);
    for (var i = 0; i < all.length; i++) {
      var t = all[i], d = t[L] || t.en, isAbout = t === PB.about;
      var li = el('li', 'pbm-item' + (isAbout ? ' pbm-item--about' : ''));
      li.style.setProperty('--dd', (i * 0.1).toFixed(1) + 's');
      li._id = t.id; li._href = d.href; li._accent = t.accent; li._img = t.img; li._ratio = ratioOf(t.img);
      var a = el('a', 'pbm-item__link', { href: d.href });
      if (t.id === cur) { li.className += ' is-current'; a.setAttribute('aria-current', 'page'); }
      var sz = isAbout ? DESK_SIZES + ' 178vh, (min-width: 600px) 214px, 142px' : DESK_SIZES + ' 75vh, (min-width: 600px) 120px, 80px';
      // the photo is decorative here (empty alt): the item's name is its text, starting with the treatment
      var fw = figure(t.img, '', t.accent, sz, S.discover);
      fw.querySelector('.pbm-item__fig').style.transitionDelay = ((i + 1) * 0.1).toFixed(1) + 's';
      a.appendChild(fw);
      var labEl = el('span', 'pbm-item__label');
      var body = el('span', 'pbm-item__body');
      var tt = titleEl(d.title, 0);
      body.appendChild(tt);
      var k = tt._lines;
      if (d.line) { var ln = el('span', 'pbm-line'); ln.textContent = d.line; body.appendChild(up(ln, k * 0.06)); }
      var bl = el('span', 'pbm-blurb'); bl.textContent = d.blurb || ''; body.appendChild(up(bl, k * 0.06));
      if (!isAbout) {
        var pr = el('span', 'pbm-price');
        var priceText = (d.price || '').replace(/^\s+|\s+$/g, '');
        var tag = el('span', priceText ? 'pbm-price__val' : 'pbm-price__tag');
        tag.textContent = priceText || labels.priceOnRequest || (L === 'it' ? 'Prezzo su richiesta' : 'Price on request');
        pr.appendChild(tag);
        body.appendChild(up(pr, (k + 1) * 0.06));
      }
      labEl.appendChild(body);
      var nm = numEl(t.n);
      nm.style.transitionDelay = ((i + 2) * 0.1).toFixed(1) + 's';
      labEl.appendChild(nm);
      a.appendChild(labEl);
      li.appendChild(a);
      track.appendChild(li);
      lis.push(li); links.push(a);
      a._li = li;
    }

    // last column: BOOK over CONTACT, with the studio's door plate as its photo
    var end = el('li', 'pbm-item pbm-item--end');
    end.style.setProperty('--dd', (all.length * 0.1).toFixed(1) + 's');
    end._id = 'contact'; end._href = PB.contact[L].href; end._accent = '#3a2a22'; end._img = DOOR; end._ratio = 1;
    var inner = el('div', 'pbm-item__inner');
    var figA = el('a', 'pbm-item__figlink', { href: PB.contact[L].href, tabindex: '-1', 'aria-hidden': 'true' });
    var dfw = figure(DOOR, '', '#3a2a22', DESK_SIZES + ' 100vh, 1px', S.contactPill);
    while (dfw.firstChild) figA.appendChild(dfw.firstChild);
    figA.querySelector('.pbm-item__fig').style.transitionDelay = ((all.length + 1) * 0.1).toFixed(1) + 's';
    inner.appendChild(figA);
    var endLab = el('div', 'pbm-item__label');
    var cells = el('div', 'pbm-cells');
    [['book', PB.book], ['contact', PB.contact]].forEach(function (pair, j) {
      var d2 = pair[1][L] || pair[1].en;
      // on a treatment page BOOK carries that treatment (the form ticks it); the home keeps its appointment layer
      var ch = d2.href + (pair[0] === 'book' && isTreatment(cur) ? '?t=' + encodeURIComponent(cur) : '');
      var c = el('a', 'pbm-cell pbm-cell--' + pair[0], { href: ch });
      if (pair[0] === cur) c.setAttribute('aria-current', 'page');
      c._id = pair[0]; c._li = end;
      var top = el('span', 'pbm-cell__top');
      var nmE = el('span', 'pbm-cell__name'); nmE.textContent = d2.name;
      top.appendChild(up(nmE, 0.1 + j * 0.12));
      var bl2 = el('span', 'pbm-cell__blurb'); bl2.textContent = d2.blurb || '';
      top.appendChild(up(bl2, 0.16 + j * 0.12));
      var foot = el('span', 'pbm-cell__foot');
      foot.appendChild(up(arrowEl(), 0.22 + j * 0.12));
      c.appendChild(top); c.appendChild(foot);
      cells.appendChild(c);
      links.push(c);
    });
    endLab.appendChild(cells);
    inner.appendChild(endLab);
    end.appendChild(inner);
    track.appendChild(end);
    lis.push(end);
    figA._li = end;

    document.body.appendChild(root);
    bind();
    built = true; builtLang = L; builtCur = cur;
  }

  // ---- desktop layout model (positions by transform, never by animated width) ----------------------
  var dims = { L: 250, F: 400, Lc: 250 };
  function measure() {
    var w = innerWidth;
    dims.L = Math.round(Math.max(w * 0.173611, 220));
    dims.F = Math.round(w * 0.277778);
    dims.Lc = Math.round(Math.max(w * 0.208333, 260));
    root.style.setProperty('--pbm-L', dims.L + 'px');
    root.style.setProperty('--pbm-F', dims.F + 'px');
    root.style.setProperty('--pbm-Lc', dims.Lc + 'px');
  }
  function model() {
    var out = [], x = 0;
    for (var i = 0; i < lis.length; i++) {
      var base = i === lis.length - 1 ? dims.Lc : dims.L;
      var w = base + (i === active ? dims.F : 0);
      out.push({ x: x, w: w });
      x += w;
    }
    return { items: out, total: x };
  }
  function layout() {
    if (!root) return;
    measure();
    var m = model();
    for (var i = 0; i < lis.length; i++) {
      lis[i].style.setProperty('--x', m.items[i].x + 'px');
      lis[i].style.setProperty('--w', m.items[i].w + 'px');
      lis[i].classList.toggle('is-active', i === active);
    }
    track.style.width = desktop() ? m.total + 'px' : '';
    return m;
  }
  function setActive(i, still) {
    if (i < 0 || i >= lis.length) return;
    if (i === active && !still) return;
    active = i;
    if (still) root.classList.add('pbm--still');
    else shiftUntil = Date.now() + 650; // the columns slide for .6 s: what is under the pointer meanwhile is in motion
    layout();
    if (still) { void root.offsetWidth; root.classList.remove('pbm--still'); }
  }
  // px: the pointer's clientX when the pointer opened it: the scroll keeps the column under the pointer when it can;
  // reaim: the same, again, while that scroll runs (the anchor below is then left as it is)
  function ensureVisible(i, instant, px, reaim) {
    if (!desktop() || !list) return;
    var m = model(), it = m.items[i]; if (!it) return;
    var vw = list.clientWidth, sl = list.scrollLeft, pad = 24, to = sl, maxTo = Math.max(0, m.total - vw);
    if (it.x < sl + pad) to = it.x - pad;
    else if (it.x + it.w > sl + vw - pad) to = it.x + it.w - vw + pad;
    var held = false;
    if (px != null) {
      var pl = px - list.getBoundingClientRect().left;
      var lo = Math.max(0, it.x - pl + 8), hi = Math.min(maxTo, it.x + it.w - pl - 8); // 8 px inside its edges
      if (lo <= hi) { to = Math.max(lo, Math.min(to, hi)); held = true; }
      else if (reaim) return; // the column cannot be under the pointer: leave the running scroll alone
    }
    to = Math.max(0, Math.min(to, maxTo));
    if (Math.abs(to - sl) < 1) return;
    // while this scroll runs, a pointer still moving over the column re-aims it (see the track's pointermove)
    pointerShow = held ? { i: i, until: Date.now() + 900 } : null;
    // the list now moves under a resting pointer: that must not open the column it brings there
    if (!reaim) settle = ptr ? ptr.slice() : null;
    try { list.scrollTo({ left: to, behavior: instant || reduced() ? 'auto' : 'smooth' }); } catch (e) { list.scrollLeft = to; }
  }

  // titles fit their column: scale the widest line down (never below 60%), then let thin lines wrap
  function fit() {
    if (!root || !root.classList.contains('is-mounted')) return;
    // text larger than the default (the visitor's font size: root above 10px): long labels may wrap (pb-menu.css)
    var rootPx = 10;
    try { rootPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10; } catch (e) {}
    root.classList.toggle('pbm--big', rootPx > 10.5);
    var ts = root.querySelectorAll('.pbm-t');
    for (var i = 0; i < ts.length; i++) {
      var t = ts[i];
      t.style.fontSize = '';
      t.classList.remove('pbm-t--wrap');
      var base = parseFloat(getComputedStyle(t).fontSize) || 20;
      var avail = t.parentNode.clientWidth;
      if (!avail) continue;
      var ins = t.querySelectorAll('.pbm-t__in'), widest = 0;
      for (var j = 0; j < ins.length; j++) widest = Math.max(widest, ins[j].getBoundingClientRect().width);
      var room = avail * 0.97;
      if (widest <= room) continue;
      var s = room / widest;
      if (s < 0.6) { s = 0.6; t.classList.add('pbm-t--wrap'); }
      t.style.fontSize = (base * s).toFixed(2) + 'px';
    }
    tight();
  }
  // short screens: the blurbs go before anything overlaps
  function tight() {
    if (!root) return;
    root.classList.remove('pbm--tight');
    if (!desktop()) return;
    // heights from layout (offsetHeight ignores the entrance translateY), so a running animation never counts
    var bodies = root.querySelectorAll('.pbm-item__body, .pbm-cell'), over = false;
    for (var i = 0; i < bodies.length && !over; i++) {
      var b = bodies[i], cs = getComputedStyle(b), h = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      for (var c = b.firstElementChild; c; c = c.nextElementSibling) {
        var cc = getComputedStyle(c);
        if (cc.display === 'none') continue;
        h += c.offsetHeight + parseFloat(cc.marginTop) + parseFloat(cc.marginBottom);
      }
      if (h > b.clientHeight + 1) over = true;
    }
    if (over) root.classList.add('pbm--tight');
  }

  function loadImages() {
    if (imagesOn) return;
    imagesOn = true;
    var ims = root.querySelectorAll('img.pbm-item__img');
    for (var i = 0; i < ims.length; i++) { ims[i].srcset = ims[i]._srcset; ims[i].src = ims[i]._src; }
  }
  function prefetch(href) {
    if (!href || prefetched[href]) return;
    prefetched[href] = 1;
    try { var l = document.createElement('link'); l.rel = 'prefetch'; l.href = href; document.head.appendChild(l); } catch (e) {}
  }

  // ---- open / close ------------------------------------------------------------------------------------
  // the sheet has applied: its token on :root (or, for a sheet cached before the token, the menu's fixed position)
  function cssReady() {
    try {
      if (getComputedStyle(document.documentElement).getPropertyValue('--pbm-css').trim() === '1') return true;
      return !!root && getComputedStyle(root).position === 'fixed';
    } catch (e) { return false; }
  }
  // the menu's stylesheet: the page's own <link> if it has one, else ours; a failed one is replaced on the next try
  var cssEl = null;
  function cssLink() {
    if (cssEl && cssEl.parentNode && !cssEl._pbmFailed) return cssEl;
    if (!cssEl) {
      var ls = document.querySelectorAll('link[rel~="stylesheet"][href*="pb-menu.css"]');
      if (ls.length) { cssEl = ls[ls.length - 1]; cssEl.addEventListener('error', function () { this._pbmFailed = true; }); return cssEl; }
    }
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = CSS_HREF;
    l.addEventListener('error', function () { l._pbmFailed = true; });
    (document.head || document.documentElement).appendChild(l);
    if (cssEl && cssEl.parentNode && cssEl._pbmFailed) cssEl.parentNode.removeChild(cssEl);
    cssEl = l;
    return l;
  }
  function ensureCss(ok, fail, t0) {
    if (cssReady()) { ok(); return; }
    var l = cssLink();
    (function poll() {
      if (cssReady()) ok();
      else if (l._pbmFailed || Date.now() - t0 > CSS_WAIT_MS) fail();
      else setTimeout(poll, 30);
    })();
  }
  function ensureData(ok, fail, t0) {
    if (window.PB && window.PB.treatments) { ok(); return; }
    if (!loadingData) {
      loadingData = true;
      var have = document.querySelector('script[src*="pb-data.js"]');
      var s = have || document.createElement('script');
      if (!have) { s.src = DATA_SRC; s.async = true; document.head.appendChild(s); }
    }
    (function poll() {
      if (window.PB && window.PB.treatments) ok();
      else if (Date.now() - t0 > CSS_WAIT_MS) { loadingData = false; fail(); }
      else setTimeout(poll, 40);
    })();
  }
  // the page's scroll position, put back without animation when the browser moved it
  function scrollPos() { return [window.pageXOffset || 0, window.pageYOffset || 0]; }
  function keepScroll(pos) {
    if (!pos) return;
    var now = scrollPos();
    if (Math.abs(now[0] - pos[0]) < 1 && Math.abs(now[1] - pos[1]) < 1) return;
    var h = document.documentElement, sb = h.style.scrollBehavior;
    h.style.scrollBehavior = 'auto';
    try { window.scrollTo(pos[0], pos[1]); } catch (e) {}
    h.style.scrollBehavior = sb;
  }
  function lockPage(on) {
    var h = document.documentElement, b = document.body;
    if (on) {
      if (overflowSaved) return;
      var pos = scrollSaved = scrollPos();
      overflowSaved = [h.style.overflow, b.style.overflow];
      h.style.overflow = 'hidden'; b.style.overflow = 'hidden';
      keepScroll(pos);
      inertSaved = [];
      var kids = b.children;
      for (var i = 0; i < kids.length; i++) {
        var k = kids[i];
        if (k === root || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(k.tagName)) continue;
        inertSaved.push([k, k.hasAttribute('inert')]);
        k.setAttribute('inert', '');
      }
    } else {
      if (!overflowSaved) return;
      var keep = scrollSaved; scrollSaved = null;
      h.style.overflow = overflowSaved[0]; b.style.overflow = overflowSaved[1];
      overflowSaved = null;
      var s = inertSaved || []; inertSaved = null;
      for (var j = 0; j < s.length; j++) if (!s[j][1]) s[j][0].removeAttribute('inert');
      keepScroll(keep);
      // Firefox can move it once more on the next frame (after a back-forward cache restore)
      if (keep && window.requestAnimationFrame) requestAnimationFrame(function () { if (!overflowSaved) keepScroll(keep); });
    }
  }
  function currentIndex() {
    var cur = curNow();
    if (cur) for (var i = 0; i < lis.length; i++) if (lis[i]._id === cur) return i;
    if (cur === 'book' || cur === 'contact') return lis.length - 1;
    return 0;
  }

  function open(opts) {
    opts = opts || {};
    if (phase === 'open' || phase === 'opening') return;
    if (leaving || bailing) return;
    if (pendingOpen) { pendingOpen = opts; return; } // already waiting for the sheet: this click joins that wait
    pendingOpen = opts;
    var who = opts.opener || document.activeElement, t0 = Date.now();
    function fail() { var o = pendingOpen; if (!o) return; pendingOpen = null; giveUp(o.opener || who); }
    ensureData(function () {
      if (!pendingOpen) return;
      try { if (!built || builtLang !== langNow() || builtCur !== curNow()) build(); } catch (e) { fail(); return; }
      ensureCss(function () {
        var o = pendingOpen;
        if (!o) return;
        pendingOpen = null;
        try { doOpen(o, o.opener || who); }
        catch (e) { try { close({ instant: true, returnFocus: false }); } catch (e2) { lockPage(false); } giveUp(o.opener || who); }
      }, fail, t0);
    }, fail, t0);
  }
  // the sheet (or the data) did not come: the menu stays closed, nothing was locked or made inert, and the trigger's
  // own link takes over (a trigger without one: the treatments overview in the page's language)
  function giveUp(who) {
    var href = '';
    try { if (who && who.tagName === 'A' && who.getAttribute('href')) href = who.href; } catch (e) {}
    if (!href) href = langNow() === 'it' ? '/fr/treatments/' : '/treatments/';
    bailing = true;
    setTimeout(function () { bailing = false; }, 4000);
    location.href = href;
  }
  function doOpen(opts, who) {
    if (phase === 'open' || phase === 'opening') return;
    var wasClosing = phase === 'closing';
    clearTimeout(closeTimer); clearTimeout(openTimer);
    // what gets the focus back on close: the trigger of this opening; when the menu is opened again while it is still
    // closing and no trigger is known, the one that opened it before (close() keeps it)
    var cand = who && who !== document.body && who.isConnected !== false && !(root && root.contains(who)) ? who : null;
    if (cand || !wasClosing) opener = cand;
    phase = 'opening';
    root.hidden = false;
    root.inert = false; root.removeAttribute('inert');
    var instant = !!opts.instant || reduced();
    root.classList.toggle('pbm--instant', instant);
    root.classList.add('is-mounted');
    if (!wasClosing) {
      active = currentIndex();
      setActive(active, true);
      try { list.scrollLeft = 0; list.scrollTop = 0; } catch (e) {}
      ensureVisible(active, true);
    } else layout();
    loadImages();
    fit();
    fontsThenFit();
    lockPage(true);
    if (instant) root.classList.add('is-open');
    else { void root.offsetWidth; requestAnimationFrame(function () { if (phase === 'opening' || phase === 'open') root.classList.add('is-open'); }); }
    focusEl(closeBtn);
    openTimer = setTimeout(function () { if (phase === 'opening') phase = 'open'; root.classList.remove('pbm--instant'); }, instant ? 0 : OPEN_MS);
    phase = instant ? 'open' : 'opening';
    expanded(true);
    fire('pb-menu-open');
  }
  var fontsAsked = false;
  function fontsThenFit() {
    if (fontsAsked || !document.fonts || !document.fonts.load) return;
    fontsAsked = true;
    try {
      Promise.all([
        document.fonts.load('300 20px EssentielleWeb'), document.fonts.load('400 13px EssentielleWeb'),
        document.fonts.load('700 20px EssentielleWeb'), document.fonts.load('italic 600 20px RoyaleWeb'), document.fonts.load('600 20px RoyaleWeb')
      ]).then(function () { fit(); }, function () {});
    } catch (e) {}
  }

  function close(opts) {
    opts = opts || {};
    pendingOpen = null;
    if (phase !== 'open' && phase !== 'opening') return;
    clearTimeout(openTimer);
    phase = 'closing';
    var instant = !!opts.instant || reduced();
    root.classList.toggle('pbm--instant', instant);
    root.classList.remove('is-open');
    root.inert = true; root.setAttribute('inert', '');
    lockPage(false);
    expanded(false);
    fire('pb-menu-close');
    // the opener is kept (not cleared): opened again while closing, the menu still knows where the focus returns
    var o = opener;
    if (opts.returnFocus !== false && o && o.isConnected) focusEl(o);
    function done() {
      if (phase !== 'closing') return;
      phase = 'closed';
      root.classList.remove('is-mounted', 'pbm--instant', 'is-leaving');
      if (list) list.classList.remove('is-dim');
      root.hidden = true;
    }
    if (instant) done(); else closeTimer = setTimeout(done, CLOSE_MS);
  }
  function isOpen() { return phase === 'open' || phase === 'opening'; }

  // ---- leaving: grow the chosen photo over the menu, then navigate -------------------------------------
  // a photo of ratio (w/h) fitted into box (cover or contain) at object-position px, py (0..1) (= pb-page.js)
  function fitRect(box, ratio, cover, px, py) {
    var pw, ph;
    if ((box.w / box.h > ratio) === !!cover) { pw = box.w; ph = box.w / ratio; } else { ph = box.h; pw = box.h * ratio; }
    return { x: box.x + (box.w - pw) * px, y: box.y + (box.h - ph) * py, w: pw, h: ph };
  }
  // the hand-off frame (= pb-page.js): where the destination's photo is when the leaving half ends
  function handoff(id, ratio, W, H) {
    var scr = { x: 0, y: 0, w: W, h: H };
    if (id === 'about' || id === 'contact') return { photo: fitRect(scr, ratio, true, 0.5, id === 'contact' ? 0.45 : 0.5), win: scr };
    var phone = !!(window.matchMedia && matchMedia(PHONE_HERO).matches);
    var win = fitRect(scr, phone ? 0.8 : 0.75, false, 0.5, 0.5);
    return { photo: fitRect(win, ratio, true, 0.5, phone ? 0 : 0.5), win: win };
  }
  function objPos(img) {
    var v = img ? (getComputedStyle(img).objectPosition || '').split(/\s+/) : [], out = [0.5, 0.3], kw = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
    for (var i = 0; i < 2; i++) { var s = v[i]; if (!s) continue; if (s in kw) out[i] = kw[s]; else if (/%$/.test(s)) out[i] = parseFloat(s) / 100; else if (/^0(px)?$/.test(s)) out[i] = 0; }
    return out;
  }
  // the destination is a page of the compiled app (a treatment): nothing there picks a hand-off up
  function appPage(id) { return isTreatment(id); }
  function leave(li, href, id, cell) {
    if (leaving) return;
    leaving = true;
    var gone = false, safety = 0, shown = '', app = appPage(id);
    function go() {
      if (gone) return; gone = true; clearTimeout(safety);
      var s = store();
      try {
        if (s && app) for (var k = 0; k < ARRIVE_KEYS.length; k++) s.removeItem(ARRIVE_KEYS[k]);
        else if (s) { s.setItem('pb-arrive', id); s.setItem('pb-arrive-t', String(Date.now())); if (shown) s.setItem('pb-arrive-img', shown); else s.removeItem('pb-arrive-img'); }
      } catch (e) {}
      location.href = href;
    }
    if (reduced()) { go(); return; }
    safety = setTimeout(go, SAFETY_MS);
    if (app) {
      // a full-screen veil: transparent -> the item's colour -> black (the app page's first frame), then the page loads
      try {
        var veil = el('div', 'pbm-leave', { 'aria-hidden': 'true' });
        var col = li._accent || '#000';
        veil.style.backgroundColor = '#000';
        veil.style.opacity = '0';
        document.body.appendChild(veil);
        root.classList.add('is-leaving');
        if (veil.animate) {
          var fa = veil.animate([
            { opacity: 0, backgroundColor: col },
            { opacity: 1, backgroundColor: col, offset: 0.55 },
            { opacity: 1, backgroundColor: '#000' }
          ], { duration: LEAVE_MS, easing: 'cubic-bezier(.33,0,.2,1)', fill: 'forwards' });
          fa.onfinish = go;
        } else { veil.style.opacity = '1'; setTimeout(go, LEAVE_MS); }
      } catch (e) { go(); }
      return;
    }
    try {
      var W = innerWidth, H = innerHeight, box = null, radius = 0, bg = '#000', ratio = li._ratio || 0.75, ph = null;
      var fw = li.querySelector(cell ? '.pbm-item__figlink' : '.pbm-item__figwrap');
      var labEl = li.querySelector('.pbm-item__label');
      if (desktop()) {
        if (fw && (!cell || id === 'contact')) {
          var lr = li.getBoundingClientRect(), right = lr.right;
          // the open column's photo; a column clicked before it opened grows its photo from the whole column
          if (li.classList.contains('is-active')) right = labEl.getBoundingClientRect().left;
          var l = Math.max(0, lr.left), r = Math.min(W, right);
          box = { left: l, top: lr.top, width: r - l, height: lr.height };
          if (box.width < 8) box = null;
        }
      } else if (fw && !cell && fw.offsetWidth) {
        box = fw.getBoundingClientRect(); radius = 10;
      } else if (cell && id === 'contact' && cell.offsetWidth) {
        // phones: the studio's door grows out of the Contact pill, as it does from the open column on a desktop
        box = cell.getBoundingClientRect(); radius = Math.min(box.height / 2, 60);
      }
      var ov = el('div', 'pbm-leave', { 'aria-hidden': 'true' });
      var from, to, winFrom = 'inset(0px 0px 0px 0px)', winTo = winFrom;
      if (box) {
        bg = li._accent || '#000';
        var fig = li.querySelector('img.pbm-item__img');
        var low = fig && fig.complete && fig.naturalWidth ? (fig.currentSrc || fig.src) : '';
        var E = handoff(id, ratio, W, H), pos = objPos(fig);
        var start = fitRect({ x: box.left, y: box.top, w: box.width, h: box.height }, ratio, true, pos[0], pos[1]);
        ph = el('div', 'pbm-leave__photo');
        ph.style.width = E.photo.w + 'px'; ph.style.height = E.photo.h + 'px';
        var base = el('img', null, { alt: '', decoding: 'sync' });
        base.src = low || bigSrc(li._img);
        if (low) shown = samePath(low); else base.addEventListener('load', function () { if (!shown) shown = samePath(base.currentSrc || base.src); });
        ph.appendChild(base);
        // the sharper file on top as soon as it is there (a treatment: the hero's own file, usually warm already)
        var hi = el('img', 'pbm-leave__hi', { alt: '', decoding: 'sync' });
        if (isTreatment(id)) { hi.sizes = HERO_SIZES; hi.srcset = srcset(li._img); } else hi.src = bigSrc(li._img);
        var showHi = function () { if (hi.naturalWidth) { hi.style.opacity = '1'; shown = samePath(hi.currentSrc || hi.src) || shown; } };
        if (hi.complete) showHi(); else hi.addEventListener('load', showHi);
        ph.appendChild(hi);
        ov.appendChild(ph);
        var P = E.photo, Wn = E.win;
        from = 'translate(' + start.x + 'px,' + start.y + 'px) scale(' + (start.w / P.w) + ')';
        to = 'translate(' + P.x + 'px,' + P.y + 'px) scale(1)';
        winTo = 'inset(' + Math.max(0, Wn.y - P.y) + 'px ' + Math.max(0, P.x + P.w - Wn.x - Wn.w) + 'px ' + Math.max(0, P.y + P.h - Wn.y - Wn.h) + 'px ' + Math.max(0, Wn.x - P.x) + 'px)';
        ph.style.transform = to; ph.style.clipPath = winTo; ph.style.webkitClipPath = winTo;
      } else {
        var src = cell || labEl;
        box = src.getBoundingClientRect();
        bg = getComputedStyle(src).backgroundColor;
        if (!bg || /rgba\(0, 0, 0, 0\)|transparent/.test(bg)) bg = '#000';
        if (!desktop() && cell) radius = Math.min(box.height / 2, 60);
      }
      ov.style.backgroundColor = bg;
      var clipFrom = 'inset(' + box.top + 'px ' + (W - box.left - box.width) + 'px ' + (H - box.top - box.height) + 'px ' + box.left + 'px round ' + radius + 'px)';
      var clipTo = 'inset(0px 0px 0px 0px round 0px)';
      ov.style.clipPath = clipFrom; ov.style.webkitClipPath = clipFrom;
      document.body.appendChild(ov);
      root.classList.add('is-leaving');
      var ease = 'cubic-bezier(.22,1,.36,1)';
      if (ov.animate) {
        var o = { duration: LEAVE_MS, easing: ease, fill: 'forwards' };
        // the booking page is black: its cell (white / cream) darkens while it grows, so no light frame flashes
        var dark = !ph && id === 'book' ? '#000' : bg;
        var a1 = ov.animate([{ clipPath: clipFrom, webkitClipPath: clipFrom, backgroundColor: bg }, { clipPath: clipTo, webkitClipPath: clipTo, backgroundColor: dark }], o);
        if (ph) ph.animate([{ transform: from, clipPath: winFrom, webkitClipPath: winFrom }, { transform: to, clipPath: winTo, webkitClipPath: winTo }], o);
        a1.onfinish = go;
      } else setTimeout(go, LEAVE_MS);
    } catch (e) { go(); }
  }
  function cleanupLeave() {
    leaving = false;
    var ovs = document.querySelectorAll('.pbm-leave');
    for (var i = 0; i < ovs.length; i++) ovs[i].parentNode.removeChild(ovs[i]);
    if (root) root.classList.remove('is-leaving');
  }
  // Back / Forward into a page kept alive by the browser (back-forward cache): no overlay, the menu closed, the page
  // usable again (scroll, inert lifted), the focus back on what opened the menu, and nothing stored for an arrival
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    cleanupLeave();
    bailing = false; pendingOpen = null;
    var s = store();
    try { if (s) for (var i = 0; i < ARRIVE_KEYS.length; i++) s.removeItem(ARRIVE_KEYS[i]); } catch (x) {}
    if (isOpen()) close({ instant: true });
  });

  function activate(e, a) {
    if (e.defaultPrevented) return;
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab / window: the browser's own
    var li = a._li, id = a._id || li._id, cur = curNow();
    if (a.classList.contains('pbm-item__figlink')) id = 'contact';
    e.preventDefault();
    if (leaving) return;
    if (id === cur) { close(); return; }
    if (id === 'book' && window.__pbBook && typeof window.__pbBook.open === 'function') {
      var o = opener;
      close({ instant: true, returnFocus: false });
      var ok = false;
      try { ok = window.__pbBook.open({ opener: o, t: isTreatment(cur) ? cur : '' }); } catch (x) { ok = false; }
      if (!ok) { var s = store(); try { if (s) s.setItem('pb-arrive', 'book'); } catch (y) {} location.href = a.href; }
      return;
    }
    var isCell = a.classList.contains('pbm-cell') || a.classList.contains('pbm-item__figlink');
    leave(li, a.href, id, isCell ? (a.classList.contains('pbm-item__figlink') ? li.querySelector('.pbm-cell--contact') : a) : null);
  }

  // ---- events ------------------------------------------------------------------------------------------
  var drag = null, suppressClick = false;
  function bind() {
    closeBtn.addEventListener('click', function () { close(); });
    root.addEventListener('click', function (e) {
      if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); return; }
      var a = e.target.closest && e.target.closest('a');
      if (!a || !root.contains(a)) return;
      if (a.classList.contains('pbm__logo')) {
        if (/^\/(fr\/?)?$/.test(location.pathname) && a.pathname.replace(/\/$/, '') === location.pathname.replace(/\/$/, '')) { e.preventDefault(); close(); }
        return;
      }
      activate(e, a);
    });
    root.addEventListener('keydown', onKey);
    root.addEventListener('pointerdown', function (e) {
      root.classList.remove('pbm--kbd');
      var a = e.target.closest && e.target.closest('a');
      if (a && a._li) warm(a._li);
    }, true);
    // desktop: hover / focus expands; the last expanded stays when the pointer leaves
    // only a real mouse movement expands a column (ptrReal, see trackPtr: never the synthetic events browsers fire when
    // content moves under a resting pointer), and after the list scrolled by itself the pointer must first move
    // SETTLE_PX away from where it rested (so the column that scroll brought under it does not open on a nudge)
    track.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || !desktop() || (drag && drag.moved) || !ptrReal) return;
      var li = e.target.closest && e.target.closest('.pbm-item');
      if (!li) return;
      var i = lis.indexOf(li);
      if (settle) {
        // the anchor follows the pointer over the open column, once the columns have stopped sliding
        if (i === active) { if (Date.now() > shiftUntil) settle = [e.clientX, e.clientY]; }
        else if (Math.abs(e.clientX - settle[0]) < SETTLE_PX && Math.abs(e.clientY - settle[1]) < SETTLE_PX) return;
        else settle = null;
      }
      if (i === active && pointerShow && pointerShow.i === i && Date.now() < pointerShow.until) ensureVisible(i, false, e.clientX, true);
      // opened by the pointer: the scroll that shows it keeps it under the pointer (near the right edge it used to bring
      // the next column there)
      if (i >= 0 && i !== active) { setActive(i); ensureVisible(i, false, e.clientX); }
      if (i >= 0) { prefetch(li._href); warm(li); }
      var c = e.target.closest('.pbm-cell'); if (c) prefetch(c.href);
    });
    list.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse' && desktop()) list.classList.add('is-dim'); });
    list.addEventListener('pointerleave', function () { list.classList.remove('is-dim'); settle = null; });
    root.addEventListener('focusin', function (e) {
      var a = e.target.closest && e.target.closest('a');
      if (!a || !a._li) return;
      var i = lis.indexOf(a._li);
      prefetch(a.href);
      warm(a._li);
      if (i < 0) return;
      if (desktop()) {
        setActive(i);
        ensureVisible(i);
      }
    });
    // desktop: the vertical wheel moves the list sideways
    list.addEventListener('wheel', function (e) {
      if (!desktop() || e.ctrlKey) return;
      var dx = e.deltaX, dy = e.deltaY;
      if (Math.abs(dy) <= Math.abs(dx)) return;
      var k = e.deltaMode === 1 ? 32 : (e.deltaMode === 2 ? list.clientWidth : 1);
      e.preventDefault();
      list.scrollLeft += dy * k;
    }, { passive: false });
    // desktop: mouse drag scrolls; a drag never navigates
    list.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0 || !desktop()) return;
      drag = { x: e.clientX, sl: list.scrollLeft, moved: false, id: e.pointerId };
    });
    window.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; list.classList.add('is-dragging'); try { list.setPointerCapture(e.pointerId); } catch (x) {} }
      if (drag.moved) { list.scrollLeft = drag.sl - dx; e.preventDefault(); }
    });
    function endDrag(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      if (drag.moved) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 0); }
      list.classList.remove('is-dragging');
      try { list.releasePointerCapture(drag.id); } catch (x) {}
      drag = null;
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    list.addEventListener('dragstart', function (e) { e.preventDefault(); });
    var rt = 0;
    window.addEventListener('resize', function () {
      if (!isOpen()) return;
      clearTimeout(rt);
      rt = setTimeout(function () { root.classList.add('pbm--still'); layout(); fit(); void root.offsetWidth; root.classList.remove('pbm--still'); ensureVisible(active, true); }, 80);
    });
    function onMq() { if (!root) return; root.classList.add('pbm--still'); layout(); if (isOpen()) fit(); void root.offsetWidth; root.classList.remove('pbm--still'); }
    if (mqDesk) { if (mqDesk.addEventListener) mqDesk.addEventListener('change', onMq); else if (mqDesk.addListener) mqDesk.addListener(onMq); }
  }
  function focusables() {
    var n = root.querySelectorAll('button, a[href]:not([tabindex="-1"])'), out = [];
    for (var i = 0; i < n.length; i++) if (n[i].offsetWidth || n[i].offsetHeight || n[i].getClientRects().length) out.push(n[i]);
    return out;
  }
  function onKey(e) {
    if (!isOpen()) return;
    var k = e.key;
    if (k === 'Tab' || /^Arrow|^Home$|^End$/.test(k)) root.classList.add('pbm--kbd');
    if (k === 'Escape' || k === 'Esc') { e.preventDefault(); e.stopPropagation(); close(); return; }
    if (k === 'Tab') {
      // the dialog moves the focus itself (Safari would skip the links, and nothing may leave the dialog)
      var f = focusables(); if (!f.length) return;
      var i = f.indexOf(document.activeElement);
      var n = i < 0 ? (e.shiftKey ? f.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + f.length) % f.length;
      e.preventDefault();
      focusEl(f[n]); scrollFor(f[n]);
      return;
    }
    var nav = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: 'first', End: 'last' }[k];
    if (nav === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    var idx = links.indexOf(document.activeElement);
    if (idx < 0 && document.activeElement !== closeBtn) return;
    var to = nav === 'first' ? 0 : nav === 'last' ? links.length - 1 : Math.max(0, Math.min(links.length - 1, (idx < 0 ? -1 : idx) + nav));
    e.preventDefault();
    focusEl(links[to]);
    scrollFor(links[to]);
  }
  function scrollFor(a) {
    if (!a || !a._li) return;
    var i = lis.indexOf(a._li);
    if (desktop()) { if (i >= 0) ensureVisible(i); }
    else { try { a.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (x) {} }
  }

  // the focus can be outside the dialog (a click on an empty spot, a browser that skipped it): Escape and Tab still work
  document.addEventListener('keydown', function (e) {
    if (!isOpen() || !root || root.contains(e.target)) return;
    if (e.key === 'Escape' || e.key === 'Esc' || e.key === 'Tab') onKey(e);
  }, true);

  // the mouse, from load on: a pointermove is real only when its position differs from the last known one (pointerdown /
  // up / move) both in the window and on the screen. WebKit sends pointermoves when content scrolls under a resting
  // pointer: same window position, but a screen position computed without the window's offset, so the screen alone
  // would count it as a movement; a zoom moves the window position without a movement on the screen. The first event
  // after a menu was built used to count as a movement (no baseline): the baseline now exists from load on.
  var ptrS = null;
  function trackPtr(e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var cx = e.clientX, cy = e.clientY, sx = e.screenX, sy = e.screenY;
    var moved = !!ptr && (ptr[0] !== cx || ptr[1] !== cy);
    var screenKnown = !!ptrS && !!(sx || sy) && !!(ptrS[0] || ptrS[1]);
    ptrReal = e.type === 'pointermove' && moved && (!screenKnown || ptrS[0] !== sx || ptrS[1] !== sy);
    ptr = [cx, cy]; ptrS = [sx, sy];
  }
  window.addEventListener('pointermove', trackPtr, true);
  window.addEventListener('pointerdown', trackPtr, true);
  window.addEventListener('pointerup', trackPtr, true);

  // any [data-pb-menu-open] element opens the menu: a click (Enter on a link), and Space as on a button
  function triggerOf(t) { return t && t.closest ? t.closest('[data-pb-menu-open]') : null; }
  function expanded(on) {
    var ts = document.querySelectorAll('[data-pb-menu-open]');
    for (var i = 0; i < ts.length; i++) {
      if (ts[i].getAttribute('aria-haspopup') !== 'dialog') ts[i].setAttribute('aria-haspopup', 'dialog');
      ts[i].setAttribute('aria-expanded', on ? 'true' : 'false');
    }
  }
  document.addEventListener('click', function (e) {
    var t = triggerOf(e.target);
    if (!t) return;
    e.preventDefault();
    open({ opener: t });
  }, true);
  var spaceOn = null;
  document.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Spacebar') return;
    var t = triggerOf(e.target);
    if (!t || t !== e.target || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault(); // no page scroll
    if (!e.repeat) spaceOn = t;
  }, true);
  // a button acts on the key's release (the focus then moves into the menu without a stray key going with it)
  document.addEventListener('keyup', function (e) {
    if (e.key !== ' ' && e.key !== 'Spacebar') return;
    var t = spaceOn; spaceOn = null;
    if (!t || t !== e.target) return;
    e.preventDefault();
    open({ opener: t });
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { expanded(isOpen()); });
  else expanded(false);
  // the stylesheet is small: request it now, so the first open does not wait for it
  try { cssLink(); } catch (e) {}

  window.PBMenu = {
    open: function (o) { open(o); },
    close: function (o) { close(o); },
    toggle: function (o) { if (isOpen()) close(o); else open(o); },
    isOpen: isOpen
  };
  fire('pb-menu-ready');
})();
