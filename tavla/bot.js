/* TAVLA — bot: bütün hamle dizilerini dener, en iyi pozisyonu seçer */
(function (root) {
  var E = root.TavlaEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function seqs(st) {
    var out = [], seen = {};
    (function rec(s, path) {
      var L = E.legal(s);
      if (!L.length) { var k = JSON.stringify([s.board, s.bar, s.off]); if (!seen[k]) { seen[k] = 1; out.push({ path: path, s: s }); } return; }
      for (var i = 0; i < L.length && out.length < 3000; i++) {
        var n = clone(s), m = L[i], p = n.turn;
        E.applyMove(n, p, m); n.left.splice(n.left.indexOf(m.d), 1);
        if (n.off[p] === 15) n.left = [];
        rec(n, path.concat([{ from: m.from, to: m.to }]));
      }
    })(clone(st), []);
    return out;
  }
  function score(s, p) {
    var o = 1 - p, sg = p === 0 ? 1 : -1, b = s.board, v = 0;
    v += (E.pips(s, o) - E.pips(s, p)) * 1.0;
    v += s.off[p] * 6 + s.bar[o] * 14 - s.bar[p] * 14;
    var oppMax = -1; for (var i = 0; i < 24; i++) if (b[i] * sg < 0) oppMax = Math.max(oppMax, p === 0 ? 23 - i : i);
    for (i = 0; i < 24; i++) {
      var c = b[i] * sg;
      if (c >= 2) { v += 4; var home = p === 0 ? i <= 5 : i >= 18; if (home) v += 3; }
      if (c === 1) {
        // açık pul: rakibin önündeyse cezalandır
        var exposed = false; for (var k = 0; k < 24; k++) { if (b[k] * sg >= 0) continue; var dist = p === 0 ? i - k : k - i; if (dist < 0 && -dist <= 11) exposed = true; }
        if (s.bar[o]) exposed = true;
        if (exposed) v -= 7 + (p === 0 ? (23 - i) : i) * .25;
      }
    }
    return v;
  }
  function plan(st) {
    var p = st.turn, all = seqs(st), lvl = st.players[p].level || 'orta';
    if (!all.length) return [];
    all.forEach(function (x) { x.v = score(x.s, p) + (lvl === 'kolay' ? Math.random() * 25 : lvl === 'orta' ? Math.random() * 6 : 0); });
    all.sort(function (a, b) { return b.v - a.v; });
    return all[0].path;
  }
  var api = { plan: plan };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TavlaBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
