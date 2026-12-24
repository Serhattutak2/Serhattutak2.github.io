/* Blöf botu */
(function (root) {
  var E = root.BlofEngine || (typeof require === 'function' ? require('./engine.js') : null);
  function decide(st, i) {
    if (st.phase !== 'play' || st.turn !== i) return null;
    var h = E.getHid(st, i) || []; if (!h.length) return null;
    var c = st.claim;
    if (c && c.i !== i) {
      var copies = 4 * (st.decks || 1), mine = h.filter(function (x) { return E.rk(x) === c.r; }).length;
      var p = 0;
      if (mine + c.n > copies) p = 1;
      else { p = .08 + Math.max(0, (mine + c.n - copies / 2)) * .18 + (c.n >= 3 ? .15 : 0) + (st.n[c.i] <= 2 ? .25 : 0) + (st.pendWin != null ? .45 : 0); if (st.pileN > 12) p -= .08; }
      if (Math.random() < p) return { type: 'call' };
    }
    var good = h.filter(function (x) { return E.rk(x) === st.rank; });
    if (good.length && Math.random() < .93) return { type: 'play', cards: good.slice(0, 4) };
    // blöf: bir sonraki sıralarda işe yaramayacak kartları at
    var far = h.slice().sort(function (a, b) { var da = (E.rk(a) - st.rank + 13) % 13, db = (E.rk(b) - st.rank + 13) % 13; return db - da; });
    var k = good.length ? 1 : (Math.random() < .7 ? 1 : 2);
    return { type: 'play', cards: good.concat(far.filter(function (x) { return good.indexOf(x) === -1; })).slice(0, Math.min(4, good.length + k)) };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BlofBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
