/* TEXAS POKER — motor. Sadece oyun fişi; gerçek para yok. 2-8 oyuncu, yan potlar, artan kör bahisler. */
(function (root, factory) {
  var B = root.AhbapBase || (typeof require === 'function' ? require('../common/gamebase.js') : null);
  var api = factory(B);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PokerEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (B) {
  'use strict';
  var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUITS = ['S', 'H', 'D', 'C'], SHOW_MS = 6500;
  function rv(c) { return RANKS.indexOf(c.slice(0, -1)) + 2; }
  function su(c) { return c.slice(-1); }
  // 5 kartın değeri: [kategori, ...eşitlik bozucular]
  function score5(cs) {
    var v = cs.map(rv).sort(function (a, b) { return b - a; }), fl = cs.every(function (c) { return su(c) === su(cs[0]); });
    var u = v.filter(function (x, i) { return v.indexOf(x) === i; }), st = 0;
    if (u.length === 5) { if (v[0] - v[4] === 4) st = v[0]; else if (v[0] === 14 && v[1] === 5) st = 5; }
    var cnt = {}; v.forEach(function (x) { cnt[x] = (cnt[x] || 0) + 1; });
    var g = Object.keys(cnt).map(Number).sort(function (a, b) { return cnt[b] - cnt[a] || b - a; }), c0 = cnt[g[0]], c1 = cnt[g[1]];
    if (st && fl) return [8, st]; if (c0 === 4) return [7].concat(g); if (c0 === 3 && c1 === 2) return [6].concat(g);
    if (fl) return [5].concat(v); if (st) return [4, st]; if (c0 === 3) return [3].concat(g); if (c0 === 2 && c1 === 2) return [2].concat(g); if (c0 === 2) return [1].concat(g);
    return [0].concat(v);
  }
  function cmp(a, b) { for (var i = 0; i < Math.max(a.length, b.length); i++) { var x = a[i] || 0, y = b[i] || 0; if (x !== y) return x - y; } return 0; }
  function best(cards) {
    var n = cards.length, b = null;
    if (n <= 5) return score5(cards);
    var skip = n - 5, idx = [];
    function rec(start, chosen) {
      if (chosen.length === skip) { var five = cards.filter(function (x, i) { return chosen.indexOf(i) === -1; }), s = score5(five); if (!b || cmp(s, b) > 0) b = s; return; }
      for (var i = start; i < n; i++) rec(i + 1, chosen.concat([i]));
    }
    rec(0, idx); return b;
  }
  var NAMES = ['Yüksek kart', 'Bir çift', 'İki çift', 'Üçlü', 'Kent', 'Renk', 'Full', 'Kare', 'Floş royal'];
  function hname(s) { return s[0] === 8 && s[1] === 14 ? 'Floş royal' : s[0] === 8 ? 'Sıralı renk' : NAMES[s[0]]; }
  function alive(st) { return st.players.map(function (p, i) { return i; }).filter(function (i) { return !st.players[i].out; }); }
  function inHand(st) { return alive(st).filter(function (i) { return !st.fold[i]; }); }
  function canAct(st, i) { return !st.players[i].out && !st.fold[i] && st.players[i].chips > 0; }
  function nextFrom(st, i, ok) { var n = st.players.length; for (var k = 1; k <= n; k++) { var j = (i + k) % n; if (ok(j)) return j; } return -1; }
  var E = B.make({
    game: 'poker', min: 2, max: 8, turnMs: 30000,
    av: ['🦊', '🐻', '🦁', '🐼', '🐯', '🐸', '🐵', '🐨'], bots: ['Bot Blöfçü Ali', 'Bot Sakin Ayşe', 'Bot Kumarbaz Cemil', 'Bot Hesapçı Nuri', 'Bot Şanslı Fatoş', 'Bot Poker Yüzü', 'Bot Tilki'],
    settings: { chips: 1000 }, settingKeys: ['chips'],
    playerInit: function (p) { p.chips = 0; p.out = false; },
    start: function (st, H) {
      st.players.forEach(function (p) { p.chips = st.settings.chips | 0 || 1000; p.out = false; });
      st.hand = 0; st.dealer = H.rnd(st.players.length); st.blind = Math.max(10, Math.round((st.settings.chips | 0 || 1000) / 100));
      H.log(st, '🃏 Poker masası açıldı. Herkese ' + st.players[0].chips + ' fiş. Gerçek para yok, sadece eğlence!');
      newHand(st, H);
    },
    phaseTimeout: function (st, H) {
      if (st.phase !== 'show') return false;
      H.need(Date.now() >= st.deadline - 800, 'Süre dolmadı'); newHand(st, H); return true;
    },
    act: function (st, me, a, H) {
      H.need(st.phase === 'play' && me === st.turn, 'Sıra sende değil');
      var p = st.players[me], toCall = st.cur - st.bet[me];
      if (a.type === 'fold') { st.fold[me] = true; H.log(st, '🙅 ' + p.name + ' çekildi.'); }
      else if (a.type === 'check') { H.need(toCall <= 0, 'Önce ' + toCall + ' fiş görmelisin'); H.log(st, '✋ ' + p.name + ' bekledi.'); }
      else if (a.type === 'call') { H.need(toCall > 0, 'Görülecek bahis yok'); put(st, me, Math.min(toCall, p.chips)); H.log(st, '📞 ' + p.name + ' gördü (' + Math.min(toCall + st.bet[me], st.cur) + ').'); }
      else if (a.type === 'raise') {
        var to = a.to | 0, minTo = st.cur + Math.max(st.minRaise, st.blind), maxTo = st.bet[me] + p.chips;
        H.need(to > st.cur, 'Yükseltme mevcut bahisten büyük olmalı'); H.need(to >= minTo || to === maxTo, 'En az ' + minTo + ' yapmalısın'); H.need(to <= maxTo, 'Bu kadar fişin yok');
        var inc = to - st.cur; put(st, me, to - st.bet[me]);
        if (inc >= st.minRaise) { st.minRaise = inc; st.acted = {}; }
        st.cur = Math.max(st.cur, st.bet[me]);
        H.log(st, (p.chips === 0 ? '💥 ' + p.name + ' ALL-IN! (' + st.bet[me] + ')' : '⬆️ ' + p.name + ' ' + to + '\'e yükseltti.'));
      } else throw new Error('Bilinmeyen hamle');
      st.acted[me] = true; st.lastAct = { i: me, type: a.type, t: Date.now() };
      advance(st, H);
    },
    timeout: function (st, H) { var i = st.turn; if (st.cur - st.bet[i] <= 0) { st.acted[i] = true; H.log(st, '✋ ' + st.players[i].name + ' bekledi.'); } else { st.fold[i] = true; st.acted[i] = true; H.log(st, '🙅 ' + st.players[i].name + ' çekildi.'); } st.lastAct = { i: i, type: 'auto', t: Date.now() }; advance(st, H); },
    exports: { best: best, cmp: cmp, hname: hname, score5: score5, RANKS: RANKS, SUITS: SUITS, inHand: inHand, alive: alive }
  });
  function put(st, i, n) { var p = st.players[i]; n = Math.min(n, p.chips); p.chips -= n; st.bet[i] += n; st.tot[i] += n; if (p.chips === 0) st.allin[i] = true; }
  function newHand(st, H) {
    var al = alive(st);
    if (al.length < 2) { st.phase = 'over'; st.winner = al[0]; st.deadline = null; H.log(st, '🏆 ' + st.players[al[0]].name + ' bütün fişleri topladı!'); return; }
    st.hand++; if (st.hand > 1 && (st.hand - 1) % 6 === 0) { st.blind *= 2; H.log(st, '📈 Körler yükseldi: ' + st.blind / 2 + '/' + st.blind); }
    st.dealer = nextFrom(st, st.dealer, function (j) { return !st.players[j].out; });
    var deck = []; RANKS.forEach(function (r) { SUITS.forEach(function (s) { deck.push(r + s); }); }); H.shuffle(deck);
    st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36); st.hid = {};
    var n = st.players.length;
    st.fold = {}; st.allin = {}; st.bet = {}; st.tot = {}; st.acted = {}; st.board = []; st.show = null; st.win = null; st.deadline = null;
    for (var i = 0; i < n; i++) { st.bet[i] = 0; st.tot[i] = 0; if (st.players[i].out) st.fold[i] = true; else H.setHid(st, i, [deck.pop(), deck.pop()]); }
    H.seal(st, 'deck', deck);
    var two = al.length === 2;
    var sb = two ? st.dealer : nextFrom(st, st.dealer, function (j) { return !st.players[j].out; });
    var bb = nextFrom(st, sb, function (j) { return !st.players[j].out; });
    put(st, sb, st.blind / 2); put(st, bb, st.blind); st.cur = st.blind; st.minRaise = st.blind; st.street = 0; st.sb = sb; st.bb = bb;
    st.phase = 'play';
    H.log(st, '🂠 ' + st.hand + '. el. Kart dağıtıldı. Körler ' + st.blind / 2 + '/' + st.blind + '.');
    var first = nextFrom(st, bb, function (j) { return canAct(st, j); });
    if (first === -1) { runOut(st, H); return; }
    H.turn(st, first);
    if (needNoAction(st)) advance(st, H);
  }
  function needNoAction(st) { var c = inHand(st).filter(function (i) { return canAct(st, i); }); return c.length === 0 || (c.length === 1 && st.bet[c[0]] >= st.cur); }
  function roundDone(st) {
    var c = inHand(st).filter(function (i) { return canAct(st, i); });
    return c.every(function (i) { return st.acted[i] && st.bet[i] === st.cur; });
  }
  function advance(st, H) {
    if (inHand(st).length === 1) { var w = inHand(st)[0], pot = 0; st.players.forEach(function (p, i) { pot += st.tot[i]; }); st.players[w].chips += pot; st.win = [{ i: w, n: pot, why: 'herkes çekildi' }]; H.log(st, '💰 ' + st.players[w].name + ' ' + pot + ' fişlik potu aldı.'); return endHand(st, H, false); }
    if (!roundDone(st) && !needNoAction2(st)) { var nx = nextFrom(st, st.turn, function (j) { return canAct(st, j); }); H.turn(st, nx); return; }
    // tur bitti
    var deck = H.unseal(st, 'deck');
    st.players.forEach(function (p, i) { st.bet[i] = 0; }); st.cur = 0; st.minRaise = st.blind; st.acted = {};
    if (st.street === 3) return showdown(st, H);
    st.street++;
    if (st.street === 1) { deck.pop(); st.board.push(deck.pop(), deck.pop(), deck.pop()); H.log(st, '🃏 Flop: ' + st.board.join(' ')); }
    else { deck.pop(); st.board.push(deck.pop()); H.log(st, (st.street === 2 ? '🃏 Turn: ' : '🃏 River: ') + st.board[st.board.length - 1]); }
    H.seal(st, 'deck', deck);
    var c = inHand(st).filter(function (i) { return canAct(st, i); });
    if (c.length < 2) { return advance2(st, H); }
    var f = nextFrom(st, st.dealer, function (j) { return canAct(st, j); }); H.turn(st, f);
  }
  function needNoAction2(st) { var c = inHand(st).filter(function (i) { return canAct(st, i); }); return c.length === 0 || (c.length === 1 && st.bet[c[0]] >= st.cur && st.acted[c[0]]) ; }
  function advance2(st, H) { // herkes all-in: kalan kartları aç
    var deck = H.unseal(st, 'deck');
    while (st.board.length < 5) { deck.pop(); st.board.push(deck.pop()); }
    H.seal(st, 'deck', deck); st.street = 3; H.log(st, '🃏 Masa: ' + st.board.join(' ')); showdown(st, H);
  }
  function runOut(st, H) { advance2(st, H); }
  function showdown(st, H) {
    var ih = inHand(st), sc = {}, show = {};
    ih.forEach(function (i) { var h = H.getHid(st, i); show[i] = h; sc[i] = best(h.concat(st.board)); });
    // yan potlar
    var levels = []; st.players.forEach(function (p, i) { if (st.tot[i] > 0 && levels.indexOf(st.tot[i]) === -1) levels.push(st.tot[i]); }); levels.sort(function (a, b) { return a - b; });
    var prev = 0, wins = {};
    levels.forEach(function (L) {
      var pot = 0; st.players.forEach(function (p, i) { pot += Math.max(0, Math.min(st.tot[i], L) - prev); });
      var el = ih.filter(function (i) { return st.tot[i] >= L; }); if (!el.length) el = ih;
      var bestS = null; el.forEach(function (i) { if (!bestS || cmp(sc[i], bestS) > 0) bestS = sc[i]; });
      var ws = el.filter(function (i) { return cmp(sc[i], bestS) === 0; }), share = Math.floor(pot / ws.length), rem = pot - share * ws.length;
      ws.forEach(function (i, k) { wins[i] = (wins[i] || 0) + share + (k === 0 ? rem : 0); });
      prev = L;
    });
    st.win = Object.keys(wins).map(function (i) { return { i: +i, n: wins[i], why: hname(sc[i]) }; });
    st.win.forEach(function (w) { st.players[w.i].chips += w.n; H.log(st, '🏆 ' + st.players[w.i].name + ' ' + w.n + ' fiş kazandı (' + w.why + ').'); });
    st.show = { hands: show, names: Object.keys(sc).reduce(function (o, i) { o[i] = hname(sc[i]); return o; }, {}) };
    endHand(st, H, true);
  }
  function endHand(st, H) {
    st.players.forEach(function (p) { if (!p.out && p.chips <= 0) { p.out = true; H.log(st, '☠️ ' + p.name + ' fişlerini bitirdi.'); } });
    st.phase = 'show'; st.deadline = Date.now() + SHOW_MS; st.turnAt = Date.now();
    if (alive(st).length < 2) { var w = alive(st)[0]; st.phase = 'over'; st.winner = w; st.deadline = null; H.log(st, '🏆 ' + st.players[w].name + ' bütün fişleri topladı!'); }
  }
  return E;
});
