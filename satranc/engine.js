/* SATRANÇ — motor. Tam kurallar: rok, geçerken alma, terfi, şah-mat, pat, 50 hamle, üç tekrar, yetersiz taş. */
(function (root, factory) {
  var B = root.AhbapBase || (typeof require === 'function' ? require('../common/gamebase.js') : null);
  var api = factory(B);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.SatrancEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (B) {
  'use strict';
  var START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
  var N = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], KD = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  var BD = [[-1, -1], [-1, 1], [1, -1], [1, 1]], RD = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  function white(p) { return p >= 'A' && p <= 'Z'; }
  function colOf(p) { return p === '.' ? null : white(p) ? 'w' : 'b'; }
  function at(b, r, c) { return r < 0 || r > 7 || c < 0 || c > 7 ? null : b[r * 8 + c]; }
  function attacked(b, sq, by) {
    var r = sq >> 3, c = sq & 7, i, p;
    var pr = by === 'w' ? 1 : -1; // beyaz piyon aşağıdan yukarı saldırır: hedefin bir alt satırında
    for (i = -1; i <= 1; i += 2) { p = at(b, r + pr, c + i); if (p === (by === 'w' ? 'P' : 'p')) return true; }
    for (i = 0; i < 8; i++) { p = at(b, r + N[i][0], c + N[i][1]); if (p === (by === 'w' ? 'N' : 'n')) return true; }
    for (i = 0; i < 8; i++) { p = at(b, r + KD[i][0], c + KD[i][1]); if (p === (by === 'w' ? 'K' : 'k')) return true; }
    function ray(D, set) { for (var d = 0; d < 4; d++) { var rr = r + D[d][0], cc = c + D[d][1]; while (true) { var q = at(b, rr, cc); if (q == null) break; if (q !== '.') { if (colOf(q) === by && set.indexOf(q.toLowerCase()) !== -1) return true; break; } rr += D[d][0]; cc += D[d][1]; } } return false; }
    return ray(BD, 'bq') || ray(RD, 'rq');
  }
  function kingSq(b, s) { return b.indexOf(s === 'w' ? 'K' : 'k'); }
  function pseudo(pos) {
    var b = pos.b, s = pos.s, o = s === 'w' ? 'b' : 'w', mv = [];
    for (var i = 0; i < 64; i++) {
      var p = b[i]; if (colOf(p) !== s) continue;
      var r = i >> 3, c = i & 7, t = p.toLowerCase();
      var add = function (to) { var q = b[to]; if (colOf(q) === s) return false; mv.push({ f: i, t: to }); return q === '.'; };
      if (t === 'p') {
        var dir = s === 'w' ? -1 : 1, last = s === 'w' ? 0 : 7, start = s === 'w' ? 6 : 1;
        var one = (r + dir) * 8 + c;
        if (r + dir >= 0 && r + dir <= 7 && b[one] === '.') {
          if (r + dir === last) 'qrbn'.split('').forEach(function (x) { mv.push({ f: i, t: one, p: x }); }); else mv.push({ f: i, t: one });
          var two = (r + 2 * dir) * 8 + c; if (r === start && b[two] === '.') mv.push({ f: i, t: two });
        }
        [-1, 1].forEach(function (dc) { var cc = c + dc, rr = r + dir; if (cc < 0 || cc > 7 || rr < 0 || rr > 7) return; var to = rr * 8 + cc;
          if (colOf(b[to]) === o) { if (rr === last) 'qrbn'.split('').forEach(function (x) { mv.push({ f: i, t: to, p: x }); }); else mv.push({ f: i, t: to }); }
          else if (to === pos.ep) mv.push({ f: i, t: to, ep: 1 }); });
      } else if (t === 'n' || t === 'k') {
        (t === 'n' ? N : KD).forEach(function (d) { var rr = r + d[0], cc = c + d[1]; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) add(rr * 8 + cc); });
        if (t === 'k' && !attacked(b, i, o)) {
          var home = s === 'w' ? 60 : 4;
          if (i === home) {
            if (pos.c.indexOf(s === 'w' ? 'K' : 'k') !== -1 && b[home + 1] === '.' && b[home + 2] === '.' && b[home + 3] === (s === 'w' ? 'R' : 'r') && !attacked(b, home + 1, o) && !attacked(b, home + 2, o)) mv.push({ f: i, t: home + 2, cs: 'k' });
            if (pos.c.indexOf(s === 'w' ? 'Q' : 'q') !== -1 && b[home - 1] === '.' && b[home - 2] === '.' && b[home - 3] === '.' && b[home - 4] === (s === 'w' ? 'R' : 'r') && !attacked(b, home - 1, o) && !attacked(b, home - 2, o)) mv.push({ f: i, t: home - 2, cs: 'q' });
          }
        }
      } else {
        var D = t === 'b' ? BD : t === 'r' ? RD : BD.concat(RD);
        D.forEach(function (d) { var rr = r + d[0], cc = c + d[1]; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { if (!add(rr * 8 + cc)) break; rr += d[0]; cc += d[1]; } });
      }
    }
    return mv;
  }
  function make(pos, m) {
    var b = pos.b.split(''), p = b[m.f], s = pos.s, cap = b[m.t];
    b[m.t] = m.p ? (s === 'w' ? m.p.toUpperCase() : m.p) : p; b[m.f] = '.';
    if (m.ep) { b[m.t + (s === 'w' ? 8 : -8)] = '.'; cap = s === 'w' ? 'p' : 'P'; }
    if (m.cs) { if (m.cs === 'k') { b[m.t - 1] = b[m.t + 1]; b[m.t + 1] = '.'; } else { b[m.t + 1] = b[m.t - 2]; b[m.t - 2] = '.'; } }
    var c = pos.c;
    if (p === 'K') c = c.replace('K', '').replace('Q', ''); if (p === 'k') c = c.replace('k', '').replace('q', '');
    [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']].forEach(function (x) { if (m.f === x[0] || m.t === x[0]) c = c.replace(x[1], ''); });
    var ep = -1; if (p.toLowerCase() === 'p' && Math.abs(m.t - m.f) === 16) ep = (m.t + m.f) / 2;
    return { b: b.join(''), s: s === 'w' ? 'b' : 'w', c: c, ep: ep, h: p.toLowerCase() === 'p' || cap !== '.' ? 0 : pos.h + 1, cap: cap };
  }
  function legal(pos) { var s = pos.s, o = s === 'w' ? 'b' : 'w'; return pseudo(pos).filter(function (m) { var n = make(pos, m); return !attacked(n.b, kingSq(n.b, s), o); }); }
  function inCheck(pos) { return attacked(pos.b, kingSq(pos.b, pos.s), pos.s === 'w' ? 'b' : 'w'); }
  function insufficient(b) { var p = b.replace(/[.kK]/g, ''); return p === '' || p === 'n' || p === 'N' || p === 'b' || p === 'B'; }
  var FILES = 'abcdefgh', SYM = { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '' };
  function san(pos, m, L) {
    var p = pos.b[m.f], t = p.toLowerCase(), s;
    if (m.cs) s = m.cs === 'k' ? 'O-O' : 'O-O-O';
    else {
      var capt = pos.b[m.t] !== '.' || m.ep, sq = FILES[m.t & 7] + (8 - (m.t >> 3));
      if (t === 'p') s = (capt ? FILES[m.f & 7] + 'x' : '') + sq + (m.p ? '=' + m.p.toUpperCase() : '');
      else { var amb = L.filter(function (x) { return x.t === m.t && x.f !== m.f && pos.b[x.f] === p; }); s = { n: 'A', b: 'F', r: 'K', q: 'V', k: 'Ş' }[t] + (amb.length ? FILES[m.f & 7] : '') + (capt ? 'x' : '') + sq; }
    }
    var n = make(pos, m); if (inCheck({ b: n.b, s: n.s })) s += legal(n).length ? '+' : '#';
    return s;
  }
  var E = B.make({
    game: 'satranc', min: 2, max: 2, turnMs: 60000,
    colors: [{ key: 'beyaz', hex: '#f4ead5' }, { key: 'siyah', hex: '#3a3a44' }],
    av: ['♔', '♚'], bots: ['Bot Usta', 'Bot Kasparov Ali', 'Bot Hoca'],
    settings: { level: 'orta', sure: 60 }, settingKeys: ['level', 'sure'],
    start: function (st, H) {
      st.pos = { b: START, s: 'w', c: 'KQkq', ep: -1, h: 0 }; st.phase = 'play'; st.moves = []; st.reps = {}; st.last = null; st.capt = { w: '', b: '' };
      st.reps[st.pos.b + st.pos.s + st.pos.c + st.pos.ep] = 1;
      st.turnMs = (st.settings.sure | 0) * 1000 || 60000;
      H.turn(st, 0); H.log(st, '♟ Satranç başladı. Beyaz: ' + st.players[0].name + ', Siyah: ' + st.players[1].name + '.');
    },
    act: function (st, me, a, H) {
      if (a.type === 'resign') { H.need(st.phase === 'play', ''); st.phase = 'over'; st.winner = 1 - me; st.why = 'terk'; H.log(st, '🏳 ' + st.players[me].name + ' terk etti.'); return; }
      H.need(a.type === 'move', 'Bilinmeyen hamle'); H.need(st.phase === 'play' && me === st.turn, 'Sıra sende değil');
      var L = legal(st.pos), m = L.filter(function (x) { return x.f === a.f && x.t === a.t && (x.p || null) === (a.p || null); })[0];
      H.need(m, 'Bu hamle kurallara uygun değil'); doMove(st, me, m, L, H);
    },
    timeout: function (st, H) { var L = legal(st.pos); doMove(st, st.turn, L[H.rnd(L.length)], L, H); },
    exports: { legal: legal, make: make, inCheck: inCheck, attacked: attacked, san: san, START: START, colOf: colOf }
  });
  function doMove(st, me, m, L, H) {
    var s = san(st.pos, m, L), n = make(st.pos, m), cap = n.cap;
    if (cap && cap !== '.') st.capt[st.pos.s] += cap;
    st.pos = { b: n.b, s: n.s, c: n.c, ep: n.ep, h: n.h };
    st.moves.push(s); st.last = { f: m.f, t: m.t, s: s, cs: m.cs || null, ep: !!m.ep, cap: cap !== '.', t0: Date.now(), t: Date.now() };
    var key = n.b + n.s + n.c + n.ep; st.reps[key] = (st.reps[key] || 0) + 1;
    H.log(st, (me ? '⚫ ' : '⚪ ') + Math.ceil(st.moves.length / 2) + '. ' + s);
    var L2 = legal(st.pos), chk = inCheck(st.pos);
    function end(w, why, msg) { st.phase = 'over'; st.winner = w; st.why = why; H.log(st, msg); }
    if (!L2.length) return chk ? end(me, 'mat', '🏆 Şah mat! ' + st.players[me].name + ' kazandı!') : end(-1, 'pat', '🤝 Pat! Berabere.');
    if (insufficient(n.b)) return end(-1, 'taş', '🤝 Mat edecek taş kalmadı: berabere.');
    if (n.h >= 100) return end(-1, '50', '🤝 50 hamle kuralı: berabere.');
    if (st.reps[key] >= 3) return end(-1, 'tekrar', '🤝 Üç kez aynı pozisyon: berabere.');
    st.turn = 1 - me; st.turnAt = Date.now();
  }
  return E;
});
