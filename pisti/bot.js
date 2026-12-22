/* PİŞTİ — bot */
(function (root) {
  var E = root.PistiEngine || (typeof require !== 'undefined' ? require('./engine.js') : null);
  function decide(st, i) {
    if (st.phase !== 'play' || st.turn !== i) return null;
    var h = E.hand(st, i), top = st.pile[st.pile.length - 1], val = 0;
    st.pile.forEach(function (c) { val += E.cardPts(c) + 1; });
    var seen = {}; st.cap.forEach(function (cs) { cs.forEach(function (c) { var r = E.rank(c); seen[r] = (seen[r] || 0) + 1; }); });
    st.pile.slice(st.hidden || 0).forEach(function (c) { var r = E.rank(c); seen[r] = (seen[r] || 0) + 1; });
    var lvl = st.players[i].level || 'orta', rand = lvl === 'kolay' ? .3 : .05;
    if (Math.random() < rand) return { type: 'play', i: Math.floor(Math.random() * h.length) };
    if (top) {
      var m = h.findIndex(function (c) { return E.rank(c) === E.rank(top); });
      if (m !== -1 && (st.pile.length === 1 || val >= 2)) return { type: 'play', i: m };
      var j = h.findIndex(function (c) { return E.rank(c) === 'J'; });
      if (j !== -1 && E.rank(top) !== 'J' && (val >= 6 || st.pile.length >= 5)) return { type: 'play', i: j };
      if (m !== -1) return { type: 'play', i: m };
    }
    var best = -1, bs = -1e9;
    h.forEach(function (c, k) {
      var r = E.rank(c), s = (seen[r] || 0) * 4 - E.cardPts(c) * 5 - (r === 'J' ? 30 : 0);
      if (!top) s += (seen[r] || 0) * 3; // boş yere oynanan kart pişti verebilir
      if (s > bs) { bs = s; best = k; }
    });
    return { type: 'play', i: best };
  }
  var api = { decide: decide };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PistiBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
