/* İSİM ŞEHİR — motor */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.IsimEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var CATS = ['İsim', 'Şehir', 'Hayvan', 'Bitki', 'Eşya', 'Ülke'];
  var LETTERS = 'ABCÇDEFGHIİKLMNOÖPRSŞTUÜVYZ'.split('');
  var EASY = 'ABCDEFGHİKLMNOPRSTUYZ'.split('');
  var REVIEW_MS = 45000, STOP_MS = 5000;
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#2fa35f' }, { key: 'sari', hex: '#d99a00' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#1fa3a3' }, { key: 'kahve', hex: '#a9744f' }, { key: 'gri', hex: '#6b7480' }, { key: 'lacivert', hex: '#4452b8' }, { key: 'zeytin', hex: '#7d8a2c' }];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }
  function lower(s) { return String(s || '').trim().toLocaleLowerCase('tr'); }
  function norm(s) { return lower(s).replace(/[^a-zçğıöşü0-9]/g, ''); }
  function b64(s) { return typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function enc(st, s) { return b64(xor(st.k, s)); }
  function dec(st, s) { try { return xor(st.k, ub64(s)); } catch (e) { return ''; } }
  function answersOf(st, i) { if (!st.ans || !st.ans[i]) return []; try { return JSON.parse(dec(st, st.ans[i])) || []; } catch (e) { return []; } }
  function present(st) { var a = []; st.players.forEach(function (p, i) { if (!p.gone) a.push(i); }); return a; }
  function startsOk(st, w) { var n = lower(w); return n.length >= 2 && n[0] === lower(st.letter); }

  function newRoom(hostId, hostName) { return { game: 'isim', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, score: 0 }], settings: { rounds: 5, time: 90, hard: false }, log: [], kicked: [] }; }
  function startRound(st) {
    st.round = (st.round || 0) + 1;
    var pool = (st.settings.hard ? LETTERS : EASY).filter(function (l) { return (st.used || []).indexOf(l) === -1; });
    st.letter = pool[rnd(pool.length)]; st.used = (st.used || []).concat([st.letter]);
    st.k = Math.random().toString(36).slice(2) + Date.now().toString(36);
    st.ans = {}; st.rev = null; st.rej = {}; st.ready = {}; st.stopBy = null;
    st.phase = 'write'; st.startAt = Date.now(); st.deadline = Date.now() + st.settings.time * 1000;
    log(st, '🔤 ' + st.round + '. tur harfi: ' + st.letter);
  }
  function toReview(st) {
    st.rev = {}; present(st).forEach(function (i) { st.rev[i] = answersOf(st, i); });
    st.phase = 'review'; st.deadline = Date.now() + REVIEW_MS; st.ready = {};
  }
  function valid(st, c, i) {
    var w = (st.rev[i] || [])[c]; if (!w || !startsOk(st, w)) return false;
    var others = present(st).length - 1, v = (st.rej[c + ':' + i] || []).length;
    return !(others > 0 && v > others / 2);
  }
  function score(st) {
    var pts = {}; present(st).forEach(function (i) { pts[i] = []; });
    CATS.forEach(function (cat, c) {
      var ok = present(st).filter(function (i) { return valid(st, c, i); });
      var groups = {}; ok.forEach(function (i) { var n = norm(st.rev[i][c]); (groups[n] = groups[n] || []).push(i); });
      present(st).forEach(function (i) {
        var p = 0;
        if (ok.indexOf(i) !== -1) p = ok.length === 1 ? 20 : groups[norm(st.rev[i][c])].length > 1 ? 5 : 10;
        pts[i].push(p);
      });
    });
    present(st).forEach(function (i) { var s = pts[i].reduce(function (a, b) { return a + b; }, 0); st.players[i].score += s; st.players[i].last = s; });
    st.pts = pts;
    log(st, '🧮 ' + st.round + '. tur puanlandı.');
    if (st.round >= st.settings.rounds) {
      st.phase = 'over'; st.deadline = null;
      var best = -1, w = []; present(st).forEach(function (i) { var s = st.players[i].score; if (s > best) { best = s; w = [i]; } else if (s === best) w.push(i); });
      st.winners = w; log(st, '🏆 Kazanan: ' + w.map(function (i) { return st.players[i].name; }).join(', '));
    } else { st.phase = 'scores'; st.deadline = Date.now() + 8000; }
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
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length % COLORS.length].key, score: 0 });
        if (st.phase !== 'lobby') log(st, '👋 ' + nm + ' katıldı.');
        return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); if (host && st.players.length) st.hostId = st.players[0].id; return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.rounds != null) st.settings.rounds = Math.max(1, Math.min(10, a.rounds | 0)); if (a.time != null) st.settings.time = Math.max(30, Math.min(180, a.time | 0)); if (a.hard != null) st.settings.hard = !!a.hard; return st; }
      case 'start': { need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length >= 2, 'En az 2 kişi gerekli'); st.players.forEach(function (p) { p.score = 0; p.last = 0; p.gone = false; }); st.round = 0; st.used = []; st.log = []; startRound(st); return st; }
      case 'submit': {
        need(st.phase === 'write' && me !== -1, 'Yazma süresi bitti');
        var arr = (a.a || []).slice(0, CATS.length).map(function (x) { return String(x || '').trim().slice(0, 30); });
        st.ans[me] = enc(st, JSON.stringify(arr)); return st;
      }
      case 'stop': {
        need(st.phase === 'write' && me !== -1, '');
        var mine = answersOf(st, me); need(mine.filter(function (x) { return x && x.length >= 2; }).length === CATS.length, 'Önce bütün kutuları doldur');
        need(!st.stopBy, ''); st.stopBy = me; st.deadline = Math.min(st.deadline, Date.now() + STOP_MS);
        log(st, '✋ ' + st.players[me].name + ' "BİTTİ!" dedi. 5 saniye kaldı!'); return st;
      }
      case 'vote': {
        need(st.phase === 'review' && me !== -1, '');
        var key = (a.c | 0) + ':' + (a.i | 0); need((a.i | 0) !== me, 'Kendi cevabına itiraz edemezsin');
        var L = st.rej[key] = st.rej[key] || []; var k = L.indexOf(me); if (k === -1) L.push(me); else L.splice(k, 1);
        return st;
      }
      case 'ready': {
        need(st.phase === 'review' && me !== -1, '');
        st.ready[me] = true;
        if (present(st).every(function (j) { return st.ready[j]; })) score(st);
        return st;
      }
      case 'timeout': {
        need(st.deadline && Date.now() >= st.deadline - 800, 'Süre dolmadı');
        if (st.phase === 'write') toReview(st);
        else if (st.phase === 'review') score(st);
        else if (st.phase === 'scores') startRound(st);
        return st;
      }
      case 'quit': case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w], ''); st.players[w].gone = true;
        if (st.hostId === st.players[w].id) { var nh = present(st)[0]; if (nh != null) st.hostId = st.players[nh].id; }
        log(st, '🚪 ' + st.players[w].name + ' ayrıldı.');
        if (present(st).length < 2) { st.phase = 'over'; st.winners = present(st); }
        return st;
      }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.players = st.players.filter(function (p) { return !p.gone; }); st.players.forEach(function (p) { p.score = 0; }); return st; }
    }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, answersOf: answersOf, valid: valid, startsOk: startsOk, norm: norm, present: present, CATS: CATS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
