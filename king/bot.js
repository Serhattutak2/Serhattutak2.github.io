/* KING — bot */
(function (root) {
  var E = root.KingEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  var SU = ['S', 'H', 'D', 'C'];
  function kozStrength(h) {
    var best = null, bv = -1;
    SU.forEach(function (t) { var v = 0, n = h.filter(function (c) { return E.suit(c) === t; }).length; v += Math.max(0, n - 3) * 0.9; h.forEach(function (c) { if (E.rv(c) === 12) v += 1; else if (E.rv(c) === 11 && h.filter(function (x) { return E.suit(x) === E.suit(c); }).length >= 2) v += .6; }); if (v > bv) { bv = v; best = t; } });
    return { v: bv, t: best };
  }
  function penRisk(h, k) {
    var high = h.filter(function (c) { return E.rv(c) >= 9; }).length;
    if (k === 'kiz') return h.filter(function (c) { return E.rank(c) === 'Q'; }).length * 2 + high * .2;
    if (k === 'erkek') return h.filter(function (c) { return E.rank(c) === 'K' || E.rank(c) === 'J'; }).length * 1.4 + high * .2;
    if (k === 'rifki') return (h.indexOf('KH') !== -1 ? 4 - Math.min(3, h.filter(function (c) { return E.suit(c) === 'H'; }).length * .6) : 0) + high * .1;
    if (k === 'kupa') return h.filter(function (c) { return E.suit(c) === 'H' && E.rv(c) >= 7; }).length * .9;
    if (k === 'elalmaz') return high * .5;
    if (k === 'soniki') return h.filter(function (c) { return E.rv(c) >= 10; }).length * .4;
    return 5;
  }
  function higherLeft(st, c, h) { var s = E.suit(c), r = E.rv(c), gone = (st.played || []).concat(h), n = 0; for (var q = r + 1; q <= 12; q++) if (!gone.some(function (x) { return E.suit(x) === s && E.rv(x) === q; })) n++; return n; }
  function decide(st, i) {
    if (st.turn !== i) return null;
    var h = E.hand(st, i);
    if (st.phase === 'choose') {
      var ops = E.options(st, i), ks = kozStrength(h);
      if (ops.indexOf('koz') !== -1 && (ks.v >= 3.2 || ops.every(function (k) { return k === 'koz'; }))) return { type: 'choose', k: 'koz', trump: ks.t };
      var pens = ops.filter(function (k) { return k !== 'koz'; }).sort(function (a, b) { return penRisk(h, a) - penRisk(h, b); });
      if (pens.length) return { type: 'choose', k: pens[0] };
      return { type: 'choose', k: 'koz', trump: ks.t };
    }
    if (st.phase !== 'play') return null;
    var L = E.legal(st, i), tr = st.trick, koz = st.contract === 'koz';
    var asc = L.slice().sort(function (a, b) { return E.rv(a) - E.rv(b); });
    if (koz) {
      if (!tr.length) { var ms = L.filter(function (c) { return higherLeft(st, c, h) === 0; }).sort(function (a, b) { return (E.suit(b) === st.trump) - (E.suit(a) === st.trump); }); return { type: 'play', c: ms[0] || asc[0] }; }
      var wins = L.filter(function (c) { return E.trickWinner(st, tr.concat([{ i: i, c: c }])) === i; });
      if (wins.length) return { type: 'play', c: wins.sort(function (a, b) { return E.rv(a) - E.rv(b); })[tr.length === 3 ? 0 : wins.length - 1] };
      return { type: 'play', c: asc[0] };
    }
    // ceza: el almamaya çalış, ceza kartını başkasına yıkıştır
    if (!tr.length) {
      // ceza: önünde daha büyük kart çok olan (almayacağı kesin) küçük kartla başla
      var safe = L.filter(function (c) { return !E.isPenCard(st, c); }).sort(function (a, b) { return higherLeft(st, b, h) - higherLeft(st, a, h) || E.rv(a) - E.rv(b); });
      return { type: 'play', c: safe[0] || asc[0] };
    }
    var lose = L.filter(function (c) { return E.trickWinner(st, tr.concat([{ i: i, c: c }])) !== i; });
    if (lose.length) {
      var pen = lose.filter(function (c) { return E.isPenCard(st, c); });
      if (pen.length) return { type: 'play', c: pen[0] };
      return { type: 'play', c: lose.sort(function (a, b) { return E.rv(b) - E.rv(a); })[0] };
    }
    var nonPen = asc.filter(function (c) { return !E.isPenCard(st, c); });
    return { type: 'play', c: tr.length === 3 ? (L.slice().sort(function (a, b) { return E.rv(b) - E.rv(a); }).filter(function (c) { return !E.isPenCard(st, c); })[0] || asc[0]) : (nonPen[0] || asc[0]) };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KingBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
