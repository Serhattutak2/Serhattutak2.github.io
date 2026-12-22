/* RENK KARTI — Uno tarzı kart oyunu motoru. apply(state, actorId, action) -> yeni state */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.RenkEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var COLORS = [
    { key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#36b36a' }, { key: 'sari', hex: '#f0b62e' },
    { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#2fc0c0' },
    { key: 'kahve', hex: '#a9744f' }, { key: 'gri', hex: '#9aa3ad' }
  ];
  var AV = ['🦊', '🐻', '🐼', '🐸', '🦁', '🐯', '🐨', '🐵', '🐧', '🦉'];
  var CC = { r: { name: 'Kırmızı', hex: '#e5383b' }, y: { name: 'Sarı', hex: '#f4b400' }, g: { name: 'Yeşil', hex: '#21a35a' }, b: { name: 'Mavi', hex: '#1f6fd1' } };
  var BOT_NAMES = ['Bot Pala', 'Bot Fındık', 'Bot Zeytin', 'Bot Pamuk', 'Bot Tarçın', 'Bot Limon', 'Bot Ayva', 'Bot Kiraz', 'Bot Mısır'];
  var TURN_MS = 30000;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function colorOf(k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; }

  // Kart: renk harfi + değer. Değerler: 0-9, S (pas), R (yön), D (+2). Joker: W, W4
  function makeDeck() {
    var d = [];
    'rygb'.split('').forEach(function (c) {
      d.push(c + '0');
      for (var n = 1; n <= 9; n++) { d.push(c + n); d.push(c + n); }
      ['S', 'R', 'D'].forEach(function (v) { d.push(c + v); d.push(c + v); });
    });
    for (var i = 0; i < 4; i++) { d.push('W'); d.push('W4'); }
    return shuffle(d);
  }
  function isWild(c) { return c === 'W' || c === 'W4'; }
  function cColor(c) { return isWild(c) ? null : c[0]; }
  function cVal(c) { return isWild(c) ? c : c.slice(1); }
  function points(c) { if (isWild(c)) return 50; var v = cVal(c); return /\d/.test(v) ? +v : 20; }
  function cardName(c) {
    if (c === 'W') return 'Joker'; if (c === 'W4') return 'Joker +4';
    var v = cVal(c), n = CC[cColor(c)].name;
    return n + ' ' + (v === 'S' ? 'Pas' : v === 'R' ? 'Yön Değiştir' : v === 'D' ? '+2' : v);
  }

  // Eller düz metin durmasın
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function hk(st, i) { return st.hk + ':' + st.players[i].id; }
  function hand(st, i) { if (!st.h || st.h[i] == null) return []; try { return JSON.parse(xor(hk(st, i), ub64(st.h[i]))); } catch (e) { return []; } }
  function setHand(st, i, cards) { st.h[i] = b64(xor(hk(st, i), JSON.stringify(cards))); st.n[i] = cards.length; }

  function newRoom(hostId, hostName) {
    return { game: 'renk', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0], score: 0 }],
      settings: { stack: true, target: 0, drawPlay: true }, log: [], kicked: [], round: 0 };
  }
  function free(st, list, f) { var u = st.players.map(function (p) { return p[f]; }); var a = list.filter(function (x) { return u.indexOf(f === 'color' ? x.key : x) === -1; }); return a.length ? (f === 'color' ? a[0].key : a[0]) : (f === 'color' ? list[rnd(list.length)].key : list[rnd(list.length)]); }
  function active(st) { var a = []; st.players.forEach(function (p, i) { if (!p.out) a.push(i); }); return a; }
  function nextIdx(st, from, steps) {
    var n = st.players.length, i = from;
    for (var s = 0; s < steps; s++) { do { i = (i + st.dir + n) % n; } while (st.players[i].out); }
    return i;
  }
  function draw(st, k) {
    var out = [];
    for (var i = 0; i < k; i++) {
      if (!st.deck.length) {
        var top = st.pile.pop(); st.deck = shuffle(st.pile.map(function (c) { return c; })); st.pile = [top];
        if (!st.deck.length) break;
      }
      out.push(st.deck.pop());
    }
    return out;
  }
  function canPlay(st, c) {
    if (st.pend) { if (!st.settings.stack) return false; return c === 'W4' || (cVal(c) === 'D' && st.pendType !== 'W4'); }
    if (isWild(c)) return true;
    var top = st.pile[st.pile.length - 1];
    return cColor(c) === st.color || cVal(c) === cVal(top);
  }
  function startRound(st) {
    st.round = (st.round || 0) + 1;
    st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36);
    st.deck = makeDeck(); st.pile = []; st.h = {}; st.n = {}; st.son = {}; st.dir = 1; st.pend = 0; st.pendType = null; st.drawn = null; st.lastPlay = null;
    st.players.forEach(function (p, i) { if (!p.out) setHand(st, i, draw(st, 7)); });
    var first; do { first = st.deck.pop(); if (!/^[rygb]\d$/.test(first)) st.deck.unshift(first); } while (!/^[rygb]\d$/.test(first));
    st.pile.push(first); st.color = cColor(first);
    var a = active(st); st.turn = a[(st.round - 1) % a.length];
    st.phase = 'play'; st.turnAt = Date.now(); st.winner = null;
    log(st, '🃏 ' + st.round + '. el başladı. İlk kart: ' + cardName(first));
  }
  function advance(st, steps) { st.turn = nextIdx(st, st.turn, steps); st.turnAt = Date.now(); st.drawn = null; }
  function endRound(st, w) {
    var pts = 0;
    st.players.forEach(function (p, i) { if (i !== w && !p.out) hand(st, i).forEach(function (c) { pts += points(c); }); });
    st.players[w].score = (st.players[w].score || 0) + pts;
    st.players[w].wins = (st.players[w].wins || 0) + 1;
    st.roundWin = { i: w, pts: pts, hands: {} };
    st.players.forEach(function (p, i) { if (!p.out) st.roundWin.hands[i] = hand(st, i); });
    log(st, '🏆 ' + st.players[w].name + ' elini bitirdi! +' + pts + ' puan.');
    if (!st.settings.target || st.players[w].score >= st.settings.target) { st.phase = 'over'; st.winner = w; log(st, '👑 ' + st.players[w].name + ' oyunu kazandı!'); }
    else st.phase = 'roundover';
  }
  function playCard(st, me, idx, col) {
    var h = hand(st, me); need(idx >= 0 && idx < h.length, 'Kart bulunamadı');
    var c = h[idx];
    if (st.drawn != null) need(c === st.drawn && idx === h.lastIndexOf(c), 'Çektikten sonra sadece çektiğin kartı oynayabilirsin');
    need(canPlay(st, c), st.pend ? 'Ya +' + (st.pendType === 'W4' ? '4' : '2') + ' at ya da kartları çek' : 'Bu kart oynanmaz. Renk ya da sayı tutmalı.');
    if (isWild(c)) need(CC[col], 'Bir renk seç');
    h.splice(idx, 1); setHand(st, me, h);
    st.pile.push(c);
    st.color = isWild(c) ? col : cColor(c);
    st.lastPlay = { i: me, c: c, t: Date.now(), col: st.color };
    if (h.length !== 1) st.son[me] = false;
    var v = cVal(c), n = active(st).length;
    var txt = st.players[me].name + ': ' + cardName(c) + (isWild(c) ? ' → ' + CC[col].name : '');
    if (!h.length) { log(st, '🃏 ' + txt); endRound(st, me); return; }
    if (v === 'S') { log(st, '⛔ ' + txt + ' — ' + st.players[nextIdx(st, me, 1)].name + ' pas geçti'); advance(st, 2); }
    else if (v === 'R') { st.dir *= -1; log(st, '🔄 ' + txt); advance(st, n === 2 ? 2 : 1); }
    else if (v === 'D' || c === 'W4') {
      var k = c === 'W4' ? 4 : 2;
      if (st.settings.stack) { st.pend += k; st.pendType = c === 'W4' ? 'W4' : 'D'; log(st, '➕ ' + txt + (st.pend > k ? ' (toplam +' + st.pend + ')' : '')); advance(st, 1); }
      else { var t = nextIdx(st, me, 1), got = draw(st, k), th = hand(st, t).concat(got); setHand(st, t, th); st.son[t] = false; log(st, '➕ ' + txt + ' — ' + st.players[t].name + ' ' + k + ' kart çekti'); advance(st, 2); }
    }
    else { log(st, '🃏 ' + txt); advance(st, 1); }
  }
  function doDraw(st, me) {
    if (st.pend) {
      var got = draw(st, st.pend), h = hand(st, me).concat(got); setHand(st, me, h); st.son[me] = false;
      log(st, '📥 ' + st.players[me].name + ' ' + st.pend + ' kart çekti.');
      st.pend = 0; st.pendType = null; advance(st, 1); return;
    }
    need(st.drawn == null, 'Zaten kart çektin');
    var g = draw(st, 1); if (!g.length) { advance(st, 1); return; }
    var h2 = hand(st, me).concat(g); setHand(st, me, h2); st.son[me] = false;
    if (st.settings.drawPlay && canPlay(st, g[0])) { st.drawn = g[0]; st.turnAt = Date.now(); }
    else { log(st, '📥 ' + st.players[me].name + ' kart çekti.'); advance(st, 1); }
  }

  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı, artık katılamazsın');
        need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) { st.players[me].name = String(a.name || st.players[me].name).slice(0, 16); return st; }
        need(st.players.length < 8, 'Masa dolu (en fazla 8 kişi)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: free(st, COLORS, 'color'), av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : free(st, AV, 'av')), score: 0 });
        return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); if (host && st.players.length) { var nh = st.players.filter(function (p) { return !p.bot; })[0]; if (nh) st.hostId = nh.id; } return st; }
      case 'addBot': {
        need(host && st.phase === 'lobby', 'Sadece kurucu ekleyebilir'); need(st.players.length < 8, 'Masa dolu');
        var used = st.players.map(function (p) { return p.name; }), bn = BOT_NAMES.filter(function (n) { return used.indexOf(n) === -1; })[0] || 'Bot';
        st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: bn, color: free(st, COLORS, 'color'), av: '🤖', bot: true, level: a.level || 'orta', score: 0 });
        return st;
      }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'settings': {
        need(host && st.phase === 'lobby', 'Ayarları kurucu değiştirir');
        if (a.stack != null) st.settings.stack = !!a.stack;
        if (a.drawPlay != null) st.settings.drawPlay = !!a.drawPlay;
        if (a.target != null) st.settings.target = [0, 200, 500].indexOf(a.target | 0) !== -1 ? a.target | 0 : 0;
        return st;
      }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length >= 2, 'En az 2 kişi gerekli');
        st.round = 0; st.players.forEach(function (p) { p.score = 0; p.wins = 0; delete p.out; }); st.log = [];
        startRound(st); return st;
      }
      case 'nextRound': { need(st.phase === 'roundover' && (host || Date.now() - st.log[st.log.length - 1].t > 15000), ''); startRound(st); return st; }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.h = null; st.deck = null; st.pile = null; st.roundWin = null; st.players.forEach(function (p) { p.score = 0; p.wins = 0; delete p.out; }); return st; }
      case 'quit': case 'kick': {
        need(st.phase === 'play' || st.phase === 'roundover', '');
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, 'Sadece kurucu atabilir'); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w] && !st.players[w].bot, '');
        st.players[w].bot = true; st.players[w].level = 'orta'; st.players[w].left = true;
        st.players[w].id = 'bot-' + Math.random().toString(36).slice(2, 8);
        log(st, '🚪 ' + st.players[w].name + ' masadan kalktı, yerine bot oynayacak.');
        return st;
      }
      case 'son': {
        need(st.phase === 'play' && me !== -1, '');
        var hs = hand(st, me); need(hs.length <= 2, 'SON! sadece 1-2 kartın kalınca denir');
        st.son[me] = true; log(st, '🔔 ' + st.players[me].name + ': "SON KART!"'); return st;
      }
      case 'catch': {
        need(st.phase === 'play' && me !== -1, '');
        var c = a.i | 0; need(c !== me && st.players[c] && st.n[c] === 1 && !st.son[c], 'Yakalanacak kimse yok');
        var hc = hand(st, c).concat(draw(st, 2)); setHand(st, c, hc);
        log(st, '🚨 ' + st.players[me].name + ', ' + st.players[c].name + '\'i "SON KART" demeden yakaladı! +2 kart ceza.');
        return st;
      }
      case 'timeout': {
        need(st.phase === 'play' && Date.now() - st.turnAt >= TURN_MS - 1500, 'Süre dolmadı');
        var tu = st.turn;
        if (st.drawn != null) { log(st, '⏱ ' + st.players[tu].name + ' süreyi doldurdu, pas.'); advance(st, 1); return st; }
        log(st, '⏱ ' + st.players[tu].name + ' süreyi doldurdu.');
        doDraw(st, tu); if (st.turn === tu && st.drawn != null) advance(st, 1);
        return st;
      }
    }
    need(st.phase === 'play', 'Oyun şu an oynanmıyor');
    need(me === st.turn, 'Sıra sende değil');
    switch (a.type) {
      case 'play': playCard(st, me, a.i | 0, a.col); return st;
      case 'draw': doDraw(st, me); return st;
      case 'pass': need(st.drawn != null, 'Önce kart çekmelisin'); log(st, '📥 ' + st.players[me].name + ' kart çekti, pas geçti.'); advance(st, 1); return st;
    }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, hand: hand, canPlay: canPlay, isWild: isWild, cColor: cColor, cVal: cVal, cardName: cardName, points: points,
    CC: CC, COLORS: COLORS, colorOf: colorOf, TURN_MS: TURN_MS, active: active, nextIdx: nextIdx };
});
