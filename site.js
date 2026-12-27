// PersonPlease landing page. One continuous story: scroll drives the call on the phone.
// No dependencies. All dynamic text is set with textContent.
(function () {
  'use strict';
  var root = document.documentElement;
  root.classList.add('js');

  var $ = function (s) { return document.querySelector(s); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------------------------------------------------------------- story
  var story = $('#story');
  var stage = $('#stage');
  var clock = $('#holdClock');
  var nav = $('.nav');
  var sticky = $('#stickyCta');
  var STEPS = 7;
  var HOLD_SECONDS = 47 * 60 + 12; // example call: 47:12 on hold
  var lastStep = -1;
  var joinVisible = false;

  function fmt(sec) { var m = Math.floor(sec / 60), s = sec % 60; return m + ':' + (s < 10 ? '0' : '') + s; }

  function stepTop(i) {
    var range = story.offsetHeight - window.innerHeight;
    return story.offsetTop + range * ((i + 0.35) / STEPS);
  }

  function update() {
    var range = story.offsetHeight - window.innerHeight;
    var p = Math.min(1, Math.max(0, (window.scrollY - story.offsetTop) / range));
    stage.style.setProperty('--p', reduce ? 0 : p.toFixed(4));
    var step = Math.min(STEPS - 1, Math.floor(p * STEPS));
    if (step !== lastStep) { stage.setAttribute('data-step', String(step)); lastStep = step; }
    var local = Math.min(1, Math.max(0, p * STEPS - 4));
    clock.textContent = fmt(step < 4 ? 0 : Math.round((step > 4 ? 1 : local) * HOLD_SECONDS));
    var pastStory = window.scrollY > story.offsetTop + story.offsetHeight - 80;
    nav.classList.toggle('solid', pastStory);
    sticky.hidden = !(window.scrollY > window.innerHeight * 0.6) || joinVisible;
  }

  var ticking = false;
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; update(); }); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  // Keyboard / screen-reader users: focusing something in a later step scrolls the story there.
  stage.addEventListener('focusin', function (e) {
    var beat = e.target.closest && e.target.closest('[data-b]');
    if (!beat) return;
    var b = Number(beat.getAttribute('data-b'));
    if (b !== lastStep) window.scrollTo({ top: stepTop(b), behavior: reduce ? 'auto' : 'smooth' });
  });
  var how = document.querySelector('a[href="#beat-1"]');
  if (how) how.addEventListener('click', function (e) { e.preventDefault(); window.scrollTo({ top: stepTop(1), behavior: reduce ? 'auto' : 'smooth' }); });

  // ---------------------------------------------------------------- reveals
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.2 });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
    new IntersectionObserver(function (entries) { joinVisible = entries[0].isIntersecting; onScroll(); }, { threshold: 0.1 }).observe($('#join'));
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('in'); });
  }

  // ---------------------------------------------------------------- larger text
  var KEY = 'pp-large-text';
  var toggle = $('#textToggle');
  function setLarge(on) { root.classList.toggle('text-large', on); toggle.setAttribute('aria-pressed', on ? 'true' : 'false'); }
  try { setLarge(localStorage.getItem(KEY) === '1'); } catch (e) { /* storage blocked */ }
  toggle.addEventListener('click', function () {
    var on = toggle.getAttribute('aria-pressed') !== 'true';
    setLarge(on);
    try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
    onScroll();
  });

  // ---------------------------------------------------------------- calculator
  var mins = $('#mins'), calls = $('#calls'), rate = $('#rate');
  function calc() {
    var m = Number(mins.value), c = Number(calls.value), r = Number(rate.value);
    var hours = (m * c * 12) / 60;
    $('#minsOut').textContent = m + ' minutes';
    $('#callsOut').textContent = c + (c === 1 ? ' call' : ' calls');
    $('#rateOut').textContent = '$' + r.toLocaleString('en-US') + ' an hour';
    $('#hoursYear').textContent = (hours < 10 ? hours.toFixed(1).replace(/\.0$/, '') : Math.round(hours)) + ' hours';
    // Value of the time spent on hold, rounded so it reads as the estimate it is.
    var value = hours * r, step = value >= 10000 ? 500 : value >= 1000 ? 100 : 10;
    $('#valueYear').textContent = '$' + (Math.round(value / step) * step).toLocaleString('en-US');
  }
  mins.addEventListener('input', calc);
  calls.addEventListener('input', calc);
  rate.addEventListener('input', calc);
  calc();

  // ---------------------------------------------------------------- billing toggle
  document.querySelectorAll('.bill-opt').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var period = btn.getAttribute('data-bill');
      document.querySelectorAll('.bill-opt').forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = el.getAttribute('data-' + period); });
    });
  });

  // ---------------------------------------------------------------- gift intent
  document.querySelectorAll('[data-intent="gift"]').forEach(function (a) {
    a.addEventListener('click', function () { var r = document.querySelector('input[name="for"][value="parent"]'); if (r) r.checked = true; });
  });

  // ---------------------------------------------------------------- waitlist + referral
  var form = $('#waitlist-form');
  var contact = $('#contact');
  var error = $('#contact-error');
  var submitError = $('#submit-error');
  var ref = new URLSearchParams(location.search).get('ref') || '';

  // First-touch source, e.g. "tiktok/rate" or "referral". Kept in this browser for 30 days so a visitor who
  // finds us on TikTok and signs up two days later still counts for TikTok. Only the campaign tag is stored.
  function sourceFromUrl() {
    var qs = new URLSearchParams(location.search);
    if (qs.get('utm_source')) return [qs.get('utm_source'), qs.get('utm_campaign'), qs.get('utm_content')].filter(Boolean).join('/');
    if (qs.get('ref')) return 'referral';
    try { var h = document.referrer && new URL(document.referrer).hostname; if (h && h !== location.hostname) return h; } catch (e) {}
    return '';
  }
  function firstTouch() {
    var now = sourceFromUrl(), KEY = 'pp-src';
    try {
      var saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (saved && Date.now() - saved.t < 30 * 864e5) return saved.s;
      if (now) localStorage.setItem(KEY, JSON.stringify({ s: now, t: Date.now() }));
    } catch (e) {}
    return now || 'direct';
  }
  firstTouch();

  function showError(on) { error.hidden = !on; contact.setAttribute('aria-invalid', on ? 'true' : 'false'); }
  contact.addEventListener('input', function () { if (contact.value.trim()) showError(false); });

  function mailTypo(v) {   // the likely address, or '' when nothing looks wrong
    var at = v.lastIndexOf('@'), typed = v.slice(at + 1).toLowerCase();
    var d = typed.replace(/\.(con|cmo|ocm|vom|xom|comm)$/, '.com')
      .replace(/^(gmial|gmal|gamil|gmai|gnail|gmaill|gmil|gmali)\.com$|^gmail\.(co|cm|om)$/, 'gmail.com')
      .replace(/^(yaho|yahooo|yhaoo|yahho)\.com$/, 'yahoo.com').replace(/^(hotmial|hotmal|hotmil|homail)\.com$/, 'hotmail.com')
      .replace(/^(outlok|outloo|outlock)\.com$/, 'outlook.com').replace(/^(iclod|icoud|iclould)\.com$/, 'icloud.com');
    return at > 0 && d !== typed ? v.slice(0, at + 1) + d : '';
  }
  var ask = document.createElement('p'), asked = '';
  ask.id = 'typo-ask'; ask.hidden = true; ask.setAttribute('role', 'status');
  error.parentNode.insertBefore(ask, error.nextSibling);

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var value = contact.value.trim();
    var looksOk = /\S+@\S+\.\S+/.test(value) || value.replace(/\D/g, '').length >= 10;
    if (!looksOk) { showError(true); contact.focus(); return; }
    showError(false);
    submitError.hidden = true;
    var better = mailTypo(value);
    ask.hidden = true;
    if (better && asked !== value) {   // ask once; pressing the button again keeps what they typed
      asked = value;
      ask.textContent = 'Did you mean ' + better + '? If yours is right, press Join early access again. ';
      var fix = document.createElement('button');
      fix.type = 'button'; fix.className = 'btn btn-outline'; fix.textContent = 'Yes, use ' + better;
      fix.addEventListener('click', function () { contact.value = better; form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
      ask.append(fix); ask.hidden = false;
      return;
    }
    var btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Saving…';
    var name = $('#first-name').value.trim();
    var who = (form.querySelector('input[name="for"]:checked') || {}).value || 'me';
    var code = Math.random().toString(36).slice(2, 8);
    var source = firstTouch();
    var thanks = function (position) {
      $('#thanks-title').textContent = name ? "You're on the list, " + name + '.' : "You're on the list.";
      $('#thanks-pos').textContent = position ? 'You’re number ' + position + ' in line. Your first call is free.' : 'We’ll tell you when it’s your turn. Your first call is free.';
      $('#share-link').value = location.origin + location.pathname + '?ref=' + encodeURIComponent(code) + '&utm_source=referral';
      form.hidden = true;
      $('#thanks').hidden = false;
      $('#thanks-title').focus();
    };
    var gform = form.getAttribute('data-gform');
    var sent;
    if (gform) {
      // Google Forms: a plain form post. The response can't be read (no-cors), so success = the request went out.
      var f = JSON.parse(form.getAttribute('data-gfields') || '{}');
      var body = new URLSearchParams();
      var add = function (k, v) { if (f[k]) body.append(f[k], v); };
      add('contact', value); add('firstName', name); add('for', who === 'parent' ? 'A parent or relative' : 'Me');
      add('ref', ref); add('code', code); add('source', source);
      sent = fetch(gform, { method: 'POST', mode: 'no-cors', body: body }).then(function () { thanks(); });
    } else {
      sent = fetch(form.getAttribute('data-endpoint'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: name, contact: value, for: who, ref: ref }),
      })
        .then(function (res) { if (!res.ok) throw new Error('status ' + res.status); return res.json(); })
        .then(function (data) { code = data.code || code; thanks(data.position); });
    }
    sent
      .catch(function () {
        submitError.textContent = "We couldn't save that just now. Please try again in a minute, or email personpleaseai@gmail.com.";
        submitError.hidden = false;
      })
      .then(function () { btn.disabled = false; btn.textContent = 'Join early access'; });
  });

  // Phones: open the system share sheet (Messages, WhatsApp...). Most visitors arrive from a phone app.
  var shareBtn = $('#share-native');
  if (shareBtn && navigator.share) {
    shareBtn.hidden = false;
    shareBtn.addEventListener('click', function () {
      navigator.share({ title: 'PersonPlease', text: 'Skip their AI. Talk to a real person. Opening soon: PersonPlease waits on hold for you and rings you when a person answers. Join the free early-access list:', url: $('#share-link').value })
        .then(function () { $('#copied').textContent = 'Thanks for sharing.'; }, function () {});
    });
  }

  $('#copy-link').addEventListener('click', function () {
    var link = $('#share-link');
    link.select();
    var done = function () { $('#copied').textContent = 'Link copied. Send it to someone who hates hold music.'; };
    if (navigator.clipboard) navigator.clipboard.writeText(link.value).then(done, done); else { document.execCommand('copy'); done(); }
  });

  update();
  requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('ready'); }); });
})();
