/* BLÖF — motor. Kartlar kapalı atılır, sıradaki "Yalan!" diyebilir. Elini ilk bitiren kazanır. */
(function (root, factory) {
  var B = root.AhbapBase || (typeof require === 'function' ? require('../common/gamebase.js') : null);
  var api = factory(B);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BlofEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (B) {
  'use strict';
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITS = ['S', 'H', 'D', 'C'];
  var RN = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
  function rname(r) { return RN[RANKS[r]] || RANKS[r]; }
  function rk(c) { return RANKS.indexOf(c.split('#')[0].slice(0, -1)); }
  function sortHand(h) { return h.sort(function (a, b) { return rk(a) - rk(b) || (a < b ? -1 : 1); }); }
  function nextWith(st, i) { var n = st.players.length; for (var k = 1; k <= n; k++) { var j = (i + k) % n; if (st.n[j] > 0) return j; } return (i + 1) % n; }
  var E = B.make({
    game: 'blof', min: 3, max: 8, turnMs: 35000,
    av: ['🦊', '🐻', '🦁', '🐼', '🐯', '🐸', '🐵', '🐨'], bots: ['Bot Yalancı Ali', 'Bot Dürüst Ayşe', 'Bot Kurnaz Cemil', 'Bot Pokerci Nuri', 'Bot Masum Fatoş', 'Bot Tilki', 'Bot Dedektif'],
    start: function (st, H) {
      var decks = st.players.length > 5 ? 2 : 1, deck = [];
      for (var d = 0; d < decks; d++) RANKS.forEach(function (r) { SUITS.forEach(function (s) { deck.push(r + s + (decks > 1 ? '#' + d : '')); }); });
      H.shuffle(deck); st.n = {}; st.decks = decks;
      var hands = st.players.map(function () { return []; }); deck.forEach(function (c, k) { hands[k % st.players.length].push(c); });
      hands.forEach(function (h, i) { H.setHid(st, i, sortHand(h)); st.n[i] = h.length; });
      H.seal(st, 'pile', []); H.seal(st, 'last', []); st.pileN = 0; st.rank = 0; st.claim = null; st.reveal = null; st.pendWin = null;
      st.phase = 'play'; H.turn(st, H.rnd(st.players.length));
      H.log(st, '🃏 Kartlar dağıtıldı. ' + st.players[st.turn].name + ' başlıyor: sıradaki kart ' + rname(0) + '.');
    },
    act: function (st, me, a, H) {
      H.need(st.phase === 'play' && me === st.turn, 'Sıra sende değil');
      if (a.type === 'call') { H.need(st.claim && st.claim.i !== me, 'Yalan diyecek söz yok'); call(st, me, H); return; }
      H.need(a.type === 'play', 'Bilinmeyen hamle');
      var h = H.getHid(st, me) || [], cards = (a.cards || []).filter(function (c, k, arr) { return arr.indexOf(c) === k; });
      H.need(cards.length >= 1 && cards.length <= 4, '1 ile 4 arası kart seç'); H.need(cards.every(function (c) { return h.indexOf(c) !== -1; }), 'Bu kartlar elinde yok');
      play(st, me, cards, H);
    },
    timeout: function (st, H) { var h = H.getHid(st, st.turn) || []; var good = h.filter(function (c) { return rk(c) === st.rank; }); play(st, st.turn, good.length ? good.slice(0, 4) : [h[H.rnd(h.length)]], H); },
    exports: { RANKS: RANKS, rname: rname, rk: rk }
  });
  function play(st, me, cards, H) {
    if (st.pendWin != null) { var w = st.pendWin; st.phase = 'over'; st.winner = w; H.log(st, '🏆 Kimse yalan demedi: ' + st.players[w].name + ' elini bitirdi ve kazandı!'); return; }
    var h = (H.getHid(st, me) || []).filter(function (c) { return cards.indexOf(c) === -1; });
    H.setHid(st, me, h); st.n[me] = h.length;
    var pile = H.unseal(st, 'pile') || []; H.seal(st, 'pile', pile.concat(cards)); H.seal(st, 'last', cards); st.pileN = pile.length + cards.length;
    st.claim = { i: me, n: cards.length, r: st.rank, t: Date.now() }; st.reveal = null;
    H.log(st, '🂠 ' + st.players[me].name + ': "' + cards.length + ' tane ' + rname(st.rank) + '" dedi.');
    if (!h.length) { st.pendWin = me; H.log(st, '⚠️ ' + st.players[me].name + ' son kartlarını attı! Yalan diyen yoksa kazanacak.'); }
    st.rank = (st.rank + 1) % 13;
    H.turn(st, nextWith(st, me));
  }
  function call(st, me, H) {
    var c = st.claim, last = H.unseal(st, 'last') || [], honest = last.every(function (x) { return rk(x) === c.r; }), pile = H.unseal(st, 'pile') || [];
    var taker = honest ? me : c.i, th = (H.getHid(st, taker) || []).concat(pile);
    th.sort(function (a, b) { return rk(a) - rk(b) || (a < b ? -1 : 1); });
    H.setHid(st, taker, th); st.n[taker] = th.length; H.seal(st, 'pile', []); st.pileN = 0;
    st.reveal = { cards: last, honest: honest, caller: me, liar: c.i, taker: taker, n: pile.length, r: c.r, t: Date.now() };
    H.log(st, '🫵 ' + st.players[me].name + ': "YALAN!" ' + (honest ? 'Ama ' + st.players[c.i].name + ' doğru söylüyormuş!' : st.players[c.i].name + ' yalan söylüyormuş!') + ' ' + st.players[taker].name + ' ' + pile.length + ' kartı aldı.');
    st.claim = null;
    if (st.pendWin != null) { if (honest) { var w = st.pendWin; st.phase = 'over'; st.winner = w; H.log(st, '🏆 ' + st.players[w].name + ' dürüst çıktı ve kazandı!'); return; } st.pendWin = null; }
    H.turn(st, honest ? nextWith(st, me) : me);
  }
  return E;
});
