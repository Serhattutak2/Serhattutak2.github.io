/* KIZMA BİRADER — motor. 2-4 oyuncu, 4'er piyon, 40 karelik yol, 4 karelik ev. */
(function (root, factory) {
  var B = root.AhbapBase || (typeof require === 'function' ? require('../common/gamebase.js') : null);
  var api = factory(B);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.KizmaEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (B) {
  'use strict';
  // piyon konumu: -1 bahçede, 0..39 kendi başlangıcından itibaren yol, 40..43 ev.
  function seats(n) { return n === 2 ? [0, 2] : n === 3 ? [0, 1, 2] : [0, 1, 2, 3]; }
  function abs(st, p, rel) { return rel < 0 || rel > 39 ? null : (rel + st.seat[p] * 10) % 40; }
  function moves(st, p, d) {
    var out = [], P = st.pos[p];
    P.forEach(function (rel, k) {
      var to;
      if (rel === -1) { if (d !== 6) return; to = 0; }
      else { to = rel + d; if (to > 43) return; }
      if (P.some(function (r2, k2) { return k2 !== k && r2 === to; })) return; // kendi piyonunun üstüne olmaz
      if (rel >= 40 && to >= 40) { for (var x = rel + 1; x < to; x++) if (P.indexOf(x) !== -1) return; }
      if (rel < 40 && to >= 40) { for (var y = 40; y < to; y++) if (P.indexOf(y) !== -1) return; }
      var cap = null, a = abs(st, p, to);
      if (a != null) st.pos.forEach(function (Q, q) { if (q === p) return; Q.forEach(function (r3, k3) { if (abs(st, q, r3) === a) cap = { p: q, k: k3 }; }); });
      out.push({ k: k, from: rel, to: to, cap: cap });
    });
    // 6 geldiyse ve bahçede piyon varsa başlangıç karesi boşsa çıkmak zorunlu
    var exit = out.filter(function (m) { return m.from === -1; });
    if (d === 6 && exit.length) return exit.slice(0, 1);
    return out;
  }
  function allYard(st, p) { return st.pos[p].every(function (r) { return r === -1 || r >= 40; }) && st.pos[p].some(function (r) { return r === -1; }) && noGap(st, p); }
  function noGap(st, p) { var home = st.pos[p].filter(function (r) { return r >= 40; }).sort(); for (var i = 0; i < home.length; i++) if (home[i] !== 43 - i) return false; return true; }
  var E = B.make({
    game: 'kizma', min: 2, max: 4, turnMs: 30000,
    colors: [{ key: 'kirmizi', hex: '#e8443a' }, { key: 'mavi', hex: '#2f7fe0' }, { key: 'yesil', hex: '#2fb15b' }, { key: 'sari', hex: '#f2c21b' }],
    av: ['🦊', '🐻', '🐸', '🐥'], bots: ['Bot Kızgın Hüsnü', 'Bot Sabırlı Ayşe', 'Bot Şanslı Cemil'],
    start: function (st, H) {
      st.seat = seats(st.players.length); st.players.forEach(function (p, i) { p.color = ['kirmizi', 'mavi', 'yesil', 'sari'][st.seat[i]]; }); st.pos = st.players.map(function () { return [-1, -1, -1, -1]; });
      st.phase = 'play'; st.stage = 'roll'; st.dice = null; st.tries = 0; st.last = null; st.rollId = 0;
      H.turn(st, H.rnd(st.players.length)); H.log(st, '🎲 Kızma Birader başladı! İlk zar ' + st.players[st.turn].name + '\'de. Piyon çıkarmak için 6 lazım.');
    },
    act: function (st, me, a, H) {
      H.need(st.phase === 'play' && me === st.turn, 'Sıra sende değil');
      if (a.type === 'roll') { H.need(st.stage === 'roll', 'Önce piyonunu oyna'); doRoll(st, me, H); return; }
      H.need(a.type === 'move' && st.stage === 'move', 'Önce zar at');
      var M = moves(st, me, st.dice), m = M.filter(function (x) { return x.k === (a.k | 0); })[0];
      H.need(m, 'Bu piyon bu zarla oynayamaz'); doMove(st, me, m, H);
    },
    timeout: function (st, H) {
      if (st.stage === 'roll') { doRoll(st, st.turn, H); if (st.stage !== 'move') return; }
      var M = moves(st, st.turn, st.dice); if (M.length) doMove(st, st.turn, M[0], H);
    },
    exports: { moves: moves, abs: abs, seats: seats }
  });
  function doRoll(st, me, H) {
    var d = 1 + H.rnd(6); st.dice = d; st.rollId++; st.turnAt = Date.now();
    var M = moves(st, me, d);
    if (M.length) { st.stage = 'move'; return; }
    H.log(st, '🎲 ' + st.players[me].name + ' ' + d + ' attı, oynayacak piyonu yok.');
    if (allYard(st, me) && st.tries < 2) { st.tries++; st.stage = 'roll'; return; }
    st.tries = 0; st.stage = 'roll'; H.turn(st, (me + 1) % st.players.length); st.dice = null;
  }
  function doMove(st, me, m, H) {
    st.pos[me][m.k] = m.to;
    if (m.cap) { st.pos[m.cap.p][m.cap.k] = -1; }
    st.last = { p: me, k: m.k, from: m.from, to: m.to, cap: m.cap, t: Date.now() };
    H.log(st, (m.cap ? '💢 ' : m.from === -1 ? '🚀 ' : '♟ ') + st.players[me].name + (m.from === -1 ? ' yeni piyon çıkardı.' : ' ' + st.dice + ' ilerledi.') + (m.cap ? ' ' + st.players[m.cap.p].name + '\'in piyonunu eve yolladı. Kızma birader!' : '') + (m.to >= 40 && m.from < 40 ? ' Piyon eve girdi!' : ''));
    if (st.pos[me].every(function (r) { return r >= 40; })) { st.phase = 'over'; st.winner = me; H.log(st, '🏆 ' + st.players[me].name + ' bütün piyonlarını eve soktu!'); return; }
    st.tries = 0; st.stage = 'roll';
    if (st.dice === 6) { st.turnAt = Date.now(); H.log(st, '🎉 6 geldi, ' + st.players[me].name + ' bir daha atıyor.'); }
    else H.turn(st, (me + 1) % st.players.length);
  }
  return E;
});
