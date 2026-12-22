/* YALANCI ZAR — motor. Herkesin 5 gizli zarı var; 1'ler joker (1 üzerine söz yoksa). */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.ZarEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var TURN_MS = 40000, REVEAL_MS = 7000;
  var COLORS = [{ key: 'kirmizi', hex: '#ff5468' }, { key: 'mavi', hex: '#4a8fe0' }, { key: 'yesil', hex: '#3fb36b' }, { key: 'sari', hex: '#f0b62e' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }];
  var AV = ['🏴‍☠️', '🦜', '🐙', '🦈', '⚓', '🗝️'];
  var BOTS = ['Bot Korsan Ali', 'Bot Tek Göz', 'Bot Kaptan', 'Bot Miço', 'Bot Lostromo'];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function hk(st, i) { return st.hk + ':' + st.players[i].id; }
  function dice(st, i) { if (!st.d || st.d[i] == null) return []; try { return JSON.parse(xor(hk(st, i), ub64(st.d[i]))); } catch (e) { return []; } }
  function setDice(st, i, d) { st.d[i] = b64(xor(hk(st, i), JSON.stringify(d))); }
  function alive(st) { var a = []; st.players.forEach(function (p, i) { if (p.n > 0) a.push(i); }); return a; }
  function nextAlive(st, i) { var n = st.players.length; for (var k = 1; k <= n; k++) { var j = (i + k) % n; if (st.players[j].n > 0) return j; } return i; }
  function total(st) { var t = 0; st.players.forEach(function (p) { t += Math.max(0, p.n); }); return t; }
  // Teklif sıralaması: önce adet, aynı adette yüz. 1'ler için adetin iki katı +1 kuralı (Perudo).
  function valid(st, q, f) {
    if (!(q >= 1 && q <= total(st) && f >= 1 && f <= 6)) return false;
    var b = st.bid; if (!b) return true;
    if (f === 1 && b.f !== 1) return q >= Math.ceil(b.q / 2);
    if (f !== 1 && b.f === 1) return q >= b.q * 2 + 1;
    return q > b.q || (q === b.q && f > b.f);
  }
  function countFace(st, f) { var c = 0; st.players.forEach(function (p, i) { if (p.n > 0) dice(st, i).forEach(function (d) { if (d === f || (st.wild && f !== 1 && d === 1)) c++; }); }); return c; }
  function newRoom(hostId, hostName) { return { game: 'zar', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0], n: 5 }], settings: { wild: true }, log: [], kicked: [] }; }
  function startRound(st, starter) {
    st.round = (st.round || 0) + 1; st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36); st.d = {};
    st.players.forEach(function (p, i) { if (p.n > 0) { var d = []; for (var k = 0; k < p.n; k++) d.push(1 + rnd(6)); d.sort(); setDice(st, i, d); } });
    st.bid = null; st.history = []; st.wild = st.settings.wild; st.turn = starter; st.turnAt = Date.now(); st.phase = 'play'; st.reveal = null;
    log(st, '🎲 ' + st.round + '. tur: herkes zarını attı. Masada ' + total(st) + ' zar var. İlk söz ' + st.players[starter].name + '\'de.');
  }
  function lose(st, who) {
    st.players[who].n--;
    if (st.players[who].n === 0) log(st, '☠️ ' + st.players[who].name + ' bütün zarlarını kaybetti, oyundan çıktı.');
    var a = alive(st);
    if (a.length === 1) { st.phase = 'over'; st.winner = a[0]; st.deadline = null; log(st, '🏆 ' + st.players[a[0]].name + ' kazandı!'); return; }
    st.phase = 'reveal'; st.deadline = Date.now() + REVEAL_MS; st.nextStarter = st.players[who].n > 0 ? who : nextAlive(st, who);
  }
  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı'); need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) return st; need(st.players.length < 6, 'Masa dolu (en fazla 6)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[st.players.length]), n: 5 }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); if (host && st.players.length) st.hostId = (st.players.filter(function (p) { return !p.bot; })[0] || st.players[0]).id; return st; }
      case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < 6, 'Masa dolu'); st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: BOTS[st.players.length - 1] || 'Bot', color: COLORS[st.players.length].key, av: '🤖', bot: true, n: 5 }); return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.wild != null) st.settings.wild = !!a.wild; return st; }
      case 'start': { need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length >= 2, 'En az 2 kişi gerekli'); st.players.forEach(function (p) { p.n = 5; }); st.round = 0; st.log = []; st.winner = null; startRound(st, rnd(st.players.length)); return st; }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.d = null; st.players.forEach(function (p) { p.n = 5; }); return st; }
      case 'quit': case 'kick': {
        need(st.phase === 'play' || st.phase === 'reveal', '');
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w] && !st.players[w].bot, '');
        var dd = dice(st, w); st.players[w].bot = true; st.players[w].id = 'bot-' + Math.random().toString(36).slice(2, 8); if (st.d && st.d[w] != null) setDice(st, w, dd);
        log(st, '🚪 ' + st.players[w].name + ' kalktı, yerine bot oynayacak.'); return st;
      }
      case 'timeout': {
        if (st.phase === 'reveal') { need(Date.now() >= st.deadline - 1000, ''); startRound(st, st.nextStarter); return st; }
        need(st.phase === 'play' && Date.now() - st.turnAt >= TURN_MS - 1500, 'Süre dolmadı');
        log(st, '⏱ ' + st.players[st.turn].name + ' süreyi doldurdu.');
        if (st.bid) return doCall(st, st.turn);
        doBid(st, st.turn, 1, 2 + rnd(5)); return st;
      }
    }
    need(st.phase === 'play', 'Şu an söz sırası yok'); need(me === st.turn, 'Sıra sende değil');
    if (a.type === 'bid') { need(valid(st, a.q | 0, a.f | 0), 'Bu söz yeterince yüksek değil'); doBid(st, me, a.q | 0, a.f | 0); return st; }
    if (a.type === 'call') { need(st.bid, 'Henüz söz yok'); return doCall(st, me); }
    throw new Error('Bilinmeyen hamle');
  }
  function doBid(st, me, q, f) {
    st.bid = { q: q, f: f, i: me }; st.history.push({ i: me, q: q, f: f });
    log(st, '🗣 ' + st.players[me].name + ': "' + q + ' tane ' + f + (f === 1 ? ' (joker)' : '') + '"');
    st.turn = nextAlive(st, me); st.turnAt = Date.now();
  }
  function doCall(st, me) {
    var b = st.bid, real = countFace(st, b.f), all = {};
    st.players.forEach(function (p, i) { if (p.n > 0) all[i] = dice(st, i); });
    var bidderRight = real >= b.q, loser = bidderRight ? me : b.i;
    st.reveal = { caller: me, bid: b, real: real, all: all, loser: loser, wild: st.wild };
    log(st, '🫵 ' + st.players[me].name + ': "YALAN!" Masada ' + real + ' tane ' + b.f + ' çıktı. ' + (bidderRight ? 'Söz doğruymuş!' : 'Söz yalanmış!') + ' ' + st.players[loser].name + ' bir zar kaybetti.');
    lose(st, loser);
    return st;
  }
  return { newRoom: newRoom, apply: apply, dice: dice, valid: valid, total: total, alive: alive, countFace: countFace, TURN_MS: TURN_MS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
