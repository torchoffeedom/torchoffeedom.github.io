/* Feedom website script (home page only).
 *
 * Jobs: the mobile menu, the store and payment links, the email sign-up, then the 5-question survey.
 *
 * THE SETTINGS (CONFIG below)
 *   live: true    -> emails and answers go to the Feedom Supabase project (Frankfurt) through two
 *                    functions, join_waitlist and save_waitlist_survey (migration 20261120000001_waitlist.sql).
 *   live: false   -> draft mode. Nothing is sent anywhere. Test entries are kept in this browser only
 *                    (localStorage, key "feedom-waitlist-draft") and a dark note shows at the top of the page.
 *   stores        -> store page of each browser and phone. Empty: browsers say "Coming with the beta"
 *                    (Safari "In final testing"), iPhone "Coming in 2027", Android "Planned".
 *   plans         -> the prices on the Max and Pro cards. Keep them the same as PAYMENTS in
 *                    extension/src/background/config.js and as the plans at ExtensionPay. People pay inside
 *                    the extension (ExtensionPay with Stripe), so there is no payment link here.
 *   selling       -> false: the plan buttons lead to the beta sign-up and a note says the prices are planned.
 *                    true: the buttons say "Get Max", "Get Pro" and "Get Feedom", lead to Download, and the
 *                    note disappears. Set it to true only when the version with Free, Pro and Max is in the
 *                    stores and all its plans exist at ExtensionPay.
 *
 * The Supabase address and key below are public by design (the extension uses the same pair). The database
 * allows this key to call the two functions and nothing else: it cannot read the list.
 *
 * No cookies, no analytics. The survey token lives in memory only. The cookie notice (cookie.js) keeps
 * the visitor's choice in localStorage under "feedom-consent".
 */
