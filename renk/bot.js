/* RENK KARTI — bot kararları */
(function (root) {
  var E = root.RenkEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function bestColor(h) { var c = { r: 0, y: 0, g: 0, b: 0 }; h.forEach(function (x) { var k = E.cColor(x); if (k) c[k]++; }); return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; })[0]; }
  function decide(st, i) {
    if (st.phase !== 'play' || st.turn !== i) return null;
    var h = E.hand(st, i), p = st.players[i], lvl = p.level || 'orta';
    if (h.length === 2 && !st.son[i] && Math.random() < (lvl === 'kolay' ? .7 : .95)) return { type: 'son' };
    var opts = [];
    h.forEach(function (c, k) { if (st.drawn != null && (c !== st.drawn || k !== h.length - 1)) return; if (E.canPlay(st, c)) opts.push(k); });
    if (!opts.length) return st.drawn != null ? { type: 'pass' } : { type: 'draw' };
    var next = E.nextIdx(st, i, 1), danger = st.n[next] <= 2;
    function score(k) {
      var c = h[k], v = E.cVal(c), s = 0;
      if (/\d/.test(v)) s += 10 + (+v) * .3;
      if (v === 'S' || v === 'R' || v === 'D') s += danger ? 30 : 6;
      if (c === 'W') s += h.length <= 2 ? 25 : 1;
      if (c === 'W4') s += danger || h.length <= 2 ? 28 : 0;
      if (E.cColor(c) === bestColor(h)) s += 3;
      if (lvl === 'kolay') s += Math.random() * 20;
      return s;
    }
    opts.sort(function (a, b) { return score(b) - score(a); });
    var pick = opts[0], card = h[pick];
    var rest = h.slice(); rest.splice(pick, 1);
    return { type: 'play', i: pick, col: E.isWild(card) ? (bestColor(rest) || 'r') : undefined };
  }
  // Başkası "SON KART" demeyi unuttuysa yakala
  function catcher(st, i) {
    if (st.phase !== 'play') return null;
    for (var k = 0; k < st.players.length; k++) if (k !== i && st.n[k] === 1 && !st.son[k] && Math.random() < .5) return { type: 'catch', i: k };
    return null;
  }
  var api = { decide: decide, catcher: catcher };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RenkBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
