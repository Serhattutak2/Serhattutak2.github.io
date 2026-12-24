/* Amiral Battı botu: avla ve hedefle */
(function (root) {
  var E = root.AmiralEngine || (typeof require === 'function' ? require('./engine.js') : null);
  function decide(st, i) {
    if (st.phase === 'place') return st.ready[i] ? null : { type: 'place' };
    var N = E.N, shots = st.shots[i], done = {}, sunkCells = {};
    shots.forEach(function (s) { done[s.x] = s.r; });
    st.sunk[i].forEach(function (k) { E.cells(k.s).forEach(function (c) { sunkCells[c] = 1; var r = Math.floor(c / N), cc = c % N; for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) { var y = (r + dr) * N + cc + dc; if (r + dr >= 0 && r + dr < N && cc + dc >= 0 && cc + dc < N) sunkCells[y] = sunkCells[y] || 2; } }); });
    var hits = shots.filter(function (s) { return s.r === 'hit' && !sunkCells[s.x]; }).map(function (s) { return s.x; });
    function free(x) { return done[x] == null && sunkCells[x] !== 2; }
    if (hits.length) {
      var cand = [];
      if (hits.length >= 2) {
        var h0 = hits[0], h1 = hits[1], vert = h0 % N === h1 % N;
        hits.forEach(function (h) { var r = Math.floor(h / N), c = h % N; (vert ? [[-1, 0], [1, 0]] : [[0, -1], [0, 1]]).forEach(function (d) { var rr = r + d[0], cc = c + d[1]; if (rr >= 0 && rr < N && cc >= 0 && cc < N && free(rr * N + cc)) cand.push(rr * N + cc); }); });
      }
      if (!cand.length) hits.forEach(function (h) { var r = Math.floor(h / N), c = h % N; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var rr = r + d[0], cc = c + d[1]; if (rr >= 0 && rr < N && cc >= 0 && cc < N && free(rr * N + cc)) cand.push(rr * N + cc); }); });
      if (cand.length) return { type: 'shoot', x: cand[Math.floor(Math.random() * cand.length)] };
    }
    var par = [], any = [];
    for (var x = 0; x < N * N; x++) if (free(x)) { any.push(x); if ((Math.floor(x / N) + x % N) % 2 === 0) par.push(x); }
    var L = par.length ? par : any;
    if (!L.length) { for (var y = 0; y < N * N; y++) if (done[y] == null) return { type: 'shoot', x: y }; }
    return { type: 'shoot', x: L[Math.floor(Math.random() * L.length)] };
  }
  var api = { decide: decide, who: function (st) { if (st.phase === 'place') { return st.ready.map(function (r, i) { return r ? -1 : i; }); } return st.phase === 'play' ? st.turn : -1; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AmiralBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
