/* EMLAK KRALI bilgisayar oyuncusu */
(function (root) {
  'use strict';
  var E = root.EmlakEngine, B = E.BOARD, G = E.GROUPS;
  var LV = {
    kolay: { reserve: 250, buyRandom: 0.3, build: 0.3, buildReserve: 300, bidF: 0.7, tradeMargin: 0.85, offer: 0 },
    orta: { reserve: 150, buyRandom: 0, build: 1, buildReserve: 150, bidF: 1.0, tradeMargin: 1.15, offer: 0.12 },
    zor: { reserve: 80, buyRandom: 0, build: 1, buildReserve: 60, bidF: 1.3, tradeMargin: 1.3, offer: 0.25 }
  };
  function lv(st, i) { return LV[st.players[i].level || 'orta']; }
  function grpKey(q) { var s = B[q]; return s.t === 'street' ? s.g : s.t; }
  function mineCount(st, i, g) { return G[g].filter(function (q) { return st.props[q] && st.props[q].owner === i; }).length; }
  function othersIn(st, i, g) { var o = {}; G[g].forEach(function (q) { var pr = st.props[q]; if (pr && pr.owner !== i) o[pr.owner] = (o[pr.owner] || 0) + 1; }); return o; }

  // Bir mülkün oyuncu için değeri (setin parçası olması değeri artırır)
  function value(st, i, q, adding) {
    var g = grpKey(q), n = mineCount(st, i, g) + (adding ? 1 : 0), tot = G[g].length;
    var v = B[q].price;
    if (n === tot) v *= B[q].t === 'street' ? 2.6 : 1.8;
    else if (n === tot - 1) v *= 1.4;
    var pr = st.props[q]; if (pr && pr.mort) v -= B[q].price * 0.55;
    return v;
  }
  function totalHousesWanted(st, i) { return 0; }

  function decide(st, i) {
    var p = st.players[i], L = lv(st, i);
    if (st.stage === 'roll') {
      if (p.jail) {
        var late = Object.keys(st.props).length > 20;
        if (p.jailCards && !late) return { type: 'useCard' };
        if (!late && p.money > 300 && p.jail < 3) return { type: 'payJail' };
      }
      return { type: 'roll' };
    }
    if (st.stage === 'buy') {
      var q = p.pos, price = B[q].price;
      var g = grpKey(q), others = othersIn(st, i, g);
      var blocks = Object.keys(others).some(function (o) { return others[o] === G[g].length - 1; });
      var wants = mineCount(st, i, g) > 0 || blocks || p.money - price >= L.reserve || Math.random() < L.buyRandom;
      if (p.money >= price && wants) return { type: 'buy' };
      return { type: 'decline' };
    }
    if (st.stage === 'end') {
      var m = manage(st, i); if (m) return m;
      var o = maybeOffer(st, i); if (o) return o;
      return { type: 'endTurn' };
    }
    return null;
  }

  // Tur sonunda: ipotek kaldır, ev kur
  function manage(st, i) {
    var p = st.players[i], L = lv(st, i);
    var mine = E.propsOf(st, i);
    // son eli gelen ipoteği (açık artırmaya düşmeden) kurtar
    for (var u = 0; u < mine.length; u++) {
      var qq = mine[u];
      if (E.mortLeft && E.mortLeft(st, qq) !== null && E.mortLeft(st, qq) <= 0 && p.money - E.unmortCost(qq) >= 20) return { type: 'unmortgage', pos: qq };
    }
    if (Math.random() > L.build) return null;
    // önce tam setlerdeki ipotekleri kaldır
    for (var k = 0; k < mine.length; k++) {
      var q = mine[k];
      if (st.props[q].mort && p.money - E.unmortCost(q) > L.reserve + 100) return { type: 'unmortgage', pos: q };
    }
    // ev kur: en ucuz evli gruptan, eşit dağıtarak
    var best = null, bs = -1;
    mine.forEach(function (q) {
      if (B[q].t !== 'street' || E.canBuild(st, i, q)) return;
      var cost = E.G[B[q].g].house;
      if (p.money - cost < L.buildReserve) return;
      var sc = (B[q].rent[st.props[q].houses + 1] - B[q].rent[st.props[q].houses]) / cost + (st.props[q].houses < 3 ? 1 : 0);
      if (sc > bs) { bs = sc; best = q; }
    });
    if (best != null) return { type: 'build', pos: best };
    return null;
  }

  function bid(st, i) {
    var a = st.auction; if (!a) return null;
    var p = st.players[i], L = lv(st, i);
    if (a.bidder === i || a.fore === i) return null;
    var max = Math.min(p.money - L.reserve / 2, value(st, i, a.pos, true) * L.bidF);
    var others = othersIn(st, i, grpKey(a.pos));
    if (Object.keys(others).some(function (o) { return others[o] === G[grpKey(a.pos)].length - 1; })) max = Math.min(p.money - 20, Math.max(max, B[a.pos].price * 1.3));
    var next = a.bid + (a.bid < 100 ? 10 : a.bid < 300 ? 20 : 50);
    if (next < 10) next = 10;
    return next <= max ? next : null;
  }

  function sideValue(st, i, side, receiving) {
    var v = (side.money | 0) + (side.cards | 0) * 50;
    (side.props || []).forEach(function (q) { v += receiving ? value(st, i, q, true) : value(st, i, q, false); });
    return v;
  }
  // Takas teklifine cevap: tr.from bize tr.give verir, biz tr.get veririz
  function answer(st, i, tr) {
    var L = lv(st, i);
    if ((tr.get.money | 0) > st.players[i].money - 50) return false;
    var gain = sideValue(st, i, tr.give, true);
    var loss = sideValue(st, i, tr.get, false);
    // karşı tarafa set tamamlatıyorsak ek bedel iste
    (tr.get.props || []).forEach(function (q) {
      var g = grpKey(q); if (B[q].t !== 'street') return;
      var after = mineCount(st, tr.from, g) + tr.get.props.filter(function (x) { return grpKey(x) === g; }).length;
      if (after === G[g].length) loss += B[q].price * 1.0;
    });
    return gain >= loss * L.tradeMargin;
  }

  // Seti tamamlamak için teklif: önce karşılıklı set takası, yoksa para teklifi
  function missingOf(st, i, g) { return G[g].filter(function (q) { return !st.props[q] || st.props[q].owner !== i; }); }
  function maybeOffer(st, i) {
    var L = lv(st, i), p = st.players[i];
    if (!L.offer || Math.random() > L.offer) return null;
    if (st.trades.some(function (t) { return t.from === i; })) return null;
    var groups = Object.keys(E.G).filter(function (g) {
      var miss = missingOf(st, i, g);
      return miss.length === 1 && st.props[miss[0]] && !G[g].some(function (q) { return st.props[q] && st.props[q].houses; });
    });
    for (var k = 0; k < groups.length; k++) {
      var g = groups[k], X = missingOf(st, i, g)[0], j = st.props[X].owner;
      if (st.players[j].bankrupt) continue;
      // j'nin tamamlamak için bizden istediği bir mülk var mı?
      var swap = null;
      Object.keys(E.G).forEach(function (h) {
        if (h === g || swap != null) return;
        var mj = missingOf(st, j, h);
        if (mj.length === 1 && st.props[mj[0]] && st.props[mj[0]].owner === i && !G[h].some(function (q) { return st.props[q] && st.props[q].houses; })) swap = mj[0];
      });
      if (swap != null) {
        var diff = Math.max(0, Math.round((B[X].price - B[swap].price) / 10) * 10);
        if (p.money - diff >= 0) return { type: 'offer', to: j, give: { props: [swap], money: diff }, get: { props: [X] } };
      }
      var offerMoney = Math.round(B[X].price * 2.5 / 10) * 10;
      if (p.money - offerMoney >= L.reserve) return { type: 'offer', to: j, give: { money: offerMoney }, get: { props: [X] } };
    }
    return null;
  }

  var api = { decide: decide, bid: bid, answer: answer, value: value };
  root.EmlakBot = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
