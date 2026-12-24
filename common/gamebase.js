/* Ahbap Masası — yeni oyunlar için ortak motor iskeleti (lobi, botlar, atma, süre, gizli bilgi). */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AhbapBase = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var DEF_COLORS = [{ key: 'kirmizi', hex: '#ff5468' }, { key: 'mavi', hex: '#4a8fe0' }, { key: 'yesil', hex: '#3fb36b' }, { key: 'sari', hex: '#f0b62e' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#ff7ac6' }, { key: 'turkuaz', hex: '#2ec4c4' }];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function b64(s) { return typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function make(cfg) {
    var COLORS = cfg.colors || DEF_COLORS, AV = cfg.av || ['🦊', '🐻', '🦁', '🐼', '🐯', '🐸', '🐵', '🐨'], BOTS = cfg.bots || ['Bot Ali', 'Bot Ayşe', 'Bot Cemil', 'Bot Nuri', 'Bot Fatoş', 'Bot Hüsnü', 'Bot Zeki'];
    var TURN_MS = cfg.turnMs || 45000, MIN = cfg.min || 2, MAX = cfg.max || 2;
    function colorOf(k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; }
    // Gizli bilgi (el kartları vb.): oyuncu kimliğiyle karıştırılır, sadece sahibi kolayca okur.
    function hk(st, i) { return st.hk + ':' + st.players[i].id; }
    function getHid(st, i) { if (!st.hid || st.hid[i] == null) return null; try { return JSON.parse(xor(hk(st, i), ub64(st.hid[i]))); } catch (e) { return null; } }
    function setHid(st, i, v) { st.hid = st.hid || {}; st.hid[i] = b64(xor(hk(st, i), JSON.stringify(v))); }
    function reseal(st, i, newId) { var v = getHid(st, i); st.players[i].id = newId; if (v != null) setHid(st, i, v); }
    function seal(st, k, v) { st.sx = st.sx || {}; st.sx[k] = b64(xor(st.hk + '#' + k, JSON.stringify(v))); }
    function unseal(st, k) { if (!st.sx || st.sx[k] == null) return null; try { return JSON.parse(xor(st.hk + '#' + k, ub64(st.sx[k]))); } catch (e) { return null; } }
    var H = { seal: seal, unseal: unseal, clone: clone, rnd: rnd, shuffle: shuffle, need: need, log: log, getHid: getHid, setHid: setHid, TURN_MS: TURN_MS,
      next: function (st, from, ok) { var n = st.players.length; for (var k = 1; k <= n; k++) { var j = (from + k) % n; if (!ok || ok(j)) return j; } return from; },
      turn: function (st, i) { st.turn = i; st.turnAt = Date.now(); } };
    function newPlayer(id, name, k, extra) { var p = { id: id, name: name, color: COLORS[k % COLORS.length].key, av: AV[k % AV.length] }; for (var x in (extra || {})) p[x] = extra[x]; if (cfg.playerInit) cfg.playerInit(p); return p; }
    function recolor(st) { st.players.forEach(function (p, k) { p.color = COLORS[k % COLORS.length].key; }); }
    function newRoom(hostId, hostName) { return { game: cfg.game, phase: 'lobby', hostId: hostId, players: [newPlayer(hostId, hostName, 0)], settings: clone(cfg.settings || {}), log: [], kicked: [] }; }
    function apply(state, actorId, a) {
      var st = clone(state), me = -1;
      for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
      var host = actorId === st.hostId;
      switch (a.type) {
        case 'join': {
          need(st.phase === 'lobby', 'Oyun başladı'); need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
          if (me !== -1) return st; need(st.players.length < MAX, 'Masa dolu (en fazla ' + MAX + ')');
          var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
          need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
          var np = newPlayer(actorId, nm, st.players.length); if (typeof a.av === 'string' && a.av.length <= 8) np.av = a.av; st.players.push(np); return st;
        }
        case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); recolor(st); if (host && st.players.length) st.hostId = (st.players.filter(function (p) { return !p.bot; })[0] || st.players[0]).id; return st; }
        case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < MAX, 'Masa dolu'); var used = st.players.map(function (p) { return p.name; }), bn = BOTS.filter(function (b) { return used.indexOf(b) === -1; })[0] || 'Bot ' + (st.players.length + 1); st.players.push(newPlayer('bot-' + Math.random().toString(36).slice(2, 8), bn, st.players.length, { bot: true, av: '🤖' })); return st; }
        case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); recolor(st); return st; }
        case 'settings': { need(host && st.phase === 'lobby', ''); (cfg.settingKeys || []).forEach(function (k) { if (a[k] != null) st.settings[k] = a[k]; }); return st; }
        case 'start': {
          need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır');
          need(st.players.length >= MIN, MIN === MAX ? MIN + ' oyuncu gerekli (bot ekleyebilirsin)' : 'En az ' + MIN + ' kişi gerekli');
          if (cfg.validCount) need(cfg.validCount(st.players.length), cfg.countMsg || 'Oyuncu sayısı uygun değil');
          st.log = []; st.winner = null; st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36); st.hid = {}; st.gameNo = (st.gameNo || 0) + 1;
          st.players.forEach(function (p) { if (cfg.playerInit) cfg.playerInit(p); });
          cfg.start(st, H); return st;
        }
        case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.hid = {}; st.sx = {}; return st; }
        case 'quit': case 'kick': {
          need(st.phase !== 'lobby' && st.phase !== 'over', '');
          var w = a.type === 'quit' ? me : (a.i | 0);
          if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
          need(w !== -1 && st.players[w] && !st.players[w].bot, '');
          st.players[w].bot = true; reseal(st, w, 'bot-' + Math.random().toString(36).slice(2, 8));
          if (host && a.type === 'quit') { var nh = st.players.filter(function (p) { return !p.bot; })[0]; if (nh) st.hostId = nh.id; }
          log(st, '🚪 ' + st.players[w].name + ' kalktı, yerine bot oynayacak.'); return st;
        }
        case 'timeout': {
          if (cfg.phaseTimeout && cfg.phaseTimeout(st, H)) return st;
          need(st.phase === 'play' && Date.now() - st.turnAt >= TURN_MS - 1500, 'Süre dolmadı');
          log(st, '⏱ ' + st.players[st.turn].name + ' süreyi doldurdu.');
          cfg.timeout(st, H); return st;
        }
      }
      need(st.phase !== 'lobby' && st.phase !== 'over', 'Oyun şu an oynanmıyor');
      need(me !== -1, 'Bu masada oyuncu değilsin');
      cfg.act(st, me, a, H);
      return st;
    }
    var api = { unseal: unseal, newRoom: newRoom, apply: apply, TURN_MS: TURN_MS, COLORS: COLORS, colorOf: colorOf, getHid: getHid, H: H, MIN: MIN, MAX: MAX };
    for (var k in (cfg.exports || {})) api[k] = cfg.exports[k];
    return api;
  }
  return { make: make, clone: clone, rnd: rnd, shuffle: shuffle };
});
