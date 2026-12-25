/* TABU — motor. İki takım; anlatıcı yasak kelimeleri kullanmadan anlatır. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TabuEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#2fa35f' }, { key: 'sari', hex: '#d99a00' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#1fa3a3' }, { key: 'kahve', hex: '#a9744f' }, { key: 'gri', hex: '#6b7480' }, { key: 'lacivert', hex: '#4452b8' }, { key: 'zeytin', hex: '#7d8a2c' }, { key: 'bordo', hex: '#a8324a' }, { key: 'nane', hex: '#3fbf9a' }, { key: 'lila', hex: '#b48ad8' }, { key: 'hardal', hex: '#c9a227' }];
  var TEAMS = ['Kırmızı Takım', 'Mavi Takım'];
  var PASS_MAX = 3;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }
  function norm(s) { return String(s || '').trim().toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]/g, ''); }
  function nCards() { var C = (typeof window !== 'undefined' ? window : globalThis).TABU_CARDS; return C ? C.length : 500; }
  function cards() { return (typeof window !== 'undefined' ? window : globalThis).TABU_CARDS || []; }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function cardIdx(st) { if (st.ck == null) return -1; try { return parseInt(xor(st.k, ub64(st.ck)), 10); } catch (e) { return -1; } }
  function card(st) { var i = cardIdx(st); return i >= 0 ? cards()[i] : null; }
  function setCard(st, i) { st.ck = b64(xor(st.k, String(i))); }
  function members(st, t) { var a = []; st.players.forEach(function (p, i) { if (p.team === t && !p.gone) a.push(i); }); return a; }
  function narrator(st) { var m = members(st, st.tt); return m.length ? m[st.nIdx[st.tt] % m.length] : -1; }

  function newRoom(hostId, hostName) { return { game: 'tabu', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, team: 0 }], settings: { target: 30, time: 60 }, log: [], kicked: [] }; }
  function nextCard(st) {
    if (st.dp >= st.deck.length) { st.deck = shuffled(nCards()); st.dp = 0; }
    setCard(st, st.deck[st.dp++]);
  }
  function shuffled(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); for (i = n - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function toReady(st) { st.phase = 'ready'; st.narr = narrator(st); st.ck = null; st.deadline = Date.now() + 30000; }
  function endTurn(st) {
    var r = st.cur; st.score[st.tt] += r.pts;
    st.turnRes = { tt: st.tt, narr: st.narr, ok: r.ok, tabu: r.tabu, pass: r.pass, pts: r.pts };
    log(st, '⏱ Süre bitti! ' + TEAMS[st.tt] + ' bu turda ' + (r.pts >= 0 ? '+' : '') + r.pts + ' puan.');
    st.nIdx[st.tt]++; st.turns[st.tt]++;
    st.tt = 1 - st.tt;
    if (st.turns[0] === st.turns[1] && Math.max(st.score[0], st.score[1]) >= st.settings.target && st.score[0] !== st.score[1]) {
      st.phase = 'over'; st.winner = st.score[0] > st.score[1] ? 0 : 1; st.ck = null; st.deadline = null;
      log(st, '🏆 ' + TEAMS[st.winner] + ' kazandı!'); return;
    }
    toReady(st);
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
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length % COLORS.length].key, team: t0 <= t1 ? 0 : 1 });
        if (st.phase !== 'lobby') log(st, '👋 ' + nm + ' ' + TEAMS[st.players[st.players.length - 1].team] + '\'a katıldı.');
        return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); if (host && st.players.length) st.hostId = st.players[0].id; return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'team': {
        var w = a.i != null ? a.i | 0 : me; need(w !== -1 && st.players[w], '');
        need(st.phase === 'lobby' && (host || w === me), 'Takımları lobide değiştirebilirsin');
        st.players[w].team = 1 - st.players[w].team; return st;
      }
      case 'shuffleTeams': {
        need(host && st.phase === 'lobby', '');
        var idx = shuffled(st.players.length); idx.forEach(function (pi, k) { st.players[pi].team = k % 2; }); return st;
      }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.target != null) st.settings.target = [20, 30, 50].indexOf(a.target | 0) !== -1 ? a.target | 0 : 30; if (a.time != null) st.settings.time = [45, 60, 90].indexOf(a.time | 0) !== -1 ? a.time | 0 : 60; return st; }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır');
        need(members(st, 0).length >= 2 && members(st, 1).length >= 2, 'Her takımda en az 2 kişi olmalı');
        st.score = [0, 0]; st.turns = [0, 0]; st.nIdx = [rnd(9), rnd(9)]; st.tt = rnd(2);
        st.k = Math.random().toString(36).slice(2) + Date.now().toString(36); st.deck = shuffled(nCards()); st.dp = 0;
        st.log = []; st.turnRes = null; log(st, '🎬 Oyun başladı! ' + st.settings.target + ' puana ilk ulaşan kazanır.');
        toReady(st); return st;
      }
      case 'go': {
        need(st.phase === 'ready', ''); need(me === st.narr || host, 'Sırası gelen anlatıcı başlatır');
        st.phase = 'turn'; st.deadline = Date.now() + st.settings.time * 1000;
        st.cur = { ok: [], tabu: [], pass: [], pts: 0, passes: 0 }; st.guesses = []; st.turnRes = null; nextCard(st);
        log(st, '🗣 ' + st.players[st.narr].name + ' anlatıyor (' + TEAMS[st.tt] + ').'); return st;
      }
      case 'correct': case 'tabu': case 'pass': {
        need(st.phase === 'turn', 'Tur başlamadı');
        var c = card(st); need(c, '');
        if (a.type === 'tabu') need(me === st.narr || (me !== -1 && st.players[me].team !== st.tt), 'Tabu\'ya anlatıcı ya da rakip takım basar');
        else need(me === st.narr, 'Bunu anlatıcı yapar');
        if (a.type === 'correct') { st.cur.ok.push(c[0]); st.cur.pts++; }
        else if (a.type === 'tabu') { st.cur.tabu.push(c[0]); st.cur.pts--; log(st, '⛔ TABU! "' + c[0] + '" (' + (me === st.narr ? 'anlatıcı' : st.players[me].name) + ')'); }
        else { need(st.cur.passes < PASS_MAX, 'Pas hakkın bitti'); st.cur.passes++; st.cur.pass.push(c[0]); }
        st.last = { type: a.type, t: Date.now(), by: me };
        nextCard(st); return st;
      }
      case 'guess': {
        need(st.phase === 'turn' && me !== -1 && me !== st.narr, '');
        var g = String(a.g || '').trim().slice(0, 30); need(g, '');
        var cc = card(st), hit = cc && st.players[me].team === st.tt && norm(g) === norm(cc[0]);
        st.guesses.push({ i: me, g: hit ? '✅ ' + cc[0] : g, ok: !!hit, t: Date.now() }); if (st.guesses.length > 8) st.guesses.shift();
        if (hit) { st.cur.ok.push(cc[0]); st.cur.pts++; st.last = { type: 'correct', t: Date.now(), by: me }; nextCard(st); }
        return st;
      }
      case 'timeout': {
        if (st.phase === 'ready') { need(st.deadline && Date.now() >= st.deadline - 800, 'Süre dolmadı'); log(st, '⏱ Anlatıcı başlatmadı, tur kendiliğinden başladı.'); st.phase = 'turn'; st.deadline = Date.now() + st.settings.time * 1000; st.cur = { ok: [], tabu: [], pass: [], pts: 0, passes: 0 }; st.guesses = []; st.turnRes = null; nextCard(st); return st; }
        need(st.phase === 'turn' && Date.now() >= st.deadline - 800, 'Süre dolmadı');
        endTurn(st); return st;
      }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.ck = null; return st; }
      case 'quit': case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var wq = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && wq !== me, ''); st.kicked.push(st.players[wq].id); }
        need(wq !== -1 && st.players[wq], ''); st.players[wq].gone = true;
        log(st, '🚪 ' + st.players[wq].name + ' oyundan ayrıldı.');
        if (wq === st.narr) { if (st.phase === 'turn') endTurn(st); else toReady(st); }
        if (st.phase !== 'over' && (members(st, 0).length < 1 || members(st, 1).length < 1)) { st.phase = 'over'; st.winner = st.score[0] >= st.score[1] ? 0 : 1; }
        if (host) { var nx = st.players.filter(function (p) { return !p.gone; })[0]; if (nx) st.hostId = nx.id; }
        return st;
      }
    }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, card: card, members: members, narrator: narrator, norm: norm, TEAMS: TEAMS, PASS_MAX: PASS_MAX, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
