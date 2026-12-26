/* BATAK — bot */
(function (root) {
  var E = root.BatakEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  var SU = ['S', 'H', 'D', 'C'];
  function estimate(h) {
    var by = {}; SU.forEach(function (s) { by[s] = []; }); h.forEach(function (c) { by[E.suit(c)].push(E.rv(c)); });
    var best = null, bestV = -1;
    SU.forEach(function (tr) {
      var v = 0;
      SU.forEach(function (s) {
        var r = by[s].sort(function (a, b) { return b - a; }), n = r.length;
        if (r.indexOf(12) !== -1) v += 1;
        if (r.indexOf(11) !== -1 && n >= 2) v += .75;
        if (r.indexOf(10) !== -1 && n >= 3) v += .4;
        if (s === tr) { v += Math.max(0, n - 3) * .9; if (r.indexOf(9) !== -1 && n >= 4) v += .3; }
        else if (n <= 1 && by[tr].length >= 4) v += .5 * (2 - n);
      });
      if (v > bestV) { bestV = v; best = tr; }
    });
    return { tricks: bestV, trump: best };
  }
  // hafıza: oynanmış kartlar ve elimdekiler dışında bu renkte daha büyük kart kaldı mı?
  function master(st, c, h) { var s = E.suit(c), r = E.rv(c), gone = (st.played || []).concat(h); for (var k = r + 1; k <= 12; k++) { var hi = E.RANKS ? E.RANKS[k] : null; var ok = gone.some(function (x) { return E.suit(x) === s && E.rv(x) === k; }); if (!ok) return false; } return true; }
  function oppVoid(st, i, s) { var v = st.void || {}; for (var k = 0; k < 4; k++) if (k !== i && (!st.settings || st.settings.mode !== 'esli' || E.side(st, k) !== E.side(st, i)) && v[k] && v[k][s]) return true; return false; }
  function decide(st, i) {
    if (st.turn !== i) return null;
    var h = E.hand(st, i), pair = st.settings.mode === 'esli';
    if (st.phase === 'bid') {
      var e = estimate(h), est = e.tricks + (pair ? 2.2 : .6), min = st.high ? st.high.n + 1 : 5;
      if (E.mustBid(st, i)) return { type: 'bid', n: 5 };
      if (pair && st.high && E.side(st, st.high.i) === E.side(st, i) && est < min + 1.5) return { type: 'bid', n: 0 };
      if (Math.floor(est) >= min && min <= 13) return { type: 'bid', n: min };
      return { type: 'bid', n: 0 };
    }
    if (st.phase === 'trump') return { type: 'trump', s: estimate(h).trump };
    if (st.phase !== 'play') return null;
    var L = E.legal(st, i), tr = st.trick;
    var low = function (arr) { return arr.slice().sort(function (a, b) { return E.rv(a) - E.rv(b) || (E.suit(a) === st.trump) - (E.suit(b) === st.trump); })[0]; };
    if (!tr.length) {
      var aces = L.filter(function (c) { return E.suit(c) !== st.trump && master(st, c, h) && !oppVoid(st, i, E.suit(c)); });
      if (aces.length) return { type: 'play', c: aces.sort(function (a, b) { return E.rv(b) - E.rv(a); })[0] };
      var tm = L.filter(function (c) { return E.suit(c) === st.trump && master(st, c, h); });
      if (tm.length && E.side(st, st.bidder) === E.side(st, i) && st.broken) return { type: 'play', c: tm[0] };
      var trumps = L.filter(function (c) { return E.suit(c) === st.trump; });
      var myS = E.side(st, i);
      var bidSide = E.side(st, st.bidder) === myS;
      if (bidSide && trumps.length >= 3 && st.broken) return { type: 'play', c: trumps.sort(function (a, b) { return E.rv(b) - E.rv(a); })[0] };
      var non = L.filter(function (c) { return E.suit(c) !== st.trump; });
      return { type: 'play', c: low(non.length ? non : L) };
    }
    var cur = E.trickWinner(st, tr), partnerWins = pair && E.side(st, cur) === E.side(st, i);
    var curCard = tr.filter(function (x) { return x.i === cur; })[0];
    if (partnerWins && curCard && (master(st, curCard.c, h) || tr.length === 3)) return { type: 'play', c: low(L) };
    var wins = L.filter(function (c) { return E.trickWinner(st, tr.concat([{ i: i, c: c }])) === i; });
    if (wins.length && !(partnerWins && tr.length >= 2)) {
      if (tr.length === 3) return { type: 'play', c: low(wins) };
      return { type: 'play', c: wins.sort(function (a, b) { return E.rv(b) - E.rv(a); })[0] };
    }
    return { type: 'play', c: low(L) };
  }
  var api = { decide: decide, estimate: estimate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BatakBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
