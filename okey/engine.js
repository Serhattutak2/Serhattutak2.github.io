/* OKEY — motor. Taş: 0..103 (renk = id/26, sayı = id%13+1), 104-105 sahte okey. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.OkeyEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var TURN_MS = 40000;
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#36b36a' }, { key: 'sari', hex: '#f0b62e' }];
  var AV = ['🦊', '🐻', '🦁', '🐼'];
  var TC = ['Kırmızı', 'Sarı', 'Mavi', 'Siyah'];
  var BOTS = ['Bot Kahveci', 'Bot Rıza', 'Bot Şükrü', 'Bot Nadide'];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function col(id) { return id >= 104 ? -1 : Math.floor(id / 26); }
  function num(id) { return id >= 104 ? 0 : (id % 13) + 1; }
  function okeyOf(ind) { return { c: col(ind), n: num(ind) % 13 + 1 }; }
  function isJoker(st, id) { var o = okeyOf(st.ind); return id < 104 && col(id) === o.c && num(id) === o.n; }
  function val(st, id) { if (id >= 104) { var o = okeyOf(st.ind); return { c: o.c, n: o.n }; } return { c: col(id), n: num(id) }; }
  function tname(st, id) { if (id >= 104) return 'Sahte okey'; return TC[col(id)] + ' ' + num(id) + (isJoker(st, id) ? ' (okey)' : ''); }
  function b64(s) { return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function enc(k, v) { return b64(xor(k, JSON.stringify(v))); }
  function dec(k, s) { try { return JSON.parse(xor(k, ub64(s))); } catch (e) { return null; } }
  function hand(st, i) { if (!st.h || st.h[i] == null) return []; return dec(st.hk + ':' + st.players[i].id, st.h[i]) || []; }
  function setHand(st, i, c) { st.h[i] = enc(st.hk + ':' + st.players[i].id, c); st.n[i] = c.length; }
  function center(st) { return st.c ? dec(st.hk + ':c', st.c) || [] : []; }
  function setCenter(st, c) { st.c = enc(st.hk + ':c', c); st.cn = c.length; }

  // ---- El bitirme kontrolü ----
  function counts(st, ids) {
    var C = [], j = 0; for (var c = 0; c < 4; c++) { C.push([]); for (var n = 0; n <= 14; n++) C[c].push(0); }
    ids.forEach(function (id) { if (isJoker(st, id)) j++; else { var v = val(st, id); C[v.c][v.n]++; } });
    return { C: C, j: j };
  }
  function solveSets(C, j) {
    var c, n, found = false;
    for (c = 0; c < 4 && !found; c++) for (n = 1; n <= 13; n++) if (C[c][n]) { found = true; break; }
    if (!found) return true;
    c--; C[c][n]--;
    // grup: aynı sayı farklı renkler
    var others = [0, 1, 2, 3].filter(function (x) { return x !== c; });
    for (var m = 0; m < 8; m++) {
      var use = others.filter(function (x, k) { return m & (1 << k); });
      if (use.some(function (x) { return !C[x][n]; })) continue;
      var s = 1 + use.length;
      for (var k = 0; k <= j; k++) {
        if (s + k < 3 || s + k > 4) continue;
        use.forEach(function (x) { C[x][n]--; });
        var ok = solveSets(C, j - k);
        use.forEach(function (x) { C[x][n]++; });
        if (ok) { C[c][n]++; return true; }
      }
    }
    // seri: aynı renk ardışık (12-13-1 olur)
    for (var pre = 0; pre <= j; pre++) {
      if (n - pre < 1) break;
      if (runFrom(C, c, n + 1, 1 + pre, j - pre)) { C[c][n]++; return true; }
    }
    if (n === 1) { // 11-12-13-1 gibi sonu 1 ile biten seri
      for (var st0 = 13; st0 >= 2; st0--) {
        var len = 14 - st0 + 1; if (len < 3) continue;
        if (tryRunRange(C, c, st0, 13, j, 1)) { C[c][n]++; return true; }
      }
    }
    C[c][n]++;
    return false;
  }
  function tryRunRange(C, c, a, b, j, extra) { // a..b gerçek ya da okey ile dolar
    var used = [], jj = j, ok = true;
    for (var x = a; x <= b; x++) { if (C[c][x]) { C[c][x]--; used.push(x); } else if (jj > 0) jj--; else { ok = false; break; } }
    var r = ok && (b - a + 1 + extra) >= 3 && solveSets(C, jj);
    used.forEach(function (x) { C[c][x]++; });
    return r;
  }
  function runFrom(C, c, next, len, j) {
    if (len >= 3 && solveSets(C, j)) return true;
    if (next > 14) return false;
    var v = next === 14 ? 1 : next;
    if (next === 14 && len < 2) return false;
    if (C[c][v]) { C[c][v]--; var r = runFrom(C, c, next === 14 ? 15 : next + 1, len + 1, j); C[c][v]++; if (r) return true; }
    if (j > 0 && runFrom(C, c, next === 14 ? 15 : next + 1, len + 1, j - 1)) return true;
    return false;
  }
  function pairsOk(st, ids) {
    var k = counts(st, ids), singles = 0;
    k.C.forEach(function (row) { row.forEach(function (x) { singles += x % 2; }); });
    return singles <= k.j && (k.j - singles) % 2 === 0;
  }
  function finishType(st, ids) { // 14 taş
    if (ids.length !== 14) return null;
    if (pairsOk(st, ids)) return 'cift';
    var k = counts(st, ids);
    return solveSets(k.C, k.j) ? 'seri' : null;
  }
  function canFinishWith(st, hand15, id) { var r = hand15.filter(function (x) { return x !== id; }); return finishType(st, r); }

  function newRoom(hostId, hostName) { return { game: 'okey', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0] }], settings: { start: 10 }, log: [], kicked: [] }; }
  function startHand(st) {
    st.handNo = (st.handNo || 0) + 1;
    st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var all = []; for (var i = 0; i < 106; i++) all.push(i); shuffle(all);
    var ii = all.findIndex(function (x) { return x < 104; }); st.ind = all.splice(ii, 1)[0];
    st.h = {}; st.n = {};
    var s = (st.dealer + 1) % 4;
    for (var p = 0; p < 4; p++) { var k = (s + p) % 4; setHand(st, k, all.splice(0, p === 0 ? 15 : 14)); }
    setCenter(st, all);
    st.disc = [[], [], [], []]; st.took = {}; st.turn = s; st.step = 'discard'; st.turnAt = Date.now(); st.phase = 'play';
    st.acted = [false, false, false, false]; st.gost = null; st.last = null; st.handRes = null;
    log(st, '🀄 ' + st.handNo + '. el dağıtıldı. Gösterge: ' + tname(st, st.ind) + ' → okey ' + TC[okeyOf(st.ind).c] + ' ' + okeyOf(st.ind).n + '.');
  }
  function endHand(st, winner, type, jokerFinish) {
    var mult = (type === 'cift' ? 2 : 1) * (jokerFinish ? 2 : 1), loss = 2 * mult;
    var d = [0, 0, 0, 0]; if (winner != null) { for (var i = 0; i < 4; i++) if (i !== winner) { st.score[i] -= loss; d[i] = -loss; } }
    (st.hist = st.hist || []).push({ no: st.handNo, w: winner, type: type, joker: !!jokerFinish, d: d });
    st.handRes = { w: winner, type: type, joker: !!jokerFinish, loss: winner != null ? loss : 0 };
    if (winner != null) log(st, '🎉 ' + st.players[winner].name + (type === 'cift' ? ' çiftten' : '') + (jokerFinish ? ' okey atarak' : '') + ' eli bitirdi! Diğerleri −' + loss + '.');
    else log(st, '🀫 Ortada taş kalmadı, el berabere.');
    finishCheck(st);
  }
  function finishCheck(st) {
    if (st.score.some(function (s) { return s <= 0; })) {
      var best = Math.max.apply(null, st.score); st.phase = 'over'; st.winner = st.score.indexOf(best);
      log(st, '🏆 ' + st.players[st.winner].name + ' oyunu kazandı!');
    } else { st.phase = 'handover'; st.dealer = (st.dealer + 1) % 4; }
  }
  function discard(st, me, id, fin) {
    var h = hand(st, me), k = h.indexOf(id); need(k !== -1, 'Bu taş elinde yok');
    var type = null;
    if (fin) { type = canFinishWith(st, h, id); need(type, 'Elin henüz bitmiyor'); }
    h.splice(k, 1); setHand(st, me, h); st.disc[me].push(id); st.acted[me] = true;
    st.last = { i: me, id: id, t: Date.now(), kind: 'at' };
    if (fin) { st.last.kind = 'bitir'; endHand(st, me, type, isJoker(st, id)); return; }
    st.turn = (me + 1) % 4; st.step = 'draw'; st.turnAt = Date.now();
    if (!st.cn) endHand(st, null); // ortada taş bitti: el berabere
  }
  function draw(st, me, fromLeft) {
    var h = hand(st, me), id;
    if (fromLeft) { var L = st.disc[(me + 3) % 4]; need(L.length, 'Soldan alınacak taş yok'); id = L.pop(); st.took = st.took || {}; st.took[me] = (st.took[me] || []).concat([id]).slice(-8); }
    else { var c = center(st); need(c.length, 'Ortada taş kalmadı'); id = c.shift(); setCenter(st, c); }
    h.push(id); setHand(st, me, h); st.step = 'discard'; st.acted[me] = true;
    st.last = { i: me, id: fromLeft ? id : null, t: Date.now(), kind: fromLeft ? 'sol' : 'orta' }; st.drawn = id;
    return id;
  }

  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı'); need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) return st;
        need(st.players.length < 4, 'Masa dolu (4 kişi)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[st.players.length]) }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; p.av = p.bot ? '🤖' : AV[k]; }); var hs = st.players.filter(function (p) { return !p.bot; }); if (host && hs.length) st.hostId = hs[0].id; return st; }
      case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < 4, 'Masa dolu'); st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: BOTS[st.players.length], color: COLORS[st.players.length].key, av: '🤖', bot: true }); return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.start != null) st.settings.start = [6, 10, 20].indexOf(a.start | 0) !== -1 ? a.start | 0 : 10; return st; }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length === 4, 'Okey 4 kişiyle oynanır, bot ekleyebilirsin');
        st.score = [0, 0, 0, 0].map(function () { return st.settings.start; });
        st.handNo = 0; st.log = []; st.hist = [];
        var pool = []; for (var q = 0; q < 104; q++) pool.push(q); shuffle(pool);
        var kura = [], seen = {};
        for (var z = 0; z < pool.length && kura.length < 4; z++) { var nn = num(pool[z]); if (!seen[nn]) { seen[nn] = 1; kura.push(pool[z]); } }
        var best = 0; for (var y = 1; y < 4; y++) if (num(kura[y]) > num(kura[best])) best = y;
        st.kura = { ids: kura, w: best, t: Date.now() };
        st.dealer = (best + 3) % 4; startHand(st);
        log(st, '🎲 Kura: ' + st.players.map(function (p, k) { return p.name + ' ' + num(kura[k]); }).join(', ') + '. En büyük ' + st.players[best].name + ', o başlıyor.');
        return st;
      }
      case 'nextHand': { need(st.phase === 'handover', ''); startHand(st); return st; }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.h = null; st.c = null; return st; }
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
        var who = st.turn; log(st, '⏱ ' + st.players[who].name + ' süreyi doldurdu.');
        if (st.step === 'draw') { if (!st.cn) { endHand(st, null); return st; } draw(st, who, false); }
        var hh = hand(st, who), d = hh.indexOf(st.drawn) !== -1 && !isJoker(st, st.drawn) ? st.drawn : hh.filter(function (x) { return !isJoker(st, x); }).pop();
        discard(st, who, d, false); return st;
      }
    }
    need(st.phase === 'play', 'Oyun şu an oynanmıyor');
    if (a.type === 'gosterge') {
      need(me !== -1 && !st.acted[me] && !st.gost, 'Gösterge sadece ilk hamlenden önce gösterilir');
      var gh = hand(st, me), gid = gh.find(function (x) { return x < 104 && col(x) === col(st.ind) && num(x) === num(st.ind); });
      need(gid != null, 'Elinde gösterge taşı yok');
      st.gost = { i: me, id: gid }; var gd = [0, 0, 0, 0]; for (var g = 0; g < 4; g++) if (g !== me) { st.score[g] -= 1; gd[g] = -1; }
      (st.hist = st.hist || []).push({ no: st.handNo, w: me, type: 'gosterge', d: gd });
      log(st, '👁 ' + st.players[me].name + ' göstergeyi gösterdi! Diğerleri −1.');
      if (st.score.some(function (s) { return s <= 0; })) { st.handRes = { w: me, type: 'gosterge', loss: 1 }; finishCheck(st); }
      return st;
    }
    need(me === st.turn, 'Sıra sende değil');
    if (a.type === 'drawCenter') { need(st.step === 'draw', 'Önce taş at'); draw(st, me, false); return st; }
    if (a.type === 'drawLeft') { need(st.step === 'draw', 'Önce taş at'); draw(st, me, true); return st; }
    if (a.type === 'discard' || a.type === 'finish') { need(st.step === 'discard', 'Önce taş çek'); discard(st, me, a.id | 0, a.type === 'finish'); return st; }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, hand: hand, center: center, col: col, num: num, okeyOf: okeyOf, isJoker: isJoker, val: val, tname: tname, finishType: finishType, canFinishWith: canFinishWith, TC: TC, TURN_MS: TURN_MS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
