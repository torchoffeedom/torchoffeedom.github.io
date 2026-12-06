/* Feedom cookie notice (EU ePrivacy and GDPR).
 *
 * feedom.world sets no cookies and runs no analytics or advertising. The notice tells visitors so and
 * remembers their answer in localStorage under "feedom-consent" as {choice: "all" | "essential", date}.
 * If optional tools are ever added, load them only when window.feedomConsent() returns "all".
 * Any element with data-cookie-open (the footer's "Cookie settings") shows the notice again.
 */
(function () {
  'use strict';
  var KEY = 'feedom-consent';
  var box = document.getElementById('cookie');
  if (!box) return;

  function read() {
    try { var v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.choice ? v : null; } catch (e) { return null; }
  }
  window.feedomConsent = function () { var v = read(); return v ? v.choice : null; };

  function open() { box.hidden = false; var b = box.querySelector('[data-cookie="all"]'); if (b) b.focus({ preventScroll: true }); }
  function close() { box.hidden = true; }

  Array.prototype.forEach.call(box.querySelectorAll('[data-cookie]'), function (btn) {
    btn.addEventListener('click', function () {
      try { localStorage.setItem(KEY, JSON.stringify({ choice: btn.getAttribute('data-cookie'), date: new Date().toISOString() })); } catch (e) { /* storage off: ask again next time */ }
      close();
    });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-cookie-open]'), function (el) {
    el.addEventListener('click', function (e) { e.preventDefault(); open(); });
  });
  if (!read()) open();
})();
