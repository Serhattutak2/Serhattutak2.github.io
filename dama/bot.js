/* Türk Daması botu: birkaç hamle ilerisini düşünen basit arama */
(function (root) {
  var E = root.DamaEngine || (typeof require === 'function' ? require('./engine.js') : null);
  function evalB(bd, s) {
    var v = 0;
    for (var i = 0; i < 64; i++) { var p = bd[i]; if (!p) continue; var r = i >> 3, c = i & 7, mine = E.own(p, s), k = Math.abs(p) === 2;
      var w = k ? 4.2 : 1 + (p > 0 ? (6 - r) : (r - 1)) * .07 + (c > 1 && c < 6 ? .04 : 0);
      v += mine ? w : -w; }
    return v;
  }
  var nodes = 0, DL = 0;
  function search(bd, s, me, depth, alpha, beta) {
    if ((++nodes & 127) === 0 && Date.now() > DL) throw 'zaman';
    var st = { board: bd }, L = E.legal(st, s);
    if (!L.length) return s === me ? -999 : 999;
    if (depth === 0) return evalB(bd, me);
    var best = s === me ? -1e9 : 1e9;
    for (var i = 0; i < L.length; i++) {
      var v = search(E.applyMove(bd, s, L[i]), 1 - s, me, depth - 1, alpha, beta);
      if (s === me) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
      if (alpha >= beta) break;
    }
    return best;
  }
  function decide(st, i) {
    var L = E.legal(st, i); if (!L.length) return null;
    var lvl = (st.settings && st.settings.level) || 'orta', depth = lvl === 'kolay' ? 1 : lvl === 'zor' ? 4 : 2;
    if (lvl === 'kolay' && Math.random() < .35) return { type: 'move', path: L[Math.floor(Math.random() * L.length)].path };
    var best = L[0]; DL = Date.now() + 150;
    for (var dd = 1; dd <= depth; dd++) {
      try { var bv = -1e9, bm = null; L.forEach(function (m) { var v = search(E.applyMove(st.board, i, m), 1 - i, i, dd - 1, -1e9, 1e9) + Math.random() * .05; if (v > bv) { bv = v; bm = m; } }); best = bm; }
      catch (e) { if (e !== 'zaman') throw e; break; }
    }
    return { type: 'move', path: best.path };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DamaBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
