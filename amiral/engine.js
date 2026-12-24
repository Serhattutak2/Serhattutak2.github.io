/* AMİRAL BATTI — motor. 10x10 deniz, 5 gemi. İsabet eden tekrar atar. */
(function (root, factory) {
  var B = root.AhbapBase || (typeof require === 'function' ? require('../common/gamebase.js') : null);
  var api = factory(B);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AmiralEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (B) {
  'use strict';
  var N = 10, FLEET = [{ n: 'Amiral Gemisi', l: 5 }, { n: 'Kruvazör', l: 4 }, { n: 'Muhrip', l: 3 }, { n: 'Denizaltı', l: 3 }, { n: 'Hücumbot', l: 2 }], PLACE_MS = 75000;
  function cells(s) { var a = []; for (var k = 0; k < s.l; k++) a.push((s.r + (s.d ? k : 0)) * N + s.c + (s.d ? 0 : k)); return a; }
  function validFleet(f) {
    if (!Array.isArray(f) || f.length !== FLEET.length) return false;
    var used = {};
    for (var i = 0; i < f.length; i++) {
      var s = f[i]; if (!s || s.l !== FLEET[i].l || !(s.d === 0 || s.d === 1)) return false;
      if (s.r < 0 || s.c < 0 || (s.d ? s.r + s.l : s.c + s.l) > N || (s.d ? s.c : s.r) >= N) return false;
      var cs = cells(s);
      for (var k = 0; k < cs.length; k++) {
        if (used[cs[k]]) return false;
        var r = Math.floor(cs[k] / N), c = cs[k] % N;
        for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) { var x = (r + dr) * N + c + dc; if (r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N && used[x] && used[x] !== i + 1) return false; }
      }
      cs.forEach(function (x) { used[x] = i + 1; });
    }
    return true;
  }
  function randomFleet(rnd) {
    for (var tries = 0; tries < 500; tries++) {
      var f = [], ok = true;
      for (var i = 0; i < FLEET.length && ok; i++) {
        var placed = false;
        for (var t = 0; t < 200 && !placed; t++) {
          var d = rnd(2), l = FLEET[i].l, sh = { l: l, d: d, r: rnd(d ? N - l + 1 : N), c: rnd(d ? N : N - l + 1) };
          if (partialOk(f.concat([sh]))) { f.push(sh); placed = true; }
        }
        if (!placed) ok = false;
      }
      if (ok && validFleet(f)) return f;
    }
    return null;
  }
  function partialOk(f) { var used = {}; for (var i = 0; i < f.length; i++) { var cs = cells(f[i]); for (var k = 0; k < cs.length; k++) { var r = Math.floor(cs[k] / N), c = cs[k] % N; for (var dr = -1; dr <= 1; dr++) for (var dc = -1; dc <= 1; dc++) if (used[(r + dr) * N + c + dc] && r + dr >= 0 && r + dr < N && c + dc >= 0 && c + dc < N) return false; } cs.forEach(function (x) { used[x] = 1; }); } return true; }
  var E = B.make({
    game: 'amiral', min: 2, max: 2, turnMs: 30000,
    colors: [{ key: 'lacivert', hex: '#4a8fe0' }, { key: 'kirmizi', hex: '#e2574c' }],
    av: ['⚓', '🚢'], bots: ['Bot Amiral', 'Bot Kaptan', 'Bot Lostromo'],
    settings: {}, settingKeys: [],
    start: function (st, H) {
      st.phase = 'place'; st.ready = [false, false]; st.shots = [[], []]; st.sunk = [[], []]; st.deadline = Date.now() + PLACE_MS; st.turnAt = Date.now(); st.turn = 0; st.last = null;
      st.players.forEach(function (p, i) { var f = randomFleet(H.rnd); H.setHid(st, i, f); if (p.bot) st.ready[i] = true; });
      H.log(st, '⚓ Gemilerini yerleştir! Hazır olunca savaş başlar.');
    },
    phaseTimeout: function (st, H) {
      if (st.phase !== 'place') return false;
      H.need(Date.now() >= st.deadline - 1000, 'Süre dolmadı');
      st.ready = [true, true]; begin(st, H); return true;
    },
    act: function (st, me, a, H) {
      if (a.type === 'place') {
        H.need(st.phase === 'place', 'Yerleştirme bitti'); H.need(!st.ready[me], 'Zaten hazırsın');
        if (a.fleet) { H.need(validFleet(a.fleet), 'Gemiler üst üste ya da bitişik olamaz'); H.setHid(st, me, a.fleet); }
        st.ready[me] = true; H.log(st, '✅ ' + st.players[me].name + ' hazır.');
        if (st.ready[0] && st.ready[1]) begin(st, H);
        return;
      }
      H.need(a.type === 'shoot', 'Bilinmeyen hamle'); H.need(st.phase === 'play' && me === st.turn, 'Sıra sende değil');
      var x = a.x | 0; H.need(x >= 0 && x < N * N, 'Geçersiz kare'); H.need(!st.shots[me].some(function (s) { return s.x === x; }), 'Buraya zaten ateş ettin');
      shoot(st, me, x, H);
    },
    timeout: function (st, H) { var free = []; for (var x = 0; x < N * N; x++) if (!st.shots[st.turn].some(function (s) { return s.x === x; })) free.push(x); shoot(st, st.turn, free[H.rnd(free.length)], H); },
    exports: { N: N, FLEET: FLEET, cells: cells, validFleet: validFleet, randomFleet: function () { return randomFleet(function (n) { return Math.floor(Math.random() * n); }); } }
  });
  function begin(st, H) { st.phase = 'play'; st.deadline = null; H.turn(st, (st.gameNo || 1) % 2 ? 0 : 1); H.log(st, '💣 Savaş başladı! İlk atış ' + st.players[st.turn].name + '\'de.'); }
  function shoot(st, me, x, H) {
    var o = 1 - me, fleet = H.getHid(st, o) || [], hitShip = -1;
    fleet.forEach(function (s, i) { if (cells(s).indexOf(x) !== -1) hitShip = i; });
    var res = hitShip === -1 ? 'miss' : 'hit', shot = { x: x, r: res };
    st.shots[me].push(shot);
    if (hitShip !== -1) {
      var cs = cells(fleet[hitShip]), all = cs.every(function (c) { return st.shots[me].some(function (s) { return s.x === c; }); });
      if (all) { shot.r = 'sunk'; st.sunk[me].push({ i: hitShip, s: fleet[hitShip] }); }
    }
    var col = 'ABCDEFGHIJ'[x % N] + (Math.floor(x / N) + 1);
    st.last = { p: me, x: x, r: shot.r, ship: shot.r === 'sunk' ? FLEET[hitShip].n : null, t: Date.now() };
    H.log(st, (res === 'miss' ? '💦 ' : shot.r === 'sunk' ? '🔥 ' : '💥 ') + st.players[me].name + ' ' + col + (res === 'miss' ? ': ıska.' : shot.r === 'sunk' ? ': ' + FLEET[hitShip].n + ' BATTI!' : ': isabet!'));
    if (st.sunk[me].length === FLEET.length) { st.phase = 'over'; st.winner = me; H.log(st, '🏆 ' + st.players[me].name + ' bütün filoyu batırdı!'); return; }
    H.turn(st, res === 'miss' ? o : me);
  }
  return E;
});
