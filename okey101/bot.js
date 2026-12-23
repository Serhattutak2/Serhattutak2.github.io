/* 101 OKEY — bot */
(function (root) {
  var E = root.Okey101Engine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function useful(st, h, id) {
    if (E.isJoker(st, id)) return 100;
    var v = E.val(st, id), s = 0, cols = {};
    h.forEach(function (x) {
      if (x === id || E.isJoker(st, x)) return;
      var w = E.val(st, x);
      if (w.c === v.c) { var d = Math.abs(w.n - v.n); if (d === 1) s += 3; else if (d === 2) s += 1.4; }
      else if (w.n === v.n && !cols[w.c]) { cols[w.c] = 1; s += 2.6; }
    });
    return s + v.n * 0.04;
  }
  function fitsTable(st, id) { for (var k = 0; k < st.table.length; k++) if (E.canAddTo(st, st.table[k], [id])) return k; return -1; }
  function decide(st, i) {
    if (st.phase !== 'play' || st.turn !== i) return null;
    var h = E.hand(st, i);
    if (st.step === 'draw') {
      var L = st.disc[(i + 3) % 4], top = L[L.length - 1];
      if (top != null && st.opened[i] && !st.noLeft && (E.isJoker(st, top) || fitsTable(st, top) !== -1 || useful(st, h, top) >= 5.5)) return { type: 'drawLeft' };
      if (top != null && !st.opened[i] && !st.noLeft){ var bb = E.bestMelds(st, h.concat([top])); if (bb.value >= E.OPEN_MIN && bb.melds.some(function (m) { return m.indexOf(top) !== -1; })) return { type: 'drawLeft' }; }
      if (!st.cn) return null;
      return { type: 'drawCenter' };
    }
    if (!st.opened[i]) {
      var b = E.bestMelds(st, h);
      if (b.value >= E.OPEN_MIN && (st.tookLeft == null || b.melds.some(function (m) { return m.indexOf(st.tookLeft) !== -1; }))) return { type: 'open', melds: b.melds };
      var p = E.pairsIn(st, h);
      if (p.length >= 6 || (p.length >= E.PAIR_MIN && b.value < 70)) return { type: 'openPairs', pairs: p };
    } else {
      if (st.opened[i] === 1) {
        var c = E.candidates(st, h).sort(function (a, b) { return b.ids.length - a.ids.length; })[0];
        if (c && h.length - c.ids.length >= 1) return { type: 'lay', ids: c.ids };
      } else {
        var pp = E.pairsIn(st, h); if (pp.length && h.length > 2) return { type: 'lay', ids: pp[0] };
      }
      for (var k = 0; k < h.length; k++) { if (h.length <= 1) break; var m = fitsTable(st, h[k]); if (m !== -1) return { type: 'addTo', m: m, ids: [h[k]] }; }
    }
    // at: işe yaramayan, masaya işlenemeyen taş
    var best = null, bs = 1e9, keep = {};
    if (!st.opened[i]) E.bestMelds(st, h).melds.forEach(function (m) { m.forEach(function (id) { keep[id] = 1; }); });
    h.forEach(function (id) { if (E.isJoker(st, id) && h.length > 1) return; var s = useful(st, h, id) + (keep[id] ? 50 : 0) + (st.opened[i] ? 0 : E.num(id) * 0.12) + (fitsTable(st, id) !== -1 && st.table.length ? 80 : 0) + Math.random() * .2; if (s < bs) { bs = s; best = id; } });
    if (st.tookLeft != null) return { type: 'giveBack' };
    return { type: 'discard', id: best == null ? h[0] : best };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Okey101Bot = api;
})(typeof window !== 'undefined' ? window : globalThis);
