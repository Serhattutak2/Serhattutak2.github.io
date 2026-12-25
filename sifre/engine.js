/* ŞİFRE EKİBİ — motor. 25 kelime, iki takım, şifreci tek kelimelik ipucu verir. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SifreEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#2fa35f' }, { key: 'sari', hex: '#d99a00' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#1fa3a3' }, { key: 'kahve', hex: '#a9744f' }, { key: 'gri', hex: '#6b7480' }, { key: 'lacivert', hex: '#4452b8' }, { key: 'zeytin', hex: '#7d8a2c' }];
  var TEAMS = ['Kırmızı', 'Mavi'];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }
  function words() { return (typeof window !== 'undefined' ? window : globalThis).SIFRE_WORDS || []; }
  function norm(s) { return String(s || '').trim().toLocaleLowerCase('tr'); }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function keyOf(st) { try { return JSON.parse(xor(st.k, ub64(st.key))); } catch (e) { return null; } } // 0 kırmızı, 1 mavi, 2 nötr, 3 bomba
  function members(st, t) { var a = []; st.players.forEach(function (p, i) { if (p.team === t && !p.gone) a.push(i); }); return a; }
  function left(st, t) { var k = keyOf(st), n = 0; k.forEach(function (c, i) { if (c === t && !st.rev[i]) n++; }); return n; }
  var CLUE_MS = 120000, GUESS_MS = 150000;
  function newRoom(hostId, hostName) { return { game: 'sifre', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, team: 0 }], settings: { time: 0 }, log: [], kicked: [], score: [0, 0] }; }
  function newBoard(st) {
    var W = words(), pick = shuffle(W.slice()).slice(0, 25);
    var first = rnd(2), key = [];
    for (var i = 0; i < 9; i++) key.push(first); for (i = 0; i < 8; i++) key.push(1 - first); for (i = 0; i < 7; i++) key.push(2); key.push(3);
    shuffle(key);
    st.k = Math.random().toString(36).slice(2) + Date.now().toString(36);
    st.words = pick; st.key = b64(xor(st.k, JSON.stringify(key))); st.rev = new Array(25).fill(0);
    st.tt = first; st.clue = null; st.guessesLeft = 0; st.phase = 'clue'; st.winner = null; st.turnAt = Date.now(); st.res = null; st.deadline = Date.now() + CLUE_MS;
    [0, 1].forEach(function (t) { var m = members(st, t); if (st.spy[t] == null || m.indexOf(st.spy[t]) === -1) st.spy[t] = m[rnd(m.length)]; });
    log(st, '🕵️ Yeni tur! ' + TEAMS[first] + ' takım başlıyor (9 kelime).');
  }
  function endGame(st, w, why) {
    st.phase = 'over'; st.winner = w; st.score[w]++; st.res = why; st.deadline = null;
    log(st, '🏆 ' + TEAMS[w] + ' takım kazandı! ' + why);
  }
  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) { st.players[me].gone = false; return st; }
        need(st.players.length < 16, 'Oda dolu');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        var t0 = st.players.filter(function (p) { return p.team === 0; }).length, t1 = st.players.length - t0;
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length % COLORS.length].key, team: t0 <= t1 ? 0 : 1 }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); if (host && st.players.length) st.hostId = st.players[0].id; return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'team': { var w = a.i != null ? a.i | 0 : me; need(w !== -1 && st.players[w] && st.phase === 'lobby' && (host || w === me), ''); st.players[w].team = 1 - st.players[w].team; return st; }
      case 'shuffleTeams': { need(host && st.phase === 'lobby', ''); shuffle(st.players.map(function (p, k) { return k; })).forEach(function (pi, k) { st.players[pi].team = k % 2; }); return st; }
      case 'spy': { // şifreciyi seç
        need(st.phase === 'lobby' || st.phase === 'over', 'Tur bitince değiştirilebilir');
        var w2 = a.i != null ? a.i | 0 : me; need(st.players[w2] && (host || w2 === me), '');
        st.spy = st.spy || [null, null]; st.spy[st.players[w2].team] = w2; return st;
      }
      case 'start': case 'next': {
        need(host && (st.phase === 'lobby' || st.phase === 'over'), 'Kurucu başlatır');
        need(members(st, 0).length >= 2 && members(st, 1).length >= 2, 'Her takımda en az 2 kişi olmalı');
        st.spy = st.spy || [null, null];
        if (a.type === 'next' && st.phase === 'over') [0, 1].forEach(function (t) { var m = members(st, t), k = m.indexOf(st.spy[t]); st.spy[t] = m[(k + 1) % m.length]; });
        if (a.type === 'start') { st.score = [0, 0]; st.log = []; }
        newBoard(st); return st;
      }
      case 'clue': {
        need(st.phase === 'clue' && me === st.spy[st.tt], 'İpucunu şifreci verir');
        var w3 = String(a.w || '').trim().slice(0, 24), n = a.n | 0;
        need(w3 && !/\s/.test(w3), 'İpucu tek kelime olmalı');
        need(n >= 0 && n <= 9, 'Sayı 0-9 arası');
        need(st.words.every(function (x, k) { return st.rev[k] || norm(x) !== norm(w3); }), 'Masadaki bir kelimeyi ipucu veremezsin');
        st.clue = { w: w3, n: n, t: st.tt, at: Date.now() }; st.guessesLeft = n === 0 ? 25 : n + 1; st.phase = 'guess'; st.turnAt = Date.now(); st.deadline = Date.now() + GUESS_MS;
        log(st, '💡 ' + TEAMS[st.tt] + ' şifreci: "' + w3 + '" ' + n); return st;
      }
      case 'guess': {
        need(st.phase === 'guess' && me !== -1 && st.players[me].team === st.tt && me !== st.spy[st.tt], 'Tahmini takım arkadaşları yapar');
        var c = a.c | 0; need(c >= 0 && c < 25 && !st.rev[c], '');
        var key = keyOf(st), kind = key[c]; st.rev[c] = 1; st.last = { c: c, kind: kind, by: me, t: Date.now() };
        log(st, '👆 ' + st.players[me].name + ': ' + st.words[c] + ' → ' + (kind === 3 ? '💣 BOMBA' : kind === 2 ? 'nötr' : TEAMS[kind]));
        if (kind === 3) { endGame(st, 1 - st.tt, TEAMS[st.tt] + ' takım bombayı buldu 💣'); return st; }
        if (left(st, 0) === 0) { endGame(st, 0, 'Bütün kelimeler bulundu.'); return st; }
        if (left(st, 1) === 0) { endGame(st, 1, 'Bütün kelimeler bulundu.'); return st; }
        if (kind !== st.tt) { st.tt = 1 - st.tt; st.phase = 'clue'; st.clue = null; st.turnAt = Date.now(); st.deadline = Date.now() + CLUE_MS; return st; }
        st.guessesLeft--; if (st.guessesLeft <= 0) { st.tt = 1 - st.tt; st.phase = 'clue'; st.clue = null; st.turnAt = Date.now(); st.deadline = Date.now() + CLUE_MS; }
        return st;
      }
      case 'endTurn': {
        need(st.phase === 'guess' && me !== -1 && st.players[me].team === st.tt, '');
        log(st, '✋ ' + TEAMS[st.tt] + ' takım pas geçti.'); st.tt = 1 - st.tt; st.phase = 'clue'; st.clue = null; st.turnAt = Date.now(); st.deadline = Date.now() + CLUE_MS; return st;
      }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; return st; }
      case 'timeout': {
        need((st.phase === 'clue' || st.phase === 'guess') && st.deadline && Date.now() >= st.deadline - 800, 'Süre dolmadı');
        if (st.phase === 'clue') { log(st, '⏱ ' + TEAMS[st.tt] + ' şifreci süreyi doldurdu, sıra karşı takımda.'); var mm = members(st, st.tt), kk = mm.indexOf(st.spy[st.tt]); if (mm.length > 1) st.spy[st.tt] = mm[(kk + 1) % mm.length]; }
        else log(st, '⏱ ' + TEAMS[st.tt] + ' takımın tahmin süresi doldu.');
        st.tt = 1 - st.tt; st.phase = 'clue'; st.clue = null; st.turnAt = Date.now(); st.deadline = Date.now() + CLUE_MS; return st;
      }
      case 'quit': case 'kick': {
        var wq = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && wq !== me, ''); st.kicked.push(st.players[wq].id); }
        need(wq !== -1 && st.players[wq], ''); st.players[wq].gone = true; log(st, '🚪 ' + st.players[wq].name + ' ayrıldı.');
        [0, 1].forEach(function (t) { if (st.spy && st.spy[t] === wq) { var m = members(st, t); st.spy[t] = m.length ? m[0] : null; } });
        if (host) { var nx = st.players.filter(function (p) { return !p.gone; })[0]; if (nx) st.hostId = nx.id; }
        return st;
      }
    }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, keyOf: keyOf, members: members, left: left, TEAMS: TEAMS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
