/* Booking page behaviour around the Osmo form (the form's own script is untouched).
   Loaded after step-form.js: this file's top level runs before DOMContentLoaded, so saved answers are put
   into the fields before the form initialises; the DOMContentLoaded handler below runs after the form's own. */
(function () {
  "use strict";

  var KEY = "pb-book-v2"; /* v2 (2026-11-26): one Treatment step replaced Face + Body; v1 answers are ignored */
  /* opened as the home's overlay (same-origin iframe): no own language pill; x and logo close the overlay */
  try {
    if (window.self !== window.top && window.top.location.origin === window.location.origin) document.documentElement.classList.add("bk-framed");
  } catch (e) { /* cross-origin parent: behave as a standalone page */ }
  /* the chat with the studio (the contact page links the same address) */
  var IG = "https://ig.me/m/progettobenessere_milano";
  var root = document.querySelector("[data-step-form-init]");
  if (!root) return;
  var form = root.querySelector("form");
  var lang = document.documentElement.lang === "it" ? "it" : "en";
  var steps = Array.prototype.slice.call(root.querySelectorAll("[data-step-form-step]"));
  var lastIndex = steps.length - 1;
  var fields = Array.prototype.slice.call(form.querySelectorAll("input"));
  var FIELD_SEL = "input:not([type='hidden'], [type='submit'], [type='button']), select, textarea"; /* as the form's own */
  var restartBtn = document.querySelector("[data-bk-restart]");
  var stamp = root.querySelector("[data-bk-stamp]");
  var messageBox = root.querySelector("[data-bk-message]");
  var copiedLine = root.querySelector("[data-bk-copied]");
  var shareBtn = root.querySelector("[data-bk-share]");
  var liveStep = root.querySelector("[data-bk-live]");
  var liveCount = root.querySelector("[data-bk-count-live]");
  var GAP = 450; /* ms after a step change in which a second Next, Enter or tap is ignored */
  var reduceMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  function reduced() { return !!(reduceMQ && reduceMQ.matches); }
  function now() { return window.performance && performance.now ? performance.now() : Date.now(); }

  /* the page opens at its top on a reload (the saved step is restored, the old scroll position is not) */
  try { if ("scrollRestoration" in history) history.scrollRestoration = "manual"; } catch (e) { /* ignore */ }

  function loadRaw() {
    try { return sessionStorage.getItem(KEY); } catch (e) { return null; }
  }
  function save(state) {
    var s = JSON.stringify(state);
    try { sessionStorage.setItem(KEY, s); } catch (e) { /* storage blocked: page still works */ }
  }
  function clear() {
    try { sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ }
  }
  function isStep(n) { return typeof n === "number" && isFinite(n) && Math.floor(n) === n && n >= 0 && n <= lastIndex; }
  /* a saved record is used only when its step numbers are whole numbers in range */
  function parseSaved(raw) {
    var s;
    try { s = JSON.parse(raw || "null"); } catch (e) { return null; }
    if (!s || typeof s !== "object" || Array.isArray(s)) return null;
    if (s.values != null && (typeof s.values !== "object" || Array.isArray(s.values))) return null;
    if (!isStep(s.step) || (s.furthest !== undefined && !isStep(s.furthest))) return null;
    return s;
  }

  function currentIndex() {
    for (var i = 0; i < steps.length; i++) if (!steps[i].inert && steps[i].getAttribute("data-step-form-status") === "active") return i;
    var el = root.querySelector("[data-step-form-current]");
    var n = el ? parseInt(el.textContent, 10) : 1;
    return isNaN(n) ? 0 : n - 1;
  }

  /* phone: plain spaces for every kind of space (a pasted number often has non-breaking ones), no zero-width marks */
  var phoneField = form.elements.phone, nameField = form.elements.name;
  function normPhone(v) { return String(v || "").replace(/[\u200B-\u200D\u2060\uFEFF]/g, "").replace(/\s/g, " "); }
  function phoneValue() { return phoneField ? normPhone(phoneField.value).trim() : ""; }
  /* 6 to 15 digits; only digits, spaces and + ( ) . / - */
  function phoneOk(v) {
    var d = (v.match(/[0-9]/g) || []).length;
    return /^[0-9 +().\/-]+$/.test(v) && d >= 6 && d <= 15;
  }

  function collect() {
    var values = {};
    fields.forEach(function (f) {
      if (f.type === "checkbox") { if (f.checked) values[f.name] = true; }
      else if (f.type === "radio") { if (f.checked) values[f.name] = f.value; }
      else {
        var v = f === phoneField ? phoneValue() : f.value;
        if (v) values[f.name] = v;
      }
    });
    return values;
  }

  /* the six treatments + the first consultation: checkbox value = id; the message to the studio is Italian */
  var TREATMENT_IT = {
    "treatment-1": "Trattamento 1", "treatment-2": "Trattamento 2", "treatment-3": "Trattamento 3", "treatment-4": "Trattamento 4", "treatment-5": "Trattamento 5", "treatment-6": "Trattamento 6",
    "consultation": "Prima consulenza",
  };
  var treatmentBoxes = fields.filter(function (f) { return f.type === "checkbox" && f.name.indexOf("treatment-") === 0; });

  var savedRaw = loadRaw();
  var saved = parseSaved(savedRaw);
  var furthest = 0;
  var linear = !!(saved && saved.linear); /* after Back, Next goes on in order (see the click guard below) */
  var startedAt = new Date();

  /* 1. put saved answers into the fields (also resets values a browser may restore on its own); a field the visitor
     already typed into or ticked before this script arrived (slow connection) keeps the visitor's answer */
  var touched = window.__bkTouched || {};
  var applied = {}; /* text values this script put in */
  fields.forEach(function (f) {
    if (touched[f.name]) return;
    var v = saved && saved.values ? saved.values[f.name] : undefined;
    if (f.type === "checkbox") f.checked = v === true;
    else if (f.type === "radio") f.checked = v === f.value;
    else applied[f.name] = f.value = typeof v === "string" ? v : "";
  });

  /* ?t=wrinkles (or several ids joined by commas): exactly those treatments are ticked, the other saved answers stay;
     unknown ids are ignored; then "t" leaves the address */
  var presetApplied = false;
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.has("t")) {
      var wanted = (params.get("t") || "").split(",").map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
      var known = wanted.filter(function (id) { return treatmentBoxes.some(function (b) { return b.value === id; }); });
      if (known.length) {
        treatmentBoxes.forEach(function (b) { b.checked = known.indexOf(b.value) !== -1; });
        presetApplied = true;
      }
      params.delete("t");
      var qs = params.toString();
      history.replaceState(history.state, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
    }
  } catch (e) { /* old browser: the form still works without the preselection */ }

  /* the name in the questions: without a name the ", name" group disappears; after a name that already ends with
     a full stop (or ! ? …) the sentence's own full stop is dropped ("Nice to meet you, Anna M. Which ...") */
  function endsWithStop(s) { return /[.!?…]$/.test(s); }
  function nameGroups() {
    var name = nameField ? nameField.value.trim() : "", stop = endsWithStop(name);
    Array.prototype.forEach.call(root.querySelectorAll("[data-bk-name]"), function (el) {
      el.classList.toggle("is-empty", !name);
    });
    /* nodes are looked up each time: the form rebuilds a question's markup after its animation; a question that is
       split for its animation right now is skipped (this runs again before every step change) */
    Array.prototype.forEach.call(root.querySelectorAll('[data-step-form-answer="name"]'), function (a) {
      var nx = a.nextElementSibling;
      if (!nx || !a.parentNode || !a.parentNode.hasAttribute("data-step-form-question")) return;
      var orig = nx.getAttribute("data-bk-after");
      if (orig === null) {
        if (nx.textContent.charAt(0) !== ".") return;
        orig = nx.textContent;
        nx.setAttribute("data-bk-after", orig);
      }
      var t = stop ? orig.slice(1) : orig;
      if (nx.textContent !== t) nx.textContent = t;
    });
  }
  nameGroups();

  /* phone: the page's own rule and message */
  var PHONE_MSG = lang === "it" ? "Usa solo cifre, spazi e + ( ) -, almeno 6 cifre." : "Use digits, spaces and + ( ) - only, at least 6 digits.";
  var phoneHint = document.getElementById("bk-phone-hint");
  var phoneHintText = phoneHint ? phoneHint.textContent : "";
  function checkPhone() {
    if (!phoneField) return;
    /* every refusal (empty, wrong characters, too few or too many digits) says the same thing in the page's language */
    phoneField.setCustomValidity(phoneOk(phoneValue()) ? "" : PHONE_MSG);
  }
  function phoneHintBad() {
    if (!phoneHint) return;
    phoneHint.setAttribute("role", "alert");
    phoneHint.textContent = PHONE_MSG;
    phoneHint.classList.add("is-bad");
  }
  function phoneHintReset() {
    if (phoneHint && phoneHint.classList.contains("is-bad")) { phoneHint.textContent = phoneHintText; phoneHint.classList.remove("is-bad"); phoneHint.removeAttribute("role"); }
  }
  if (phoneField) {
    phoneField.addEventListener("input", function () {
      var v = phoneField.value, n = normPhone(v);
      if (n !== v) {
        var pos = phoneField.selectionStart;
        var at = normPhone(v.slice(0, pos == null ? v.length : pos)).length;
        phoneField.value = n;
        try { phoneField.setSelectionRange(at, at); } catch (e) { /* ignore */ }
      }
      phoneHintReset(); checkPhone();
    });
    /* leaving the field: the number is kept trimmed (as it is stored and printed) */
    phoneField.addEventListener("blur", function () {
      var t = phoneValue();
      if (t !== phoneField.value) { phoneField.value = t; phoneField.dispatchEvent(new Event("input", { bubbles: true })); }
    });
    checkPhone();
  }
  /* the browser's own bubbles stay closed: every refusal is the page's own line (below) */
  form.addEventListener("invalid", function (ev) { ev.preventDefault(); }, true);

  /* polite announcements (screen readers); the same text twice is announced twice */
  function say(el, text) {
    if (!el) return;
    clearTimeout(el.__bkT);
    el.textContent = "";
    el.__bkT = setTimeout(function () { el.textContent = text; }, 60);
  }

  /* notes: a counter from 240 characters on; announced only at 250, 275, 290 and 300 */
  var notesField = form.elements.notes, notesCount = root.querySelector("[data-bk-count]");
  var COUNT_AT = [250, 275, 290, 300], lastCount = 0;
  function countNotes(announce) {
    if (!notesField || !notesCount) return;
    var n = notesField.value.length, max = parseInt(notesField.getAttribute("maxlength"), 10) || 300;
    var t = n >= 240 ? n + " / " + max : "";
    if (notesCount.textContent !== t) notesCount.textContent = t;
    if (announce === true && COUNT_AT.some(function (x) { return n >= x && lastCount < x; })) {
      say(liveCount, n + (lang === "it" ? " di " : " of ") + max + (lang === "it" ? " caratteri" : " characters"));
    }
    lastCount = n;
  }
  if (notesField) { notesField.addEventListener("input", function () { countNotes(true); }); countNotes(); }
  if (nameField) {
    nameField.addEventListener("blur", function () {
      var t = nameField.value.trim();
      if (t !== nameField.value) { nameField.value = t; nameField.dispatchEvent(new Event("input", { bubbles: true })); }
    });
  }

  /* the message to the studio: always Italian; field values hold the Italian wording */
  function lower(s) { return s.toLowerCase(); }
  function treatmentsIt() {
    return treatmentBoxes.filter(function (f) { return f.checked; }).map(function (f) { return TREATMENT_IT[f.value] || f.value; });
  }
  function picked(prefix) {
    return fields.filter(function (f) { return f.type === "checkbox" && f.checked && f.name.indexOf(prefix + "-") === 0; })
      .map(function (f) { return f.value; });
  }
  function buildMessage() {
    var name = (form.elements.name.value || "").trim();
    var treatments = treatmentsIt(), days = picked("day").map(lower);
    var time = fields.filter(function (f) { return f.type === "radio" && f.checked; }).map(function (f) { return lower(f.value); })[0];
    var phone = phoneValue();
    var notes = (form.elements.notes.value || "").trim();
    var lines = [(name ? "Buongiorno, sono " + name + (endsWithStop(name) ? "" : ".") : "Buongiorno.") + " Vorrei prenotare un appuntamento."];
    if (treatments.length) lines.push((treatments.length === 1 ? "Trattamento: " : "Trattamenti: ") + treatments.join(", ") + ".");
    if (days.length) lines.push("Giorni: " + days.join(", ") + ".");
    if (time) lines.push("Orario: " + time + ".");
    if (phone) lines.push("Telefono: " + phone + ".");
    if (notes) lines.push("Note: " + notes + (endsWithStop(notes) ? "" : "."));
    return lines.join("\n");
  }
  /* the box keeps the page's language for its name; the message itself is marked Italian */
  function setMessage(text) {
    if (!messageBox) return;
    messageBox.textContent = "";
    var s = document.createElement("span");
    s.setAttribute("lang", "it");
    s.textContent = text;
    messageBox.appendChild(s);
  }

  /* receipt: when the page was opened, in Milan time */
  var opened = root.querySelector("[data-bk-opened]");
  if (opened) {
    try {
      /* built by hand so every browser prints the same "26 NOV 2026, 00:53" */
      var MONTHS = lang === "it"
        ? ["GEN", "FEB", "MAR", "APR", "MAG", "GIU", "LUG", "AGO", "SET", "OTT", "NOV", "DIC"]
        : ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
      var parts = {};
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Rome", day: "2-digit", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).formatToParts(startedAt).forEach(function (p) { parts[p.type] = p.value; });
      var hh = ("0" + (parseInt(parts.hour, 10) % 24)).slice(-2);
      var month = MONTHS[parseInt(parts.month, 10) - 1];
      if (!month) throw new Error("month");
      opened.textContent = parts.day + " " + month + " " + parts.year + ", " + hh + ":" + parts.minute;
    } catch (e) { opened.textContent = startedAt.toISOString().slice(0, 16).replace("T", " "); }
  }

  function persist() {
    var values = collect();
    var step = currentIndex();
    furthest = Math.max(furthest, step);
    var has = Object.keys(values).length > 0 || step > 0;
    if (has) save({ values: values, step: step, furthest: furthest, linear: linear }); else clear();
    if (restartBtn) restartBtn.hidden = !has;
  }

  function pressStamp() {
    if (!stamp) return;
    stamp.classList.remove("is-on");
    void stamp.offsetWidth; // restart the animation
    stamp.classList.add("is-on");
  }
  function liftStamp() { if (stamp) stamp.classList.remove("is-on"); }

  /* after a step change: when the top of the new question is not comfortably on screen (above the top edge, or in
     the lower half), bring it to the top; never scroll when it is already in view */
  function keepQuestionInView() {
    var step = steps[currentIndex()];
    var q = step && step.querySelector("[data-step-form-question]");
    if (!q) return;
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var top = q.getBoundingClientRect().top, limit = vh * 0.5;
    if (top >= 8 && top <= limit) return;
    var y = (window.pageYOffset || document.documentElement.scrollTop || 0) + top;
    var to = y <= limit ? 0 : Math.max(0, Math.round(y - 16)); /* the page's top when the question is comfortable there */
    try { window.scrollTo({ top: to, left: 0, behavior: reduced() ? "auto" : "smooth" }); } catch (e) { window.scrollTo(0, to); }
  }

  var lastSeen = 0, changedAt = -1e9;
  function onStepChange(restoring) {
    var i = currentIndex();
    if (i === lastSeen) return;
    lastSeen = i;
    if (restoring !== true) changedAt = now();
    if (i === lastIndex) {
      setMessage(buildMessage());
      pressStamp();
    }
    persist();
    if (restoring !== true) say(liveStep, (lang === "it" ? "Passo " : "Step ") + (i + 1) + (lang === "it" ? " di " : " of ") + steps.length);
    keepQuestionInView();
  }

  /* a step is complete by the form's own rules (checked without asking the form, so no error look and no bubble) */
  function stepValid(step) {
    var fs = Array.prototype.slice.call(step.querySelectorAll(FIELD_SEL));
    if (!fs.every(function (f) { return f.checkValidity(); })) return false;
    var g = step.hasAttribute("data-validate") ? step.querySelector("[data-radiocheck-group]") : null;
    if (g) {
      var c = g.querySelectorAll("input:checked").length;
      if (c < (Number(g.getAttribute("min")) || 1) || c > (Number(g.getAttribute("max")) || Infinity)) return false;
    }
    return true;
  }
  function lineButtonFor(index) {
    var step = steps[index], label = step && step.getAttribute("data-step-form-step"), found = null;
    if (!label) return null;
    Array.prototype.some.call(root.querySelectorAll("[data-step-form-line]"), function (li) {
      var l = li.querySelector("[data-step-form-line-label]");
      if (!l || l.textContent !== label) return false;
      found = li.querySelector("[data-step-form-line-button]");
      return true;
    });
    return found;
  }
  function lineIndexOf(button) {
    var li = button.closest("[data-step-form-line]"), l = li && li.querySelector("[data-step-form-line-label]");
    if (!l) return -1;
    for (var i = 0; i < steps.length; i++) if (steps[i].getAttribute("data-step-form-step") === l.textContent) return i;
    return -1;
  }
  /* Next in order (after Back): the next step's receipt line does what Next does, with the next step as its target */
  function nextInOrderWanted() { return linear && currentIndex() < lastIndex && furthest > currentIndex() + 1; }
  function goNextInOrder() {
    var b = lineButtonFor(currentIndex() + 1);
    if (b && !b.disabled) { b.click(); return true; }
    return false;
  }

  /* --- one step per intended action (capture on window: before the form's own key handler on document) --- */
  var enterDownOn = null, inUse = false;
  function tooSoon() { return now() - changedAt < GAP; }
  function inForm(t) { return !!(t && t.nodeType === 1 && root.contains(t)); }
  document.addEventListener("focusin", function (ev) { inUse = root.contains(ev.target); });
  window.addEventListener("keydown", function (ev) {
    if (ev.key !== "Enter") return;
    var t = ev.target, onBody = t === document.body || t === document.documentElement;
    if (!inForm(t) && !onBody) return;
    nameGroups(); /* questions are right before the form may change the step */
    /* Enter that confirms a word being composed (Chinese, Japanese, Korean keyboards) is not "next" */
    if (ev.isComposing || ev.keyCode === 229) { ev.stopImmediatePropagation(); return; }
    /* held Enter, or a second Enter right after a step change */
    if (ev.repeat || tooSoon()) { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
    enterDownOn = currentIndex();
    /* the form would go to the furthest step: after Back go on in order instead */
    if (nextInOrderWanted() && (inForm(t) || (onBody && inUse)) && t.tagName !== "TEXTAREA" && !(t.closest && t.closest("button"))) {
      if (goNextInOrder()) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }
  }, true);
  window.addEventListener("keyup", function (ev) { if (ev.key === "Enter") enterDownOn = null; }, true);
  window.addEventListener("blur", function () { enterDownOn = null; });
  window.addEventListener("pointerdown", function () { enterDownOn = null; }, true);
  window.addEventListener("click", function (ev) {
    if (!ev.isTrusted || !inForm(ev.target)) return; /* this page's own clicks (restoring a step) pass */
    var t = ev.target;
    nameGroups();
    var submit = t.closest("button[type='submit'], [data-submit]");
    /* a second tap right after a step change lands on whatever the new step has under the finger: ignored; the
       final action never fires from an Enter that was pressed on the step before */
    if (tooSoon() || (submit && ev.detail === 0 && enterDownOn !== null && enterDownOn !== currentIndex())) {
      ev.preventDefault(); ev.stopImmediatePropagation(); return;
    }
    if (t.closest("[data-step-form-prev]")) { linear = true; return; }
    var lb = t.closest("[data-step-form-line-button]");
    if (lb) { if (!lb.disabled && lineIndexOf(lb) < currentIndex()) linear = false; return; }
    if (t.closest("[data-step-form-next]") && nextInOrderWanted() && goNextInOrder()) { ev.preventDefault(); ev.stopImmediatePropagation(); }
  }, true);

  document.addEventListener("DOMContentLoaded", function () {
    /* 2. the form has initialised: walk it to the saved step through its own Next buttons */
    var target = saved ? saved.step : 0;
    /* a treatment preselected from another page: a visitor who already gave a name lands on the Treatment step to see it */
    var treatmentIndex = treatmentBoxes.length ? steps.indexOf(treatmentBoxes[0].closest("[data-step-form-step]")) : -1;
    if (presetApplied && treatmentIndex > 0 && target > treatmentIndex && nameField && nameField.value.trim()) target = treatmentIndex;
    var far = saved && isStep(saved.furthest) ? Math.max(saved.furthest, target) : target;
    var guard = 0;
    while (currentIndex() < far && guard++ < steps.length) {
      var cur = currentIndex();
      /* an unanswered step stops the walk before the form is asked: no error look on a step not tried yet */
      if (!stepValid(steps[cur])) break;
      var btn = steps[cur].querySelector("[data-step-form-next]");
      if (!btn) break;
      btn.click();
      if (currentIndex() === cur) break; // a step refused: stay there
    }
    furthest = Math.max(furthest, currentIndex());
    /* then back to the step the visitor was on, through the receipt line's own button */
    if (currentIndex() > target) {
      var lb = lineButtonFor(target);
      if (lb) lb.click();
    }
    lastSeen = -1;
    onStepChange(true);
    if (restartBtn) restartBtn.hidden = !saved;

    /* the stamp sits over the receipt's foot (barcode and date), never over the answers */
    var foot = root.querySelector(".step-form__receipt-foot");
    if (stamp && foot && stamp.parentNode !== foot) foot.appendChild(stamp);

    var counter = root.querySelector("[data-step-form-current]");
    if (counter && "MutationObserver" in window) {
      new MutationObserver(function () { onStepChange(); }).observe(counter, { childList: true, characterData: true, subtree: true });
    }

    function changed() {
      nameGroups();
      liftStamp();
      copiedLine.textContent = "";
      if (currentIndex() === lastIndex) setMessage(buildMessage());
      persist();
    }
    form.addEventListener("input", changed);
    form.addEventListener("change", changed);

    /* Refusals: the form marks a field aria-invalid="true" only when it refuses to leave a step; then the page says
       why in its own words (role=alert). A valid answer clears the line; leaving the step clears the refusal (never
       while the counter still shows that step). */
    function wireRefusal(step, show, isFixed, clearLine) {
      if (!step || !("MutationObserver" in window)) return;
      new MutationObserver(function (records) {
        if (!records.some(function (r) { return r.target.getAttribute("aria-invalid") === "true"; })) return;
        if (isFixed()) return;
        show();
      }).observe(step, { attributes: true, attributeFilter: ["aria-invalid"], subtree: true });
      var onAnswer = function () { if (isFixed()) clearLine(); };
      step.addEventListener("input", onAnswer);
      step.addEventListener("change", onAnswer);
      var stepNum = steps.indexOf(step) + 1;
      if (counter && stepNum > 0) {
        new MutationObserver(function () {
          if (parseInt(counter.textContent, 10) === stepNum) return;
          clearLine();
          Array.prototype.forEach.call(step.querySelectorAll("[aria-invalid]"), function (el) { el.removeAttribute("aria-invalid"); });
        }).observe(counter, { childList: true, characterData: true, subtree: true });
      }
    }
    function lineRefusal(alertEl, msg, focusFirst) {
      if (!alertEl) return;
      var step = alertEl.closest("[data-step-form-step]");
      wireRefusal(step, function () {
        alertEl.textContent = msg;
        var first = focusFirst && step.querySelector(FIELD_SEL);
        if (first) first.focus({ preventScroll: true });
      }, function () { return stepValid(step); }, function () { alertEl.textContent = ""; });
    }
    var it = lang === "it";
    lineRefusal(root.querySelector("[data-bk-name-alert]"), it ? "Scrivi il tuo nome per continuare." : "Tell us your name to go on.", true);
    lineRefusal(root.querySelector("[data-bk-treatment-alert]"), it ? "Scegli almeno un trattamento." : "Pick at least one treatment.", true);
    lineRefusal(root.querySelector("[data-bk-days-alert]"), it ? "Scegli almeno un giorno." : "Pick at least one day.", true);
    lineRefusal(root.querySelector("[data-bk-time-alert]"), it ? "Scegli una fascia oraria." : "Pick a time of day.", true);
    if (phoneField) {
      var phoneStep = phoneField.closest("[data-step-form-step]");
      wireRefusal(phoneStep, phoneHintBad, function () { return phoneOk(phoneValue()); }, phoneHintReset);
    }

    if (shareBtn && navigator.share) {
      shareBtn.hidden = false;
      shareBtn.addEventListener("click", function () {
        navigator.share({ text: buildMessage() }).catch(function () { /* dismissed */ });
      });
    }

    /* "Start again" asks once: the first tap turns it into the question for 4 seconds, a second tap then clears */
    if (restartBtn) {
      var restartLabel = restartBtn.textContent, askTimer = 0, askedAt = 0;
      var ASK = it ? "Cancellare tutte le risposte?" : "Clear all answers?";
      var unask = function () {
        clearTimeout(askTimer); askTimer = 0;
        restartBtn.textContent = restartLabel;
        restartBtn.classList.remove("is-asking");
      };
      restartBtn.addEventListener("click", function () {
        if (!askTimer) {
          restartBtn.textContent = ASK;
          restartBtn.classList.add("is-asking");
          askedAt = now();
          askTimer = setTimeout(unask, 4000);
          return;
        }
        if (now() - askedAt < GAP) return; /* a double tap is one tap */
        unask();
        clear();
        window.location.replace(window.location.pathname);
      });
    }

    /* keep answers when switching language */
    Array.prototype.forEach.call(document.querySelectorAll("[data-bk-lang]"), function (a) {
      a.addEventListener("click", persist);
    });

    window.__bkReady = true;
  });

  /* back from the back-forward cache (browser Back after a language switch): the answers may have changed on the
     other page meanwhile, so the page loads again and shows the newest ones. Always, because a restored page cannot
     be trusted to see them: Firefox keeps serving it its old copy of sessionStorage (measured: still old 1.5 s later),
     and one more answer there would write the old state over the newer one. */
  window.addEventListener("pageshow", function (ev) {
    if (ev.persisted) { try { window.location.reload(); } catch (e) { /* ignore */ } }
  });
  /* Firefox: a page with an unload listener stays out of the back-forward cache, so Back loads it afresh and it reads
     the current answers (reloading a restored page was not enough: the reload kept the old copy too) */
  /* Firefox only: Chrome refuses unload listeners ("Permissions policy violation: unload is not allowed in this
     document" in its console) and does not need this one */
  if (/\bFirefox\//.test(navigator.userAgent)) window.addEventListener("unload", function () { /* nothing to do */ });
  /* Back to this page in Chromium: after this script put in the saved answers, the browser puts back the text the
     fields had when the visitor left (between DOMContentLoaded and load; tick boxes are opted out in the markup).
     The saved answers are newer: they go back in, unless the visitor typed meanwhile. */
  window.addEventListener("load", function () {
    var fixed = false;
    fields.forEach(function (f) {
      if (!(f.name in applied) || touched[f.name] || f.value === applied[f.name]) return;
      f.value = applied[f.name];
      fixed = true;
    });
    if (fixed) { checkPhone(); nameGroups(); countNotes(); }
  });

  function copyFallback(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function igLink(text) {
    var a = document.createElement("a");
    a.href = IG; a.target = "_blank"; a.rel = "noopener noreferrer";
    a.textContent = text;
    return a;
  }

  /* 3. send: copy the Italian message and open the studio's Instagram chat (the form blocks invalid submits itself) */
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var text = buildMessage();
    setMessage(text);
    var openIG = function () {
      var win = window.open(IG, "_blank", "noopener");
      if (win) { try { win.opener = null; } catch (e) { /* ignore */ } }
    };
    /* copied: Instagram opens; the line keeps a link to the chat in case the new tab was blocked */
    var done = function () {
      copiedLine.textContent = lang === "it"
        ? "Messaggio copiato. Incollalo nella chat con lo studio. "
        : "Message copied. Paste it in the chat with the studio. ";
      copiedLine.appendChild(igLink(lang === "it" ? "Apri Instagram" : "Open Instagram"));
      openIG();
    };
    /* copying refused: Instagram stays closed; the message is selected and the line says what to do */
    var failed = function () {
      copiedLine.textContent = "";
      copiedLine.appendChild(document.createTextNode(lang === "it"
        ? "Il browser non ha permesso di copiarlo. Seleziona il messaggio qui sotto, copialo e poi "
        : "We could not copy it for you. Select the message below, copy it, then "));
      copiedLine.appendChild(igLink(lang === "it" ? "apri Instagram" : "open Instagram"));
      copiedLine.appendChild(document.createTextNode("."));
      try {
        var range = document.createRange();
        range.selectNodeContents(messageBox);
        var sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      } catch (e) { /* ignore */ }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { if (copyFallback(text)) done(); else failed(); });
    } else if (copyFallback(text)) done();
    else failed();
  });
})();

