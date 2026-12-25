/* Satranç botu: alfa-beta + taş değerleri + konum tabloları */
(function (root) {
  var E = root.SatrancEngine || (typeof require === 'function' ? require('./engine.js') : null);
  var V = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  var PST = {
    p: [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
    n: [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
    b: [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
    r: [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
    q: [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
    k: [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]
  };
  function evalPos(b) {
    var s = 0, mat = 0, big = 0, wk = -1, bk = -1;
    for (var i = 0; i < 64; i++) { var p = b[i]; if (p === '.') continue; var t = p.toLowerCase(), w = p !== t; if (t === 'k') { if (w) wk = i; else bk = i; } else if (t !== 'p') big += V[t];
      s += w ? V[t] + PST[t][i] : -(V[t] + PST[t][63 - i]); mat += w ? V[t] : -V[t]; }
    if (big <= 1800 && Math.abs(mat) >= 300 && wk >= 0 && bk >= 0) { // oyun sonu: kaybedenin şahını kenara sık, kendi şahını yaklaştır
      var lose = mat > 0 ? bk : wk, win = mat > 0 ? wk : bk, lr = lose >> 3, lc = lose & 7;
      var cd = Math.max(3 - lr, lr - 4) + Math.max(3 - lc, lc - 4), kd = Math.abs(lr - (win >> 3)) + Math.abs(lc - (win & 7));
      s += (mat > 0 ? 1 : -1) * (cd * 12 + (14 - kd) * 6);
    }
    return s;
  }
  function nx(pos, m) { var n = E.make(pos, m); return { b: n.b, s: n.s, c: n.c, ep: n.ep, h: n.h }; }
  function order(pos, L) { return L.map(function (m) { var c = pos.b[m.t]; return { m: m, k: (c !== '.' ? V[c.toLowerCase()] * 10 - V[pos.b[m.f].toLowerCase()] : 0) + (m.p ? 800 : 0) }; }).sort(function (a, b) { return b.k - a.k; }).map(function (x) { return x.m; }); }
  var nodes = 0, DL = 0;
  function tick(){ if ((++nodes & 255) === 0 && Date.now() > DL) throw 'zaman'; }
  function qs(pos, a, b, sign, d) {
    tick();
    var sp = sign * evalPos(pos.b); if (sp >= b) return b; if (sp > a) a = sp; if (d <= 0) return a;
    var L = order(pos, E.legal(pos).filter(function (m) { return pos.b[m.t] !== '.' || m.p; }));
    for (var i = 0; i < L.length; i++) { var v = -qs(nx(pos, L[i]), -b, -a, -sign, d - 1); if (v >= b) return b; if (v > a) a = v; }
    return a;
  }
  function ab(pos, d, a, b, sign) {
    tick();
    var L = E.legal(pos);
    if (!L.length) return E.inCheck(pos) ? -99999 - d : 0;
    if (d === 0) return qs(pos, a, b, sign, 3);
    L = order(pos, L);
    for (var i = 0; i < L.length; i++) { var v = -ab(nx(pos, L[i]), d - 1, -b, -a, -sign); if (v >= b) return b; if (v > a) a = v; }
    return a;
  }
  function decide(st, i) {
    var pos = st.pos, L = E.legal(pos); if (!L.length) return null;
    var lvl = (st.settings && st.settings.level) || 'orta', d = lvl === 'kolay' ? 1 : lvl === 'zor' ? 3 : 2, sign = pos.s === 'w' ? 1 : -1;
    if (lvl === 'kolay' && Math.random() < .3) { var r = L[Math.floor(Math.random() * L.length)]; return { type: 'move', f: r.f, t: r.t, p: r.p || null }; }
    var root = order(pos, L), best = root[0]; nodes = 0; DL = Date.now() + (lvl === 'zor' ? 700 : 350);
    for (var dd = 1; dd <= d; dd++) {
      try {
        var bv = -1e9, bm = null;
        root.forEach(function (m) { var np = nx(pos, m), v = -ab(np, dd - 1, -1e9, -bv, -sign) + Math.random() * 6; var rep = st.reps && st.reps[np.b + np.s + np.c + np.ep]; if (rep) v -= rep >= 2 ? 400 : 60; if (v > bv) { bv = v; bm = m; } });
        best = bm; root = [bm].concat(root.filter(function (x) { return x !== bm; }));
      } catch (e) { if (e !== 'zaman') throw e; break; }
    }
    return { type: 'move', f: best.f, t: best.t, p: best.p || null };
  }
  var api = { decide: decide, evalPos: evalPos };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SatrancBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
