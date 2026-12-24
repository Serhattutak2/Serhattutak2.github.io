/* TÜRK DAMASI — motor. 8x8, taşlar ileri ve yana gider, alma zorunlu ve en çok alan yol seçilir. */
(function (root, factory) {
  var B = root.AhbapBase || (typeof require === 'function' ? require('../common/gamebase.js') : null);
  var api = factory(B);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DamaEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (B) {
  'use strict';
  // tahta: 64 kare, 1 beyaz taş, 2 beyaz dama, -1 siyah taş, -2 siyah dama. Oyuncu 0 beyaz (yukarı gider), 1 siyah (aşağı gider).
  var DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  function own(v, s) { return s === 0 ? v > 0 : v < 0; }
  function fwd(s) { return s === 0 ? -1 : 1; }
  function inb(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function caps(bd, s, from, piece, lastDir, taken) {
    // sıralı alma yolları (taşlar alındıkça kalkar)
    var out = [], r = from >> 3, c = from & 7, king = Math.abs(piece) === 2;
    DIRS.forEach(function (d, di) {
      if (!king && d[0] === -fwd(s)) return; // taş geri alamaz
      if (lastDir != null && d[0] === -DIRS[lastDir][0] && d[1] === -DIRS[lastDir][1]) return; // 180 derece dönüş yok
      var rr = r + d[0], cc = c + d[1];
      if (king) { while (inb(rr, cc) && bd[rr * 8 + cc] === 0) { rr += d[0]; cc += d[1]; } }
      if (!inb(rr, cc)) return;
      var mid = rr * 8 + cc; if (!(bd[mid] !== 0 && !own(bd[mid], s))) return;
      var lr = rr + d[0], lc = cc + d[1];
      while (inb(lr, lc) && bd[lr * 8 + lc] === 0) {
        var to = lr * 8 + lc, nb = bd.slice(); nb[to] = piece; nb[from] = 0; nb[mid] = 0;
        var more = caps(nb, s, to, piece, di, taken.concat([mid]));
        if (more.length) more.forEach(function (m) { out.push({ path: [from].concat(m.path), cap: m.cap }); });
        else out.push({ path: [from, to], cap: taken.concat([mid]) });
        if (!king) break;
        lr += d[0]; lc += d[1];
      }
    });
    return out;
  }
  function legal(st, s) {
    if (s == null) s = st.turn;
    var bd = st.board, all = [], best = 0;
    for (var i = 0; i < 64; i++) if (own(bd[i], s)) caps(bd, s, i, bd[i], null, []).forEach(function (m) { all.push(m); if (m.cap.length > best) best = m.cap.length; });
    if (best) return all.filter(function (m) { return m.cap.length === best; });
    var mv = [];
    for (var j = 0; j < 64; j++) if (own(bd[j], s)) {
      var r = j >> 3, c = j & 7, king = Math.abs(bd[j]) === 2;
      DIRS.forEach(function (d) {
        if (!king && d[0] === -fwd(s)) return;
        var rr = r + d[0], cc = c + d[1];
        while (inb(rr, cc) && bd[rr * 8 + cc] === 0) { mv.push({ path: [j, rr * 8 + cc], cap: [] }); if (!king) break; rr += d[0]; cc += d[1]; }
      });
    }
    return mv;
  }
  function applyMove(bd, s, m) {
    var nb = bd.slice(), from = m.path[0], to = m.path[m.path.length - 1], p = nb[from];
    nb[from] = 0; m.cap.forEach(function (x) { nb[x] = 0; });
    if (Math.abs(p) === 1 && (to >> 3) === (s === 0 ? 0 : 7)) p = s === 0 ? 2 : -2;
    nb[to] = p; return nb;
  }
  function count(bd, s) { var n = 0; for (var i = 0; i < 64; i++) if (own(bd[i], s)) n++; return n; }
  var COLS = 'abcdefgh';
  function sq(i) { return COLS[i & 7] + (8 - (i >> 3)); }
  var E = B.make({
    game: 'dama', min: 2, max: 2, turnMs: 45000,
    colors: [{ key: 'beyaz', hex: '#f4ead5' }, { key: 'siyah', hex: '#3a3a44' }],
    av: ['⚪', '⚫'], bots: ['Bot Dama Ustası', 'Bot Kahveci', 'Bot Emekli Nuri'],
    settings: { level: 'orta' }, settingKeys: ['level'],
    start: function (st, H) {
      var bd = []; for (var i = 0; i < 64; i++) { var r = i >> 3; bd.push(r === 5 || r === 6 ? 1 : r === 1 || r === 2 ? -1 : 0); }
      st.board = bd; st.phase = 'play'; st.quiet = 0; st.last = null; st.moveNo = 0;
      H.turn(st, 0); H.log(st, '♟ Oyun başladı. Beyaz (' + st.players[0].name + ') başlar.');
    },
    act: function (st, me, a, H) {
      H.need(a.type === 'move', 'Bilinmeyen hamle'); H.need(st.phase === 'play' && me === st.turn, 'Sıra sende değil');
      var L = legal(st, me), p = JSON.stringify(a.path), m = L.filter(function (x) { return JSON.stringify(x.path) === p; })[0];
      H.need(m, L.some(function (x) { return x.cap.length; }) ? 'Taş almak zorunlu (en çok alan yol)' : 'Bu hamle olmaz');
      doMove(st, me, m, H);
    },
    timeout: function (st, H) { var L = legal(st, st.turn); if (L.length) doMove(st, st.turn, L[H.rnd(L.length)], H); },
    exports: { legal: legal, applyMove: applyMove, count: count, own: own, sq: sq }
  });
  function doMove(st, me, m, H) {
    var wasMan = Math.abs(st.board[m.path[0]]) === 1, to = m.path[m.path.length - 1];
    var before = st.board[m.path[0]];
    st.board = applyMove(st.board, me, m);
    var crowned = Math.abs(before) === 1 && Math.abs(st.board[to]) === 2;
    st.last = { p: me, path: m.path, cap: m.cap, crowned: crowned, t: Date.now() }; st.moveNo++;
    st.quiet = m.cap.length || wasMan ? 0 : st.quiet + 1;
    H.log(st, (me ? '⚫ ' : '⚪ ') + st.players[me].name + ': ' + m.path.map(sq).join(m.cap.length ? '×' : '-') + (m.cap.length ? ' (' + m.cap.length + ' taş aldı)' : '') + (crowned ? ' 👑 dama oldu!' : ''));
    var o = 1 - me;
    if (!count(st.board, o) || !legal(st, o).length) { st.phase = 'over'; st.winner = me; H.log(st, '🏆 ' + st.players[me].name + ' kazandı!'); return; }
    if (st.moveNo >= 300) { var a = count(st.board, 0), b = count(st.board, 1); st.phase = 'over'; st.winner = a === b ? -1 : a > b ? 0 : 1; H.log(st, '⏱ Hamle sınırı doldu. ' + (a === b ? 'Berabere.' : 'Taşı çok olan kazandı.')); return; }
    if (st.quiet >= 60) { st.phase = 'over'; st.winner = -1; H.log(st, '🤝 60 hamledir taş alınmadı: berabere.'); return; }
    H.turn(st, o);
  }
  return E;
});
