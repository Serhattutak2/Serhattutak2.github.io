/* FETİH bilgisayar oyuncusu: verilen durumda tek bir hamle döndürür */
(function (root) {
  'use strict';
  var M = root.FETIH_MAP, E = root.FetihEngine;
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
  function attackOptions(st, me, aggressive) {
    var out = [];
    mine(st, me).forEach(function (f) {
      var A = st.armies[f]; if (A < 2) return;
      enemyNbrs(st, me, f).forEach(function (t) {
        var D = st.armies[t], c = M.territories[t].cont;
        var ratio = (A - 1) / D;
        var need = aggressive ? 1.0 : 1.35;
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
        if (st.players[o].neutral) score -= 0.5;
        out.push({ from: f, to: t, score: score });
      });
    });
    out.sort(function (a, b) { return b.score - a.score; });
    return out;
  }

  function decide(st, me) {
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
      if (set && (p.cards.length >= 5 || st.tradeCount >= 2 || p.cards.length >= 4)) return { type: 'trade', cards: set };
      if (st.reinforcements > 0) return { type: 'place', t: placeTarget(st, me), n: st.reinforcements };
      return { type: 'toAttack' };
    }

    if (st.stage === 'attack') {
      var opts = attackOptions(st, me, !st.conquered);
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
    if (!targets.length) return null;
    return { type: 'fortify', from: from, to: targets[0], n: st.armies[from] - 1 };
  }

  var api = { decide: decide };
  root.FetihBot = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
