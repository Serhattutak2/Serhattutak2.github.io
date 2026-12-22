/* ÇİZ BİL — çizim tahmin oyunu motoru */
(function (root, factory) {
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CizEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';
  var COLORS = [
    { key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#36b36a' }, { key: 'sari', hex: '#d99a00' },
    { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#1fa3a3' },
    { key: 'kahve', hex: '#a9744f' }, { key: 'gri', hex: '#6b7480' }, { key: 'lacivert', hex: '#4452b8' }, { key: 'zeytin', hex: '#7d8a2c' }
  ];
  var AV = ['🎨', '🖌️', '✏️', '🖍️', '🦄', '🐙', '🦖', '🐝', '🌵', '🍕', '🚀', '🎈'];
  var CHOOSE_MS = 15000, REVEAL_MS = 6000;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }
  function colorOf(k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; }
  function words() { return root.CIZ_WORDS || ['elma', 'kedi', 'ev']; }
  function b64(s) { return typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); }
  function enc(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return b64(o); }
  function dec(k, s) { try { var d = ub64(s), o = ''; for (var i = 0; i < d.length; i++) o += String.fromCharCode(d.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; } catch (e) { return ''; } }
  function norm(s) { return String(s || '').toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9]/g, ''); }
  function lev(a, b) { var m = a.length, n = b.length, d = []; for (var i = 0; i <= m; i++) { d[i] = [i]; } for (var j = 0; j <= n; j++) d[0][j] = j; for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }

  function newRoom(hostId, hostName) {
    return { game: 'ciz', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0], score: 0 }],
      settings: { rounds: 2, time: 80 }, log: [], kicked: [] };
  }
  function free(st, list, f) { var u = st.players.map(function (p) { return p[f]; }); var a = list.filter(function (x) { return u.indexOf(f === 'color' ? x.key : x) === -1; }); return a.length ? (f === 'color' ? a[0].key : a[0]) : (f === 'color' ? list[rnd(list.length)].key : list[rnd(list.length)]); }
  function present(st) { return st.players.map(function (p, i) { return i; }).filter(function (i) { return !st.players[i].gone; }); }
  function word(st) { return st.w ? dec(st.k + ':w', st.w) : ''; }
  function choices(st) { try { return JSON.parse(dec(st.k + ':c', st.ch)); } catch (e) { return []; } }
  function pickWords(st, n) {
    var all = words(), used = st.used || [], out = [], guard = 0;
    while (out.length < n && guard++ < 500) { var w = all[rnd(all.length)]; if (used.indexOf(w) === -1 && out.indexOf(w) === -1) out.push(w); }
    return out;
  }
  function beginTurn(st) {
    // Sıradaki çizeri bul (ayrılanları atla)
    while (st.turnN < st.order.length * st.settings.rounds && st.players[st.order[st.turnN % st.order.length]].gone) st.turnN++;
    if (st.turnN >= st.order.length * st.settings.rounds || present(st).length < 2) return finish(st);
    st.drawer = st.order[st.turnN % st.order.length];
    st.round = Math.floor(st.turnN / st.order.length) + 1;
    st.phase = 'choose'; st.k = Math.random().toString(36).slice(2) + Date.now().toString(36);
    st.ch = enc(st.k + ':c', JSON.stringify(pickWords(st, 3)));
    st.w = null; st.mask = null; st.got = {}; st.turnId = st.k.slice(0, 8);
    st.deadline = Date.now() + CHOOSE_MS;
  }
  function startDraw(st, w) {
    st.phase = 'draw'; st.w = enc(st.k + ':w', w);
    st.mask = w.replace(/[^\s]/g, '_');
    st.used = (st.used || []).concat([w]).slice(-200);
    st.startAt = Date.now(); st.deadline = Date.now() + st.settings.time * 1000;
    log(st, '✏️ ' + st.players[st.drawer].name + ' çiziyor (' + w.length + ' harf).');
  }
  function endTurn(st, why) {
    var w = word(st), n = Object.keys(st.got).length;
    if (n) { var dp = Math.min(120, 30 * n + 10); st.players[st.drawer].score += dp; st.drawPts = dp; } else st.drawPts = 0;
    st.last = { w: w, drawer: st.drawer, got: clone(st.got), why: why, drawPts: st.drawPts };
    log(st, '🔎 Kelime: "' + w + '"' + (n ? ' — ' + n + ' kişi bildi.' : ' — kimse bilemedi.'));
    st.phase = 'reveal'; st.deadline = Date.now() + REVEAL_MS;
  }
  function finish(st) {
    st.phase = 'over'; st.deadline = null;
    var best = -1, w = []; st.players.forEach(function (p, i) { if (p.score > best) { best = p.score; w = [i]; } else if (p.score === best) w.push(i); });
    st.winners = w; log(st, '🏆 Oyun bitti! Kazanan: ' + w.map(function (i) { return st.players[i].name; }).join(', '));
  }
  function guessers(st) { return present(st).filter(function (i) { return i !== st.drawer; }); }

  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) { st.players[me].gone = false; st.players[me].name = String(a.name || st.players[me].name).slice(0, 16); return st; }
        need(st.players.length < 12, 'Oda dolu (en fazla 12 kişi)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: free(st, COLORS, 'color'), av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : free(st, AV, 'av')), score: 0 });
        if (st.phase !== 'lobby' && st.phase !== 'over') { st.order.push(st.players.length - 1); log(st, '👋 ' + nm + ' oyuna katıldı.'); }
        return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); if (host && st.players.length) st.hostId = st.players[0].id; return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'settings': {
        need(host && st.phase === 'lobby', 'Ayarları kurucu değiştirir');
        if (a.rounds != null) st.settings.rounds = Math.max(1, Math.min(5, a.rounds | 0));
        if (a.time != null) st.settings.time = Math.max(40, Math.min(150, a.time | 0));
        return st;
      }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length >= 2, 'En az 2 kişi gerekli');
        st.players.forEach(function (p) { p.score = 0; p.gone = false; });
        st.order = shuffle(st.players.map(function (p, i) { return i; })); st.turnN = 0; st.used = st.used || []; st.log = [];
        beginTurn(st); return st;
      }
      case 'choose': {
        need(st.phase === 'choose' && me === st.drawer, '');
        var c = choices(st), w = c[a.i | 0]; need(w, '');
        startDraw(st, w); return st;
      }
      case 'guess': {
        need(st.phase === 'draw' && me !== -1 && me !== st.drawer && !st.players[me].gone, '');
        need(st.got[me] == null, 'Zaten bildin');
        need(norm(a.g) === norm(word(st)), 'Yanlış tahmin');
        var total = st.settings.time * 1000, left = Math.max(0, st.deadline - Date.now()), order = Object.keys(st.got).length;
        var pts = Math.max(20, Math.round(40 + 100 * left / total) - order * 10);
        st.got[me] = { pts: pts, n: order + 1 }; st.players[me].score += pts;
        log(st, '✅ ' + st.players[me].name + ' bildi! +' + pts);
        if (guessers(st).every(function (k) { return st.got[k] != null; })) endTurn(st, 'all');
        else if (st.deadline - Date.now() > 20000 && order === 0) st.deadline = Math.min(st.deadline, Date.now() + Math.max(20000, (st.deadline - Date.now()) * .6));
        return st;
      }
      case 'skip': { need(st.phase === 'draw' && (me === st.drawer || host), ''); endTurn(st, 'skip'); return st; }
      case 'timeout': {
        need(st.deadline && Date.now() >= st.deadline - 1500, 'Süre dolmadı');
        if (st.phase === 'choose') { startDraw(st, choices(st)[0]); return st; }
        if (st.phase === 'draw') { endTurn(st, 'time'); return st; }
        if (st.phase === 'reveal') { st.turnN++; beginTurn(st); return st; }
        return st;
      }
      case 'quit': case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var who = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && who !== me, ''); st.kicked.push(st.players[who].id); }
        need(who !== -1 && st.players[who], '');
        st.players[who].gone = true; log(st, '🚪 ' + st.players[who].name + ' ayrıldı.');
        if (st.hostId === st.players[who].id) { var nh = present(st)[0]; if (nh != null) st.hostId = st.players[nh].id; }
        if (present(st).length < 2) { finish(st); return st; }
        if (who === st.drawer && (st.phase === 'draw' || st.phase === 'choose')) { if (st.phase === 'draw') endTurn(st, 'left'); else { st.turnN++; beginTurn(st); } }
        else if (st.phase === 'draw' && guessers(st).every(function (k) { return st.got[k] != null; })) endTurn(st, 'all');
        return st;
      }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.players = st.players.filter(function (p) { return !p.gone; }); st.players.forEach(function (p) { p.score = 0; }); st.last = null; return st; }
    }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, word: word, choices: choices, norm: norm, lev: lev, COLORS: COLORS, colorOf: colorOf, present: present, guessers: guessers };
});
