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
  function same(st, a, b) { var x = E.val(st, a), y = E.val(st, b); return x.c === y.c && x.n === y.n; }
  function pairCount(st, h) { var n = 0, used = {}; h.forEach(function (a) { if (used[a] || E.isJoker(st, a)) return; var b = h.filter(function (x) { return x !== a && !used[x] && !E.isJoker(st, x) && same(st, a, x); })[0]; if (b != null) { used[a] = used[b] = 1; n++; } }); return n; }
  // sağdaki oyuncu attığım taşı alabilir: onun işine yarayacak taşı verme
  function danger(st, i, id) {
    var nx = (i + 1) % 4, d = 0, v = E.val(st, id), took = st.took && st.took[nx] || [];
    (st.disc[nx] || []).forEach(function (x) { var w = E.val(st, x); if (w.c === v.c && Math.abs(w.n - v.n) <= 1) d -= .8; else if (w.n === v.n) d -= .5; });
    took.forEach(function (x) { var w = E.val(st, x); if (w.c === v.c && Math.abs(w.n - v.n) <= 2) d += 2; else if (w.n === v.n) d += 1.4; });
    return d;
  }
  var MEMO = { n: 0 };
  // el değerlendirmesi: perlerdeki taşlar 10, yarım perler 4/2.5, okey 10; çift dizilimi de hesaba katılır
  function evalHand(st, ids) {
    var C = [], j = 0, i, c;
    for (c = 0; c < 4; c++) { C.push([]); for (i = 0; i <= 14; i++) C[c].push(0); }
    ids.forEach(function (id) { if (E.isJoker(st, id)) j++; else { var v = E.val(st, id); C[v.c][v.n]++; } });
    var memo = MEMO; if (MEMO.n > 200000) { MEMO = memo = { n: 0 }; }
    function key(jj) { var k = jj + ':'; for (var a = 0; a < 4; a++) k += C[a].slice(1, 14).join('') + '|'; return k; }
    function rec(jj) {
      var cc = -1, nn = 0;
      for (var a = 0; a < 4 && cc < 0; a++) for (var b = 1; b <= 13; b++) if (C[a][b]) { cc = a; nn = b; break; }
      if (cc < 0) return jj * 10;
      var k = key(jj); if (memo[k] != null) return memo[k];
      var best, r, x;
      C[cc][nn]--;
      best = rec(jj); // tek kalsın
      // seri: nn, nn+1, ... (13'ten sonra 1 gelebilir)
      var used = [], jUsed = 0;
      for (var len = 2; len <= 13; len++) {
        var m = nn + len - 1; if (m > 14) break;
        var mm = m === 14 ? 1 : m;
        if (m === 14 && nn === 1) break;
        if (C[cc][mm]) { C[cc][mm]--; used.push(mm); } else if (jUsed < jj) { jUsed++; used.push(-1); } else break;
        var real = used.filter(function (q) { return q > 0; }).length;
        if (len >= 3) { r = rec(jj - jUsed) + 10 * len; if (r > best) best = r; }
        else if (real) { r = rec(jj - jUsed) + 4; if (r > best) best = r; }
      }
      used.forEach(function (q) { if (q > 0) C[cc][q]++; });
      // boşluklu yarım seri (nn, nn+2)
      if (nn + 2 <= 13 && C[cc][nn + 2]) { C[cc][nn + 2]--; r = rec(jj) + 2.5; if (r > best) best = r; C[cc][nn + 2]++; }
      // aynı sayı farklı renk
      var oth = [0, 1, 2, 3].filter(function (q) { return q !== cc && C[q][nn]; });
      for (var mask = 1; mask < (1 << oth.length); mask++) {
        var pick = oth.filter(function (q, t) { return mask & (1 << t); });
        pick.forEach(function (q) { C[q][nn]--; });
        var size = pick.length + 1;
        if (size >= 3) { r = rec(jj) + 10 * size; if (r > best) best = r; }
        else { r = rec(jj) + 4; if (r > best) best = r; for (x = 1; x <= jj && size + x <= 4; x++) { if (size + x >= 3) { r = rec(jj - x) + 10 * (size + x); if (r > best) best = r; } } }
        pick.forEach(function (q) { C[q][nn]++; });
      }
      // tek taş + okey ile üçlü
      if (jj >= 2) { r = rec(jj - 2) + 30; if (r > best) best = r; }
      C[cc][nn]++;
      memo[k] = best; memo.n++; return best;
    }
    var meld = rec(j);
    var pairs = pairCount(st, ids) * 20 + j * 12;
    return Math.max(meld, pairs);
  }
  function pickDiscard(st, h, i) {
    var best = null, bs = -1e9, seen = {};
    h.forEach(function (id) {
      if (E.isJoker(st, id)) return;
      var v = E.val(st, id), k = v.c + ':' + v.n;
      if (seen[k] != null) return; seen[k] = 1;
      var s = evalHand(st, h.filter(function (x) { return x !== id; }));
      s -= Math.max(0, danger(st, i, id)) * 1.2;
      s += (v.n === 1 || v.n === 13 ? 0 : -0.2) + Math.random() * .1; // uç taşlar daha az işe yarar
      if (s > bs) { bs = s; best = id; }
    });
    return best == null ? h[h.length - 1] : best;
  }
  function bestAfter(st, h, i) { var d = pickDiscard(st, h, i); return evalHand(st, h.filter(function (x) { return x !== d; })); }
  function pickDiscardOld(st, h, i) {
    var best = null, bs = 1e9, pairMode = pairCount(st, h) >= 5;
    h.forEach(function (id) {
      if (E.isJoker(st, id)) return;
      var s = pairMode ? (h.some(function (x) { return x !== id && same(st, x, id); }) ? 10 : 0) + score(st, h, id) * .15 : score(st, h, id);
      s += Math.max(0, danger(st, i, id)) * .5 + Math.random() * .2;
      if (s < bs) { bs = s; best = id; }
    });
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
        if (bestAfter(st, h2, i) - evalHand(st, h) >= 4) return { type: 'drawLeft' };
      }
      return { type: 'drawCenter' };
    }
    for (var j = 0; j < h.length; j++) if (E.canFinishWith(st, h, h[j])) {
      // okey ile bitirmek daha çok puan: önce okey dene
      var jk = h.filter(function (x) { return E.isJoker(st, x) && E.canFinishWith(st, h, x); })[0];
      return { type: 'finish', id: jk != null ? jk : h[j] };
    }
    return { type: 'discard', id: pickDiscard(st, h, i) };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OkeyBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
