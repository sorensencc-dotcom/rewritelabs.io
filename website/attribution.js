// Remembers the first page of this visit so a signup can say which tagged link brought the reader.
// sessionStorage only: no cookie, gone when the tab closes. Only the path and UTM parameters are kept.
(function () {
  var KEY = 'rl-landing';
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

  function current() {
    var here = new URL(window.location.href);
    var query = new URLSearchParams();
    UTM.forEach(function (k) {
      var v = here.searchParams.get(k);
      if (v && /^[A-Za-z0-9._~-]{1,100}$/.test(v)) query.set(k, v);
    });
    var path = here.pathname.length > 200 ? '/' : here.pathname;
    var q = query.toString();
    return here.origin + path + (q ? '?' + q : '');
  }

  function stored() {
    try { return window.sessionStorage.getItem(KEY); } catch (_) { return null; }
  }

  // The first tagged landing wins. An untagged one is replaced by the first tagged page that follows it.
  var now = current();
  var first = stored();
  if (!first || (first.indexOf('?utm_') === -1 && now.indexOf('?utm_') !== -1)) {
    try { window.sessionStorage.setItem(KEY, now); } catch (_) {}
    first = now;
  }

  window.rlLandingUrl = function () { return stored() || first; };
})();
