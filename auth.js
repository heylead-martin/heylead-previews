/* Previews page scoping. There is no login here: Cloudflare Access on
 * previews.heylead.com is the only login. This script only limits which
 * folders a signed-in person sees (for example Oculogica staff see their own
 * folders). The email comes from Access (/cdn-cgi/access/get-identity).
 * Real access control is Cloudflare Access; this is cosmetic scoping, as the
 * old client-side gate was.
 */
(function () {
  // ApplyLab one-time token must never ride along in a redirect query.
  try {
    var hash = String(location.hash || '');
    if (hash.indexOf('#al=') === 0) {
      var pending = '';
      try { pending = decodeURIComponent(hash.slice(4)).trim(); } catch (e2) { pending = hash.slice(4).trim(); }
      if (pending) sessionStorage.setItem('applylab.pendingToken', pending);
      history.replaceState(null, '', location.pathname + location.search);
    }
  } catch (e) {}

  var cfg = window.PREVIEWS_AUTH;
  if (!cfg) return;
  var path = location.pathname || "";

  function ruleFor(email) {
    var e = String(email || "").toLowerCase();
    var rules = cfg.scoped || [];
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i], k;
      for (k = 0; k < (r.emails || []).length; k++) if (r.emails[k].toLowerCase() === e) return r;
      for (k = 0; k < (r.domains || []).length; k++) {
        if (e.slice(-(r.domains[k].length + 1)) === "@" + r.domains[k].toLowerCase()) return r;
      }
    }
    return null;
  }

  function pathAllowed(rule, pathname) {
    if (!rule) return true;
    if (pathname === "/" || pathname === "") return true;
    for (var i = 0; i < rule.allow.length; i++) {
      var p = rule.allow[i];
      if (pathname === p || pathname.indexOf(p + "/") === 0) return true;
    }
    return false;
  }

  function apply(email) {
    var rule = ruleFor(email);
    if (!pathAllowed(rule, path)) { location.replace("/"); return false; }
    if (rule) window.PREVIEWS_USER = { email: email, allow: rule.allow };
    else window.PREVIEWS_USER = { email: email, allow: ["*"] };
    try { window.dispatchEvent(new Event("previews-user")); } catch (e) {}
    return true;
  }

  function cached() {
    try { return sessionStorage.getItem(cfg.sessionKey) || ""; } catch (e) { return ""; }
  }

  var known = cached();
  if (known) {
    if (!apply(known)) return;
  } else {
    // Unknown identity yet: hide the page until Access says who this is.
    var style = document.createElement("style");
    style.id = "previews-scope-hide";
    style.textContent = "html{visibility:hidden}";
    document.documentElement.appendChild(style);
    var done = false;
    var reveal = function () {
      if (done) return; done = true;
      var s = document.getElementById("previews-scope-hide");
      if (s && s.parentNode) s.parentNode.removeChild(s);
    };
    var failsafe = setTimeout(function () { /* identity not reachable: keep hidden only if scoped rule could apply */ reveal(); }, 4000);
    fetch("/cdn-cgi/access/get-identity", { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        clearTimeout(failsafe);
        var email = j && j.email ? String(j.email) : "";
        if (email) {
          try { sessionStorage.setItem(cfg.sessionKey, email); } catch (e) {}
          if (apply(email)) reveal();
          // when apply() redirects, the page stays hidden
        } else { reveal(); }
      })
      .catch(function () { clearTimeout(failsafe); reveal(); });
  }
})();
