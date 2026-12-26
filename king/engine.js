/* KING — motor. 20 el: her oyuncu 5 kez seçer (2 koz, 3 ceza). Cezalar oyunda en fazla 2 kez seçilir. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KingEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var TURN_MS = 30000;
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#36b36a' }, { key: 'sari', hex: '#f0b62e' }];
  var AV = ['🦊', '🐻', '🦁', '🐼'];
  var RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUITS = ['S', 'H', 'D', 'C'];
  var SN = { S: 'Maça', H: 'Kupa', D: 'Karo', C: 'Sinek' };
  var BOTS = ['Bot Kahveci', 'Bot Hüsnü', 'Bot Nuriye', 'Bot Cemil'];
  var CONTRACTS = {
    elalmaz: { name: 'El almaz', pen: -50, desc: 'Her aldığın el −50' },
    kupa: { name: 'Kupa almaz', pen: -30, desc: 'Her kupa −30' },
    erkek: { name: 'Erkek almaz', pen: -60, desc: 'Her papaz ve vale −60' },
    kiz: { name: 'Kız almaz', pen: -100, desc: 'Her kız −100' },
    rifki: { name: 'Rıfkı', pen: -320, desc: 'Kupa papazı −320' },
    soniki: { name: 'Son iki', pen: -180, desc: 'Son iki elin her biri −180' },
    koz: { name: 'Koz', pen: 50, desc: 'Her aldığın el +50' }
  };
  var PEN_KEYS = ['elalmaz', 'kupa', 'erkek', 'kiz', 'rifki', 'soniki'];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function rank(c) { return c.slice(0, -1); }
  function suit(c) { return c.slice(-1); }
  function rv(c) { return RANKS.indexOf(rank(c)); }
  var RN = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
  function cname(c) { return SN[suit(c)] + ' ' + (RN[rank(c)] || rank(c)); }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function hand(st, i) { if (!st.h || st.h[i] == null) return []; try { return JSON.parse(xor(st.hk + ':' + st.players[i].id, ub64(st.h[i]))); } catch (e) { return []; } }
  function setHand(st, i, c) { st.h[i] = b64(xor(st.hk + ':' + st.players[i].id, JSON.stringify(c))); st.n[i] = c.length; }
  function sortHand(h) { var so = { S: 0, H: 1, C: 2, D: 3 }; return h.sort(function (a, b) { return so[suit(a)] - so[suit(b)] || rv(b) - rv(a); }); }
  function isPenCard(st, c) {
    var k = st.contract;
    if (k === 'kupa') return suit(c) === 'H';
    if (k === 'erkek') return rank(c) === 'K' || rank(c) === 'J';
    if (k === 'kiz') return rank(c) === 'Q';
    if (k === 'rifki') return c === 'KH';
    return false;
  }
  function legal(st, i) {
    var h = hand(st, i), tr = st.trick, k = st.contract;
    if (!tr.length) {
      if ((k === 'kupa' || k === 'rifki') && !st.heartsBroken) { var nh = h.filter(function (c) { return suit(c) !== 'H'; }); if (nh.length) return nh; }
      if (k === 'koz' && !st.trumpBroken) { var nt = h.filter(function (c) { return suit(c) !== st.trump; }); if (nt.length) return nt; }
      return h.slice();
    }
    var led = suit(tr[0].c), same = h.filter(function (c) { return suit(c) === led; });
    if (same.length) {
      if (k === 'rifki' && led === 'H' && same.indexOf('KH') !== -1) { // daha büyük kupa yerdeyse papazı atmak zorunlu
        var hi = Math.max.apply(null, tr.filter(function (x) { return suit(x.c) === 'H'; }).map(function (x) { return rv(x.c); }));
        if (hi > rv('KH')) return ['KH'];
      }
      return same;
    }
    if (k === 'koz') { var tc = h.filter(function (c) { return suit(c) === st.trump; }); if (tc.length) return tc; return h.slice(); }
    // cezada renk yoksa ceza kartını atmak zorunlu
    if (k === 'rifki' && h.indexOf('KH') !== -1) return ['KH'];
    if (k === 'kiz' || k === 'erkek') { var pc = h.filter(function (c) { return isPenCard(st, c); }); if (pc.length) return pc; }
    if (k === 'kupa') { var hc = h.filter(function (c) { return suit(c) === 'H'; }); if (hc.length) return hc; }
    return h.slice();
  }
  function trickWinner(st, tr) {
    var led = suit(tr[0].c), best = tr[0], T = st.contract === 'koz' ? st.trump : null;
    tr.forEach(function (x) {
      var bt = suit(best.c) === T, xt = suit(x.c) === T;
      if (xt && !bt) best = x; else if (xt === bt && suit(x.c) === suit(best.c) && rv(x.c) > rv(best.c)) best = x;
    });
    return best.i;
  }
  function trickPen(st, cards, idx) {
    var k = st.contract, p = 0;
    if (k === 'koz') return 50;
    if (k === 'elalmaz') return -50;
    if (k === 'soniki') return idx >= 11 ? -180 : 0;
    cards.forEach(function (x) { if (isPenCard(st, x.c)) p += CONTRACTS[k].pen; });
    return p;
  }
  function penLeft(st) { // ceza kartları bitti mi
    var k = st.contract; if (k === 'koz' || k === 'elalmaz' || k === 'soniki') return true;
    var left = 0; for (var i = 0; i < 4; i++) hand(st, i).forEach(function (c) { if (isPenCard(st, c)) left++; });
    st.trick.forEach(function (x) { if (isPenCard(st, x.c)) left++; });
    return left > 0;
  }
  function options(st, i) { // seçenekler: kalan koz/ceza hakkı
    var u = st.used[i], out = [];
    var kozLeft = 2 - u.koz, penLeftN = 3 - u.pen, turnsLeft = 5 - u.koz - u.pen;
    if (kozLeft > 0 && (penLeftN < turnsLeft)) out.push('koz');
    if (penLeftN > 0 && (kozLeft < turnsLeft)) PEN_KEYS.forEach(function (k) { if ((st.penCount[k] || 0) < 2) out.push(k); });
    if (!out.length) out.push(kozLeft > 0 ? 'koz' : PEN_KEYS.filter(function (k) { return (st.penCount[k] || 0) < 2; })[0] || 'elalmaz');
    return out;
  }
  function newRoom(hostId, hostName) { return { game: 'king', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0] }], settings: { len: 20 }, log: [], kicked: [] }; }
  function startHand(st) {
    st.handNo = (st.handNo || 0) + 1;
    st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var d = []; SUITS.forEach(function (s) { RANKS.forEach(function (r) { d.push(r + s); }); }); shuffle(d);
    st.h = {}; st.n = {};
    for (var i = 0; i < 4; i++) setHand(st, i, sortHand(d.slice(i * 13, i * 13 + 13)));
    st.chooser = (st.handNo - 1) % 4; st.turn = st.chooser; st.turnAt = Date.now();
    st.phase = 'choose'; st.contract = null; st.trump = null; st.trick = []; st.lastTrick = null; st.tricksDone = 0; st.played = []; st.void = {};
    st.heartsBroken = false; st.trumpBroken = false; st.handPts = [0, 0, 0, 0]; st.handRes = null;
    log(st, '🂠 ' + st.handNo + '. el. Seçim ' + st.players[st.chooser].name + '\'da.');
  }
  function choose(st, me, k, trump) {
    need(options(st, me).indexOf(k) !== -1, 'Bu seçimi yapamazsın');
    st.contract = k;
    if (k === 'koz') { need(SUITS.indexOf(trump) !== -1, 'Koz rengini seç'); st.trump = trump; st.used[me].koz++; }
    else { st.used[me].pen++; st.penCount[k] = (st.penCount[k] || 0) + 1; }
    st.phase = 'play'; st.turn = me; st.turnAt = Date.now();
    log(st, '📜 ' + st.players[me].name + ': ' + CONTRACTS[k].name + (k === 'koz' ? ' (' + SN[trump] + ')' : '') + '.');
  }
  function endHand(st) {
    for (var i = 0; i < 4; i++) st.score[i] += st.handPts[i];
    st.handRes = { k: st.contract, trump: st.trump, pts: st.handPts.slice() };
    if (st.handNo >= st.settings.len) {
      var best = Math.max.apply(null, st.score); st.phase = 'over'; st.winner = st.score.indexOf(best);
      log(st, '🏆 ' + st.players[st.winner].name + ' kazandı!');
    } else st.phase = 'handover';
  }
  function playCard(st, me, c) {
    var L = legal(st, me); need(L.indexOf(c) !== -1, 'Bu kart şu an oynanamaz');
    var h = hand(st, me); h.splice(h.indexOf(c), 1); setHand(st, me, h);
    if (suit(c) === 'H') st.heartsBroken = true;
    if (st.contract === 'koz' && suit(c) === st.trump) st.trumpBroken = true;
    if (st.trick.length && suit(c) !== suit(st.trick[0].c)) { st.void = st.void || {}; st.void[me] = st.void[me] || {}; st.void[me][suit(st.trick[0].c)] = 1; }
    st.played = (st.played || []).concat([c]);
    st.trick.push({ i: me, c: c }); st.lastPlay = { i: me, c: c, t: Date.now() };
    if (st.trick.length === 4) {
      var w = trickWinner(st, st.trick), p = trickPen(st, st.trick, st.tricksDone);
      st.handPts[w] += p; st.tricksDone++;
      st.lastTrick = { cards: st.trick, w: w, t: Date.now(), p: p }; st.trick = [];
      if (st.tricksDone === 13 || !penLeft(st)) { if (st.tricksDone < 13) log(st, '✂️ Ceza kartları bitti, el erken kapandı.'); endHand(st); return; }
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
        if (me !== -1) return st; need(st.players.length < 4, 'Masa dolu (4 kişi)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[st.players.length]) }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; p.av = p.bot ? '🤖' : AV[k]; }); var hs = st.players.filter(function (p) { return !p.bot; }); if (host && hs.length) st.hostId = hs[0].id; return st; }
      case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < 4, 'Masa dolu'); st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: BOTS[st.players.length], color: COLORS[st.players.length].key, av: '🤖', bot: true }); return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.len != null) st.settings.len = [8, 20].indexOf(a.len | 0) !== -1 ? a.len | 0 : 20; return st; }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length === 4, 'King 4 kişiyle oynanır, bot ekleyebilirsin');
        st.score = [0, 0, 0, 0]; st.used = [0, 1, 2, 3].map(function () { return { koz: 0, pen: 0 }; }); st.penCount = {};
        st.handNo = 0; st.log = []; startHand(st); return st;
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
        need((st.phase === 'choose' || st.phase === 'play') && Date.now() - st.turnAt >= TURN_MS - 1500, 'Süre dolmadı');
        var who = st.turn; log(st, '⏱ ' + st.players[who].name + ' süreyi doldurdu.');
        if (st.phase === 'choose') { var op = options(st, who); choose(st, who, op[0], 'S'); }
        else { var L = legal(st, who); playCard(st, who, L[0]); }
        return st;
      }
    }
    need(me === st.turn, 'Sıra sende değil');
    if (a.type === 'choose') { need(st.phase === 'choose', ''); choose(st, me, a.k, a.trump); return st; }
    if (a.type === 'play') { need(st.phase === 'play', ''); playCard(st, me, String(a.c)); return st; }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, hand: hand, legal: legal, rank: rank, suit: suit, rv: rv, cname: cname, trickWinner: trickWinner, isPenCard: isPenCard, options: options, CONTRACTS: CONTRACTS, PEN_KEYS: PEN_KEYS, SN: SN, TURN_MS: TURN_MS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
