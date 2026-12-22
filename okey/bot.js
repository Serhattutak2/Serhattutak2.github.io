/* OKEY — bot */
(function (root) {
  var E = root.OkeyEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function score(st, h, id) {
    if (E.isJoker(st, id)) return 100;
    var v = E.val(st, id), s = 0, cols = {};
    h.forEach(function (x) {
      if (x === id || E.isJoker(st, x)) return;
      var w = E.val(st, x);
      if (w.c === v.c) { var d = Math.abs(w.n - v.n); if (v.n === 1 && w.n === 13 || v.n === 13 && w.n === 1) d = 1; if (d === 1) s += 3; else if (d === 2) s += 1.4; else if (d === 0) s += .6; }
      else if (w.n === v.n && !cols[w.c]) { cols[w.c] = 1; s += 2.6; }
    });
    return s;
  }
  function pickDiscard(st, h) {
    var best = null, bs = 1e9;
    h.forEach(function (id) { if (E.isJoker(st, id)) return; var s = score(st, h, id) + Math.random() * .2; if (s < bs) { bs = s; best = id; } });
    return best == null ? h[h.length - 1] : best;
  }
  function decide(st, i) {
    if (st.phase !== 'play') return null;
    var h = E.hand(st, i);
    if (!st.acted[i] && !st.gost && h.some(function (x) { return x < 104 && E.col(x) === E.col(st.ind) && E.num(x) === E.num(st.ind); }) && Math.random() < .9) return { type: 'gosterge' };
    if (st.turn !== i) return null;
    if (st.step === 'draw') {
      var L = st.disc[(i + 3) % 4], top = L[L.length - 1];
      if (top != null) {
        var h2 = h.concat([top]);
        if (E.isJoker(st, top)) return { type: 'drawLeft' };
        for (var k = 0; k < h2.length; k++) if (h2[k] !== top && E.canFinishWith(st, h2, h2[k])) return { type: 'drawLeft' };
        if (score(st, h2, top) >= 3) return { type: 'drawLeft' };
      }
      return { type: 'drawCenter' };
    }
    for (var j = 0; j < h.length; j++) if (E.canFinishWith(st, h, h[j])) {
      // okey ile bitirmek daha çok puan: önce okey dene
      var jk = h.filter(function (x) { return E.isJoker(st, x) && E.canFinishWith(st, h, x); })[0];
      return { type: 'finish', id: jk != null ? jk : h[j] };
    }
    return { type: 'discard', id: pickDiscard(st, h) };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OkeyBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
