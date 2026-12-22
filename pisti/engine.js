/* PİŞTİ — motor. Kart: değer + takım harfi (S maça, H kupa, D karo, C sinek), ör. "JS", "10D", "AC" */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PistiEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var TURN_MS = 30000;
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#36b36a' }, { key: 'sari', hex: '#f0b62e' }];
  var AV = ['🦊', '🐻', '🦁', '🐼'];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], SUITS = ['S', 'H', 'D', 'C'];
  var BOTS = ['Bot Kahveci', 'Bot Hüsnü', 'Bot Nuriye', 'Bot Cemil'];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function rank(c) { return c.slice(0, -1); }
  function suit(c) { return c.slice(-1); }
  function cardPts(c) { if (c === '10D') return 3; if (c === '2C') return 2; var r = rank(c); return r === 'A' || r === 'J' ? 1 : 0; }
  var SN = { S: 'Maça', H: 'Kupa', D: 'Karo', C: 'Sinek' }, RN = { A: 'As', J: 'Vale', Q: 'Kız', K: 'Papaz' };
  function cname(c) { return SN[suit(c)] + ' ' + (RN[rank(c)] || rank(c)); }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function hk(st, i) { return st.hk + ':' + st.players[i].id; }
  function hand(st, i) { if (!st.h || st.h[i] == null) return []; try { return JSON.parse(xor(hk(st, i), ub64(st.h[i]))); } catch (e) { return []; } }
  function setHand(st, i, c) { st.h[i] = b64(xor(hk(st, i), JSON.stringify(c))); st.n[i] = c.length; }
  function team(st, i) { return st.players.length === 4 ? i % 2 : i; }
  function teams(st) { return st.players.length === 4 ? 2 : st.players.length; }

  function newRoom(hostId, hostName) { return { game: 'pisti', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0] }], settings: { target: 101 }, log: [], kicked: [] }; }
  function deal(st) { st.players.forEach(function (p, i) { setHand(st, i, st.deck.splice(0, 4)); }); }
  function startHand(st) {
    st.handNo = (st.handNo || 0) + 1;
    st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36);
    st.deck = (function () { var d = []; SUITS.forEach(function (s) { RANKS.forEach(function (r) { d.push(r + s); }); }); return shuffle(d); })();
    st.h = {}; st.n = {}; st.pile = st.deck.splice(0, 4); st.hidden = 3;
    st.cap = []; st.pis = []; for (var t = 0; t < teams(st); t++) { st.cap.push([]); st.pis.push(0); }
    st.lastCap = null; st.lastPlay = null;
    deal(st);
    st.turn = (st.dealer + 1) % st.players.length; st.turnAt = Date.now(); st.phase = 'play';
    log(st, '🂠 ' + st.handNo + '. el dağıtıldı. Yerdeki açık kart: ' + cname(st.pile[3]));
  }
  function scoreHand(st) {
    var T = teams(st), pts = [], cnt = [];
    for (var t = 0; t < T; t++) { var p = 0; st.cap[t].forEach(function (c) { p += cardPts(c); }); p += st.pis[t]; pts.push(p); cnt.push(st.cap[t].length); }
    var mx = Math.max.apply(null, cnt), who = cnt.filter(function (c) { return c === mx; }).length === 1 ? cnt.indexOf(mx) : -1;
    if (who !== -1) pts[who] += 3;
    st.handRes = { pts: pts, cnt: cnt, pis: st.pis.slice(), most: who };
    for (t = 0; t < T; t++) st.score[t] += pts[t];
    log(st, '🧮 El bitti: ' + pts.map(function (p, t) { return tname(st, t) + ' +' + p; }).join(', '));
    var best = Math.max.apply(null, st.score);
    if (best >= st.settings.target && st.score.filter(function (s) { return s === best; }).length === 1) { st.phase = 'over'; st.winner = st.score.indexOf(best); log(st, '🏆 ' + tname(st, st.winner) + ' oyunu kazandı!'); }
    else { st.phase = 'handover'; st.dealer = (st.dealer + 1) % st.players.length; }
  }
  function tname(st, t) { return st.players.length === 4 ? st.players[t].name + ' & ' + st.players[t + 2].name : st.players[t].name; }

  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı'); need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) return st;
        need(st.players.length < 4, 'Masa dolu (en fazla 4)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[st.players.length]) }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; p.av = p.bot ? '🤖' : AV[k]; }); if (host && st.players.length) st.hostId = st.players.filter(function (p) { return !p.bot; })[0].id; return st; }
      case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < 4, 'Masa dolu'); st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: BOTS[st.players.length], color: COLORS[st.players.length].key, av: '🤖', bot: true, level: 'orta' }); return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.target != null) st.settings.target = [51, 101, 151].indexOf(a.target | 0) !== -1 ? a.target | 0 : 101; return st; }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length === 2 || st.players.length === 4, '2 ya da 4 kişi gerekli (3 kişide pişti oynanmaz)');
        st.score = []; for (var k = 0; k < teams(st); k++) st.score.push(0);
        st.handNo = 0; st.dealer = rnd(st.players.length); st.log = []; startHand(st); return st;
      }
      case 'nextHand': { need(st.phase === 'handover', ''); startHand(st); return st; }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.h = null; st.deck = null; return st; }
      case 'quit': case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w] && !st.players[w].bot, '');
        var h0 = hand(st, w); st.players[w].bot = true; st.players[w].id = 'bot-' + Math.random().toString(36).slice(2, 8); if (st.h) setHand(st, w, h0);
        log(st, '🚪 ' + st.players[w].name + ' kalktı, yerine bot oynayacak.'); return st;
      }
      case 'timeout': {
        need(st.phase === 'play' && Date.now() - st.turnAt >= TURN_MS - 1500, 'Süre dolmadı');
        var hh = hand(st, st.turn); log(st, '⏱ ' + st.players[st.turn].name + ' süreyi doldurdu.');
        play(st, st.turn, rnd(hh.length)); return st;
      }
    }
    need(st.phase === 'play', 'Oyun şu an oynanmıyor'); need(me === st.turn, 'Sıra sende değil');
    if (a.type === 'play') { play(st, me, a.i | 0); return st; }
    throw new Error('Bilinmeyen hamle');
  }
  function play(st, me, idx) {
    var h = hand(st, me); need(idx >= 0 && idx < h.length, 'Kart yok');
    var c = h.splice(idx, 1)[0]; setHand(st, me, h);
    var top = st.pile[st.pile.length - 1], t = team(st, me), single = st.pile.length === 1;
    st.lastPlay = { i: me, c: c, t: Date.now() };
    if (top && (rank(c) === rank(top) || rank(c) === 'J')) {
      var won = st.pile.concat([c]); var pis = 0;
      if (single && rank(c) === rank(top)) pis = rank(c) === 'J' ? 20 : 10;
      st.cap[t] = st.cap[t].concat(won); st.pis[t] += pis; st.pile = []; st.hidden = 0; st.lastCap = t;
      st.lastPlay.cap = won.length; st.lastPlay.pis = pis;
      log(st, (pis ? '✨ PİŞTİ! ' : '🫳 ') + st.players[me].name + ' ' + cname(c) + ' ile ' + won.length + ' kart aldı' + (pis ? ' (+' + pis + ')' : '') + '.');
    } else { st.pile.push(c); }
    // el bitti mi?
    var empty = st.players.every(function (p, k) { return (st.n[k] || 0) === 0; });
    if (empty) {
      if (st.deck.length) deal(st);
      else {
        if (st.pile.length && st.lastCap != null) { st.cap[st.lastCap] = st.cap[st.lastCap].concat(st.pile); log(st, '🧹 Yerde kalan ' + st.pile.length + ' kart son alana gitti.'); st.pile = []; }
        scoreHand(st); return;
      }
    }
    st.turn = (st.turn + 1) % st.players.length; st.turnAt = Date.now();
  }
  return { newRoom: newRoom, apply: apply, hand: hand, rank: rank, suit: suit, cname: cname, cardPts: cardPts, team: team, teams: teams, tname: tname, TURN_MS: TURN_MS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
