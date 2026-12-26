/* Kızma Birader botu */
(function (root) {
  var E = root.KizmaEngine || (typeof require === 'function' ? require('./engine.js') : null);
  function danger(st, p, rel) {
    var a = E.abs(st, p, rel); if (a == null) return 0; var d = 0;
    st.pos.forEach(function (Q, q) { if (q === p) return; Q.forEach(function (r) { var b = E.abs(st, q, r); if (b == null) return; var dist = (a - b + 40) % 40; if (dist >= 1 && dist <= 6) d++; }); });
    return d;
  }
  function decide(st, i) {
    if (st.stage === 'roll') return { type: 'roll' };
    var M = E.moves(st, i, st.dice); if (!M.length) return null;
    var best = M[0], bv = -1e9;
    M.forEach(function (m) {
      var v = 0;
      if (m.cap) v += 60 + st.pos[m.cap.p][m.cap.k] * .5;
      if (m.from === -1) v += 40;
      if (m.to >= 40 && m.from < 40) v += 45;
      v += m.to * .4;
      v -= danger(st, i, m.to) * 14; v += danger(st, i, m.from) * 10;
      var at = E.abs(st, i, m.to);
      if (at != null) st.pos.forEach(function (Q, q) { if (q !== i && at === st.seat[q] * 10 && Q.indexOf(-1) !== -1) v -= 18; }); // rakibin çıkış karesinde durma
      if (m.to >= 40) v += (m.to - 40) * 3; // evin dibine kadar ilerle, kapıyı tıkama
      v += Math.random() * 3;
      if (v > bv) { bv = v; best = m; }
    });
    return { type: 'move', k: best.k };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KizmaBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
