/* FETİH bilgisayar oyuncusu: verilen durumda tek bir hamle döndürür */
(function (root) {
  'use strict';
  var M = root.FETIH_MAP, E = root.FetihEngine;
  var ZOR = { need: 1.8, agg: 1.3, leader: true, trade: true, defend: true, pmin: 0.55, evmin: 0.4, lossK: 1, ev: false, cardStop: 13, fort: false };
  var CONT_PREF = { au: 3, sa: 2.6, na: 1.6, af: 1.5, eu: 1.0, as: 0.6 };

  function contShare(st, me, c) {
    var ts = M.continents[c].territories, n = 0;
    ts.forEach(function (t) { if (st.owner[t] === me) n++; });
    return n / ts.length;
  }
  function enemyNbrs(st, me, t) { return M.territories[t].adj.filter(function (a) { return st.owner[a] != null && st.owner[a] !== me; }); }
  function mine(st, me) { return M.order.filter(function (t) { return st.owner[t] === me; }); }
  function threat(st, me, t) {
    var s = 0; enemyNbrs(st, me, t).forEach(function (a) { s += st.armies[a]; }); return s;
  }
  function bestSet(cards) {
    for (var i = 0; i < cards.length; i++) for (var j = i + 1; j < cards.length; j++) for (var k = j + 1; k < cards.length; k++)
      if (E.isValidSet([cards[i], cards[j], cards[k]])) return [cards[i], cards[j], cards[k]];
    return null;
  }
  function weakPlayer(st, me, owner) {
    var n = 0; for (var t in st.owner) if (st.owner[t] === owner) n++;
    return n;
  }

  // Saldırı adayları: (kaynak, hedef, puan)
  function leaderIdx(st, me) {
    var best = -1, bv = -1;
    st.players.forEach(function (p, i) { if (i === me || !p.alive || p.neutral) return; var v = E.calcReinforcements(st, i); if (v > bv) { bv = v; best = i; } });
    return best;
  }
  function attackOptions(st, me, aggressive, lv) {
    lv = lv || 'orta';
    var out = [], leader = lv === 'zor' ? leaderIdx(st, me) : -1;
    mine(st, me).forEach(function (f) {
      var A = st.armies[f]; if (A < 2) return;
      enemyNbrs(st, me, f).forEach(function (t) {
        var D = st.armies[t], c = M.territories[t].cont;
        var ratio = (A - 1) / D;
        var need = lv === 'kolay' ? (aggressive ? 1.6 : 2.0) : lv === 'zor' ? (aggressive ? ZOR.agg : ZOR.need) : (aggressive ? 1.0 : 1.35);
        if (ratio < need || A - 1 < 2 && D > 1) return;
        var score = ratio * 2 + contShare(st, me, c) * 3 * CONT_PREF[c];
        // kıtayı tamamlatıyorsa büyük ödül
        var left = M.continents[c].territories.filter(function (x) { return st.owner[x] !== me; }).length;
        if (left === 1) score += 6 + M.continents[c].bonus;
        // rakibin kıtasını bozmak
        var o = st.owner[t];
        if (E.ownsContinent(st, o, c)) score += 3;
        // zayıf oyuncuyu bitirmek (kartları için)
        if (!st.players[o].neutral && weakPlayer(st, me, o) <= 2) score += 5;
        if (lv === 'zor' && ZOR.leader) {
          if (o === leader) score += 2.5;
          var wn = weakPlayer(st, me, o);
          if (!st.players[o].neutral && wn <= 4 && st.players[o].cards.length >= 2) score += 6 - wn;
        }
        if (lv === 'zor' && st.settings && st.settings.mode === 'mission' && st.players[me].mission) {
          var ms = st.players[me].mission;
          if (ms.conts && ms.conts.indexOf(c) !== -1) score += 4 + contShare(st, me, c) * 6;
          if (ms.extra && ms.conts.indexOf(c) === -1) score += contShare(st, me, c) * 4;
          if (ms.kill && st.players[o].color === ms.kill) score += 9;
          if (ms.terr) score += 3;
        }
        if (lv === 'kolay') score = Math.random() * 3 + ratio;
        if (st.players[o].neutral) score -= 0.5;
        out.push({ from: f, to: t, score: score });
      });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }

  // Kazanma olasılığı tablosu: a saldırabilir ordu, d savunan ordu (sonuna kadar saldırı)
  var WP = (function () {
    var N = 80, P = [];
    for (var a = 0; a <= N; a++) { P.push([]); for (var d = 0; d <= N; d++) P[a].push(0); }
    function g(a, d) { if (d <= 0) return 1; if (a <= 0) return 0; return P[a][d]; }
    for (var a2 = 1; a2 <= N; a2++) for (var d2 = 1; d2 <= N; d2++) {
      var v;
      if (a2 >= 3 && d2 >= 2) v = 0.3717 * g(a2, d2 - 2) + 0.3358 * g(a2 - 1, d2 - 1) + 0.2926 * g(a2 - 2, d2);
      else if (a2 >= 3) v = 0.6597 * g(a2, d2 - 1) + 0.3403 * g(a2 - 1, d2);
      else if (a2 === 2 && d2 >= 2) v = 0.2276 * g(a2, d2 - 2) + 0.3241 * g(a2 - 1, d2 - 1) + 0.4483 * g(a2 - 2, d2);
      else if (a2 === 2) v = 0.5787 * g(a2, d2 - 1) + 0.4213 * g(a2 - 1, d2);
      else if (d2 >= 2) v = 0.2546 * g(a2, d2 - 1) + 0.7454 * g(a2 - 1, d2);
      else v = 0.4167 * g(a2, d2 - 1) + 0.5833 * g(a2 - 1, d2);
      P[a2][d2] = v;
    }
    return function (a, d) { a = Math.max(0, Math.min(N, a)); d = Math.max(0, Math.min(N, d)); if (d === 0) return 1; if (a === 0) return 0; return P[a][d]; };
  })();

  // Zor bot: her saldırıyı beklenen değerle tartar
  function zorOptions(st, me, extra) {
    var out = [], leader = leaderIdx(st, me);
    mine(st, me).forEach(function (f) {
      var A = st.armies[f] + (extra && extra.t === f ? extra.n : 0); if (A < 2) return;
      enemyNbrs(st, me, f).forEach(function (t) {
        var D = st.armies[t], o = st.owner[t], c = M.territories[t].cont;
        var p = WP(A - 1, D);
        var gain = 1.2;
        if (!st.conquered) gain += 4;                     // tur sonu kart
        var left = M.continents[c].territories.filter(function (x) { return st.owner[x] !== me; }).length;
        if (left === 1) gain += M.continents[c].bonus * 2.5 + 2;
        else gain += contShare(st, me, c) * M.continents[c].bonus * 0.8;
        if (E.ownsContinent(st, o, c)) gain += M.continents[c].bonus * 1.5;
        var on = weakPlayer(st, me, o);
        if (!st.players[o].neutral && on === 1) gain += 6 + st.players[o].cards.length * 2.5;
        if (o === leader) gain += 1;
        if (st.players[o].neutral) gain -= 0.8;
        var loss = ((1 - p) * (A - 1) * 0.35 + D * 0.15) * ZOR.lossK;
        var ev = p * gain - loss;
        if (p >= ZOR.pmin && ev > ZOR.evmin) out.push({ from: f, to: t, score: ev, p: p });
      });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }
  function zorPlace(st, me) {
    var d = defendTarget(st, me); if (d) return d;
    var r = st.reinforcements, best = null, bs = -1e9;
    mine(st, me).forEach(function (t) {
      if (!enemyNbrs(st, me, t).length) return;
      var o = zorOptions(st, me, { t: t, n: r });
      var sc = o.length ? o[0].score : -5 + threat(st, me, t) / Math.max(1, st.armies[t]);
      if (sc > bs) { bs = sc; best = t; }
    });
    return best;
  }

  function rndOf(a) { return a[Math.floor(Math.random() * a.length)]; }
  function decide(st, me) {
    var lv = st.players[me].level || 'orta';
    if (lv === 'kolay') { var e = decideEasy(st, me); if (e) return e; }
    return decideNormal(st, me, lv);
  }
  // Kolay bot: dağınık oynar, az saldırır, kart biriktirir
  function decideEasy(st, me) {
    var p = st.players[me];
    if (st.phase === 'claim') return { type: 'claim', t: rndOf(M.order.filter(function (t) { return st.owner[t] == null; })) };
    if (st.phase === 'place') return { type: 'place', t: rndOf(mine(st, me)) };
    if (st.phase !== 'play') return null;
    if (st.stage === 'reinforce') {
      if (p.cards.length >= 5) { var s1 = bestSet(p.cards); if (s1) return { type: 'trade', cards: s1 }; }
      if (st.reinforcements > 0) {
        var bord = mine(st, me).filter(function (t) { return enemyNbrs(st, me, t).length; });
        return { type: 'place', t: rndOf(bord.length ? bord : mine(st, me)), n: Math.max(1, Math.ceil(st.reinforcements / 2)) };
      }
      return { type: 'toAttack' };
    }
    if (st.stage === 'attack') {
      if (st.conquered && Math.random() < 0.4) return { type: 'endTurn' };
      var opts = attackOptions(st, me, !st.conquered, 'kolay').slice(0, 5);
      if (opts.length) { var o = rndOf(opts); return { type: 'attack', from: o.from, to: o.to, dice: 3, blitz: true, stopAt: Math.max(3, st.armies[o.to]) }; }
      return { type: 'endTurn' };
    }
    if (st.stage === 'occupy') return { type: 'occupy', n: st.pending.min };
    return { type: 'endTurn' };
  }
  function decideNormal(st, me, lv) {
    var p = st.players[me];

    if (st.phase === 'claim') {
      var free = M.order.filter(function (t) { return st.owner[t] == null; });
      var best = null, bs = -1e9;
      free.forEach(function (t) {
        var c = M.territories[t].cont, sc = CONT_PREF[c] + contShare(st, me, c) * 4;
        M.territories[t].adj.forEach(function (a) { if (st.owner[a] === me) sc += 1; else if (st.owner[a] != null) sc -= 0.3; });
        // başkasının neredeyse tamamladığı kıtayı engelle
        var others = M.continents[c].territories.filter(function (x) { return st.owner[x] != null && st.owner[x] !== me; });
        if (others.length >= M.continents[c].territories.length - 2) sc += 1.5;
        sc += Math.random() * 0.5;
        if (sc > bs) { bs = sc; best = t; }
      });
      return { type: 'claim', t: best };
    }

    if (st.phase === 'place') {
      return { type: 'place', t: placeTarget(st, me) };
    }

    if (st.phase !== 'play') return null;

    if (st.stage === 'reinforce') {
      var set = bestSet(p.cards);
      if (set && ((lv === 'zor' && ZOR.trade) || p.cards.length >= 5 || st.tradeCount >= 2 || p.cards.length >= 4)) return { type: 'trade', cards: set };
      if (st.reinforcements > 0) return { type: 'place', t: (lv === 'zor' && (ZOR.ev ? zorPlace(st, me) : defendTarget(st, me))) || placeTarget(st, me), n: st.reinforcements };
      return { type: 'toAttack' };
    }

    if (st.stage === 'attack') {
      var opts = lv === 'zor' && ZOR.ev ? zorOptions(st, me) : attackOptions(st, me, !st.conquered, lv);
      if (lv === 'zor' && ZOR.cardStop && st.conquered && opts.length && opts[0].score < ZOR.cardStop) opts = [];
      if (opts.length) {
        var o = opts[0];
        return { type: 'attack', from: o.from, to: o.to, dice: 3, blitz: true, stopAt: Math.max(2, Math.ceil(st.armies[o.to] / 2)) };
      }
      return fortifyMove(st, me) || { type: 'endTurn' };
    }

    if (st.stage === 'occupy') {
      var pd = st.pending;
      var fromT = enemyNbrs(st, me, pd.from).length > 0, toT = enemyNbrs(st, me, pd.to).length > 0;
      var n = !fromT ? pd.max : !toT ? pd.min : Math.max(pd.min, Math.ceil(pd.max * 0.65));
      return { type: 'occupy', n: n };
    }

    if (st.stage === 'fortify') return fortifyMove(st, me) || { type: 'endTurn' };
    return { type: 'endTurn' };
  }

  // Zor bot: elindeki kıtanın tehlikedeki sınırını önce savunur
  function defendTarget(st, me) {
    var best = null, worst = 0;
    Object.keys(M.continents).forEach(function (c) {
      if (!E.ownsContinent(st, me, c)) return;
      M.continents[c].territories.forEach(function (t) {
        var th = threat(st, me, t); if (!th) return;
        var gap = th - st.armies[t] * 1.2;
        if (gap > worst) { worst = gap; best = t; }
      });
    });
    return worst > 2 ? best : null;
  }
  // Takviyeyi en iyi saldırı/savunma noktasına koy
  function placeTarget(st, me) {
    var list = mine(st, me), best = list[0], bs = -1e9;
    list.forEach(function (t) {
      var en = enemyNbrs(st, me, t); if (!en.length) return;
      var c = M.territories[t].cont;
      var sc = contShare(st, me, c) * 3 * CONT_PREF[c];
      en.forEach(function (a) {
        var ca = M.territories[a].cont;
        sc += (contShare(st, me, ca) * 2 + 1) / Math.max(1, st.armies[a]);
      });
      sc += threat(st, me, t) / Math.max(1, st.armies[t]) * 0.6;
      sc -= st.armies[t] * 0.02;
      if (sc > bs) { bs = sc; best = t; }
    });
    return best;
  }

  // İçerideki fazla orduyu sınıra taşı
  function fortifyMove(st, me) {
    if (st.fortified) return null;
    var list = mine(st, me);
    var interior = list.filter(function (t) { return st.armies[t] > 1 && !enemyNbrs(st, me, t).length; })
      .sort(function (a, b) { return st.armies[b] - st.armies[a]; });
    if (!interior.length) return null;
    var from = interior[0];
    var targets = list.filter(function (t) { return enemyNbrs(st, me, t).length && E.connected(st, me, from, t); })
      .sort(function (a, b) { return threat(st, me, b) / st.armies[b] - threat(st, me, a) / st.armies[a]; });
    if (ZOR.fort && st.players[me].level === 'zor') { var dt = defendTarget(st, me); if (dt && E.connected(st, me, from, dt)) targets.unshift(dt); }
    if (!targets.length) return null;
    return { type: 'fortify', from: from, to: targets[0], n: st.armies[from] - 1 };
  }

  var api = { decide: decide, ZOR: ZOR };
  root.FetihBot = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
