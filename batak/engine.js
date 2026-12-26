/* BATAK (ihaleli) — motor. Kart: değer + renk harfi (S maça, H kupa, D karo, C sinek) */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BatakEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var TURN_MS = 30000;
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#36b36a' }, { key: 'sari', hex: '#f0b62e' }];
  var AV = ['🦊', '🐻', '🦁', '🐼'];
  var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUITS = ['S', 'H', 'D', 'C'];
  var SN = { S: 'Maça', H: 'Kupa', D: 'Karo', C: 'Sinek' }, RN = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
  var BOTS = ['Bot Kahveci', 'Bot Hüsnü', 'Bot Nuriye', 'Bot Cemil'];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function rank(c) { return c.slice(0, -1); }
  function suit(c) { return c.slice(-1); }
  function rv(c) { return RANKS.indexOf(rank(c)); }
  function cname(c) { return SN[suit(c)] + ' ' + (RN[rank(c)] || rank(c)); }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function hk(st, i) { return st.hk + ':' + st.players[i].id; }
  function hand(st, i) { if (!st.h || st.h[i] == null) return []; try { return JSON.parse(xor(hk(st, i), ub64(st.h[i]))); } catch (e) { return []; } }
  function setHand(st, i, c) { st.h[i] = b64(xor(hk(st, i), JSON.stringify(c))); st.n[i] = c.length; }
  function pair(st) { return st.settings.mode === 'esli'; }
  function side(st, i) { return pair(st) ? i % 2 : i; }
  function sides(st) { return pair(st) ? 2 : 4; }
  function sname(st, t) { return pair(st) ? st.players[t].name + ' & ' + st.players[t + 2].name : st.players[t].name; }
  function sortHand(h) { var so = { S: 0, H: 1, C: 2, D: 3 }; return h.sort(function (a, b) { return so[suit(a)] - so[suit(b)] || rv(b) - rv(a); }); }

  // Oynanabilir kartlar
  function legal(st, i) {
    var h = hand(st, i), tr = st.trick, trump = st.trump;
    if (!tr.length) {
      if (st.broken) return h.slice();
      var non = h.filter(function (c) { return suit(c) !== trump; });
      return non.length ? non : h.slice();
    }
    var led = suit(tr[0].c), same = h.filter(function (c) { return suit(c) === led; });
    var trumped = led !== trump && tr.some(function (x) { return suit(x.c) === trump; });
    if (same.length) {
      if (trumped) return same;
      var hi = Math.max.apply(null, tr.filter(function (x) { return suit(x.c) === led; }).map(function (x) { return rv(x.c); }));
      var up = same.filter(function (c) { return rv(c) > hi; });
      return up.length ? up : same;
    }
    var tc = h.filter(function (c) { return suit(c) === trump; });
    if (tc.length) {
      if (!trumped) return tc;
      var ht = Math.max.apply(null, tr.filter(function (x) { return suit(x.c) === trump; }).map(function (x) { return rv(x.c); }));
      var upt = tc.filter(function (c) { return rv(c) > ht; });
      return upt.length ? upt : h.slice();
    }
    return h.slice();
  }
  function trickWinner(st, tr) {
    var led = suit(tr[0].c), best = tr[0];
    tr.forEach(function (x) {
      var bt = suit(best.c) === st.trump, xt = suit(x.c) === st.trump;
      if (xt && !bt) best = x; else if (xt === bt && suit(x.c) === suit(best.c) && rv(x.c) > rv(best.c)) best = x;
    });
    return best.i;
  }

  function newRoom(hostId, hostName) { return { game: 'batak', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0] }], settings: { mode: 'tekli', hands: 6 }, log: [], kicked: [] }; }
  function startHand(st) {
    st.handNo = (st.handNo || 0) + 1;
    st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var d = []; SUITS.forEach(function (s) { RANKS.forEach(function (r) { d.push(r + s); }); }); shuffle(d);
    st.h = {}; st.n = {};
    for (var i = 0; i < 4; i++) setHand(st, i, sortHand(d.slice(i * 13, i * 13 + 13)));
    st.bids = [null, null, null, null]; st.passed = [false, false, false, false];
    st.high = null; st.trump = null; st.broken = false; st.trick = []; st.lastTrick = null; st.played = []; st.void = {};
    st.tricks = [0, 0, 0, 0]; st.turn = (st.dealer + 1) % 4; st.turnAt = Date.now(); st.phase = 'bid'; st.handRes = null;
    log(st, '🂠 ' + st.handNo + '. el dağıtıldı. İhale ' + st.players[st.turn].name + '\'dan başlıyor.');
  }
  function nextBidder(st) {
    var left = [0, 1, 2, 3].filter(function (k) { return !st.passed[k]; });
    if (st.high && left.length === 1) { // ihale bitti
      st.bidder = st.high.i; st.bid = st.high.n; st.phase = 'trump'; st.turn = st.bidder; st.turnAt = Date.now();
      log(st, '🔨 İhaleyi ' + st.players[st.bidder].name + ' ' + st.bid + ' ile aldı.'); return;
    }
    for (var k = 1; k <= 4; k++) { var j = (st.turn + k) % 4; if (!st.passed[j]) { st.turn = j; st.turnAt = Date.now(); return; } }
  }
  function mustBid(st, i) { return !st.high && st.passed.filter(Boolean).length === 3 && !st.passed[i]; }
  function scoreHand(st) {
    var S = sides(st), t = [], pts = [];
    for (var s = 0; s < S; s++) t.push(0);
    st.tricks.forEach(function (n, i) { t[side(st, i)] += n; });
    var bs = side(st, st.bidder), made = t[bs] >= st.bid;
    for (s = 0; s < S; s++) pts.push(s === bs ? (made ? t[s] : -st.bid) : t[s]);
    for (s = 0; s < S; s++) st.score[s] += pts[s];
    st.handRes = { t: t, pts: pts, made: made, bs: bs, bid: st.bid };
    log(st, made ? '✅ ' + sname(st, bs) + ' ihaleyi tuttu (' + t[bs] + '/' + st.bid + ').' : '💥 ' + sname(st, bs) + ' battı! (' + t[bs] + '/' + st.bid + ') −' + st.bid);
    if (st.handNo >= st.settings.hands) {
      var best = Math.max.apply(null, st.score); st.phase = 'over'; st.winner = st.score.indexOf(best);
      log(st, '🏆 ' + sname(st, st.winner) + ' oyunu kazandı!');
    } else { st.phase = 'handover'; st.dealer = (st.dealer + 1) % 4; }
  }
  function playCard(st, me, c) {
    var L = legal(st, me); need(L.indexOf(c) !== -1, st.trick.length ? 'Bu kart oynanamaz (renge uy / yükselt / koz at)' : 'Koz açılmadan kozla başlanmaz');
    var h = hand(st, me); h.splice(h.indexOf(c), 1); setHand(st, me, h);
    if (suit(c) === st.trump && !st.broken) { st.broken = true; if (st.trick.length) log(st, '♠ Koz açıldı!'); }
    if (st.trick.length && suit(c) !== suit(st.trick[0].c)) { st.void = st.void || {}; st.void[me] = st.void[me] || {}; st.void[me][suit(st.trick[0].c)] = 1; }
    st.played = (st.played || []).concat([c]);
    st.trick.push({ i: me, c: c }); st.lastPlay = { i: me, c: c, t: Date.now() };
    if (st.trick.length === 4) {
      var w = trickWinner(st, st.trick); st.tricks[w]++;
      st.lastTrick = { cards: st.trick, w: w, t: Date.now() }; st.trick = [];
      if (st.n[0] === 0) { scoreHand(st); return; }
      st.turn = w; st.turnAt = Date.now(); return;
    }
    st.turn = (me + 1) % 4; st.turnAt = Date.now();
  }

  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı'); need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) return st;
        need(st.players.length < 4, 'Masa dolu (4 kişi)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[st.players.length]) }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; p.av = p.bot ? '🤖' : AV[k]; }); var hs = st.players.filter(function (p) { return !p.bot; }); if (host && hs.length) st.hostId = hs[0].id; return st; }
      case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < 4, 'Masa dolu'); st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: BOTS[st.players.length], color: COLORS[st.players.length].key, av: '🤖', bot: true }); return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); return st; }
      case 'swapSeat': { need(host && st.phase === 'lobby', ''); var x = a.i | 0, y = a.j | 0; need(st.players[x] && st.players[y], ''); var tp = st.players[x]; st.players[x] = st.players[y]; st.players[y] = tp; st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); return st; }
      case 'settings': {
        need(host && st.phase === 'lobby', '');
        if (a.mode) st.settings.mode = a.mode === 'esli' ? 'esli' : 'tekli';
        if (a.hands != null) st.settings.hands = [4, 6, 10].indexOf(a.hands | 0) !== -1 ? a.hands | 0 : 6;
        return st;
      }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length === 4, 'Batak 4 kişiyle oynanır, bot ekleyebilirsin');
        st.score = []; for (var k = 0; k < sides(st); k++) st.score.push(0);
        st.handNo = 0; st.dealer = rnd(4); st.log = []; startHand(st); return st;
      }
      case 'nextHand': { need(st.phase === 'handover', ''); startHand(st); return st; }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.h = null; return st; }
      case 'quit': case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w] && !st.players[w].bot, '');
        var h0 = hand(st, w); st.players[w].bot = true; st.players[w].id = 'bot-' + Math.random().toString(36).slice(2, 8); if (st.h) setHand(st, w, h0);
        log(st, '🚪 ' + st.players[w].name + ' kalktı, yerine bot oynayacak.'); return st;
      }
      case 'timeout': {
        need(['bid', 'trump', 'play'].indexOf(st.phase) !== -1 && Date.now() - st.turnAt >= TURN_MS - 1500, 'Süre dolmadı');
        var who = st.turn; log(st, '⏱ ' + st.players[who].name + ' süreyi doldurdu.');
        if (st.phase === 'bid') { if (mustBid(st, who)) bidAct(st, who, 5); else bidAct(st, who, 0); }
        else if (st.phase === 'trump') { var hh = hand(st, who), cnt = {}; hh.forEach(function (c) { cnt[suit(c)] = (cnt[suit(c)] || 0) + 1; }); var bsu = SUITS.slice().sort(function (p, q) { return (cnt[q] || 0) - (cnt[p] || 0); })[0]; setTrump(st, bsu); }
        else { var L = legal(st, who); playCard(st, who, L[L.length - 1]); }
        return st;
      }
    }
    need(me === st.turn, 'Sıra sende değil');
    if (a.type === 'bid') { need(st.phase === 'bid', ''); bidAct(st, me, a.n | 0); return st; }
    if (a.type === 'trump') { need(st.phase === 'trump', ''); need(SUITS.indexOf(a.s) !== -1, ''); setTrump(st, a.s); return st; }
    if (a.type === 'play') { need(st.phase === 'play', 'Oyun şu an oynanmıyor'); playCard(st, me, String(a.c)); return st; }
    throw new Error('Bilinmeyen hamle');
  }
  function bidAct(st, me, n) {
    if (!n) {
      need(!mustBid(st, me), 'Herkes pas geçti, en az 5 ile ihaleyi almalısın');
      st.passed[me] = true; st.bids[me] = 0; log(st, '🙅 ' + st.players[me].name + ' pas.');
    } else {
      var min = st.high ? st.high.n + 1 : 5;
      need(n >= min && n <= 13, 'En az ' + min + ' demelisin');
      st.high = { i: me, n: n }; st.bids[me] = n; log(st, '🗣 ' + st.players[me].name + ': ' + n);
      if (n === 13) { for (var k = 0; k < 4; k++) if (k !== me) st.passed[k] = true; }
    }
    nextBidder(st);
  }
  function setTrump(st, s) { st.trump = s; st.phase = 'play'; st.turn = st.bidder; st.turnAt = Date.now(); log(st, '♠ Koz: ' + SN[s] + '. İlk el ' + st.players[st.bidder].name + '\'da.'); }
  return { newRoom: newRoom, apply: apply, hand: hand, legal: legal, rank: rank, suit: suit, rv: rv, cname: cname, side: side, sides: sides, sname: sname, mustBid: mustBid, trickWinner: trickWinner, SN: SN, TURN_MS: TURN_MS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
