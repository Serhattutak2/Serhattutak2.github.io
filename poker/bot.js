/* Poker botu: Monte Carlo ile kazanma ihtimali + pot oranı + biraz blöf */
(function (root) {
  var E = root.PokerEngine || (typeof require === 'function' ? require('./engine.js') : null);
  function equity(hole, board, opps, iters) {
    var used = {}; hole.concat(board).forEach(function (c) { used[c] = 1; });
    var deck = []; E.RANKS.forEach(function (r) { E.SUITS.forEach(function (s) { if (!used[r + s]) deck.push(r + s); }); });
    var win = 0, t0 = Date.now(), n = 0;
    for (var it = 0; it < iters; it++) {
      if ((it & 15) === 0 && Date.now() - t0 > 60) break;
      for (var k = deck.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)); var x = deck[k]; deck[k] = deck[j]; deck[j] = x; }
      var p = 0, bd = board.concat(deck.slice(0, 5 - board.length)); p = 5 - board.length;
      var me = E.best(hole.concat(bd)), ok = 1;
      for (var o = 0; o < opps; o++) { var oh = [deck[p++], deck[p++]], c = E.cmp(E.best(oh.concat(bd)), me); if (c > 0) { ok = 0; break; } if (c === 0) ok = Math.min(ok, .5); }
      win += ok; n++;
    }
    return n ? win / n : .5;
  }
  function decide(st, i) {
    if (st.phase !== 'play' || st.turn !== i) return null;
    var hole = E.getHid(st, i); if (!hole) return { type: st.cur - st.bet[i] > 0 ? 'fold' : 'check' };
    var opps = E.inHand(st).length - 1, eq = equity(hole, st.board, Math.max(1, opps), 300);
    var p = st.players[i], toCall = Math.max(0, st.cur - st.bet[i]), pot = 0; st.players.forEach(function (q, k) { pot += st.tot[k]; });
    var odds = toCall / (pot + toCall), r = Math.random(), mood = (p.name.length % 3) * .03;
    var strong = eq > .62 + mood, okay = eq > Math.max(odds + .05, .3);
    var raiseTo = function (mult) { var to = st.cur + Math.max(st.minRaise, st.blind, Math.round(pot * mult / st.blind) * st.blind); return Math.min(to, st.bet[i] + p.chips); };
    if (strong && r < .75) { var to = raiseTo(eq > .8 ? 1 : .6); if (to > st.cur) return { type: 'raise', to: to }; }
    if (toCall === 0) { if (r < .12 + (eq > .45 ? .15 : 0)) { var t2 = raiseTo(.5); if (t2 > st.cur) return { type: 'raise', to: t2 }; } return { type: 'check' }; }
    if (okay || (toCall <= st.blind && eq > .25)) return { type: 'call' };
    if (r < .05 && st.street < 3) { var t3 = raiseTo(.8); if (t3 > st.cur) return { type: 'raise', to: t3 }; }
    return { type: 'fold' };
  }
  var api = { decide: decide, equity: equity };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PokerBot = api;
})(typeof window !== 'undefined' ? window : globalThis);
