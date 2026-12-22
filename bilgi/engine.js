/* BİLGİ YARIŞMASI — motor. Herkes aynı soruya cevap verir, hızlı ve doğru olan çok puan alır. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BilgiEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#2fa35f' }, { key: 'sari', hex: '#d99a00' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#1fa3a3' }, { key: 'kahve', hex: '#a9744f' }, { key: 'gri', hex: '#6b7480' }, { key: 'lacivert', hex: '#4452b8' }, { key: 'zeytin', hex: '#7d8a2c' }];
  var AV = ['🦊', '🐻', '🦁', '🐼', '🐯', '🐸', '🐵', '🐧', '🦉', '🐙', '🦄', '🐝'];
  var BOTS = ['Bot Profesör', 'Bot Ansiklopedi', 'Bot Bilgiç', 'Bot Meraklı', 'Bot Hafız'];
  var Q_MS = 15000, SHOW_MS = 5000;
  var BOT_ACC = { kolay: 0.45, orta: 0.62, zor: 0.8 };
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }
  function bank() { return (typeof window !== 'undefined' ? window : globalThis).FETIH_Q || []; }
  function cats() { var c = {}; bank().forEach(function (q) { c[q.c] = (c[q.c] || 0) + 1; }); return c; }
  function permFor(seed, n) {
    var a = []; for (var i = 0; i < n; i++) a.push(i); var x = seed >>> 0;
    function r() { x = (x + 0x6D2B79F5) >>> 0; var t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    for (var j = n - 1; j > 0; j--) { var m = Math.floor(r() * (j + 1)); var tt = a[j]; a[j] = a[m]; a[m] = tt; }
    return a;
  }
  var pcache = {};
  function nextQi(st) {
    var B = bank(), n = B.length, k = st.qSeed + ':' + n;
    var P = pcache[k] || (pcache[k] = permFor(st.qSeed, n));
    for (var tries = 0; tries < n; tries++) {
      var qi = P[st.qPos % n]; st.qPos++;
      if (!st.settings.cats.length || st.settings.cats.indexOf(B[qi].c) !== -1) return qi;
    }
    return P[0];
  }
  function newRoom(hostId, hostName) { return { game: 'bilgi', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0], score: 0 }], settings: { rounds: 15, cats: [] }, log: [], kicked: [] }; }
  function ask(st) {
    st.qn++; st.qi = nextQi(st); st.ord = shuffle([0, 1, 2, 3]); st.ans = {}; st.at = Date.now(); st.deadline = st.at + Q_MS; st.phase = 'q';
    st.players.forEach(function (p, i) { if (p.bot && !p.gone) { var ok = Math.random() < (BOT_ACC[st.settings.botLevel || 'orta']); st.ans[i] = { ch: ok ? st.ord.indexOf(0) : st.ord.indexOf(1 + rnd(3)), ms: 2500 + rnd(9500) }; } });
  }
  function reveal(st) {
    var res = {};
    st.players.forEach(function (p, i) {
      if (p.gone) return;
      var a = st.ans[i], ok = a && st.ord[a.ch] === 0, pts = 0;
      if (ok) { pts = Math.round(500 + 500 * Math.max(0, 1 - a.ms / Q_MS)); p.streak = (p.streak || 0) + 1; if (p.streak >= 3) pts += 100; }
      else p.streak = 0;
      p.score += pts; res[i] = { ok: !!ok, pts: pts, ch: a ? a.ch : null };
    });
    st.res = res; st.phase = 'show'; st.showUntil = Date.now() + SHOW_MS;
  }
  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) { st.players[me].gone = false; return st; }
        need(st.players.length < 12, 'Oda dolu');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        var k = st.players.length; st.players.push({ id: actorId, name: nm, color: COLORS[k % 12].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[k % 12]), score: 0 }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); var hs = st.players.filter(function (p) { return !p.bot; }); if (host && hs.length) st.hostId = hs[0].id; return st; }
      case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < 12, 'Oda dolu'); var bk = st.players.filter(function (p) { return p.bot; }).length; st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: BOTS[bk % BOTS.length], color: COLORS[st.players.length % 12].key, av: '🤖', bot: true, score: 0 }); return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'settings': {
        need(host && st.phase === 'lobby', '');
        if (a.rounds != null) st.settings.rounds = [10, 15, 25].indexOf(a.rounds | 0) !== -1 ? a.rounds | 0 : 15;
        if (a.cats) st.settings.cats = a.cats.filter(function (c) { return typeof c === 'string'; }).slice(0, 20);
        if (a.botLevel) st.settings.botLevel = ['kolay', 'orta', 'zor'].indexOf(a.botLevel) !== -1 ? a.botLevel : 'orta';
        return st;
      }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length >= 2, 'En az 2 oyuncu (bot ekleyebilirsin)'); need(bank().length, 'Soru havuzu yüklenemedi');
        st.players.forEach(function (p) { p.score = 0; p.streak = 0; });
        st.qSeed = a.qc && typeof a.qc.s === 'number' ? a.qc.s >>> 0 : rnd(2147483647); st.qPos = a.qc && typeof a.qc.p === 'number' ? Math.max(0, Math.floor(a.qc.p)) : 0;
        st.qn = 0; st.log = []; log(st, '🎬 Yarışma başladı! ' + st.settings.rounds + ' soru.'); ask(st); return st;
      }
      case 'answer': {
        need(st.phase === 'q' && me !== -1, 'Şu an cevap verilemez'); need(st.ans[me] == null, 'Cevabını verdin');
        var ch = a.ch | 0; need(ch >= 0 && ch < 4, '');
        st.ans[me] = { ch: ch, ms: Math.max(0, Date.now() - st.at) };
        if (st.players.every(function (p, k) { return p.gone || st.ans[k] != null; })) reveal(st);
        return st;
      }
      case 'timeout': {
        if (st.phase === 'q') { need(Date.now() >= st.deadline - 500, 'Süre dolmadı'); reveal(st); return st; }
        if (st.phase === 'show') {
          need(Date.now() >= st.showUntil - 500, '');
          if (st.qn >= st.settings.rounds) {
            st.phase = 'over'; var best = -1; st.players.forEach(function (p) { if (!p.gone) best = Math.max(best, p.score); });
            st.winners = []; st.players.forEach(function (p, k) { if (!p.gone && p.score === best) st.winners.push(k); });
            log(st, '🏆 Kazanan: ' + st.winners.map(function (k) { return st.players[k].name; }).join(', '));
          } else ask(st);
          return st;
        }
        throw new Error('');
      }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; return st; }
      case 'quit': case 'kick': {
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w], ''); st.players[w].gone = true; log(st, '🚪 ' + st.players[w].name + ' ayrıldı.');
        if (st.phase === 'q' && st.players.every(function (p, k) { return p.gone || st.ans[k] != null; })) reveal(st);
        if (host) { var nx = st.players.filter(function (p) { return !p.gone && !p.bot; })[0]; if (nx) st.hostId = nx.id; }
        return st;
      }
    }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, bank: bank, cats: cats, Q_MS: Q_MS, SHOW_MS: SHOW_MS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
