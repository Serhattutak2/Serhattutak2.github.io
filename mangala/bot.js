/* Mangala botu: minimax */
(function (root) {
  var E = root.MangalaEngine || (typeof require === 'function' ? require('./engine.js') : null);
  function val(bd, me) { var s = 0; E.pits(me).forEach(function (k) { s += bd[k] * .25; }); E.pits(1 - me).forEach(function (k) { s -= bd[k] * .25; }); return bd[E.store(me)] - bd[E.store(1 - me)] + s; }
  var nodes = 0, DL = 0;
  function mm(bd, side, me, d, a, b) {
    if ((++nodes & 255) === 0 && Date.now() > DL) throw 'zaman';
    var L = E.legal(bd, side); if (!L.length || d === 0) return val(bd, me);
    var best = side === me ? -1e9 : 1e9;
    for (var i = 0; i < L.length; i++) {
      var r = E.sow(bd, side, L[i]), v;
      if (r.end != null) v = (r.bd[E.store(me)] - r.bd[E.store(1 - me)]) * 100;
      else v = mm(r.bd, r.extra ? side : 1 - side, me, d - 1, a, b);
      if (side === me) { if (v > best) best = v; if (v > a) a = v; } else { if (v < best) best = v; if (v < b) b = v; }
      if (a >= b) break;
    }
    return best;
  }
  function decide(st, i) {
    var L = E.legal(st.board, i); if (!L.length) return null;
    var lvl = (st.settings && st.settings.level) || 'orta', d = lvl === 'kolay' ? 1 : lvl === 'zor' ? 7 : 4;
    if (lvl === 'kolay' && Math.random() < .4) return { type: 'sow', pit: L[Math.floor(Math.random() * L.length)] };
    var best = L[0]; DL = Date.now() + 150;
    for (var dd = 1; dd <= d; dd++) {
      try { var bv = -1e9, bm = L[0]; L.forEach(function (p) { var r = E.sow(st.board, i, p), v = r.end != null ? (r.bd[E.store(i)] - r.bd[E.store(1 - i)]) * 100 : mm(r.bd, r.extra ? i : 1 - i, i, dd - 1, -1e9, 1e9); v += Math.random() * .01; if (v > bv) { bv = v; bm = p; } }); best = bm; }
      catch (e) { if (e !== 'zaman') throw e; break; }
    }
    return { type: 'sow', pit: best };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MangalaBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
