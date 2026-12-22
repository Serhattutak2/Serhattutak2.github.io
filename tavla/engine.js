/* TAVLA — motor. Oyuncu 0 (beyaz) 23→0 yönünde, evi 0-5. Oyuncu 1 (siyah) 0→23 yönünde, evi 18-23. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TavlaEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var TURN_MS = 60000;
  var COLORS = [{ key: 'beyaz', hex: '#f3ead8' }, { key: 'siyah', hex: '#5a1d16' }];
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }
  function initBoard() {
    var b = []; for (var i = 0; i < 24; i++) b.push(0);
    b[23] = 2; b[12] = 5; b[7] = 3; b[5] = 5;
    b[0] = -2; b[11] = -5; b[16] = -3; b[18] = -5;
    return b;
  }
  function sgn(p) { return p === 0 ? 1 : -1; }
  function mine(b, i, p) { return b[i] * sgn(p) > 0; }
  function cnt(b, i, p) { return Math.max(0, b[i] * sgn(p)); }
  function allHome(g, p) {
    if (g.bar[p]) return false;
    for (var i = 0; i < 24; i++) { var home = p === 0 ? i <= 5 : i >= 18; if (!home && mine(g.board, i, p)) return false; }
    return true;
  }
  // Tek adımlık hamleler (bir zar değeriyle)
  function singles(g, p, d) {
    var out = [], b = g.board, s = sgn(p);
    function open(t) { return b[t] * s >= -1; }
    if (g.bar[p]) { var e = p === 0 ? 24 - d : d - 1; if (open(e)) out.push({ from: 'bar', to: e, d: d }); return out; }
    var home = allHome(g, p);
    for (var i = 0; i < 24; i++) {
      if (!mine(b, i, p)) continue;
      var t = p === 0 ? i - d : i + d;
      if (t >= 0 && t <= 23) { if (open(t)) out.push({ from: i, to: t, d: d }); }
      else if (home) {
        var dist = p === 0 ? i + 1 : 24 - i;
        if (dist === d) out.push({ from: i, to: 'off', d: d });
        else if (dist < d) {
          var higher = false;
          for (var k = 0; k < 24; k++) { if (!mine(b, k, p)) continue; var dk = p === 0 ? k + 1 : 24 - k; if (dk > dist) { higher = true; break; } }
          if (!higher) out.push({ from: i, to: 'off', d: d });
        }
      }
    }
    return out;
  }
  function applyMove(g, p, m) {
    var b = g.board, s = sgn(p);
    if (m.from === 'bar') g.bar[p]--; else b[m.from] -= s;
    var hit = false;
    if (m.to === 'off') g.off[p]++;
    else { if (b[m.to] === -s) { b[m.to] = 0; g.bar[1 - p]++; hit = true; } b[m.to] += s; }
    return hit;
  }
  function g0(st) { return { board: st.board.slice(), bar: st.bar.slice(), off: st.off.slice() }; }
  function uniq(a) { var o = []; a.forEach(function (x) { if (o.indexOf(x) === -1) o.push(x); }); return o; }
  // Kalan zarlarla en fazla kaç zar oynanabilir
  function maxUse(g, p, left) {
    if (!left.length) return 0;
    var best = 0, ds = uniq(left);
    for (var k = 0; k < ds.length; k++) {
      var ms = singles(g, p, ds[k]);
      for (var j = 0; j < ms.length; j++) {
        var h = { board: g.board.slice(), bar: g.bar.slice(), off: g.off.slice() }; applyMove(h, p, ms[j]);
        var rest = left.slice(); rest.splice(rest.indexOf(ds[k]), 1);
        var v = 1 + maxUse(h, p, rest); if (v > best) best = v; if (best === left.length) return best;
      }
    }
    return best;
  }
  function legal(st) {
    if (st.phase !== 'play' || st.stage !== 'move') return [];
    var p = st.turn, g = g0(st), left = st.left, ds = uniq(left), res = [], maxT = 0;
    ds.forEach(function (d) {
      singles(g, p, d).forEach(function (m) {
        var h = g0(st); applyMove(h, p, m); var rest = left.slice(); rest.splice(rest.indexOf(d), 1);
        m.tot = 1 + maxUse(h, p, rest); if (m.tot > maxT) maxT = m.tot; res.push(m);
      });
    });
    res = res.filter(function (m) { return m.tot === maxT; });
    if (maxT === 1 && left.length === 2 && left[0] !== left[1]) { var big = Math.max.apply(null, res.map(function (m) { return m.d; })); res = res.filter(function (m) { return m.d === big; }); }
    return res;
  }
  function pips(st, p) { var t = 0; for (var i = 0; i < 24; i++) { var c = cnt(st.board, i, p); if (c) t += c * (p === 0 ? i + 1 : 24 - i); } return t + st.bar[p] * 25; }

  function newRoom(hostId, hostName) {
    return { game: 'tavla', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: 'beyaz', av: '⚪', score: 0 }], settings: { target: 3 }, log: [], kicked: [] };
  }
  function startGame(st) {
    st.board = initBoard(); st.bar = [0, 0]; st.off = [0, 0];
    st.phase = 'play'; st.stage = 'roll'; st.dice = null; st.left = []; st.snap = null; st.last = null;
    st.gameNo = (st.gameNo || 0) + 1;
    st.turn = st.gameNo === 1 ? rnd(2) : (st.lastWinner != null ? st.lastWinner : rnd(2));
    st.turnAt = Date.now();
    log(st, '🎲 ' + st.gameNo + '. oyun başladı. İlk zarı ' + st.players[st.turn].name + ' atıyor.');
  }
  function nextTurn(st) { st.turn = 1 - st.turn; st.stage = 'roll'; st.dice = null; st.left = []; st.snap = null; st.turnAt = Date.now(); st.moves = []; }
  function finishGame(st, w) {
    var mars = st.off[1 - w] === 0, pts = mars ? 2 : 1;
    st.players[w].score = (st.players[w].score || 0) + pts; st.lastWinner = w;
    st.result = { w: w, mars: mars, pts: pts };
    log(st, (mars ? '💥 MARS! ' : '🏁 ') + st.players[w].name + ' oyunu kazandı (+' + pts + ').');
    if (st.players[w].score >= st.settings.target) { st.phase = 'over'; st.winner = w; log(st, '🏆 ' + st.players[w].name + ' maçı kazandı!'); }
    else st.phase = 'gameover';
  }
  function afterMove(st) {
    var p = st.turn;
    if (st.off[p] === 15) { finishGame(st, p); return; }
    if (!st.left.length || !legal(st).length) { st.stage = 'done'; }
  }

  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı'); need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) { st.players[me].name = String(a.name || st.players[me].name).slice(0, 16); return st; }
        need(st.players.length < 2, 'Masa dolu (tavla 2 kişilik)');
        st.players.push({ id: actorId, name: String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu', color: 'siyah', av: '⚫', score: 0 });
        return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); if (st.players[0]) { st.players[0].color = 'beyaz'; st.players[0].av = '⚪'; if (host) st.hostId = st.players[0].id; } return st; }
      case 'addBot': {
        need(host && st.phase === 'lobby', 'Sadece kurucu ekleyebilir'); need(st.players.length < 2, 'Masa dolu');
        st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: 'Bot ' + (['Rıza Usta', 'Kahveci Hilmi', 'Emekli Nuri'][rnd(3)]), color: 'siyah', av: '🤖', bot: true, level: a.level || 'orta', score: 0 });
        return st;
      }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); if (!st.players[t].bot) st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.target != null) st.settings.target = [1, 3, 5, 7].indexOf(a.target | 0) !== -1 ? a.target | 0 : 3; if (a.level && st.players[1] && st.players[1].bot) st.players[1].level = a.level; return st; }
      case 'start': { need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(st.players.length === 2, '2 oyuncu gerekli (bot ekleyebilirsin)'); st.players.forEach(function (p) { p.score = 0; }); st.gameNo = 0; st.lastWinner = null; st.log = []; startGame(st); return st; }
      case 'next': { need(st.phase === 'gameover', ''); startGame(st); return st; }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.players.forEach(function (p) { p.score = 0; }); st.board = null; return st; }
      case 'quit': case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w] && !st.players[w].bot, '');
        st.players[w].bot = true; st.players[w].level = 'orta'; st.players[w].id = 'bot-' + Math.random().toString(36).slice(2, 8);
        log(st, '🚪 ' + st.players[w].name + ' masadan kalktı, yerine bot oynayacak.'); return st;
      }
      case 'timeout': {
        need(st.phase === 'play' && Date.now() - st.turnAt >= TURN_MS - 1500, 'Süre dolmadı');
        log(st, '⏱ ' + st.players[st.turn].name + ' süreyi doldurdu.');
        if (st.stage === 'roll') roll(st);
        var guard = 0; while (st.phase === 'play' && st.stage === 'move' && guard++ < 8) { var L = legal(st); if (!L.length) break; doMove(st, L[rnd(L.length)]); }
        if (st.phase === 'play') nextTurn(st);
        return st;
      }
    }
    need(st.phase === 'play', 'Oyun şu an oynanmıyor');
    need(me === st.turn, 'Sıra sende değil');
    switch (a.type) {
      case 'roll': need(st.stage === 'roll', 'Zar zaten atıldı'); roll(st); return st;
      case 'move': {
        need(st.stage === 'move', 'Önce zar at');
        var L = legal(st).filter(function (m) { return String(m.from) === String(a.from) && String(m.to) === String(a.to); });
        need(L.length, 'Bu hamle yapılamaz');
        L.sort(function (x, y) { return x.d - y.d; });
        doMove(st, L[0]); return st;
      }
      case 'undo': { need(st.snap && (st.stage === 'move' || st.stage === 'done'), 'Geri alınacak hamle yok'); st.board = st.snap.board; st.bar = st.snap.bar; st.off = st.snap.off; st.left = st.snap.left; st.stage = 'move'; st.moves = []; return st; }
      case 'end': { need(st.stage === 'done' || (st.stage === 'move' && !legal(st).length), 'Önce zarlarını oyna'); var mv = (st.moves || []).length; st.last = { p: st.turn, dice: st.dice, moves: st.moves || [] }; if (!mv) log(st, '🚫 ' + st.players[st.turn].name + ' oynayamadı.'); nextTurn(st); return st; }
    }
    throw new Error('Bilinmeyen hamle');
    function roll(s) {
      var d1 = 1 + rnd(6), d2 = 1 + rnd(6);
      s.dice = [d1, d2]; s.left = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2]; s.rollId = Math.random().toString(36).slice(2, 7);
      s.stage = 'move'; s.moves = []; s.snap = { board: s.board.slice(), bar: s.bar.slice(), off: s.off.slice(), left: s.left.slice() };
      if (d1 === d2) log(s, '🎲 ' + s.players[s.turn].name + ': ' + ['', 'Hep yek', 'Dubara', 'Dü se', 'Dört cihar', 'Dü beş', 'DÜŞEŞ'][d1] + '!');
      if (!legal(s).length) s.stage = 'done';
    }
    function doMove(s, m) {
      var hit = applyMove(s, s.turn, m); s.left.splice(s.left.indexOf(m.d), 1);
      (s.moves = s.moves || []).push({ from: m.from, to: m.to, hit: hit });
      if (hit) log(s, '💥 ' + s.players[s.turn].name + ' bir pul kırdı!');
      afterMove(s);
    }
  }
  return { newRoom: newRoom, apply: apply, legal: legal, pips: pips, singles: singles, applyMove: applyMove, allHome: allHome, TURN_MS: TURN_MS, COLORS: COLORS, colorOf: function (k) { return k === 'siyah' ? COLORS[1] : COLORS[0]; } };
});
