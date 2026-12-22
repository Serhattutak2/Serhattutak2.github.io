/* KİM CASUS? — motor */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CasusEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var COLORS = [{ key: 'kirmizi', hex: '#e8484f' }, { key: 'mavi', hex: '#3d86e0' }, { key: 'yesil', hex: '#2fa35f' }, { key: 'sari', hex: '#d99a00' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' }, { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#1fa3a3' }, { key: 'kahve', hex: '#a9744f' }, { key: 'gri', hex: '#6b7480' }, { key: 'lacivert', hex: '#4452b8' }, { key: 'zeytin', hex: '#7d8a2c' }];
  var AV = ['🕵️', '🧔', '👩', '👨‍🦰', '👱', '👩‍🦱', '🧑‍🦳', '👲', '🧕', '🤠', '👩‍🦰', '🧑'];
  var VOTE_MS = 30000, FINAL_MS = 45000;
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 60) st.log.splice(0, st.log.length - 60); }
  function places() { return (typeof window !== 'undefined' ? window : globalThis).CASUS_PLACES || []; }
  function b64(s) { return typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); }
  function xor(k, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ k.charCodeAt(i % k.length)); return o; }
  function secret(st, i) { if (!st.sec || st.sec[i] == null) return null; try { return JSON.parse(xor(st.k + ':' + st.players[i].id, ub64(st.sec[i]))); } catch (e) { return null; } }
  function truth(st) { try { return JSON.parse(xor(st.k, ub64(st.tr))); } catch (e) { return null; } }
  function active(st) { var a = []; st.players.forEach(function (p, i) { if (!p.gone) a.push(i); }); return a; }

  function newRoom(hostId, hostName) { return { game: 'casus', phase: 'lobby', hostId: hostId, players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AV[0], score: 0 }], settings: { rounds: 5, min: 7 }, log: [], kicked: [] }; }
  function startRound(st) {
    st.round = (st.round || 0) + 1;
    st.k = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var P = places(), pool = []; for (var i = 0; i < P.length; i++) if ((st.usedP || []).indexOf(i) === -1) pool.push(i);
    if (!pool.length) { st.usedP = []; for (i = 0; i < P.length; i++) pool.push(i); }
    var pi = pool[rnd(pool.length)]; st.usedP = (st.usedP || []).concat([pi]);
    var act = active(st), spy = act[rnd(act.length)], roles = P[pi][2].slice().sort(function () { return Math.random() - .5; });
    st.sec = {};
    act.forEach(function (i, k) { var s = i === spy ? { spy: true } : { spy: false, p: pi, r: roles[k % roles.length] }; st.sec[i] = b64(xor(st.k + ':' + st.players[i].id, JSON.stringify(s))); });
    st.tr = b64(xor(st.k, JSON.stringify({ spy: spy, p: pi })));
    st.phase = 'play'; st.deadline = Date.now() + st.settings.min * 60000; st.first = act[rnd(act.length)];
    st.accUsed = {}; st.vote = null; st.fv = {}; st.res = null; st.seen = {};
    log(st, '🕵️ ' + st.round + '. tur başladı. İlk soruyu ' + st.players[st.first].name + ' soruyor.');
  }
  function finish(st, spyWins, how, accuser) {
    var t = truth(st), spy = t.spy;
    st.res = { spy: spy, p: t.p, spyWins: spyWins, how: how, acc: accuser };
    var pts = {};
    if (spyWins) { pts[spy] = how === 'guess' ? 4 : 2; }
    else active(st).forEach(function (i) { if (i !== spy) pts[i] = (i === accuser ? 2 : 1); });
    Object.keys(pts).forEach(function (i) { st.players[i].score += pts[i]; });
    st.res.pts = pts;
    log(st, (spyWins ? '🕵️ Casus kazandı! ' : '🎉 Casus yakalandı! ') + 'Casus: ' + st.players[spy].name + ' · Mekan: ' + places()[t.p][0]);
    st.phase = st.round >= st.settings.rounds ? 'over' : 'reveal'; st.deadline = null; st.vote = null;
    if (st.phase === 'over') { var best = -1; active(st).forEach(function (i) { best = Math.max(best, st.players[i].score); }); st.winners = active(st).filter(function (i) { return st.players[i].score === best; }); log(st, '🏆 Kazanan: ' + st.winners.map(function (i) { return st.players[i].name; }).join(', ')); }
  }
  function resolveVote(st) {
    var v = st.vote, voters = active(st).filter(function (i) { return i !== v.t; });
    var yes = voters.filter(function (i) { return v.y[i] === true; }).length;
    if (yes === voters.length) { var t = truth(st); finish(st, t.spy !== v.t, 'vote', v.by); return; }
    log(st, '🙅 ' + st.players[v.t].name + ' için oylama düştü, oyun sürüyor.');
    st.deadline = Date.now() + v.left; st.vote = null; st.phase = 'play';
  }
  function resolveFinal(st) {
    var cnt = {}; Object.keys(st.fv).forEach(function (i) { var t = st.fv[i]; cnt[t] = (cnt[t] || 0) + 1; });
    var best = -1, who = []; Object.keys(cnt).forEach(function (t) { if (cnt[t] > best) { best = cnt[t]; who = [+t]; } else if (cnt[t] === best) who.push(+t); });
    var t = truth(st);
    if (who.length === 1 && who[0] === t.spy) finish(st, false, 'final', -1); else finish(st, true, 'final');
  }
  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) { st.players[me].gone = false; return st; }
        need(st.phase === 'lobby' || st.phase === 'reveal', 'Tur sürüyor, tur bitince katılabilirsin');
        need(st.players.length < 12, 'Oda dolu (en fazla 12)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        var k = st.players.length; st.players.push({ id: actorId, name: nm, color: COLORS[k % COLORS.length].key, av: (typeof a.av === 'string' && a.av.length <= 8 ? a.av : AV[k % AV.length]), score: 0 }); return st;
      }
      case 'leaveLobby': { need(st.phase === 'lobby' && me !== -1, ''); st.players.splice(me, 1); if (host && st.players.length) st.hostId = st.players[0].id; return st; }
      case 'removePlayer': { need(host && st.phase === 'lobby', ''); var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, ''); st.kicked.push(st.players[t].id); st.players.splice(t, 1); return st; }
      case 'settings': { need(host && st.phase === 'lobby', ''); if (a.rounds != null) st.settings.rounds = [3, 5, 8].indexOf(a.rounds | 0) !== -1 ? a.rounds | 0 : 5; if (a.min != null) st.settings.min = [5, 7, 9].indexOf(a.min | 0) !== -1 ? a.min | 0 : 7; return st; }
      case 'start': { need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır'); need(active(st).length >= 3, 'En az 3 kişi gerekli'); st.players.forEach(function (p) { p.score = 0; }); st.round = 0; st.usedP = []; st.log = []; startRound(st); return st; }
      case 'next': { need(st.phase === 'reveal', ''); need(host, 'Sonraki turu kurucu başlatır'); startRound(st); return st; }
      case 'seen': { need(me !== -1 && st.phase === 'play', ''); st.seen[me] = true; return st; }
      case 'accuse': {
        need(st.phase === 'play' && me !== -1, 'Şu an suçlama yapılamaz');
        need(!st.accUsed[me], 'Bu turdaki suçlama hakkını kullandın');
        var tg = a.t | 0; need(tg !== me && st.players[tg] && !st.players[tg].gone, '');
        st.accUsed[me] = true; st.vote = { by: me, t: tg, y: {}, left: Math.max(5000, st.deadline - Date.now()), until: Date.now() + VOTE_MS };
        st.vote.y[me] = true; st.phase = 'vote'; st.deadline = null;
        log(st, '☝️ ' + st.players[me].name + ', ' + st.players[tg].name + '\'i casuslukla suçladı! Oylama başladı.');
        if (active(st).filter(function (j) { return j !== tg; }).every(function (j) { return st.vote.y[j] != null; })) resolveVote(st);
        return st;
      }
      case 'vote': {
        need(st.phase === 'vote' && me !== -1 && me !== st.vote.t, 'Oylama yok');
        st.vote.y[me] = !!a.yes;
        var voters = active(st).filter(function (j) { return j !== st.vote.t; });
        if (!a.yes || voters.every(function (j) { return st.vote.y[j] != null; })) resolveVote(st);
        return st;
      }
      case 'guess': {
        need(st.phase === 'play' && me !== -1, ''); var s = secret(st, me); need(s && s.spy, 'Sadece casus tahmin edebilir');
        var t2 = truth(st), ok = (a.p | 0) === t2.p;
        log(st, '🎯 Casus ' + st.players[me].name + ' mekanı tahmin etti: ' + places()[a.p | 0][0] + (ok ? ' — DOĞRU!' : ' — yanlış!'));
        finish(st, ok, 'guess'); if (!ok) st.res.how = 'wrong'; return st;
      }
      case 'final': {
        need(st.phase === 'final' && me !== -1, ''); var ft = a.t | 0; need(ft !== me && st.players[ft], 'Kendine oy veremezsin');
        st.fv[me] = ft;
        if (active(st).every(function (j) { return st.fv[j] != null; })) resolveFinal(st);
        return st;
      }
      case 'timeout': {
        if (st.phase === 'vote') { need(Date.now() >= st.vote.until - 800, ''); resolveVote(st); return st; }
        need(st.deadline && Date.now() >= st.deadline - 800, 'Süre dolmadı');
        if (st.phase === 'play') { st.phase = 'final'; st.deadline = Date.now() + FINAL_MS; st.fv = {}; log(st, '⏰ Süre bitti! Herkes casus sandığı kişiye oy veriyor.'); }
        else if (st.phase === 'final') resolveFinal(st);
        return st;
      }
      case 'again': { need(host && st.phase === 'over', ''); st.phase = 'lobby'; st.sec = null; st.tr = null; return st; }
      case 'quit': case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var w = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && w !== me, ''); st.kicked.push(st.players[w].id); }
        need(w !== -1 && st.players[w], ''); st.players[w].gone = true;
        log(st, '🚪 ' + st.players[w].name + ' ayrıldı.');
        if (st.phase === 'play' || st.phase === 'vote' || st.phase === 'final') { var tt = truth(st); if (tt && tt.spy === w) { finish(st, false, 'left'); } else if (active(st).length < 3) finish(st, true, 'left'); }
        if (host) { var nx = st.players.filter(function (p) { return !p.gone; })[0]; if (nx) st.hostId = nx.id; }
        return st;
      }
    }
    throw new Error('Bilinmeyen hamle');
  }
  return { newRoom: newRoom, apply: apply, secret: secret, truth: truth, active: active, places: places, VOTE_MS: VOTE_MS, COLORS: COLORS, colorOf: function (k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; } };
});
