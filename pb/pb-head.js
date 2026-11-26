/* pb-head.js: keeps the <head> of the compiled app's pages on the studio's own values.
 *
 * The compiled app writes its own title, description, canonical, hreflang, og:*, twitter:*, icons and JSON-LD
 * (the original microsite's) when it hydrates and after its client-side navigations. This script puts the studio's
 * values back each time the head changes: one MutationObserver on <head>, no timers. Every write is skipped when
 * the value is already right, and the records of our own writes are dropped, so the observer settles after one pass.
 * If something keeps fighting (more than 40 writing passes within 2 s), the observer disconnects.
 *
 * Values: the JSON block #pb-head-data written by build/site-gen/home_head.py from src/data/site.json (one source).
 *   home  {path: lang}               the home routes
 *   en|it {title, tags: [[tag, keyAttrs, valueAttrs]]}; valueAttrs.text = element text (JSON-LD)
 *   only  [selector]                 elements of these kinds that are not one of the tags above are removed
 * The home routes get exactly that (title included).
 *
 * Service pages (2026-11-27): the six treatments are the app's chapter pages, at /treatments/<id>/ (and, before the
 * conversion, at /chapters/<slug>/; window.PBRoute in replica-scope.js maps both, a copy of that rule is below for a
 * page where this script runs first). There the title, description, keywords, og:title, og:description,
 * twitter:title and twitter:description stay the page's own (they come from its data and follow every in-app step);
 * what names the site is ours: og:site_name / apple-mobile-web-app-title = the studio's name (the original's author tag
 * goes), canonical and og:url = /treatments/<id>/ (an article: /treatments/<id>/<article>/; /fr/... in Italian;
 * absolute once site.json has siteUrl), hreflang en / it / x-default (the same rules as chapters.py's page head),
 * og:locale, one robots tag, twitter:card, og:image and twitter:image (the page's own picture unless it is one of the
 * original microsite's share cards or off-site: then images/pb/og-<id>.jpg), the studio's JSON-LD, icons and manifest;
 * og:image:secure_url, twitter:image:src, any other hreflang and any other JSON-LD go. The studio's name, the site
 * address (from the x-default link), the JSON-LD and the icon tags are read from #pb-head-data whatever page wrote it
 * (the home's block, or one a converter wrote into the service page); without that block the safe values are the
 * name "Progetto Benessere", relative addresses, a JSON-LD with the name only, and the app's own icon tags.
 * A home route on a page without a block that covers it (reached in-app from such a service page) reads the home's
 * own block once (GET /, the #pb-head-data in it) and then gets exactly the home's head; until that arrives, or if it
 * cannot, it gets the site tags above for / or /fr/. On every other route of the compiled app it does nothing.
 */