(function () {
  'use strict';

  var CONFIG = {
    live: true,
    supabaseUrl: 'https://wcghlceaoepxgscvjewb.supabase.co',
    supabaseKey: 'sb_publishable_95UfNf7TE6ayqQBRcyGaDQ_wyA34b_Q',
    timeoutMs: 10000,
    stores: { chrome: 'https://chromewebstore.google.com/detail/feedom/icofjhenlhakbioghajlklomeefidain', edge: '', firefox: '', safari: '', ios: '', android: '' },
    selling: false,
    plans: {
      max: { year: ['€24.99', 'a year, or €78 once and keep it'], month: ['€4.99', 'a month, or €78 once and keep it'] },
      pro: { year: ['€17.99', 'a year'], month: ['€2.99', 'a month'] }
    }
  };

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var screens = { landing: $('#landing'), confirm: $('#confirm'), thanks: $('#thanks') };
  var surveyToken = null;       // in memory only
  var joinedEmail = null;

  // ---------- mobile menu ----------
  (function () {
    var btn = $('.gnav-menu');
    var tray = $('#gnav-tray');
    if (!btn || !tray) return;
    btn.addEventListener('click', function () {
      var open = tray.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('a', tray).forEach(function (a) {
      a.addEventListener('click', function () { tray.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); });
    });
  })();

  // ---------- store links ----------
  (function () {
    var ua = navigator.userAgent;
    var mine = /iPhone|iPad/.test(ua) ? 'ios'
      : /Android/.test(ua) ? 'android'
      : /Firefox\//.test(ua) ? 'firefox'
      : /Edg\//.test(ua) ? 'edge'
      : /Chrome\//.test(ua) ? 'chrome'
      : /Safari\//.test(ua) ? 'safari' : '';
    var anyLive = false;
    $$('.store[data-store]').forEach(function (a) {
      var key = a.getAttribute('data-store');
      var url = CONFIG.stores[key];
      if (url) {
        anyLive = true;
        a.href = url;
        a.classList.remove('is-soon', 'is-testing', 'is-year', 'is-planned');
        if (key === 'ios' || key === 'android') a.classList.add('is-phone');
        a.classList.add('is-live');
        a.removeAttribute('aria-disabled');
        a.target = '_blank';
        a.rel = 'noopener';
      }
      if (key === mine) { a.classList.add('is-mine'); a.parentNode.insertBefore(a, a.parentNode.firstChild); }
    });
    if (anyLive) $('#download-lede').textContent = 'On Chrome today. Other browsers and phones next.';
  })();

  // ---------- pricing ----------
  (function () {
    // Yearly first; the two buttons switch every card.
    function showPrices(period) {
      Object.keys(CONFIG.plans).forEach(function (key) {
        var plan = CONFIG.plans[key][period];
        $('[data-price="' + key + '"]').textContent = plan[0];
        $('[data-per="' + key + '"]').textContent = plan[1];
      });
      $$('[data-bill]').forEach(function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-bill') === period ? 'true' : 'false');
      });
    }
    $$('[data-bill]').forEach(function (b) {
      b.addEventListener('click', function () { showPrices(b.getAttribute('data-bill')); });
    });
    showPrices('year');
    if (CONFIG.selling) {
      var labels = { max: 'Get Max', pro: 'Get Pro', free: 'Get Feedom' };
      $$('[data-buy]').forEach(function (a) {
        a.href = '#download';
        a.textContent = labels[a.getAttribute('data-buy')];
      });
      $('#plans-note').hidden = true;
    }
  })();

  // ---------- draft mode note ----------
  if (!CONFIG.live) $('#draft-note').hidden = false;

  // ---------- screens ----------
  function show(name, push) {
    Object.keys(screens).forEach(function (k) { screens[k].hidden = k !== name; });
    if (push) {
      try { history.pushState({ step: name }, '', name === 'landing' ? location.pathname + location.search : '#' + name); } catch (e) { /* file:// */ }
    }
    window.scrollTo(0, 0);
    if (name !== 'landing') screens[name].focus({ preventScroll: true });
  }
  function stepFromHash() {
    var h = (location.hash || '').replace('#', '');
    if (h === 'confirm' || h === 'thanks') {
      // In draft mode both screens can be previewed by address. In live mode only a real sign-up gets there.
      if (!CONFIG.live || (h === 'confirm' && surveyToken)) return h;
    }
    return 'landing';
  }
  window.addEventListener('popstate', function () { show(stepFromHash(), false); });
  if (stepFromHash() !== 'landing') show(stepFromHash(), false);

  // ---------- helpers ----------
  var EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
  function sourceTag() {
    var s = new URLSearchParams(location.search).get('src') || '';
    return /^[a-z0-9_-]{1,40}$/i.test(s) ? s.toLowerCase() : 'website';
  }
  function showError(form, msg) {
    var box = $('.wl-error', form);
    box.textContent = msg;
    box.hidden = !msg;
  }
  function draftSave(kind, payload) {
    try {
      var key = 'feedom-waitlist-draft';
      var list = JSON.parse(localStorage.getItem(key) || '[]');
      list.push({ kind: kind, at: new Date().toISOString(), data: payload });
      localStorage.setItem(key, JSON.stringify(list));
    } catch (e) { /* storage blocked: draft mode still shows the screens */ }
  }
  function rpc(fn, body) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, CONFIG.timeoutMs);
    return fetch(CONFIG.supabaseUrl + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CONFIG.supabaseKey },
      body: JSON.stringify(body),
      signal: ctl.signal
    }).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }, function (err) { clearTimeout(timer); throw err; });
  }

  // ---------- step 1: the email ----------
  $$('.wl-form').forEach(function (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      showError(form, '');
      var email = form.elements.email.value.trim();
      var trap = form.elements.website && form.elements.website.value;
      if (!EMAIL_RE.test(email)) {
        showError(form, 'Enter an email address like name@example.com.');
        form.elements.email.focus();
        return;
      }
      var btn = $('button[type="submit"]', form);
      var label = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Joining...';
      var done = function (token) {
        joinedEmail = email;
        surveyToken = token;
        btn.disabled = false;
        btn.textContent = label;
        show('confirm', true);
      };
      if (trap) { done(null); return; }                       // a bot filled the hidden field: look like success, send nothing
      if (!CONFIG.live) { draftSave('join', { email: email, source: sourceTag() }); done('draft'); return; }
      rpc('join_waitlist', { p_email: email, p_source: sourceTag() }).then(done, function () {
        btn.disabled = false;
        btn.textContent = label;
        showError(form, 'We could not reach the list. Check your connection and press the button again.');
      });
    });
  });

  // ---------- step 2: the five questions ----------
  var survey = $('#survey');
  survey.addEventListener('submit', function (ev) {
    ev.preventDefault();
    showError(survey, '');
    var answers = { version: 'survey-v1' };
    ['situation', 'result', 'price'].forEach(function (name) {
      var picked = $('input[name="' + name + '"]:checked', survey);
      if (picked) answers[name] = picked.value;
    });
    ['frustrations', 'tried'].forEach(function (name) {
      var picked = $$('input[name="' + name + '"]:checked', survey).map(function (i) { return i.value; });
      if (picked.length) answers[name] = picked;
    });
    var btn = $('button[type="submit"]', survey);
    var label = btn.textContent;
    var finish = function () { btn.disabled = false; btn.textContent = label; show('thanks', true); };

    if (!CONFIG.live) { draftSave('survey', { email: joinedEmail, answers: answers }); finish(); return; }
    if (!surveyToken) { showError(survey, 'Your session ended. Reload the page and join again to save your answers.'); return; }
    btn.disabled = true;
    btn.textContent = 'Saving...';
    rpc('save_waitlist_survey', { p_token: surveyToken, p_answers: answers }).then(finish, function () {
      btn.disabled = false;
      btn.textContent = label;
      showError(survey, 'We could not save your answers. Press the button again.');
    });
  });

  // ---------- share ----------
  $('#share-btn').addEventListener('click', function () {
    var note = $('#share-note');
    var url = location.origin + location.pathname;
    var data = { title: 'Feedom', text: 'Take back your digital freedom. Join the free Feedom beta.', url: url };
    if (navigator.share) { navigator.share(data).catch(function () { /* closed by the person */ }); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        function () { note.textContent = 'Link copied.'; },
        function () { note.textContent = url; }
      );
    } else { note.textContent = url; }
  });
})();
