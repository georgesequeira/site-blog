/* Home: the typed log. Edit LINES to change the text. A line may end with [phrase, address] to make that phrase a link. */
(function () {
  var LINES = [
    ['now', "I'm George. Staff Engineer at Datadog, in New York. I verify software."],
    ['lately', 'Launched Bits Release this year. It follows every change from pull request to production and checks that it did what it was meant to do.', ['Bits Release', 'https://www.datadoghq.com/blog/bits-release/']],
    ['thinking', "What we can verify is what we can hand to agents. I'm pushing on that limit."]
  ];
  var GAP = 14, TICK_MS = 26;

  /* ---- typed log ---- */
  var log = document.getElementById('log');
  /* The full text for screen readers, with real links, since the typed copy is hidden from them. */
  var full = document.getElementById('log-full');
  LINES.forEach(function (l) {
    var s = l[1], at = l[2] ? s.indexOf(l[2][0]) : -1;
    if (at < 0) { full.appendChild(document.createTextNode(s + ' ')); return; }
    var a = document.createElement('a'); a.href = l[2][1]; a.textContent = l[2][0];
    full.appendChild(document.createTextNode(s.slice(0, at))); full.appendChild(a);
    full.appendChild(document.createTextNode(s.slice(at + l[2][0].length) + ' '));
  });
  var caret = document.createElement('span');
  caret.className = 'caret';
  var built = [], total = 0;
  LINES.forEach(function (l) { total += l[1].length + GAP; });

  function paint(n) {
    var off = 0, last = null;
    LINES.forEach(function (l, i) {
      var vis = n - off;
      if (vis > 0 || i === 0) {
        if (!built[i]) {
          var row = document.createElement('div'); row.className = 'row';
          var k = document.createElement('span'); k.className = 'k'; k.textContent = l[0];
          var p = document.createElement('p');
          var t = document.createTextNode(''), a = null, t2 = null;
          p.appendChild(t);
          if (l[2] && l[1].indexOf(l[2][0]) >= 0) {
            a = document.createElement('a'); a.href = l[2][1]; a.tabIndex = -1;
            t2 = document.createTextNode('');
            p.appendChild(a); p.appendChild(t2);
          }
          row.appendChild(k); row.appendChild(p); log.appendChild(row);
          built[i] = { p: p, t: t, a: a, t2: t2 };
        }
        var shown = l[1].slice(0, Math.max(0, vis)), bi = built[i];
        if (!bi.a) bi.t.nodeValue = shown;
        else {
          var s0 = l[1].indexOf(l[2][0]), s1 = s0 + l[2][0].length;
          bi.t.nodeValue = shown.slice(0, s0); bi.a.textContent = shown.slice(s0, s1); bi.t2.nodeValue = shown.slice(s1);
        }
        last = built[i];
      }
      off += l[1].length + GAP;
    });
    if (last) last.p.appendChild(caret);
  }

  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (still) paint(total);
  else {
    var n = 0;
    paint(0);
    var timer = setInterval(function () {
      n++; paint(n);
      if (n >= total) clearInterval(timer);
    }, TICK_MS);
  }
})();