(function () {
  'use strict';
  if (window.__pbHead) return;
  window.__pbHead = 1;
  var d = document, h = d.head, cfg = null, homeCfg = null, homeAsked = false, mo, busy = false, dead = false, hits = [];
  if (!h) return;
  try {
    var src = d.getElementById('pb-head-data');
    if (src) cfg = JSON.parse(src.textContent);
  } catch (e) { cfg = null; }

  var NAME = 'Progetto Benessere';
  var ORDER = ['life-story', 'human-story', 'wellness-story', 'science-story', 'business-story', 'tech-story'];
  var SITE_ONLY = ['meta[name="author"]', 'meta[name="robots"]', 'meta[name="apple-mobile-web-app-title"]',
    'meta[property="og:site_name"]', 'meta[property="og:url"]', 'meta[property="og:locale"]', 'meta[property="og:type"]',
    'meta[property="og:image"]', 'meta[property="og:image:secure_url"]', 'meta[name="twitter:card"]',
    'meta[name="twitter:image"]', 'meta[name="twitter:image:src"]', 'link[rel="canonical"]',
    'link[rel="alternate"][hreflang]', 'script[type="application/ld+json"]'];
  var ICON_RELS = { icon: 1, 'shortcut icon': 1, 'apple-touch-icon': 1, manifest: 1 };

  function path() {
    var p = location.pathname.replace(/\/index\.html$/, '/');
    if (p.charAt(p.length - 1) !== '/') p += '/';
    return p;
  }
  // the home's values: from this page's block when it covers the route, else from the home's own block (fetched once)
  function homeConf() {
    var p = path(), srcs = [cfg, homeCfg];
    for (var i = 0; i < srcs.length; i++) {
      var c = srcs[i];
      if (c && c.home && Object.prototype.hasOwnProperty.call(c.home, p) && c[c.home[p]]) return { c: c[c.home[p]], only: c.only || [] };
    }
    return null;
  }
  function askHome() {
    if (homeAsked || !window.fetch) return;
    homeAsked = true;
    try {
      fetch('/', { credentials: 'same-origin' }).then(function (r) { return r && r.ok ? r.text() : ''; }).then(function (t) {
        var m = /<script\b[^>]*\bid="pb-head-data"[^>]*>([\s\S]*?)<\/script>/.exec(t || '');
        if (!m) return;
        var c = JSON.parse(m[1]);
        if (c && c.home) { homeCfg = c; run(); }
      }).catch(function () {});
    } catch (e) {}
  }
  function treatment() {
    try { if (window.PBRoute && typeof window.PBRoute.treatment === 'function') return window.PBRoute.treatment() || ''; } catch (e) {}
    var p = location.pathname, m, ids = [];
    try { var T = window.PB && window.PB.treatments; if (T) for (var i = 0; i < T.length; i++) ids.push(T[i].id); } catch (e) {}
    m = /^\/(?:fr\/)?treatments\/([^\/?#]+)/.exec(p);
    if (m) return !ids.length || ids.indexOf(m[1]) >= 0 ? m[1] : '';
    m = /^\/(?:fr\/)?chapters\/([^\/?#]+)/.exec(p);
    if (m) { var k = ORDER.indexOf(m[1]); if (k >= 0) return ids[k] || ('treatment-' + (k + 1)); }
    return '';
  }

  function q(v) { return '"' + String(v).replace(/["\\]/g, '\\$&') + '"'; }

  // ---- what the data block says about the site (whichever page's block it is) -------------------------------------
  function cfgTags() {
    if (!cfg) return [];
    var c = cfg[d.documentElement.lang && /^it/i.test(d.documentElement.lang) ? 'it' : 'en'] || cfg.en || cfg.it;
    return c && c.tags && c.tags.length ? c.tags : [];
  }
  function findTag(tags, tag, key) {
    for (var i = 0; i < tags.length; i++) {
      var t = tags[i];
      if (t[0] !== tag) continue;
      var ok = true;
      for (var k in key) if (!t[1] || t[1][k] !== key[k]) { ok = false; break; }
      if (ok) return t;
    }
    return null;
  }
  function site() {
    var tags = cfgTags(), s = { name: NAME, base: '', ld: null, icons: [] };
    var t = findTag(tags, 'meta', { property: 'og:site_name' }) || findTag(tags, 'meta', { name: 'apple-mobile-web-app-title' });
    if (t && t[2] && t[2].content) s.name = String(t[2].content);
    // the site's address: the x-default alternate is the English home (/, or siteUrl + "/")
    t = findTag(tags, 'link', { rel: 'alternate', hreflang: 'x-default' });
    var x = t && t[2] && t[2].href ? String(t[2].href) : '';
    if (/^https?:\/\//i.test(x)) s.base = x.replace(/\/+$/, '').replace(/\/fr$/, '');
    t = findTag(tags, 'script', { type: 'application/ld+json' });
    if (t && t[2] && typeof t[2].text === 'string' && !/loreal|l['’]or[ée]al/i.test(t[2].text)) s.ld = t[2].text;
    if (!s.ld) s.ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'BeautySalon', name: s.name });
    for (var i = 0; i < tags.length; i++) if (tags[i][0] === 'link' && tags[i][1] && ICON_RELS[tags[i][1].rel]) s.icons.push(tags[i]);
    return s;
  }
  function abs(base, p) { return base ? base + p : p; }
  // the picture the page names for itself, unless it is the original microsite's (its share cards print its logo):
  // then ours, images/pb/og-<key>.jpg (1200 x 630, make_og.py / use_variant.py), with its type and size
  function image(base, key) {
    var el = h.querySelector('meta[property="og:image"]'), v = el ? el.getAttribute('content') || '' : '';
    var off = false;
    try { var u = new URL(v, location.href); off = u.origin !== location.origin && !(base && v.indexOf(base) === 0); } catch (e) { off = true; }
    if (!v || off || /\/images\/share\/|social-share|loreal/i.test(v)) return { src: abs(base, '/images/pb/og-' + key + '.jpg'), ours: true };
    return { src: v, ours: false };
  }
  // tail: the page's address without "/fr" ("/treatments/<id>/" or "/"); key: its share picture
  function siteConf(tail, key) {
    var it = /^\/fr(\/|$)/.test(location.pathname), s = site();
    var url = abs(s.base, (it ? '/fr' : '') + tail), im = image(s.base, key), img = im.src;
    var tags = [
      ['meta', { name: 'robots' }, { content: 'index, follow' }],
      ['meta', { name: 'apple-mobile-web-app-title' }, { content: s.name }],
      ['link', { rel: 'canonical' }, { href: url }],
      ['link', { rel: 'alternate', hreflang: 'en' }, { href: abs(s.base, tail) }],
      ['link', { rel: 'alternate', hreflang: 'it' }, { href: abs(s.base, '/fr' + tail) }],
      ['link', { rel: 'alternate', hreflang: 'x-default' }, { href: abs(s.base, tail) }],
      ['meta', { property: 'og:type' }, { content: 'website' }],
      ['meta', { property: 'og:site_name' }, { content: s.name }],
      ['meta', { property: 'og:locale' }, { content: it ? 'it_IT' : 'en_GB' }],
      ['meta', { property: 'og:url' }, { content: url }],
      ['meta', { property: 'og:image' }, { content: img }],
      ['meta', { name: 'twitter:card' }, { content: 'summary_large_image' }],
      ['meta', { name: 'twitter:image' }, { content: img }],
      ['script', { type: 'application/ld+json', id: 'pb-ld' }, { text: s.ld }]
    ];
    if (im.ours) tags.push(['meta', { property: 'og:image:type' }, { content: 'image/jpeg' }],
      ['meta', { property: 'og:image:width' }, { content: '1200' }], ['meta', { property: 'og:image:height' }, { content: '630' }]);
    var only = SITE_ONLY.slice();
    if (s.icons.length) {
      tags = tags.concat(s.icons);
      only.push('link[rel="icon"]', 'link[rel="shortcut icon"]', 'link[rel="apple-touch-icon"]', 'link[rel="manifest"]');
    }
    return { tags: tags, only: only };
  }

  // ---- write ------------------------------------------------------------------------------------------------------
  function put(c, only) {
    var changed = false, keep = [], i, j;
    for (i = 0; i < c.tags.length; i++) {
      var t = c.tags[i], key = t[1], val = t[2], sel = t[0], k;
      for (k in key) sel += '[' + k + '=' + q(key[k]) + ']';
      var list = h.querySelectorAll(sel), el = list[0];
      if (!el) {
        el = d.createElement(t[0]);
        for (k in key) el.setAttribute(k, key[k]);
        h.appendChild(el);
        changed = true;
      }
      for (j = 1; j < list.length; j++) { list[j].parentNode.removeChild(list[j]); changed = true; }
      for (k in val) {
        if (k === 'text') { if (el.textContent !== val[k]) { el.textContent = val[k]; changed = true; } }
        else if (el.getAttribute(k) !== val[k]) { el.setAttribute(k, val[k]); changed = true; }
      }
      // attributes the app added to an element it took over (e.g. sizes on the SVG icon) go
      for (j = el.attributes.length - 1; j >= 0; j--) {
        var n = el.attributes[j].name;
        if (n.indexOf('data-') !== 0 && !(n in key) && !(n in val)) { el.removeAttribute(n); changed = true; }
      }
      keep.push(el);
    }
    for (i = 0; i < only.length; i++) {
      var extra = h.querySelectorAll(only[i]);
      for (j = 0; j < extra.length; j++) {
        if (keep.indexOf(extra[j]) < 0) { extra[j].parentNode.removeChild(extra[j]); changed = true; }
      }
    }
    return changed;
  }

  function apply() {
    var hc = homeConf();
    if (hc) {
      var changed = false;
      if (d.title !== hc.c.title) { d.title = hc.c.title; changed = true; }
      return put(hc.c, hc.only) || changed;
    }
    var id = treatment(), sc = null;
    if (id) {
      // an article address keeps its own last segment (the converted pages keep the article slugs)
      var rest = /^\/(?:fr\/)?(?:treatments|chapters)\/[^\/]+\/([^\/?#]+)/.exec(location.pathname);
      sc = siteConf('/treatments/' + id + '/' + (rest ? rest[1] + '/' : ''), id);
    }
    else if (/^\/(fr\/?)?$/.test(location.pathname)) { askHome(); sc = siteConf('/', 'home'); }
    return sc ? put(sc, sc.only) : false;
  }

  function run() {
    if (busy || dead) return;
    busy = true;
    var changed = false;
    try { changed = apply(); } catch (e) {}
    if (mo) mo.takeRecords();          // our own writes are not news
    busy = false;
    if (!changed) return;
    var now = Date.now();
    hits.push(now);
    while (hits.length && now - hits[0] > 2000) hits.shift();
    if (hits.length > 40 && mo) { mo.disconnect(); dead = true; }
  }

  run();
  if (window.MutationObserver) {
    mo = new MutationObserver(run);
    mo.observe(h, { childList: true, subtree: true, attributes: true, characterData: true });
  }
  window.addEventListener('popstate', run);
  window.addEventListener('pageshow', run);
})();
