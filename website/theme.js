// Light/dark toggle. The page head sets data-theme from localStorage before first paint; this handles clicks.
(function () {
  var KEY = 'rl-theme';
  var root = document.documentElement;
  function effective() {
    var t = root.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  function label() {
    var next = effective() === 'light' ? 'dark' : 'light';
    var buttons = document.querySelectorAll('.theme-toggle');
    for (var i = 0; i < buttons.length; i++) buttons[i].setAttribute('aria-label', 'Switch to ' + next + ' theme');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.theme-toggle');
    if (!b) return;
    var next = effective() === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(KEY, next); } catch (_) {}
    label();
  });
  label();
})();

// Narrow-screen nav menu. Listeners sit on document and look nodes up per event, so React hydration can't strand them.
(function () {
  function toggle() { return document.querySelector('.nav__toggle'); }
  function isOpen() { var t = toggle(); return !!t && t.getAttribute('aria-expanded') === 'true'; }
  function set(open) {
    var t = toggle();
    var menu = document.getElementById('nav-menu');
    if (!t || !menu) return;
    t.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    if (open) menu.querySelector('a').focus();
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('.nav__toggle')) set(!isOpen());
    else if (isOpen() && (e.target.closest('#nav-menu a') || !e.target.closest('#nav-menu'))) set(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !isOpen()) return;
    set(false);
    toggle().focus();
  });
  document.addEventListener('focusin', function (e) {
    if (isOpen() && !e.target.closest('.nav')) set(false);
  });
  window.matchMedia('(min-width: 72.01rem)').addEventListener('change', function (e) { if (e.matches) set(false); });
})();