/* Back to the site: standalone, the round x and the logo are plain links to the home. Inside the home's
   overlay (same-origin iframe) they ask the parent to close it instead; Escape does the same (the parent
   also listens), unless a native picker is open. */
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("bk-framed")) {
    /* standalone, arrived from another page of this site (not a booking page): x and logo go back to it. The page of
       origin is remembered for the visit (this tab), so after a language switch or "Start again" they still lead there. */
    var FROM = "pb-book-from";
    var remember = function (href) {
      try { if (href) sessionStorage.setItem(FROM, href); else sessionStorage.removeItem(FROM); } catch (e) { /* ignore */ }
    };
    try {
      var ref = document.referrer ? new URL(document.referrer) : null;
      var sameSite = ref && ref.origin === window.location.origin;
      var fromBook = sameSite && /^\/(fr\/)?book(\/|$)/.test(ref.pathname);
      var href = null, goBack = false, navType = "";
      try { var nav = performance.getEntriesByType("navigation")[0]; navType = nav ? nav.type : ""; } catch (e) { /* old browser */ }
      /* a reload (Firefox drops the referrer there) or Back/Forward to this page: same visit */
      var again = !ref && (navType === "reload" || navType === "back_forward");
      if (sameSite && !fromBook && window.history.length >= 2) { href = ref.href; goBack = true; remember(href); }
      else if (fromBook || again) {
        try { href = sessionStorage.getItem(FROM); } catch (e) { href = null; }
        if (href) { var u = new URL(href, window.location.href); if (u.origin !== window.location.origin) href = null; }
      } else remember(null); /* opened directly or in a new tab: the x leads home */
      if (!href) return;
      var it = document.documentElement.lang === "it";
      Array.prototype.forEach.call(document.querySelectorAll("a.bk-close, a.bk-brand"), function (a) {
        a.href = href;
        a.removeAttribute("target");
        if (a.classList.contains("bk-close")) a.setAttribute("aria-label", it ? "Torna alla pagina precedente" : "Back to the previous page");
      });
      if (!goBack) return; /* remembered page: a plain link (the history now holds the other booking page) */
      document.addEventListener("click", function (ev) {
        var a = ev.target && ev.target.closest && ev.target.closest("a.bk-close, a.bk-brand");
        if (!a) return;
        if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
        ev.preventDefault();
        window.history.back();
      }, true);
    } catch (e) { /* keep the plain links */ }
    return;
  }
  function close() {
    try { window.parent.postMessage({ type: "pb-book-close" }, window.location.origin); } catch (e) { /* ignore */ }
    /* direct path, in case the message is lost (same-origin parent) */
    try { window.parent.dispatchEvent(new window.parent.CustomEvent("pb-book-close")); } catch (e) { /* ignore */ }
    /* fallback: if the layer is still there and not closing 800 ms later, leave it by loading the home in the
       whole tab (when the close works, this frame is removed and the timer dies with it) */
    setTimeout(function () {
      try {
        if (window.parent === window) return;
        var fe = window.frameElement;
        if (!fe || !fe.isConnected) return;
        var lay = fe.closest ? fe.closest(".rs-book") : null;
        if (lay && !lay.classList.contains("is-in")) return; /* the parent is closing it */
        window.top.location.href = document.documentElement.lang === "it" ? "/fr/" : "/";
      } catch (e) { /* ignore */ }
    }, 800);
  }
  document.addEventListener("click", function (ev) {
    var a = ev.target && ev.target.closest && ev.target.closest("a.bk-close, a.bk-brand");
    if (!a) return;
    if (ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
    close();
  }, true);
})();
