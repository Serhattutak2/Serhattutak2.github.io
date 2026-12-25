/* EMLAK KRALI oyun motoru — klasik emlak ticareti kuralları. Saf fonksiyonlar: (state, actorId, action) -> yeni state */
(function (root) {
  'use strict';

  // ---------- Tahta ----------
  // t: street | rail | util | tax | chance | chest | go | jail | park | gotojail
  var G = {
    brown: { name: 'Kahverengi', hex: '#8b5a3c', house: 50 },
    lblue: { name: 'Açık mavi', hex: '#8fd3f4', house: 50 },
    pink: { name: 'Pembe', hex: '#d94f9b', house: 100 },
    orange: { name: 'Turuncu', hex: '#f39a2b', house: 100 },
    red: { name: 'Kırmızı', hex: '#e0413a', house: 150 },
    yellow: { name: 'Sarı', hex: '#f2d43b', house: 150 },
    green: { name: 'Yeşil', hex: '#2e9d5b', house: 200 },
    dblue: { name: 'Lacivert', hex: '#2c4fa3', house: 200 }
  };
  function S(name, g, price, rent) { return { t: 'street', name: name, g: g, price: price, rent: rent }; }
  var BOARD = [
    { t: 'go', name: 'BAŞLA' },
    S('Van', 'brown', 60, [2, 10, 30, 90, 160, 250]),
    { t: 'chest', name: 'Kasa' },
    S('Kars', 'brown', 60, [4, 20, 60, 180, 320, 450]),
    { t: 'tax', name: 'Gelir Vergisi', amount: 200 },
    { t: 'rail', name: 'Haydarpaşa Garı', price: 200 },
    S('Erzurum', 'lblue', 100, [6, 30, 90, 270, 400, 550]),
    { t: 'chance', name: 'Şans' },
    S('Sivas', 'lblue', 100, [6, 30, 90, 270, 400, 550]),
    S('Trabzon', 'lblue', 120, [8, 40, 100, 300, 450, 600]),
    { t: 'jail', name: 'Hapis' },
    S('Diyarbakır', 'pink', 140, [10, 50, 150, 450, 625, 750]),
    { t: 'util', name: 'Elektrik İdaresi', price: 150 },
    S('Malatya', 'pink', 140, [10, 50, 150, 450, 625, 750]),
    S('Samsun', 'pink', 160, [12, 60, 180, 500, 700, 900]),
    { t: 'rail', name: 'Sirkeci Garı', price: 200 },
    S('Eskişehir', 'orange', 180, [14, 70, 200, 550, 750, 950]),
    { t: 'chest', name: 'Kasa' },
    S('Konya', 'orange', 180, [14, 70, 200, 550, 750, 950]),
    S('Kayseri', 'orange', 200, [16, 80, 220, 600, 800, 1000]),
    { t: 'park', name: 'Otopark' },
    S('Gaziantep', 'red', 220, [18, 90, 250, 700, 875, 1050]),
    { t: 'chance', name: 'Şans' },
    S('Adana', 'red', 220, [18, 90, 250, 700, 875, 1050]),
    S('Mersin', 'red', 240, [20, 100, 300, 750, 925, 1100]),
    { t: 'rail', name: 'Ankara Garı', price: 200 },
    S('Kocaeli', 'yellow', 260, [22, 110, 330, 800, 975, 1150]),
    S('Bursa', 'yellow', 260, [22, 110, 330, 800, 975, 1150]),
    { t: 'util', name: 'Su İdaresi', price: 150 },
    S('Denizli', 'yellow', 280, [24, 120, 360, 850, 1025, 1200]),
    { t: 'gotojail', name: 'Hapse Gir' },
    S('Muğla', 'green', 300, [26, 130, 390, 900, 1100, 1275]),
    S('Antalya', 'green', 300, [26, 130, 390, 900, 1100, 1275]),
    { t: 'chest', name: 'Kasa' },
    S('Ankara', 'green', 320, [28, 150, 450, 1000, 1200, 1400]),
    { t: 'rail', name: 'Basmane Garı', price: 200 },
    { t: 'chance', name: 'Şans' },
    S('İzmir', 'dblue', 350, [35, 175, 500, 1100, 1300, 1500]),
    { t: 'tax', name: 'Lüks Vergisi', amount: 100 },
    S('İstanbul', 'dblue', 400, [50, 200, 600, 1400, 1700, 2000])
  ];
  var GROUPS = {};
  BOARD.forEach(function (sq, i) {
    var k = sq.t === 'street' ? sq.g : sq.t === 'rail' ? 'rail' : sq.t === 'util' ? 'util' : null;
    if (k) (GROUPS[k] = GROUPS[k] || []).push(i);
  });
  var JAIL = 10, RAIL_RENT = [0, 25, 50, 100, 200];

  // ---------- Kartlar ----------
  var CHANCE = [
    { text: 'BAŞLA\'ya ilerle, 200₺ al.', k: 'move', to: 0 },
    { text: 'Mersin\'e ilerle. BAŞLA\'dan geçersen 200₺ al.', k: 'move', to: 24 },
    { text: 'Diyarbakır\'a ilerle. BAŞLA\'dan geçersen 200₺ al.', k: 'move', to: 11 },
    { text: 'En yakın idareye (elektrik/su) ilerle. Sahibi varsa zarın 10 katını öde.', k: 'nearUtil' },
    { text: 'En yakın gara ilerle. Sahibi varsa kiranın iki katını öde.', k: 'nearRail' },
    { text: 'En yakın gara ilerle. Sahibi varsa kiranın iki katını öde.', k: 'nearRail' },
    { text: 'Bankadan 50₺ kâr payı aldın.', k: 'money', n: 50 },
    { text: 'Hapisten Çıkış kartı! Saklayabilir ya da satabilirsin.', k: 'jailCard' },
    { text: '3 kare geri git.', k: 'back', n: 3 },
    { text: 'Doğrudan hapse gir! BAŞLA\'dan geçme, 200₺ alma.', k: 'jail' },
    { text: 'Binalarına genel bakım: her ev için 25₺, her otel için 100₺ öde.', k: 'repair', h: 25, o: 100 },
    { text: 'Hız cezası: 15₺ öde.', k: 'money', n: -15 },
    { text: 'Haydarpaşa Garı\'na git. BAŞLA\'dan geçersen 200₺ al.', k: 'move', to: 5 },
    { text: 'İstanbul\'a ilerle.', k: 'move', to: 39 },
    { text: 'Site yöneticisi seçildin: her oyuncuya 50₺ öde.', k: 'payEach', n: 50 },
    { text: 'Kredin vadesi doldu: 150₺ al.', k: 'money', n: 150 }
  ];
  var CHEST = [
    { text: 'BAŞLA\'ya ilerle, 200₺ al.', k: 'move', to: 0 },
    { text: 'Banka hatası senin lehine: 200₺ al.', k: 'money', n: 200 },
    { text: 'Doktor muayenesi: 50₺ öde.', k: 'money', n: -50 },
    { text: 'Hisse senedi sattın: 50₺ al.', k: 'money', n: 50 },
    { text: 'Hapisten Çıkış kartı! Saklayabilir ya da satabilirsin.', k: 'jailCard' },
    { text: 'Doğrudan hapse gir! BAŞLA\'dan geçme, 200₺ alma.', k: 'jail' },
    { text: 'Bayram harçlığı geldi: 100₺ al.', k: 'money', n: 100 },
    { text: 'Vergi iadesi: 20₺ al.', k: 'money', n: 20 },
    { text: 'Doğum günün! Her oyuncudan 10₺ al.', k: 'collectEach', n: 10 },
    { text: 'Hayat sigortası ödemesi: 100₺ al.', k: 'money', n: 100 },
    { text: 'Hastane masrafı: 100₺ öde.', k: 'money', n: -100 },
    { text: 'Okul taksiti: 50₺ öde.', k: 'money', n: -50 },
    { text: 'Danışmanlık ücreti: 25₺ al.', k: 'money', n: 25 },
    { text: 'Sokak onarımı: her ev için 40₺, her otel için 115₺ öde.', k: 'repair', h: 40, o: 115 },
    { text: 'Güzellik yarışmasında ikinci oldun: 10₺ al.', k: 'money', n: 10 },
    { text: 'Mirastan 100₺ payına düştü.', k: 'money', n: 100 }
  ];

  var COLORS = [
    { key: 'kirmizi', name: 'Kırmızı', hex: '#e0413a' }, { key: 'mavi', name: 'Mavi', hex: '#3a7bd5' },
    { key: 'yesil', name: 'Yeşil', hex: '#2fa356' }, { key: 'sari', name: 'Sarı', hex: '#e8b923' },
    { key: 'mor', name: 'Mor', hex: '#8e5bd0' }, { key: 'turuncu', name: 'Turuncu', hex: '#ee7a2c' }
  ];
  var TOKENS = ['🚗', '🎩', '🐶', '🚢', '👢', '🐱'];
  var BOT_NAMES = ['Bot Kartal', 'Bot Aslan', 'Bot Kurt', 'Bot Şahin', 'Bot Pars'];

  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function colorOf(k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; }
  function log(st, m) { st.log.push({ t: Date.now(), m: m }); if (st.log.length > 90) st.log.splice(0, st.log.length - 90); }
  function pn(st, i) { return i < 0 ? 'Banka' : st.players[i].name; }
  function money(n) { return n.toLocaleString('tr-TR') + '₺'; }

  function newRoom(hostId, hostName) {
    return {
      game: 'emlak', v: 1, phase: 'lobby', hostId: hostId,
      settings: { startMoney: 1500, auction: true, roundLimit: 0, turnTime: 120 },
      players: [{ id: hostId, name: hostName, color: COLORS[0].key, token: TOKENS[0] }],
      log: [], created: Date.now()
    };
  }

  // ---------- Yardımcılar ----------
  function owner(st, pos) { var p = st.props[pos]; return p ? p.owner : -1; }
  function ownsGroup(st, idx, g) { return GROUPS[g].every(function (q) { return owner(st, q) === idx; }); }
  function groupCount(st, idx, g) { return GROUPS[g].filter(function (q) { return owner(st, q) === idx; }).length; }
  function propsOf(st, idx) { return Object.keys(st.props).map(Number).filter(function (q) { return st.props[q].owner === idx; }).sort(function (a, b) { return a - b; }); }
  function rentOf(st, pos, diceSum, mult) {
    var sq = BOARD[pos], pr = st.props[pos];
    if (!pr || pr.owner < 0 || pr.mort) return 0;
    var o = pr.owner, r;
    if (sq.t === 'street') {
      if (pr.houses > 0) r = sq.rent[pr.houses];
      else { r = sq.rent[0]; if (ownsGroup(st, o, sq.g) && !GROUPS[sq.g].some(function (q) { return st.props[q].mort; })) r *= 2; }
    } else if (sq.t === 'rail') {
      r = RAIL_RENT[groupCount(st, o, 'rail')];
      if (mult === 2) r *= 2;
    } else if (sq.t === 'util') {
      var f = mult === 10 ? 10 : groupCount(st, o, 'util') === 2 ? 10 : 4;
      r = f * diceSum;
    }
    return r || 0;
  }
  function netWorth(st, idx) {
    var p = st.players[idx]; if (p.bankrupt) return 0;
    var w = p.money;
    propsOf(st, idx).forEach(function (q) {
      var sq = BOARD[q], pr = st.props[q];
      w += pr.mort ? sq.price / 2 : sq.price;
      if (sq.t === 'street') w += pr.houses * G[sq.g].house;
    });
    return w;
  }
  function liquidValue(st, idx) {
    // borç ödemek için çıkarılabilecek en fazla para
    var w = st.players[idx].money;
    propsOf(st, idx).forEach(function (q) {
      var sq = BOARD[q], pr = st.props[q];
      if (sq.t === 'street') w += pr.houses * G[sq.g].house / 2;
      if (!pr.mort) w += sq.price / 2;
    });
    return w;
  }
  function activeIdx(st) { return st.players.map(function (p, i) { return i; }).filter(function (i) { return !st.players[i].bankrupt; }); }

  // ---------- Para akışı ----------
  // Ödeme: gerekirse otomatik ev satar / ipotek eder; yetmezse iflas
  function pay(st, from, to, amount, why) {
    if (amount <= 0) return true;
    var p = st.players[from];
    if (p.money < amount) raise(st, from, amount);
    if (p.money < amount) { bankrupt(st, from, to, why); return false; }
    p.money -= amount;
    if (to >= 0) st.players[to].money += amount;
    return true;
  }
  function raise(st, idx, need) {
    var p = st.players[idx], did = [];
    function sellHouseFrom(list) {
      // en çok evi olan mülkten sat (eşit satış kuralı)
      var best = -1;
      list.forEach(function (q) { if (BOARD[q].t === 'street' && st.props[q].houses > 0 && (best < 0 || st.props[q].houses > st.props[best].houses)) best = q; });
      if (best < 0) return false;
      var g = BOARD[best].g, pr = st.props[best];
      if (pr.houses === 5) {
        // otel satılır: 4 ev bankada varsa ev olarak kalır, yoksa tamamen sökülür
        if (st.bank.houses >= 4) { pr.houses = 4; st.bank.houses -= 4; st.bank.hotels++; }
        else { pr.houses = 0; st.bank.hotels++; GROUPS[g].forEach(function (q) { if (st.props[q].houses > 0 && st.props[q].houses < 5) { st.bank.houses += st.props[q].houses; p.money += st.props[q].houses * G[g].house / 2; st.props[q].houses = 0; } }); p.money += 4 * G[g].house / 2; }
      } else { pr.houses--; st.bank.houses++; }
      p.money += G[g].house / 2;
      did.push('ev sattı (' + BOARD[best].name + ')');
      return true;
    }
    var mine = propsOf(st, idx);
    // 1) evsiz, tek başına duran mülkleri ipotek et (ucuzdan pahalıya)
    var order = mine.filter(function (q) { return !st.props[q].mort; }).sort(function (a, b) {
      var ga = BOARD[a].t === 'street' && ownsGroup(st, idx, BOARD[a].g) ? 1 : 0, gb = BOARD[b].t === 'street' && ownsGroup(st, idx, BOARD[b].g) ? 1 : 0;
      return ga - gb || BOARD[a].price - BOARD[b].price;
    });
    for (var i = 0; i < order.length && p.money < need; i++) {
      var q = order[i];
      if (BOARD[q].t === 'street' && GROUPS[BOARD[q].g].some(function (x) { return st.props[x] && st.props[x].houses > 0; })) continue;
      st.props[q].mort = true; p.money += BOARD[q].price / 2; did.push(BOARD[q].name + ' ipotek');
    }
    // 2) ev sat
    while (p.money < need && sellHouseFrom(mine)) {}
    // 3) kalan mülkleri ipotek et
    mine.forEach(function (q) {
      if (p.money >= need || st.props[q].mort) return;
      if (BOARD[q].t === 'street' && GROUPS[BOARD[q].g].some(function (x) { return st.props[x] && st.props[x].houses > 0; })) return;
      st.props[q].mort = true; p.money += BOARD[q].price / 2; did.push(BOARD[q].name + ' ipotek');
    });
    if (did.length) log(st, '💸 ' + p.name + ' borcu için: ' + did.join(', ') + '.');
  }
  function bankrupt(st, idx, to, why) {
    var p = st.players[idx];
    log(st, '💀 ' + p.name + ' iflas etti' + (why ? ' (' + why + ')' : '') + '!');
    var mine = propsOf(st, idx);
    mine.forEach(function (q) {
      var pr = st.props[q];
      if (pr.houses) { if (pr.houses === 5) st.bank.hotels++; else st.bank.houses += pr.houses; pr.houses = 0; }
      if (to >= 0) { pr.owner = to; delete pr.mw; }
      else { delete st.props[q]; }
    });
    if (to >= 0) {
      st.players[to].money += Math.max(0, p.money);
      st.players[to].jailCards += p.jailCards;
      if (mine.length) log(st, pn(st, to) + ', ' + p.name + '\'in mülklerini devraldı.');
    } else if (mine.length) log(st, p.name + '\'in mülkleri bankaya döndü.');
    st.heldCards.forEach(function (h) { if (h.owner === idx) { if (to >= 0) h.owner = to; else { h.owner = -9; st.decks[h.deck].push(h.i); } } });
    st.heldCards = st.heldCards.filter(function (h) { return h.owner !== -9; });
    p.money = 0; p.jailCards = 0; p.bankrupt = true; p.debtTo = to;
    if (st.stats) st.stats[idx].out = st.round;
    // açık takasları iptal et
    st.trades = st.trades.filter(function (t) { return t.from !== idx && t.to !== idx; });
    if (st.auction && st.auction.bidder === idx) { st.auction.bid = 0; st.auction.bidder = -1; }
    var alive = activeIdx(st);
    if (alive.length === 1) win(st, alive[0], 'Rakiplerin hepsi iflas etti!');
  }
  function win(st, idx, why) { st.phase = 'over'; st.winner = idx; st.winReason = why; log(st, '🏆 ' + pn(st, idx) + ' KAZANDI! ' + why); }

  // ---------- Hareket ----------
  function moveTo(st, idx, to, passGo) {
    var p = st.players[idx];
    if (passGo && to < p.pos) { p.money += 200; log(st, p.name + ' BAŞLA\'dan geçti: +200₺.'); }
    p.pos = to;
  }
  function sendJail(st, idx) {
    var p = st.players[idx];
    p.pos = JAIL; p.jail = 1; st.doubles = 0; st.again = false;
    log(st, '🚔 ' + p.name + ' hapse girdi.');
  }

  function land(st, idx, mult) {
    var p = st.players[idx], sq = BOARD[p.pos];
    st.landed = p.pos;
    if (sq.t === 'street' || sq.t === 'rail' || sq.t === 'util') {
      var o = owner(st, p.pos);
      if (o < 0) { st.stage = 'buy'; return; }
      if (o === idx) return;
      if (st.props[p.pos].mort) { log(st, p.name + ', ' + sq.name + ' üzerinde (ipotekli, kira yok).'); return; }
      var r = rentOf(st, p.pos, st.dice[0] + st.dice[1], mult);
      log(st, p.name + ', ' + pn(st, o) + '\'e ' + sq.name + ' kirası ödüyor: ' + money(r));
      if (st.stats) { st.stats[o].rent += r; st.stats[idx].paid += r; }
      pay(st, idx, o, r, 'kira');
      return;
    }
    if (sq.t === 'tax') { log(st, p.name + ' ' + sq.name + ' ödedi: ' + money(sq.amount)); pay(st, idx, -1, sq.amount, 'vergi'); return; }
    if (sq.t === 'gotojail') { sendJail(st, idx); return; }
    if (sq.t === 'chance' || sq.t === 'chest') { drawCard(st, idx, sq.t); return; }
  }

  function drawCard(st, idx, deck) {
    var list = deck === 'chance' ? CHANCE : CHEST, d = st.decks[deck];
    if (!d.length) st.decks[deck] = d = shuffle(list.map(function (_, i) { return i; }).filter(function (i) { return !st.heldCards.some(function (h) { return h.deck === deck && h.i === i; }); }));
    var ci = d.shift(), c = list[ci], p = st.players[idx];
    st.lastCard = { deck: deck, text: c.text, by: idx, t: Date.now() };
    log(st, (deck === 'chance' ? '❓ Şans' : '💼 Kasa') + ' (' + p.name + '): ' + c.text);
    switch (c.k) {
      case 'move': moveTo(st, idx, c.to, true); land(st, idx); break;
      case 'back': p.pos = (p.pos + 37) % 40; land(st, idx); break;
      case 'nearRail': { var r = [5, 15, 25, 35].filter(function (x) { return x > p.pos; })[0]; if (r == null) r = 5; moveTo(st, idx, r, true); land(st, idx, 2); break; }
      case 'nearUtil': { var u = [12, 28].filter(function (x) { return x > p.pos; })[0]; if (u == null) u = 12; moveTo(st, idx, u, true); land(st, idx, 10); break; }
      case 'money': if (c.n > 0) p.money += c.n; else pay(st, idx, -1, -c.n, 'kart'); break;
      case 'jailCard': p.jailCards++; st.heldCards.push({ deck: deck, i: ci, owner: idx }); break;
      case 'jail': sendJail(st, idx); break;
      case 'repair': {
        var h = 0, o = 0; propsOf(st, idx).forEach(function (q) { var n = st.props[q].houses || 0; if (n === 5) o++; else h += n; });
        var cost = h * c.h + o * c.o; if (cost) { log(st, p.name + ' onarım ödüyor: ' + money(cost)); pay(st, idx, -1, cost, 'onarım'); } break;
      }
      case 'payEach': activeIdx(st).forEach(function (j) { if (j !== idx && !p.bankrupt) pay(st, idx, j, c.n, 'kart'); }); break;
      case 'collectEach': activeIdx(st).forEach(function (j) { if (j !== idx) pay(st, j, idx, c.n, 'kart'); }); break;
    }
    if (c.k !== 'jailCard') { /* kart deste sonuna gider (deste bitince yeniden karılır) */ }
  }

  function afterResolve(st) {
    var p = st.players[st.turn];
    if (st.phase !== 'play') return;
    if (p.bankrupt) { nextTurn(st); return; }
    if (st.stage === 'buy' || st.stage === 'auction') return;
    st.stage = st.again && !p.jail ? 'roll' : 'end';
  }

  function startAuction(st, pos) {
    st.stage = 'auction';
    st.auction = { pos: pos, bid: 0, bidder: -1, deadline: Date.now() + 15000, n: 0 };
    log(st, '🔨 ' + BOARD[pos].name + ' açık artırmaya çıktı!');
  }
  // İpotekli mülk 3 el boyunca kurtarılmazsa haciz açık artırması
  var MORT_HANDS = 3;
  function mortLeft(st, q) { var pr = st.props[q]; return pr && pr.mort ? MORT_HANDS - (pr.mw || 0) : null; }
  function startForeclosure(st) {
    while (st.foreQ && st.foreQ.length) {
      var q = st.foreQ.shift(), pr = st.props[q];
      if (!pr || !pr.mort || pr.owner !== st.turn) continue;
      st.stage = 'auction';
      st.auction = { pos: q, bid: 0, bidder: -1, deadline: Date.now() + 20000, n: 0, fore: pr.owner, debt: unmortCost(q) };
      log(st, '🔨 ' + BOARD[q].name + ' ' + MORT_HANDS + ' el ipotekte bekledi, banka el koydu ve açık artırmaya çıkardı! (Sahibi ' + pn(st, pr.owner) + ' teklif veremez.)');
      return true;
    }
    st.foreQ = null; st.stage = 'roll';
    return false;
  }
  function checkMortgages(st) {
    var idx = st.turn, due = [];
    Object.keys(st.props).forEach(function (k) {
      var q = +k, pr = st.props[q];
      if (!pr || pr.owner !== idx || !pr.mort) return;
      pr.mw = (pr.mw || 0) + 1;
      if (pr.mw > MORT_HANDS) due.push(q);
      else if (pr.mw === MORT_HANDS) log(st, '⚠️ ' + pn(st, idx) + ': ' + BOARD[q].name + ' ipoteğini bu el kaldırmazsan açık artırmaya çıkacak!');
    });
    if (due.length) { st.foreQ = due; startForeclosure(st); }
  }
  function finishForeclosure(st, a) {
    var owner = a.fore, q = a.pos;
    var w = a.bidder >= 0 && !st.players[a.bidder].bankrupt && st.players[a.bidder].money >= a.bid ? a.bidder : -1;
    if (w >= 0) {
      st.players[w].money -= a.bid;
      var back = Math.max(0, a.bid - a.debt);
      if (!st.players[owner].bankrupt) st.players[owner].money += back;
      st.props[q] = { owner: w, houses: 0, mort: false };
      log(st, '🔨 ' + pn(st, w) + ', ' + BOARD[q].name + ' mülkünü ' + money(a.bid) + ' ile aldı. Banka ' + money(Math.min(a.bid, a.debt)) + ' ipotek borcunu aldı' + (back ? ', ' + pn(st, owner) + '\'e ' + money(back) + ' kaldı.' : '.'));
    } else {
      delete st.props[q];
      log(st, '🔨 ' + BOARD[q].name + ' için teklif gelmedi, mülk bankaya geçti.');
    }
    if (st.phase === 'play') startForeclosure(st);
  }
  function finishAuction(st) {
    var a = st.auction; st.auction = null;
    if (a.fore != null) { finishForeclosure(st, a); return; }
    if (a.bidder >= 0 && !st.players[a.bidder].bankrupt && st.players[a.bidder].money >= a.bid) {
      st.players[a.bidder].money -= a.bid;
      st.props[a.pos] = { owner: a.bidder, houses: 0, mort: false };
      log(st, '🔨 ' + pn(st, a.bidder) + ', ' + BOARD[a.pos].name + ' mülkünü ' + money(a.bid) + ' ile aldı.');
    } else log(st, '🔨 ' + BOARD[a.pos].name + ' için teklif gelmedi, bankada kaldı.');
    st.stage = 'resolved';
    afterResolve(st);
  }

  function nextTurn(st) {
    st.auction = null; st.foreQ = null;
    var n = st.players.length, cur = st.turn;
    for (var k = 1; k <= n; k++) {
      var i = (cur + k) % n;
      if (!st.players[i].bankrupt) {
        if (i <= cur) {
          st.round++;
          if (st.settings.roundLimit && st.round > st.settings.roundLimit) { endByWorth(st); return; }
        }
        st.turn = i; break;
      }
    }
    st.stage = 'roll'; st.doubles = 0; st.again = false; st.landed = null;
    st.turnStarted = Date.now();
    var p = st.players[st.turn];
    if (p.jail) log(st, p.name + ' hapiste (' + p.jail + '. tur).');
    checkMortgages(st);
  }
  function endByWorth(st) {
    var best = -1, bw = -1;
    activeIdx(st).forEach(function (i) { var w = netWorth(st, i); if (w > bw) { bw = w; best = i; } });
    st.round = st.settings.roundLimit;
    win(st, best, st.settings.roundLimit + ' tur bitti, en zengin oyuncu: ' + money(bw) + ' servet.');
  }

  function rollDice() { return [1 + rnd(6), 1 + rnd(6)]; }

  function doRoll(st, idx, forced) {
    var p = st.players[idx];
    var d = forced || rollDice();
    st.dice = d; st.rollId = (st.rollId || 0) + 1;
    var dbl = d[0] === d[1];
    if (p.jail) {
      if (dbl) { p.jail = 0; log(st, '🎲 ' + p.name + ' ' + d[0] + '-' + d[1] + ' çift attı, hapisten çıktı!'); st.again = false; }
      else if (p.jail >= 3) {
        log(st, '🎲 ' + p.name + ' ' + d[0] + '-' + d[1] + ' attı. 3. tur: 50₺ ödeyip çıkıyor.');
        p.jail = 0;
        if (!pay(st, idx, -1, 50, 'hapis')) { afterResolve(st); return; }
      } else {
        log(st, '🎲 ' + p.name + ' ' + d[0] + '-' + d[1] + ' attı, çift gelmedi; hapiste kalıyor.');
        p.jail++; st.stage = 'end'; return;
      }
    } else {
      if (dbl) {
        st.doubles++;
        if (st.doubles >= 3) { log(st, '🎲 ' + p.name + ' üst üste 3 çift attı!'); sendJail(st, idx); st.stage = 'end'; return; }
        st.again = true;
      } else st.again = false;
    }
    var from = p.pos, to = (p.pos + d[0] + d[1]) % 40;
    log(st, '🎲 ' + p.name + ' ' + d[0] + '-' + d[1] + (dbl ? ' (çift!)' : '') + ' → ' + BOARD[to].name);
    st.lastMove = { idx: idx, from: from, steps: d[0] + d[1], id: st.rollId };
    moveTo(st, idx, to, true);
    st.stage = 'resolved';
    land(st, idx);
    afterResolve(st);
  }

  // ---------- İnşaat & ipotek kuralları ----------
  function canBuild(st, idx, q) {
    var sq = BOARD[q], pr = st.props[q];
    if (!sq || sq.t !== 'street' || !pr || pr.owner !== idx) return 'Bu mülk senin değil';
    if (!ownsGroup(st, idx, sq.g)) return 'Ev kurmak için o rengin tamamı senin olmalı';
    var grp = GROUPS[sq.g];
    if (grp.some(function (x) { return st.props[x].mort; })) return 'Grupta ipotekli mülk var';
    if (pr.houses >= 5) return 'Zaten otel var';
    var min = Math.min.apply(null, grp.map(function (x) { return st.props[x].houses; }));
    if (pr.houses > min) return 'Evleri eşit dağıtmalısın: önce diğer mülklere kur';
    if (pr.houses === 4 && st.bank.hotels < 1) return 'Bankada otel kalmadı';
    if (pr.houses < 4 && st.bank.houses < 1) return 'Bankada ev kalmadı';
    if (st.players[idx].money < G[sq.g].house) return 'Paran yetmiyor';
    return null;
  }
  function canSell(st, idx, q) {
    var sq = BOARD[q], pr = st.props[q];
    if (!pr || pr.owner !== idx || sq.t !== 'street' || !pr.houses) return 'Satılacak bina yok';
    var max = Math.max.apply(null, GROUPS[sq.g].map(function (x) { return st.props[x].houses; }));
    if (pr.houses < max) return 'Eşit satış: önce en çok binası olandan sat';
    if (pr.houses === 5 && st.bank.houses < 4) return 'Bankada yeterli ev yok, oteli bozamazsın';
    return null;
  }
  function canMortgage(st, idx, q) {
    var sq = BOARD[q], pr = st.props[q];
    if (!pr || pr.owner !== idx) return 'Bu mülk senin değil';
    if (pr.mort) return 'Zaten ipotekli';
    if (sq.t === 'street' && GROUPS[sq.g].some(function (x) { return st.props[x] && st.props[x].owner === idx && st.props[x].houses > 0; })) return 'Önce bu renkteki binaları sat';
    return null;
  }
  function unmortCost(q) { return Math.ceil(BOARD[q].price / 2 * 1.1); }

  // ---------- Takas ----------
  function validTradeSide(st, idx, side) {
    if ((side.money | 0) < 0 || st.players[idx].money < (side.money | 0)) return false;
    if ((side.cards | 0) > st.players[idx].jailCards) return false;
    return (side.props || []).every(function (q) {
      var pr = st.props[q]; if (!pr || pr.owner !== idx) return false;
      if (BOARD[q].t === 'street' && GROUPS[BOARD[q].g].some(function (x) { return st.props[x] && st.props[x].houses > 0; })) return false;
      return true;
    });
  }
  function transfer(st, from, to, side) {
    (side.props || []).forEach(function (q) { st.props[q].owner = to; delete st.props[q].mw; });
    var m = side.money | 0; st.players[from].money -= m; st.players[to].money += m;
    var c = side.cards | 0;
    for (var k = 0; k < c; k++) {
      st.players[from].jailCards--; st.players[to].jailCards++;
      var h = st.heldCards.filter(function (x) { return x.owner === from; })[0]; if (h) h.owner = to;
    }
  }
  function describeSide(st, side) {
    var parts = (side.props || []).map(function (q) { return BOARD[q].name; });
    if (side.money) parts.push(money(side.money | 0));
    if (side.cards) parts.push(side.cards + ' hapis kartı');
    return parts.length ? parts.join(', ') : 'hiçbir şey';
  }

  // ---------- Oyunu başlat ----------
  function startGame(st) {
    var n = st.players.length;
    if (n < 2 || n > 6) throw new Error('2-6 oyuncu gerekli');
    st.players = shuffle(st.players);
    st.players.forEach(function (p) {
      p.money = st.settings.startMoney; p.pos = 0; p.jail = 0; p.jailCards = 0; p.bankrupt = false;
    });
    st.phase = 'play'; st.turn = 0; st.round = 1; st.stage = 'roll';
    st.props = {}; st.bank = { houses: 32, hotels: 12 };
    st.decks = { chance: shuffle(CHANCE.map(function (_, i) { return i; })), chest: shuffle(CHEST.map(function (_, i) { return i; })) };
    st.heldCards = []; st.trades = []; st.doubles = 0; st.again = false; st.dice = [0, 0];
    st.turnStarted = Date.now(); st.winner = null; st.auction = null; st.lastCard = null;
    st.stats = st.players.map(function () { return { rent: 0, paid: 0, bought: 0, built: 0, out: 0 }; });
    log(st, 'Oyun başladı! Herkese ' + money(st.settings.startMoney) + '. Sıra: ' + st.players.map(function (p) { return p.name; }).join(' → '));
    return st;
  }

  // ---------- Eylemler ----------
  function apply(state, actorId, a) {
    var st = clone(state);
    var me = -1; st.players.forEach(function (p, i) { if (p.id === actorId) me = i; });
    var isHost = st.hostId === actorId;
    function need(c, m) { if (!c) throw new Error(m || 'Geçersiz'); }

    // --- lobi ---
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı, katılım kapalı');
        if (me !== -1) { st.players[me].name = a.name; return st; }
        need(st.players.length < 6, 'Oda dolu (en fazla 6)');
        st.players.push({ id: actorId, name: a.name, color: freeColor(st), token: freeToken(st) });
        log(st, a.name + ' odaya katıldı.');
        return st;
      }
      case 'leave': {
        need(st.phase === 'lobby' && me !== -1, '');
        log(st, pn(st, me) + ' odadan ayrıldı.');
        st.players.splice(me, 1);
        if (isHost && st.players.length) st.hostId = (st.players.filter(function (p) { return !p.bot; })[0] || st.players[0]).id;
        return st;
      }
      case 'addBot': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        need(st.players.length < 6, 'Oda dolu (en fazla 6)');
        var used = st.players.map(function (p) { return p.name; });
        var bn = BOT_NAMES.filter(function (x) { return used.indexOf(x) === -1; })[0] || 'Bot ' + st.players.length;
        st.players.push({ id: 'bot_' + Math.random().toString(36).slice(2, 9), name: bn, color: freeColor(st), token: freeToken(st), bot: true, level: 'orta' });
        log(st, bn + ' (bilgisayar) odaya eklendi.');
        return st;
      }
      case 'botLevel': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        st.players.forEach(function (p) { if (p.id === a.id && p.bot) p.level = a.level; });
        return st;
      }
      case 'kick': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        st.players = st.players.filter(function (p) { return p.id !== a.id || p.id === st.hostId; });
        return st;
      }
      case 'color': {
        need(st.phase === 'lobby' && me !== -1, '');
        need(!st.players.some(function (p) { return p.color === a.color; }), 'Bu renk alınmış');
        st.players[me].color = a.color; return st;
      }
      case 'token': {
        need(st.phase === 'lobby' && me !== -1, '');
        need(TOKENS.indexOf(a.token) !== -1 && !st.players.some(function (p) { return p.token === a.token; }), 'Bu piyon alınmış');
        st.players[me].token = a.token; return st;
      }
      case 'settings': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        ['startMoney', 'roundLimit', 'turnTime'].forEach(function (k) { if (a[k] != null) st.settings[k] = a[k] | 0; });
        if (a.auction != null) st.settings.auction = !!a.auction;
        return st;
      }
      case 'start': { need(st.phase === 'lobby' && isHost, 'Sadece kurucu başlatabilir'); return startGame(st); }
      case 'newGame': {
        need(isHost && st.phase !== 'lobby', 'Sadece kurucu');
        var keep = st.players.filter(function (p) { return !p.wasHuman; }).map(function (p) { return { id: p.id, name: p.name, color: p.color, token: p.token, bot: p.bot, level: p.level }; });
        var fresh = { game: 'emlak', v: 1, phase: 'lobby', hostId: st.hostId, settings: st.settings, players: keep, log: [], created: Date.now() };
        log(fresh, st.phase === 'over' ? 'Yeni oyun için lobiye dönüldü.' : 'Kurucu oyunu yeniden başlattı.');
        return fresh;
      }
      case 'quit': {
        need(st.phase !== 'lobby' && me !== -1, '');
        var qp = st.players[me]; need(!qp.bot, '');
        qp.bot = true; qp.level = 'orta'; qp.wasHuman = true; qp.id = 'bot_' + Math.random().toString(36).slice(2, 9);
        log(st, '🚪 ' + qp.name + ' oyundan ayrıldı, yerini bilgisayar aldı.');
        if (isHost) { var nh = st.players.filter(function (p) { return !p.bot; })[0]; st.hostId = nh ? nh.id : qp.id; if (nh) log(st, nh.name + ' artık oda kurucusu.'); }
        return st;
      }
      case 'kickPlayer': {
        // kurucu oyun sırasında bir oyuncuyu atar: yerine bot oynar ya da tamamen çıkar
        need(isHost && st.phase === 'play', 'Sadece kurucu');
        var ki = -1; st.players.forEach(function (p, i) { if (p.id === a.id) ki = i; });
        need(ki !== -1 && st.players[ki].id !== st.hostId, 'Geçersiz oyuncu');
        var kp = st.players[ki];
        st.kicked = (st.kicked || []).concat(kp.bot ? [] : [kp.id]);
        if (a.mode === 'remove') {
          if (!kp.bankrupt) bankrupt(st, ki, -1, 'kurucu tarafından oyundan atıldı');
          if (st.phase === 'play' && st.turn === ki) { if (st.stage === 'auction') finishAuction(st); nextTurn(st); }
        } else {
          need(!kp.bankrupt, 'Bu oyuncu zaten elendi');
          kp.bot = true; kp.level = kp.level || 'orta'; kp.wasHuman = false; kp.id = 'bot_' + Math.random().toString(36).slice(2, 9);
          log(st, '⛔ ' + kp.name + ' kurucu tarafından oyundan atıldı, yerini bilgisayar aldı.');
        }
        return st;
      }
      case 'claimSeat': {
        need(st.phase !== 'lobby', '');
        var seat = st.players[a.seat];
        need(seat && (!seat.bot || seat.wasHuman), 'Geçersiz');
        need(me === -1, 'Zaten oyundasın');
        need((st.kicked || []).indexOf(actorId) === -1, 'Kurucu seni bu oyundan çıkardı');
        if (seat.id === st.hostId || st.players.every(function (p) { return p.bot || p === seat; })) st.hostId = actorId;
        seat.id = actorId; if (seat.wasHuman) { seat.bot = false; delete seat.wasHuman; }
        log(st, seat.name + ' yeni bir cihazdan bağlandı.');
        return st;
      }
      case 'skipTurn': {
        need(isHost && st.phase === 'play', 'Sadece kurucu');
        log(st, 'Kurucu, ' + pn(st, st.turn) + ' sırasını atladı.');
        if (st.stage === 'auction') finishAuction(st);
        if (st.stage === 'buy') st.stage = 'end';
        nextTurn(st); return st;
      }
    }

    need(st.phase === 'play', 'Oyun aktif değil');
    var cur = st.turn;

    // --- herkesin her an yapabildikleri ---
    switch (a.type) {
      case 'bid': {
        need(st.stage === 'auction' && st.auction, 'Açık artırma yok');
        need(me !== -1 && !st.players[me].bankrupt, '');
        need(st.auction.fore !== me, 'Haczedilen kendi mülküne teklif veremezsin');
        var amt = a.amount | 0;
        need(amt > st.auction.bid && amt >= 10, 'Teklif mevcut tekliften yüksek olmalı');
        need(st.players[me].money >= amt, 'Paran yetmiyor');
        st.auction.bid = amt; st.auction.bidder = me; st.auction.n++;
        st.auction.deadline = Math.max(st.auction.deadline, Date.now() + 7000);
        return st;
      }
      case 'auctionEnd': {
        need(st.stage === 'auction' && st.auction, '');
        need(a.n === st.auction.n && Date.now() >= st.auction.deadline - 1500, 'Açık artırma sürüyor');
        finishAuction(st); return st;
      }
      case 'build': {
        need(me !== -1, ''); var e1 = canBuild(st, me, a.pos); need(!e1, e1);
        var sq = BOARD[a.pos], pr = st.props[a.pos];
        st.players[me].money -= G[sq.g].house;
        if (pr.houses === 4) { st.bank.houses += 4; st.bank.hotels--; } else st.bank.houses--;
        pr.houses++;
        if (st.stats) st.stats[me].built++;
        log(st, '🏠 ' + pn(st, me) + ', ' + sq.name + ' üzerine ' + (pr.houses === 5 ? 'OTEL' : pr.houses + '. evi') + ' kurdu.');
        return st;
      }
      case 'sell': {
        need(me !== -1, ''); var e2 = canSell(st, me, a.pos); need(!e2, e2);
        var sq2 = BOARD[a.pos], pr2 = st.props[a.pos];
        if (pr2.houses === 5) { st.bank.houses -= 4; st.bank.hotels++; } else st.bank.houses++;
        pr2.houses--; st.players[me].money += G[sq2.g].house / 2;
        log(st, pn(st, me) + ', ' + sq2.name + ' üzerindeki bir binayı sattı (+' + money(G[sq2.g].house / 2) + ').');
        return st;
      }
      case 'mortgage': {
        need(me !== -1, ''); var e3 = canMortgage(st, me, a.pos); need(!e3, e3);
        st.props[a.pos].mort = true; st.players[me].money += BOARD[a.pos].price / 2;
        log(st, pn(st, me) + ', ' + BOARD[a.pos].name + ' mülkünü ipotek etti (+' + money(BOARD[a.pos].price / 2) + ').');
        return st;
      }
      case 'unmortgage': {
        need(me !== -1, ''); var pr3 = st.props[a.pos];
        need(pr3 && pr3.owner === me && pr3.mort, 'İpotekli değil');
        var c3 = unmortCost(a.pos); need(st.players[me].money >= c3, 'Paran yetmiyor (' + money(c3) + ')');
        st.players[me].money -= c3; pr3.mort = false; delete pr3.mw;
        log(st, pn(st, me) + ', ' + BOARD[a.pos].name + ' ipoteğini kaldırdı (−' + money(c3) + ').');
        return st;
      }
      case 'offer': {
        need(me !== -1 && !st.players[me].bankrupt, '');
        var to = a.to | 0; need(to !== me && st.players[to] && !st.players[to].bankrupt, 'Geçersiz oyuncu');
        var give = { props: (a.give.props || []).map(Number), money: a.give.money | 0, cards: a.give.cards | 0 };
        var get = { props: (a.get.props || []).map(Number), money: a.get.money | 0, cards: a.get.cards | 0 };
        need(give.props.length || give.money || give.cards || get.props.length || get.money || get.cards, 'Boş teklif');
        need(validTradeSide(st, me, give), 'Teklif ettiğin şeyler geçersiz (binalı mülk takas edilemez)');
        need(validTradeSide(st, to, get), 'İstediğin şeyler geçersiz');
        need(st.trades.filter(function (t) { return t.from === me; }).length < 3, 'En fazla 3 açık teklifin olabilir');
        st.trades.push({ id: Math.random().toString(36).slice(2, 9), from: me, to: to, give: give, get: get, t: Date.now() });
        log(st, '🤝 ' + pn(st, me) + ', ' + pn(st, to) + '\'e takas teklif etti.');
        return st;
      }
      case 'answer': {
        var tr = st.trades.filter(function (t) { return t.id === a.id; })[0];
        need(tr, 'Teklif artık geçerli değil');
        need(me === tr.to || (me === tr.from && !a.accept), '');
        st.trades = st.trades.filter(function (t) { return t.id !== a.id; });
        if (!a.accept) { log(st, '🤝 ' + (me === tr.from ? pn(st, me) + ' teklifini geri çekti.' : pn(st, me) + ', ' + pn(st, tr.from) + '\'in teklifini reddetti.')); return st; }
        need(validTradeSide(st, tr.from, tr.give) && validTradeSide(st, tr.to, tr.get), 'Teklif artık geçerli değil (mülk ya da para değişmiş)');
        transfer(st, tr.from, tr.to, tr.give); transfer(st, tr.to, tr.from, tr.get);
        log(st, '🤝 Takas yapıldı: ' + pn(st, tr.from) + ' verdi: ' + describeSide(st, tr.give) + ' ↔ ' + pn(st, tr.to) + ' verdi: ' + describeSide(st, tr.get) + '.');
        return st;
      }
      case 'bankrupt': {
        need(me !== -1 && !st.players[me].bankrupt, '');
        bankrupt(st, me, -1, 'pes etti');
        if (st.phase === 'play' && me === cur) { if (st.stage === 'auction') finishAuction(st); nextTurn(st); }
        return st;
      }
      case 'timeout': {
        var lim = (st.settings.turnTime | 0) * 1000;
        need(lim > 0 && a.turnStarted === st.turnStarted && Date.now() - st.turnStarted >= lim - 3000, 'Süre dolmadı');
        log(st, '⏰ ' + pn(st, cur) + ' süresi doldu, tur otomatik oynanıyor.');
        var guard = 0;
        while (st.phase === 'play' && st.turn === cur && guard++ < 20) {
          if (st.stage === 'roll') { var pp = st.players[cur]; if (pp.jail && pp.jailCards) { pp.jailCards--; releaseCard(st, cur); pp.jail = 0; } doRoll(st, cur); }
          else if (st.stage === 'buy') { if (st.settings.auction) { startAuction(st, st.players[cur].pos); break; } st.stage = 'resolved'; afterResolve(st); }
          else if (st.stage === 'end') nextTurn(st);
          else break;
        }
        st.turnStarted = Date.now();
        return st;
      }
    }

    // --- sadece sırası gelen oyuncu ---
    need(me === cur, 'Sıra sende değil');
    var p = st.players[me];
    switch (a.type) {
      case 'roll': { need(st.stage === 'roll', 'Şu an zar atamazsın'); doRoll(st, me, root.EMLAK_TEST ? a.dice : null); return st; }
      case 'payJail': {
        need(st.stage === 'roll' && p.jail, 'Hapiste değilsin');
        need(p.money >= 50, 'Paran yetmiyor');
        p.money -= 50; p.jail = 0; log(st, p.name + ' 50₺ ödeyip hapisten çıktı.');
        return st;
      }
      case 'useCard': {
        need(st.stage === 'roll' && p.jail && p.jailCards > 0, 'Kartın yok');
        p.jailCards--; releaseCard(st, me); p.jail = 0; log(st, p.name + ' Hapisten Çıkış kartını kullandı.');
        return st;
      }
      case 'buy': {
        need(st.stage === 'buy', '');
        var sqb = BOARD[p.pos]; need(p.money >= sqb.price, 'Paran yetmiyor');
        p.money -= sqb.price; st.props[p.pos] = { owner: me, houses: 0, mort: false };
        if (st.stats) st.stats[me].bought++;
        log(st, '🏷 ' + p.name + ', ' + sqb.name + ' mülkünü ' + money(sqb.price) + ' ile satın aldı.');
        st.stage = 'resolved'; afterResolve(st); return st;
      }
      case 'decline': {
        need(st.stage === 'buy', '');
        if (st.settings.auction) startAuction(st, p.pos);
        else { log(st, p.name + ', ' + BOARD[p.pos].name + ' mülkünü almadı.'); st.stage = 'resolved'; afterResolve(st); }
        return st;
      }
      case 'endTurn': {
        need(st.stage === 'end', st.stage === 'roll' ? 'Önce zar at' : 'Önce bu adımı bitir');
        nextTurn(st); return st;
      }
    }
    throw new Error('Bilinmeyen eylem');
  }
  function releaseCard(st, idx) {
    var h = st.heldCards.filter(function (x) { return x.owner === idx; })[0];
    if (h) { st.heldCards.splice(st.heldCards.indexOf(h), 1); st.decks[h.deck].push(h.i); }
  }
  function freeColor(st) { var u = st.players.map(function (p) { return p.color; }); return COLORS.filter(function (c) { return u.indexOf(c.key) === -1; })[0].key; }
  function freeToken(st) { var u = st.players.map(function (p) { return p.token; }); return TOKENS.filter(function (c) { return u.indexOf(c) === -1; })[0]; }

  var api = {
    BOARD: BOARD, G: G, GROUPS: GROUPS, COLORS: COLORS, TOKENS: TOKENS, CHANCE: CHANCE, CHEST: CHEST, RAIL_RENT: RAIL_RENT,
    colorOf: colorOf, newRoom: newRoom, apply: apply, rentOf: rentOf, netWorth: netWorth, liquidValue: liquidValue, propsOf: propsOf,
    ownsGroup: ownsGroup, groupCount: groupCount, canBuild: canBuild, canSell: canSell, canMortgage: canMortgage, unmortCost: unmortCost, mortLeft: mortLeft, MORT_HANDS: MORT_HANDS,
    money: money, describeSide: describeSide, validTradeSide: validTradeSide
  };
  root.EmlakEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
