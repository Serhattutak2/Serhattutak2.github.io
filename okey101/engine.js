/* 101 OKEY — motor. Taş: 0..103 (renk = id/26, sayı = id%13+1), 104-105 sahte okey. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.Okey101Engine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var TURN_MS = 60000, OPEN_MIN = 101, PAIR_MIN = 5;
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

  // ---- Per (seri / grup / çift) doğrulama ----
  // dönen: { ok, type: 'run'|'set'|'pair', value, rep: [her taşın temsil ettiği {c,n}] }
  function meld(st, ids) {
    if (!ids || ids.length < 2) return { ok: false };
    var jk = [], real = [];
    ids.forEach(function (id) { if (isJoker(st, id)) jk.push(id); else real.push(id); });
    if (ids.length === 2) { // çift
      if (real.length === 2) { var a = val(st, real[0]), b = val(st, real[1]); if (a.c === b.c && a.n === b.n) return { ok: true, type: 'pair', value: a.n * 2 }; return { ok: false }; }
      if (real.length === 1) { var v = val(st, real[0]); return { ok: true, type: 'pair', value: v.n * 2 }; }
      return { ok: true, type: 'pair', value: 0 };
    }
    if (!real.length) return { ok: false };
    var vs = real.map(function (id) { return val(st, id); });
    // grup: aynı sayı, farklı renk, 3-4 taş
    var sameN = vs.every(function (x) { return x.n === vs[0].n; });
    if (sameN && ids.length <= 4) {
      var cs = {}, dup = false; vs.forEach(function (x) { if (cs[x.c]) dup = true; cs[x.c] = 1; });
      if (!dup) return { ok: true, type: 'set', value: vs[0].n * ids.length };
    }
    // seri: aynı renk, ardışık (13'ten sonra 1 gelebilir)
    var sameC = vs.every(function (x) { return x.c === vs[0].c; });
    if (!sameC || ids.length > 14) return { ok: false };
    var ns = vs.map(function (x) { return x.n; }).sort(function (p, q) { return p - q; });
    for (var i = 1; i < ns.length; i++) if (ns[i] === ns[i - 1]) return { ok: false };
    function tryLayout(arr) { // arr: sıralı sayılar (14 = 13'ten sonraki 1)
      var lo = arr[0], hi = arr[arr.length - 1], gaps = (hi - lo + 1) - arr.length;
      if (gaps > jk.length) return null;
      var extra = jk.length - gaps, len = hi - lo + 1 + extra;
      // fazla okeyleri önce sona, sığmazsa başa koy
      var end = Math.min(Math.max(13, hi), hi + extra), start = end - len + 1;
      if (start < 1) { end = Math.min(14, hi + extra); start = end - len + 1; }
      if (start < 1) return null;
      var value = 0; for (var k = start; k <= end; k++) value += (k === 14 ? 1 : k);
      return { start: start, end: end, value: value };
    }
    var lay = tryLayout(ns);
    if (!lay && ns[0] === 1) { var alt = ns.slice(1).concat([14]); lay = tryLayout(alt); }
    if (!lay) return { ok: false };
    return { ok: true, type: 'run', value: lay.value, start: lay.start, end: lay.end, c: vs[0].c };
  }
  // elden en değerli per kombinasyonunu bul (bot ve "otomatik aç" için)
  function candidates(st, h) {
    var jk = h.filter(function (id) { return isJoker(st, id); }), real = h.filter(function (id) { return !isJoker(st, id); });
    var out = [], seen = {};
    function push(ids) { var m = meld(st, ids); if (!m.ok || m.type === 'pair') return; var k = ids.slice().sort(function (a, b) { return a - b; }).join(','); if (seen[k]) return; seen[k] = 1; out.push({ ids: ids, value: m.value }); }
    // gruplar
    for (var n = 1; n <= 13; n++) {
      var byC = [[], [], [], []]; real.forEach(function (id) { var v = val(st, id); if (v.n === n) byC[v.c].push(id); });
      var cols = [0, 1, 2, 3].filter(function (c) { return byC[c].length; });
      for (var m = 1; m < 16; m++) {
        var pick = cols.filter(function (c, k) { return m & (1 << k); }); if (pick.length !== [0, 1, 2, 3].filter(function (k) { return m & (1 << k); }).length) continue;
        var ids = pick.map(function (c) { return byC[c][0]; });
        for (var j = 0; j <= jk.length; j++) { var t = ids.concat(jk.slice(0, j)); if (t.length >= 3 && t.length <= 4) push(t); }
      }
    }
    // seriler
    for (var c = 0; c < 4; c++) {
      var at = {}; real.forEach(function (id) { var v = val(st, id); if (v.c === c && !at[v.n]) at[v.n] = id; });
      for (var s = 1; s <= 12; s++) {
        var ids2 = [], used = 0;
        for (var e = s; e <= 14 && e - s < 13; e++) {
          var nn = e === 14 ? 1 : e, id = at[nn];
          if (id != null) ids2.push(id); else if (used < jk.length) { ids2.push(jk[used]); used++; } else break;
          if (ids2.length >= 3 && ids2.some(function (x) { return !isJoker(st, x); })) push(ids2.slice());
        }
      }
    }
    return out;
  }
  function bestMelds(st, h) {
    var C = candidates(st, h).sort(function (a, b) { return b.value - a.value; }).slice(0, 60);
    var best = { value: 0, melds: [] }, steps = 0;
    function dfs(k, usedSet, val0, chosen) {
      if (++steps > 20000) return;
      if (val0 > best.value) best = { value: val0, melds: chosen.slice() };
      for (var i = k; i < C.length; i++) {
        var c = C[i]; if (c.ids.some(function (id) { return usedSet[id]; })) continue;
        c.ids.forEach(function (id) { usedSet[id] = 1; }); chosen.push(c.ids);
        dfs(i + 1, usedSet, val0 + c.value, chosen);
        chosen.pop(); c.ids.forEach(function (id) { delete usedSet[id]; });
      }
    }
    dfs(0, {}, 0, []);
    return best;
  }
  function pairsIn(st, h) {
    var by = {}, jk = []; h.forEach(function (id) { if (isJoker(st, id)) { jk.push(id); return; } var v = val(st, id), k = v.c + ':' + v.n; (by[k] = by[k] || []).push(id); });
    var pairs = [], singles = [];
    Object.keys(by).forEach(function (k) { var a = by[k]; for (var i = 0; i + 1 < a.length; i += 2) pairs.push([a[i], a[i + 1]]); if (a.length % 2) singles.push(a[a.length - 1]); });
    singles.sort(function (a, b) { return num(b) - num(a); });
    jk.forEach(function (j) { if (singles.length) pairs.push([singles.shift(), j]); });
    return pairs;
  }
  function canAddTo(st, tableMeld, ids) { var m = meld(st, tableMeld.ids.concat(ids)); return m.ok && m.type !== 'pair' && tableMeld.type !== 'pair' ? m : null; }

  function newRoom(hostId, hostName) { return { game: 'okey101', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0] }], settings: { hands: 5 }, log: [], kicked: [] }; }
  function startHand(st) {
    st.handNo = (st.handNo || 0) + 1;
    st.hk = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var all = []; for (var i = 0; i < 106; i++) all.push(i); shuffle(all);
    var ii = all.findIndex(function (x) { return x < 104; }); st.ind = all.splice(ii, 1)[0];
    st.h = {}; st.n = {};
    var s = (st.dealer + 1) % 4;
    for (var p = 0; p < 4; p++) { var k = (s + p) % 4; setHand(st, k, all.splice(0, p === 0 ? 22 : 21)); }
    setCenter(st, all);
    st.disc = [[], [], [], []]; st.table = []; st.opened = [0, 0, 0, 0]; st.openVal = [0, 0, 0, 0]; st.tookLeft = null; st.noLeft = false; st.xp = [0, 0, 0, 0];
    st.turn = s; st.step = 'discard'; st.turnAt = Date.now(); st.phase = 'play'; st.last = null; st.handRes = null;
    var ok = okeyOf(st.ind);
    log(st, '🀄 ' + st.handNo + '. el. Gösterge ' + tname(st, st.ind) + ' → okey ' + TC[ok.c] + ' ' + ok.n + '. Açmak için 101 ya da 5 çift gerekir.');
  }
  function handValue(st, h) { var s = 0; h.forEach(function (id) { s += isJoker(st, id) ? 25 : val(st, id).n; }); return s; }
  function endHand(st, winner, jokerFinish) {
    var pen = [0, 0, 0, 0], mult = jokerFinish ? 2 : 1;
    for (var i = 0; i < 4; i++) {
      if (i === winner) { pen[i] = -101 * mult; continue; }
      var h = hand(st, i);
      if (!st.opened[i]) pen[i] = 202 * mult;
      else pen[i] = handValue(st, h) * mult * (st.opened[i] === 2 ? 2 : 1);
      if (winner != null && st.opened[winner] === 2 && st.opened[i]) pen[i] *= 2;
    }
    if (winner == null) for (var j = 0; j < 4; j++) pen[j] = st.opened[j] ? handValue(st, hand(st, j)) : 101;
    for (var k = 0; k < 4; k++) st.score[k] += pen[k];
    var xp = st.xp || [0, 0, 0, 0];
    st.handRes = { w: winner, pen: pen, xp: xp.slice(), joker: !!jokerFinish };
    (st.hist = st.hist || []).push({ no: st.handNo, w: winner, joker: !!jokerFinish, d: pen.map(function (x, k) { return x + xp[k]; }) });
    log(st, winner != null ? '🎉 ' + st.players[winner].name + ' eli bitirdi' + (jokerFinish ? ' (okey atarak, cezalar 2 kat)' : '') + '!' : '🀫 Ortada taş bitti, el kapandı.');
    if (st.handNo >= st.settings.hands) {
      var best = Math.min.apply(null, st.score); st.phase = 'over'; st.winner = st.score.indexOf(best);
      log(st, '🏆 En düşük cezayla ' + st.players[st.winner].name + ' kazandı!');
    } else { st.phase = 'handover'; st.dealer = (st.dealer + 1) % 4; }
  }
  function take(st, me, ids) {
    var h = hand(st, me), seen = {};
    ids.forEach(function (id) { need(h.indexOf(id) !== -1 && !seen[id], 'Bu taş elinde yok'); seen[id] = 1; });
    h = h.filter(function (id) { return !seen[id]; }); setHand(st, me, h); return h;
  }
  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı'); need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) return st; need(st.players.length < 4, 'Masa dolu (4 kişi)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: COLORS[st.players.length].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[st.players.length]) }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; p.av = p.bot ? '🤖' : AV[k]; }); var hs = st.players.filter(function (p) { return !p.bot; }); if (host && hs.length) st.hostId = hs[0].id; return st; }
      case 'addBot': { need(host && st.phase === 'lobby', ''); need(st.players.length < 4, 'Masa dolu'); st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: BOTS[st.players.length], color: COLORS[st.players.length].key, av: '🤖', bot: true }); return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); st.players.forEach(function (p, k) { p.color = COLORS[k].key; }); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.hands != null) st.settings.hands = [3, 5, 9].indexOf(a.hands | 0) !== -1 ? a.hands | 0 : 5; return st; }
      case 'start': { need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length === 4, '101 Okey 4 kişiyle oynanır, bot ekleyebilirsin'); st.score = [0, 0, 0, 0]; st.handNo = 0; st.log = []; st.hist = [];
        var pool = []; for (var q = 0; q < 104; q++) pool.push(q); shuffle(pool);
        var kura = [], seen = {}; for (var z = 0; z < pool.length && kura.length < 4; z++) { var nn = num(pool[z]); if (!seen[nn]) { seen[nn] = 1; kura.push(pool[z]); } }
        var best = 0; for (var y = 1; y < 4; y++) if (num(kura[y]) > num(kura[best])) best = y;
        st.kura = { ids: kura, w: best, t: Date.now() }; st.dealer = (best + 3) % 4; startHand(st);
        log(st, '🎲 Kura: ' + st.players.map(function (p, k) { return p.name + ' ' + num(kura[k]); }).join(', ') + '. En büyük ' + st.players[best].name + ', o başlıyor.');
        return st; }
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
        if (st.step === 'discard' && st.tookLeft != null) giveBack(st, who);
        if (st.step === 'draw') { if (!st.cn) { endHand(st, null); return st; } drawCenter(st, who); }
        var hh = hand(st, who), d = hh.filter(function (x) { return !isJoker(st, x); }).sort(function (p, q) { return num(q) - num(p); })[0];
        if (d == null) d = hh[0]; discard(st, who, d); return st;
      }
    }
    need(st.phase === 'play', 'Oyun şu an oynanmıyor');
    need(me === st.turn, 'Sıra sende değil');
    if (a.type === 'drawCenter') { need(st.step === 'draw', 'Önce taş at'); need(st.cn > 0, 'Ortada taş kalmadı'); drawCenter(st, me); return st; }
    if (a.type === 'drawLeft') {
      need(st.step === 'draw', 'Önce taş at'); need(!st.noLeft, 'Geri verdiğin taşı bu tur tekrar alamazsın');
      var L = st.disc[(me + 3) % 4]; need(L.length, 'Soldan alınacak taş yok');
      var id = L.pop(), h = hand(st, me); h.push(id); setHand(st, me, h);
      st.step = 'discard'; st.tookLeft = st.opened[me] ? null : id; st.last = { i: me, id: id, t: Date.now(), kind: 'sol' };
      return st;
    }
    need(st.step === 'discard', 'Önce taş çek');
    if (a.type === 'giveBack') { need(st.tookLeft != null, 'Geri verilecek taş yok'); giveBack(st, me); return st; }
    if (a.type === 'open') { // seri/grup ile açma
      need(!st.opened[me], 'Zaten açtın');
      var melds = a.melds || []; need(melds.length, 'Per seç');
      var total = 0, all = [];
      melds.forEach(function (ids) { var m = meld(st, ids); need(m.ok && m.type !== 'pair', 'Geçersiz per var'); total += m.value; all = all.concat(ids); });
      need(st.tookLeft == null || all.indexOf(st.tookLeft) !== -1, 'Soldan aldığın taşı açılışta kullanmalısın');
      need(total >= OPEN_MIN, 'Açmak için en az ' + OPEN_MIN + ' gerekli (şu an ' + total + ')');
      take(st, me, all);
      melds.forEach(function (ids) { var m = meld(st, ids); st.table.push({ ids: ids, owner: me, type: m.type }); });
      st.opened[me] = 1; st.openVal[me] = total; st.tookLeft = null;
      log(st, '📂 ' + st.players[me].name + ' ' + total + ' ile eli açtı!'); st.last = { i: me, t: Date.now(), kind: 'ac' };
      return st;
    }
    if (a.type === 'openPairs') {
      need(!st.opened[me], 'Zaten açtın');
      var pairs = a.pairs || []; need(pairs.length >= PAIR_MIN, 'Çiftle açmak için en az ' + PAIR_MIN + ' çift gerekli');
      var allp = [];
      pairs.forEach(function (ids) { var m = meld(st, ids); need(m.ok && m.type === 'pair', 'Geçersiz çift var'); allp = allp.concat(ids); });
      need(st.tookLeft == null || allp.indexOf(st.tookLeft) !== -1, 'Soldan aldığın taşı açılışta kullanmalısın');
      take(st, me, allp);
      pairs.forEach(function (ids) { st.table.push({ ids: ids, owner: me, type: 'pair' }); });
      st.opened[me] = 2; st.tookLeft = null;
      log(st, '👯 ' + st.players[me].name + ' ' + pairs.length + ' çiftle açtı!'); st.last = { i: me, t: Date.now(), kind: 'ac' };
      return st;
    }
    if (a.type === 'lay') {
      need(st.opened[me], 'Önce elini açmalısın');
      var mm = meld(st, a.ids); need(mm.ok, 'Geçersiz per');
      need(st.opened[me] === 2 ? mm.type === 'pair' : mm.type !== 'pair', st.opened[me] === 2 ? 'Çiftle açtın, sadece çift indirebilirsin' : 'Çift indiremezsin');
      take(st, me, a.ids); st.table.push({ ids: a.ids, owner: me, type: mm.type }); st.last = { i: me, t: Date.now(), kind: 'ac' };
      return st;
    }
    if (a.type === 'addTo') {
      need(st.opened[me], 'İşlemek için önce elini açmalısın');
      var tm = st.table[a.m | 0]; need(tm, 'Per bulunamadı');
      var r = canAddTo(st, tm, a.ids); need(r, 'Bu taş o pere işlenmez');
      take(st, me, a.ids); tm.ids = tm.ids.concat(a.ids); tm.type = r.type; st.last = { i: me, t: Date.now(), kind: 'isle' };
      log(st, '➕ ' + st.players[me].name + ' taş işledi.');
      return st;
    }
    if (a.type === 'discard') {
      need(!st.tookLeft, 'Soldan aldığın taşla bu el açman gerekiyor');
      discard(st, me, a.id | 0); return st;
    }
    throw new Error('Bilinmeyen hamle');
  }
  function drawCenter(st, me) {
    var c = center(st), id = c.shift(); setCenter(st, c);
    var h = hand(st, me); h.push(id); setHand(st, me, h);
    st.step = 'discard'; st.tookLeft = null; st.noLeft = false; st.drawn = id; st.last = { i: me, id: null, t: Date.now(), kind: 'orta' };
  }
  function islek(st, id) { if (isJoker(st, id)) return -1; for (var k = 0; k < st.table.length; k++) if (canAddTo(st, st.table[k], [id])) return k; return -1; }
  function penal(st, i, p, why) { st.xp = st.xp || [0, 0, 0, 0]; st.xp[i] += p; st.score[i] += p; log(st, '⚠️ ' + st.players[i].name + ' ' + why + ': +' + p + ' ceza.'); }
  function giveBack(st, me) {
    var id = st.tookLeft, h = hand(st, me), k = h.indexOf(id); if (k === -1) { st.tookLeft = null; return; }
    h.splice(k, 1); setHand(st, me, h); st.disc[(me + 3) % 4].push(id);
    st.tookLeft = null; st.noLeft = true; st.step = 'draw';
    st.last = { i: me, id: id, t: Date.now(), kind: 'geri' };
    penal(st, me, OPEN_MIN, 'soldan aldığı taşla açamadı, taşı geri verdi');
  }
  function discard(st, me, id) {
    var h = hand(st, me), k = h.indexOf(id); need(k !== -1, 'Bu taş elinde yok');
    var isl = st.table.length && h.length > 1 ? islek(st, id) : -1;
    h.splice(k, 1); setHand(st, me, h); st.disc[me].push(id); st.tookLeft = null; st.noLeft = false;
    if (isl !== -1) penal(st, me, OPEN_MIN, 'masaya işlenebilen taşı attı');
    st.last = { i: me, id: id, t: Date.now(), kind: 'at' };
    if (!h.length) { need(st.opened[me], ''); endHand(st, me, isJoker(st, id)); return; }
    st.turn = (me + 1) % 4; st.step = 'draw'; st.turnAt = Date.now();
    if (!st.cn) endHand(st, null);
  }
  return { newRoom: newRoom, apply: apply, islek: islek, hand: hand, col: col, num: num, okeyOf: okeyOf, isJoker: isJoker, val: val, tname: tname, meld: meld, bestMelds: bestMelds, pairsIn: pairsIn, canAddTo: canAddTo, candidates: candidates, handValue: handValue, TC: TC, TURN_MS: TURN_MS, OPEN_MIN: OPEN_MIN, PAIR_MIN: PAIR_MIN, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
