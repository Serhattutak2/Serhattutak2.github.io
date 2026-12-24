/* MANGALA — motor. 2 oyuncu, 6'şar kuyu ve birer hazine. Klasik Türk kuralları. */
(function (root, factory) {
  var B = root.AhbapBase || (typeof require === 'function' ? require('../common/gamebase.js') : null);
  var api = factory(B);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MangalaEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (B) {
  'use strict';
  // 0-5 oyuncu 0 kuyuları, 6 hazinesi; 7-12 oyuncu 1 kuyuları, 13 hazinesi.
  function store(s) { return s ? 13 : 6; }
  function pits(s) { return s ? [7, 8, 9, 10, 11, 12] : [0, 1, 2, 3, 4, 5]; }
  function isMine(i, s) { return s ? i >= 7 && i <= 12 : i >= 0 && i <= 5; }
  function legal(bd, s) { return pits(s).filter(function (i) { return bd[i] > 0; }); }
  function sow(bd0, s, pit) {
    var bd = bd0.slice(), n = bd[pit], seq = [], i = pit, cap = null, extra = false;
    bd[pit] = 0;
    if (n === 1) { i = (pit + 1) % 14; bd[i]++; seq.push(i); }
    else { bd[pit] = 1; seq.push(pit); n--; while (n > 0) { i = (i + 1) % 14; if (i === store(1 - s)) continue; bd[i]++; seq.push(i); n--; } }
    var last = seq[seq.length - 1];
    if (last === store(s)) extra = true;
    else if (!isMine(last, s) && last !== store(1 - s) && bd[last] % 2 === 0) { cap = { from: [last], n: bd[last], kind: 'cift' }; bd[store(s)] += bd[last]; bd[last] = 0; }
    else if (isMine(last, s) && bd[last] === 1 && bd[12 - last] > 0) { var o = 12 - last; cap = { from: [last, o], n: bd[o] + 1, kind: 'bos' }; bd[store(s)] += bd[o] + 1; bd[o] = 0; bd[last] = 0; }
    var end = null;
    [0, 1].forEach(function (p) { if (end == null && pits(p).every(function (k) { return bd[k] === 0; })) end = p; });
    var sweep = 0;
    if (end != null) { var o2 = 1 - end; pits(o2).forEach(function (k) { sweep += bd[k]; bd[k] = 0; }); bd[store(end)] += sweep; }
    return { bd: bd, seq: seq, cap: cap, extra: extra && end == null, end: end, sweep: sweep };
  }
  var E = B.make({
    game: 'mangala', min: 2, max: 2, turnMs: 35000,
    colors: [{ key: 'kirmizi', hex: '#e2574c' }, { key: 'mavi', hex: '#4a8fe0' }],
    av: ['🪨', '💎'], bots: ['Bot Mangalacı', 'Bot Dede', 'Bot Kahveci'],
    settings: { level: 'orta' }, settingKeys: ['level'],
    start: function (st, H) {
      st.board = [4, 4, 4, 4, 4, 4, 0, 4, 4, 4, 4, 4, 4, 0]; st.phase = 'play'; st.last = null; st.moveNo = 0;
      H.turn(st, st.gameNo % 2 ? 0 : 1); H.log(st, '🪨 Mangala başladı. İlk hamle ' + st.players[st.turn].name + '\'de.');
    },
    act: function (st, me, a, H) {
      H.need(a.type === 'sow', 'Bilinmeyen hamle'); H.need(st.phase === 'play' && me === st.turn, 'Sıra sende değil');
      H.need(legal(st.board, me).indexOf(a.pit) !== -1, 'Bu kuyu boş ya da senin değil');
      doSow(st, me, a.pit, H);
    },
    timeout: function (st, H) { var L = legal(st.board, st.turn); doSow(st, st.turn, L[H.rnd(L.length)], H); },
    exports: { legal: legal, sow: sow, store: store, pits: pits }
  });
  function doSow(st, me, pit, H) {
    var r = sow(st.board, me, pit), before = st.board.slice();
    st.board = r.bd; st.moveNo++;
    st.last = { p: me, pit: pit, before: before, seq: r.seq, cap: r.cap, extra: r.extra, end: r.end, sweep: r.sweep, t: Date.now() };
    H.log(st, '🪨 ' + st.players[me].name + ' ' + (pit % 7 + 1) + '. kuyudan ' + (before[pit]) + ' taş dağıttı.' + (r.cap ? (r.cap.kind === 'cift' ? ' Çift yaptı, ' + r.cap.n + ' taş aldı!' : ' Boş kuyu: karşıdan ' + r.cap.n + ' taş aldı!') : '') + (r.extra ? ' Hazineye denk geldi, bir daha oynar.' : ''));
    if (r.end != null) {
      H.log(st, '🏁 ' + st.players[r.end].name + ' kuyularını bitirdi, rakibin ' + r.sweep + ' taşını da aldı.');
      var a = st.board[6], b = st.board[13]; st.phase = 'over'; st.winner = a === b ? -1 : a > b ? 0 : 1;
      H.log(st, st.winner === -1 ? '🤝 Berabere: ' + a + ' - ' + b : '🏆 ' + st.players[st.winner].name + ' kazandı! ' + Math.max(a, b) + ' - ' + Math.min(a, b));
      return;
    }
    H.turn(st, r.extra ? me : 1 - me);
  }
  return E;
});
