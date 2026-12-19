/* Live demo on replymind.xyz: runs assets/anti-slop.js (the same file the server
   runs on every draft) and marks what it removed (red) and put back (green).
   Nothing leaves the page: no network call here. */
(function () {
  'use strict';
  var F = window.ReplyMindAntiSlop;
  if (!F) return;
  var TOKEN = /\s+|[A-Za-z0-9À-ɏ'’]+|[^\sA-Za-z0-9À-ɏ'’]/g;
  function tokens(s) { return String(s).match(TOKEN) || []; }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Word-level diff (longest common subsequence), good enough for an email.
  function diff(a, b) {
    var n = a.length, m = b.length, i, j, L = [];
    for (i = 0; i <= n; i++) { L.push(new Uint16Array(m + 1)); }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--)
      L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var out = []; i = 0; j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) { out.push(['=', a[i]]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) { out.push(['-', a[i]]); i++; }
      else { out.push(['+', b[j]]); j++; }
    }
    while (i < n) out.push(['-', a[i++]]);
    while (j < m) out.push(['+', b[j++]]);
    return out;
  }
  // One change = one struck phrase, then what replaced it: "~~please don't hesitate~~ feel free".
  // Spaces between two changed words belong to the change, so the marks never run together.
  function render(src) {
    var r = F.antiSlop(src);
    var ops = diff(tokens(src), tokens(r.text));
    var html = '', i = 0;
    var isWs = function (o) { return o && o[0] === '=' && /^\s+$/.test(o[1]); };
    while (i < ops.length) {
      if (ops[i][0] === '=') { html += esc(ops[i][1]); i++; continue; }
      var oldT = '', newT = '';
      while (i < ops.length) {
        var o = ops[i];
        if (o[0] === '-') oldT += o[1];
        else if (o[0] === '+') newT += o[1];
        else if (isWs(o) && ops[i + 1] && ops[i + 1][0] !== '=') { oldT += o[1]; newT += o[1]; }
        else break;
        i++;
      }
      var lead = (oldT.match(/^\s*/) || [''])[0], tail = (oldT.match(/\s*$/) || [''])[0];
      var o2 = oldT.trim(), n2 = newT.trim();
      html += esc(lead);
      if (o2) html += '<del>' + esc(o2) + '</del>';
      if (o2 && n2) html += ' ';
      if (n2) html += '<ins>' + esc(n2) + '</ins>';
      html += esc(o2 ? tail : (newT.match(/\s*$/) || [''])[0]);
    }
    return { html: html, n: r.changes.length, text: r.text };
  }

  var slop = document.getElementById('slopOut');
  if (slop) {
    var r = render(slop.getAttribute('data-src'));
    slop.innerHTML = r.html;
    var c = document.getElementById('slopCount');
    if (c) c.textContent = r.n + ' AI tells removed by the filter, live, in this page. Red: removed. Green: put back.';
  }
  var inp = document.getElementById('tryIn'), out = document.getElementById('tryOut');
  if (inp && out) {
    var t = null;
    inp.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () {
        var v = inp.value.slice(0, 4000);
        if (!v.trim()) { out.innerHTML = ''; return; }
        var r = render(v);
        out.innerHTML = r.n ? r.html + '<span class="try-n">' + r.n + ' AI tell' + (r.n === 1 ? '' : 's') + ' removed.</span>'
          : esc(v) + '<span class="try-n">No AI tells found.</span>';
      }, 150);
    });
  }
  window.ReplyMindDemo = { render: render };
})();
