/* YALANCI ZAR — bot */
(function (root) {
  var E = root.ZarEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function decide(st, i) {
    if (st.phase !== 'play' || st.turn !== i) return null;
    var my = E.dice(st, i), T = E.total(st), U = T - my.length, w = st.wild;
    function mine(f) { return my.filter(function (d) { return d === f || (w && f !== 1 && d === 1); }).length; }
    function exp(f) { return mine(f) + U * (w && f !== 1 ? 1 / 3 : 1 / 6); }
    var b = st.bid, margin = .6 + Math.random() * .8;
    if (b && b.q > exp(b.f) + margin) return { type: 'call' };
    var best = null;
    for (var f = 1; f <= 6; f++) {
      var q = 1; while (q <= T && !E.valid(st, q, f)) q++;
      if (q > T) continue;
      var s = exp(f) - q + (f === 1 ? -.3 : 0) + Math.random() * .6;
      if (!best || s > best.s) best = { q: q, f: f, s: s };
    }
    if (!best || (b && best.s < -1.2)) return b ? { type: 'call' } : { type: 'bid', q: 1, f: 2 };
    return { type: 'bid', q: best.q, f: best.f };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ZarBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
