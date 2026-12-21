/* Shared by every page: the Find panel. Press F or click the pill to open it. */
(function () {
  var ROOT = document.documentElement.getAttribute('data-root') || './';
  var INDEX = [
  {
    "t": "Home",
    "p": "/",
    "h": "index.html",
    "base": 1
  },
  {
    "t": "Writing",
    "p": "/writing",
    "h": "writing/index.html",
    "base": 1
  },
  {
    "t": "About",
    "p": "/about",
    "h": "about/index.html",
    "base": 1
  },
  {
    "t": "Simulation",
    "p": "/#simulation",
    "h": "index.html#simulation",
    "base": 1
  },
  {
    "t": "Twitter",
    "p": "twitter.com/george_sequeira",
    "h": "https://twitter.com/george_sequeira"
  },
  {
    "t": "LinkedIn",
    "p": "linkedin.com/in/georgesequeira",
    "h": "https://linkedin.com/in/georgesequeira"
  },
  {
    "t": "Medium",
    "p": "medium.com/@sequeira",
    "h": "https://medium.com/@sequeira"
  }
];
  /* Posts come from js/posts.js, which tools/build.mjs generates. */
  (window.POSTS || []).forEach(function (p) {
    INDEX.push({ t: p.t, p: '/writing/' + p.slug, h: 'writing/' + p.slug + '/index.html' });
  });

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function href(h) { return /^https?:/.test(h) ? h : ROOT + h; }

  var TOUCH = !!(window.matchMedia && matchMedia('(hover: none)').matches);
  var pill = el('button', 'findpill', TOUCH ? 'Find' : 'Find [F]');
  pill.type = 'button';

  var dlg = el('div', 'find');
  dlg.setAttribute('role', 'dialog');
  dlg.setAttribute('aria-modal', 'true');
  dlg.setAttribute('aria-label', 'Find on this site');
  dlg.hidden = true;
  var shade = el('button', 'shade');
  shade.type = 'button'; shade.tabIndex = -1; shade.setAttribute('aria-label', 'Close find');
  var panel = el('div', 'panel');
  var qrow = el('div', 'q');
  var label = el('label', '', 'george/'); label.htmlFor = 'find-q';
  var input = el('input'); input.id = 'find-q'; input.autocomplete = 'off'; input.spellcheck = false;
  qrow.appendChild(label); qrow.appendChild(input);
  var res = el('div', 'res');
  var hints = el('div', 'hints');
  hints.appendChild(el('span', '', '[↓] [↑] to move'));
  hints.appendChild(el('span', '', '[enter] to visit'));
  panel.appendChild(qrow); panel.appendChild(res); panel.appendChild(hints);
  var close = el('button', 'close', TOUCH ? 'Close' : 'Close [esc]'); close.type = 'button';
  dlg.appendChild(shade); dlg.appendChild(panel); dlg.appendChild(close);

  var sel = 0, rows = [];

  function render() {
    var q = input.value.trim().toLowerCase();
    var hits = INDEX.filter(function (r) {
      return q ? (r.t + ' ' + r.p).toLowerCase().indexOf(q) >= 0 : r.base;
    }).slice(0, 7);
    res.textContent = '';
    rows = hits.map(function (r, i) {
      var a = el('a');
      a.href = href(r.h);
      a.appendChild(el('span', '', r.t));
      a.appendChild(el('span', '', r.p));
      a.addEventListener('mouseenter', function () { mark(i); });
      a.addEventListener('click', shut);
      res.appendChild(a);
      return a;
    });
    if (!rows.length) res.appendChild(el('p', 'none', 'Nothing found.'));
    mark(0);
  }
  function mark(i) {
    sel = Math.max(0, Math.min(rows.length - 1, i));
    rows.forEach(function (a, k) { a.classList.toggle('sel', k === sel); });
  }
  function open() {
    dlg.hidden = false;
    input.value = '';
    render();
    input.focus();
  }
  function shut() {
    if (dlg.hidden) return;
    dlg.hidden = true;
    if (pill.offsetParent) pill.focus();
  }

  pill.addEventListener('click', open);
  shade.addEventListener('click', shut);
  close.addEventListener('click', shut);
  input.addEventListener('input', render);
  input.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); mark(sel + 1); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); mark(sel - 1); }
    else if (ev.key === 'Enter' && rows[sel]) { rows[sel].click(); }
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { shut(); return; }
    if (!dlg.hidden || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    var t = ev.target, tag = t && t.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
    if (ev.key === 'f' || ev.key === 'F') { ev.preventDefault(); open(); }
  });

  /* ---- menu: the <details> in the header works on its own; this adds M, arrows, Enter, 1-4, Esc and click-away ---- */
  var menu = document.querySelector('.menu');
  if (menu) {
    /* Find also lives in the menu, which is the only way to reach it on a phone. */
    var navEl = menu.querySelector('.nav');
    if (navEl) {
      var nf = el('a', 'navfind'); nf.href = '#find';
      nf.appendChild(el('span', 'k', '[F]')); nf.appendChild(el('span', 't', 'Find'));
      nf.addEventListener('click', function (ev) { ev.preventDefault(); menu.open = false; open(); });
      navEl.appendChild(nf);
    }
    var links = [].slice.call(menu.querySelectorAll('a')), msel = 0;
    var pick = function (i) {
      msel = (i + links.length) % links.length;
      links.forEach(function (a, k) { a.classList.toggle('sel', k === msel); });
    };
    links.forEach(function (a, i) { a.addEventListener('mouseenter', function () { pick(i); }); });
    /* Each time it opens, start on the page you are on. */
    menu.addEventListener('toggle', function () {
      if (!menu.open) return;
      var cur = 0;
      links.forEach(function (a, i) { if (a.hasAttribute('aria-current')) cur = i; });
      pick(cur);
    });
    document.addEventListener('click', function (ev) {
      if (menu.open && !menu.contains(ev.target)) menu.open = false;
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') { menu.open = false; return; }
      if (!dlg.hidden || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var t = ev.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      if (ev.key === 'm' || ev.key === 'M') { ev.preventDefault(); menu.open = !menu.open; return; }
      if (!menu.open) return;
      if (ev.key === 'ArrowDown') { ev.preventDefault(); pick(msel + 1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); pick(msel - 1); }
      else if (ev.key === 'Enter') { ev.preventDefault(); links[msel].click(); }
      else if (/^[1-9]$/.test(ev.key) && links[Number(ev.key) - 1]) { ev.preventDefault(); links[Number(ev.key) - 1].click(); }
    }, true);
  }

  /* ---- lists (Writing, Projects): arrow up and down to move a highlight, Enter to open ---- */
  var items = [].slice.call(document.querySelectorAll('.posts a')), lsel = -1;
  var inline = !!document.querySelector('main.home');
  if (items.length) {
    var choose = function (i, scroll) {
      lsel = (i + items.length) % items.length;
      items.forEach(function (a, k) { a.classList.toggle('sel', k === lsel); });
      if (scroll) items[lsel].scrollIntoView({ block: 'nearest' });
    };
    items.forEach(function (a, i) { a.addEventListener('mouseenter', function () { choose(i, false); }); });
    document.addEventListener('keydown', function (ev) {
      if (!dlg.hidden || (menu && menu.open) || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var t = ev.target, tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      /* On a page where the list is only part of the story (Home), the arrows scroll as usual until a row is on screen,
         and hand scrolling back when you move past either end of the list. */
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        var down = ev.key === 'ArrowDown', onScreen = items.some(function (a) { var r = a.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; });
        var clear = function () { lsel = -1; items.forEach(function (a) { a.classList.remove('sel'); }); };
        if (!onScreen) { clear(); return; }
        if (inline && lsel < 0 && !down) return;
        if (inline && lsel >= 0 && (down ? lsel === items.length - 1 : lsel === 0)) { clear(); return; }
        ev.preventDefault();
        choose(lsel < 0 ? (down ? 0 : items.length - 1) : lsel + (down ? 1 : -1), true);
      }
      else if (ev.key === 'Enter' && lsel >= 0 && tag !== 'A' && tag !== 'BUTTON' && tag !== 'SUMMARY') { ev.preventDefault(); items[lsel].click(); }
    });
  }

  function boot() { document.body.appendChild(pill); document.body.appendChild(dlg); }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();
