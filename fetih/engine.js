/* FETİH oyun motoru — klasik dünya fethi kuralları. Saf fonksiyonlar: (state, action) -> yeni state */
(function (root) {
  'use strict';
  var MAP = root.FETIH_MAP;

  var COLORS = [
    { key: 'kirmizi', name: 'Kırmızı', hex: '#d64541' },
    { key: 'mavi', name: 'Mavi', hex: '#3a7bd5' },
    { key: 'yesil', name: 'Yeşil', hex: '#2fa356' },
    { key: 'sari', name: 'Sarı', hex: '#e8b923' },
    { key: 'siyah', name: 'Siyah', hex: '#33363b' },
    { key: 'mor', name: 'Mor', hex: '#8e5bd0' }
  ];
  var NEUTRAL = { key: 'notr', name: 'Tarafsız', hex: '#9aa0a6' };
  var START_ARMIES = { 2: 40, 3: 35, 4: 30, 5: 25, 6: 20 };
  var TRADE_VALUES = [4, 6, 8, 10, 12, 15];
  var SYMBOLS = ['Piyade', 'Süvari', 'Topçu', 'Joker'];
  var BOT_NAMES = ['Bot Kartal', 'Bot Aslan', 'Bot Kurt', 'Bot Şahin', 'Bot Pars'];

  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function colorOf(key) { if (key === 'notr') return NEUTRAL; for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === key) return COLORS[i]; return NEUTRAL; }

  // Kartlar: her bölge bir kart, sembol sırayla (14'er adet), + 2 joker
  function cardSymbol(card) {
    if (card.indexOf('joker') === 0) return 3;
    return MAP.order.indexOf(card) % 3;
  }
  function tradeValue(n) { return n < TRADE_VALUES.length ? TRADE_VALUES[n] : 15 + 5 * (n - TRADE_VALUES.length + 1); }

  function isValidSet(cards) {
    if (!cards || cards.length !== 3) return false;
    var s = cards.map(cardSymbol);
    var jokers = s.filter(function (x) { return x === 3; }).length;
    if (jokers >= 1) return true;
    if (s[0] === s[1] && s[1] === s[2]) return true;
    if (s[0] !== s[1] && s[1] !== s[2] && s[0] !== s[2]) return true;
    return false;
  }
  function hasValidSet(cards) {
    for (var i = 0; i < cards.length; i++) for (var j = i + 1; j < cards.length; j++) for (var k = j + 1; k < cards.length; k++)
      if (isValidSet([cards[i], cards[j], cards[k]])) return true;
    return false;
  }

  var MISSIONS = [
    { id: 'na_af', text: 'Kuzey Amerika ve Afrika\'yı tamamen ele geçir.', conts: ['na', 'af'] },
    { id: 'na_au', text: 'Kuzey Amerika ve Avustralya\'yı tamamen ele geçir.', conts: ['na', 'au'] },
    { id: 'as_sa', text: 'Asya ve Güney Amerika\'yı tamamen ele geçir.', conts: ['as', 'sa'] },
    { id: 'as_af', text: 'Asya ve Afrika\'yı tamamen ele geçir.', conts: ['as', 'af'] },
    { id: 'eu_sa_x', text: 'Avrupa, Güney Amerika ve istediğin bir kıtayı daha tamamen ele geçir.', conts: ['eu', 'sa'], extra: 1 },
    { id: 'eu_au_x', text: 'Avrupa, Avustralya ve istediğin bir kıtayı daha tamamen ele geçir.', conts: ['eu', 'au'], extra: 1 },
    { id: 't24', text: '24 bölgeyi ele geçir.', terr: 24 },
    { id: 't18x2', text: 'Her birinde en az 2 ordu olacak şekilde 18 bölgeyi ele geçir.', terr: 18, min: 2 }
  ];

  function log(st, msg) { st.log.push({ t: Date.now(), m: msg }); if (st.log.length > 80) st.log.splice(0, st.log.length - 80); }
  function P(st, i) { return st.players[i]; }

  // ---------------- Bilgi Savaşı (soru havuzu) ----------------
  var QUIZ_TURN_MS = 20000, QUIZ_DUEL_MS = 15000, DUELS_PER_TURN = 2, QUIZ_BONUS = 3, DUEL_LOSS = 2;
  var BOT_ACC = { kolay: 0.45, orta: 0.6, zor: 0.75 };
  function bank() { return root.FETIH_Q || []; }
  var permCache = {};
  function perm(seed, n) {
    var k = seed + ':' + n; if (permCache[k]) return permCache[k];
    var a = []; for (var i = 0; i < n; i++) a.push(i);
    var x = seed >>> 0;
    function r() { x = (x + 0x6D2B79F5) >>> 0; var t = x; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    for (var j = n - 1; j > 0; j--) { var m = Math.floor(r() * (j + 1)); var tt = a[j]; a[j] = a[m]; a[m] = tt; }
    permCache[k] = a; return a;
  }
  function nextQuestion(st) {
    var n = bank().length; if (!n) return null;
    if (st.qSeed == null) st.qSeed = rnd(2147483647);
    st.qPos = (st.qPos || 0);
    var qi = perm(st.qSeed, n)[st.qPos % n]; st.qPos++;
    return { qi: qi, ord: shuffle([0, 1, 2, 3]) };
  }
  function quizOn(st) { return !!(st.settings && st.settings.quiz) && bank().length > 0; }
  function autoAnswer(st, idx, quiz) {
    var p = st.players[idx];
    var acc = p.neutral ? 0.5 : (BOT_ACC[p.level || 'orta'] || 0.6);
    var ok = Math.random() < acc;
    var ch = ok ? quiz.ord.indexOf(0) : quiz.ord.indexOf(1 + rnd(3));
    quiz.ans[idx] = { ch: ch, ms: 3000 + rnd(9000) };
  }
  function makeQuiz(st, kind, players, ms) {
    var q = nextQuestion(st); if (!q) return null;
    var quiz = { id: Math.random().toString(36).slice(2, 9), kind: kind, qi: q.qi, ord: q.ord, players: players, ans: {}, at: Date.now(), deadline: Date.now() + ms };
    players.forEach(function (i) { var p = st.players[i]; if (p.bot || p.neutral) autoAnswer(st, i, quiz); });
    return quiz;
  }
  function botTakeover(st, i) {
    var qz = st.quiz; if (!qz || qz.players.indexOf(i) === -1 || qz.ans[i]) return;
    autoAnswer(st, i, qz);
    if (qz.players.every(function (k) { return qz.ans[k]; })) resolveQuiz(st);
  }
  function isRight(quiz, i) { var a = quiz.ans[i]; return !!a && a.ch != null && quiz.ord[a.ch] === 0; }
  function resolveQuiz(st) {
    var qz = st.quiz; if (!qz) return;
    st.quiz = null;
    var res = { id: qz.id, kind: qz.kind, qi: qz.qi, ord: qz.ord, players: qz.players, ans: qz.ans, right: {}, at: Date.now() };
    qz.players.forEach(function (i) {
      res.right[i] = isRight(qz, i);
      if (st.stats && st.stats[i]) { st.stats[i].qn = (st.stats[i].qn || 0) + 1; if (res.right[i]) st.stats[i].qok = (st.stats[i].qok || 0) + 1; }
    });
    var q = bank()[qz.qi] || { o: ['?'] };
    if (qz.kind === 'turn') {
      var me = qz.players[0];
      if (res.right[me]) { st.reinforcements += QUIZ_BONUS; res.text = pname(st, me) + ' doğru bildi: +' + QUIZ_BONUS + ' ordu!'; }
      else res.text = pname(st, me) + (qz.ans[me] ? ' yanlış cevap verdi.' : ' süreyi kaçırdı.') + ' Doğru cevap: ' + q.o[0];
      log(st, '📜 Tur sorusu — ' + res.text);
    } else {
      var A = qz.players[0], D = qz.players[1], ra = res.right[A], rd = res.right[D], winner = null;
      if (ra && rd) winner = (qz.ans[A].ms || 99999) <= (qz.ans[D].ms || 99999) ? A : D;
      else if (ra) winner = A; else if (rd) winner = D;
      res.from = qz.from; res.to = qz.to; res.winner = winner;
      var tn = MAP.territories[qz.to].name, fn = MAP.territories[qz.from].name;
      if (winner === null) res.text = 'İkisi de bilemedi, kimse kayıp vermedi. Doğru cevap: ' + q.o[0];
      else if (winner === A && st.owner[qz.to] === D) {
        var lossD = Math.min(DUEL_LOSS, st.armies[qz.to]);
        st.armies[qz.to] -= lossD;
        if (st.stats) { st.stats[A].kill += lossD; if (st.stats[D]) st.stats[D].lost += lossD; }
        res.text = pname(st, A) + (ra && rd ? ' daha hızlı bildi' : ' bildi') + ': ' + tn + ' ' + lossD + ' ordu kaybetti.';
        if (st.armies[qz.to] <= 0) { log(st, '⚔️ Bilgi düellosu — ' + res.text); st.qLast = res; conquer(st, qz.from, qz.to, 1); checkWin(st); return; }
      } else if (winner === D) {
        var lossA = Math.max(0, Math.min(DUEL_LOSS, st.armies[qz.from] - 1));
        st.armies[qz.from] -= lossA;
        if (st.stats) { st.stats[A].lost += lossA; if (st.stats[D]) st.stats[D].kill += lossA; }
        res.text = pname(st, D) + (ra && rd ? ' daha hızlı bildi' : ' bildi') + ': ' + fn + ' ' + lossA + ' ordu kaybetti.';
      } else res.text = 'Düello sonuçlandı.';
      log(st, '⚔️ Bilgi düellosu — ' + res.text);
    }
    st.qLast = res;
  }
  function pname(st, i) { return st.players[i] ? st.players[i].name : '?'; }

  function newRoom(hostId, hostName) {
    return {
      v: 1, phase: 'lobby', hostId: hostId,
      settings: { mode: 'classic', setup: 'manual', turnTime: 120 },
      players: [{ id: hostId, name: hostName, color: COLORS[0].key, alive: true, cards: [] }],
      log: [], created: Date.now()
    };
  }

  function playersOwned(st, idx) { var n = 0; for (var t in st.owner) if (st.owner[t] === idx) n++; return n; }
  function territoriesOf(st, idx) { return MAP.order.filter(function (t) { return st.owner[t] === idx; }); }
  function ownsContinent(st, idx, c) { return MAP.continents[c].territories.every(function (t) { return st.owner[t] === idx; }); }
  function continentBonus(st, idx) {
    var b = 0, list = [];
    for (var c in MAP.continents) if (ownsContinent(st, idx, c)) { b += MAP.continents[c].bonus; list.push(c); }
    return { bonus: b, list: list };
  }
  function calcReinforcements(st, idx) {
    var n = Math.max(3, Math.floor(playersOwned(st, idx) / 3));
    return n + continentBonus(st, idx).bonus;
  }

  function nextActive(st, from) {
    var n = st.players.length;
    for (var k = 1; k <= n; k++) {
      var i = (from + k) % n;
      var p = st.players[i];
      if (p.alive && !p.neutral) return i;
    }
    return from;
  }
  function nextSetup(st, from) {
    // kurulumda sıradaki (yerleştirecek ordusu olan, tarafsız olmayan) oyuncu
    var n = st.players.length;
    for (var k = 1; k <= n; k++) {
      var i = (from + k) % n;
      if (!st.players[i].neutral && st.setupLeft[i] > 0) return i;
    }
    return -1;
  }

  function startTurn(st, idx) {
    st.turn = idx;
    st.turnStarted = Date.now();
    st.stage = 'reinforce';
    st.midTurn = false;
    st.conquered = false;
    st.fortified = false;
    st.sel = null; st.pending = null; st.lastRoll = null;
    st.quiz = null; st.duels = 0;
    var r = calcReinforcements(st, idx);
    st.reinforcements = r;
    var cb = continentBonus(st, idx);
    var extra = cb.list.length ? ' (kıta bonusu: ' + cb.list.map(function (c) { return MAP.continents[c].name; }).join(', ') + ')' : '';
    log(st, pname(st, idx) + ' turuna başladı: ' + r + ' takviye' + extra + '.');
    if (st.turnCount != null) st.turnCount++;
    if (quizOn(st) && st.phase === 'play') {
      var qz = makeQuiz(st, 'turn', [idx], QUIZ_TURN_MS);
      if (qz) { st.quiz = qz; if (st.players[idx].bot) resolveQuiz(st); }
    }
  }

  function beginPlay(st) {
    st.phase = 'play';
    st.turnCount = 0;
    var first = st.players[0].neutral ? nextActive(st, 0) : 0;
    startTurn(st, first);
  }

  function assignMissions(st) {
    var colorsInPlay = st.players.map(function (p) { return p.color; });
    var pool = MISSIONS.map(function (m) { return clone(m); });
    colorsInPlay.forEach(function (c) {
      pool.push({ id: 'kill_' + c, text: colorOf(c).name + ' orduları tamamen yok et. (Bu renk sensen ya da başkası yok ederse: 24 bölge ele geçir.)', kill: c });
    });
    pool = shuffle(pool);
    st.players.forEach(function (p) { p.mission = pool.pop(); });
  }

  function startGame(st) {
    var humans = st.players.length;
    if (humans < 2 || humans > 6) throw new Error('2-6 oyuncu gerekli');
    st.players = shuffle(st.players);
    st.players.forEach(function (p) { p.alive = true; p.cards = []; p.neutral = false; });
    var two = humans === 2;
    if (two) {
      st.settings.setup = 'random';
      if (st.settings.mode === 'mission') st.settings.mode = 'classic';
      st.players.push({ id: 'neutral', name: 'Tarafsız', color: 'notr', alive: true, cards: [], neutral: true });
    }
    st.owner = {}; st.armies = {};
    st.tradeCount = 0;
    st.stats = st.players.map(function () { return { rolls: 0, conq: 0, kill: 0, lost: 0, elim: 0, trades: 0 }; });
    st.turnStarted = Date.now();
    st.deck = shuffle(MAP.order.concat(['joker1', 'joker2']));
    st.discard = [];
    st.winner = null;
    st.qSeed = rnd(2147483647); st.qPos = 0; st.quiz = null; st.qLast = null;
    var start = START_ARMIES[humans];
    st.setupLeft = st.players.map(function () { return start; });
    if (st.settings.mode === 'mission') assignMissions(st);
    log(st, 'Oyun başladı! Sıra: ' + st.players.filter(function (p) { return !p.neutral; }).map(function (p) { return p.name; }).join(' → '));

    if (st.settings.setup === 'manual') {
      st.phase = 'claim';
      st.turn = 0;
    } else {
      // bölgeleri dağıt
      var terr = shuffle(MAP.order);
      terr.forEach(function (t, i) { var o = i % st.players.length; st.owner[t] = o; st.armies[t] = 1; st.setupLeft[o]--; });
      // kalan orduları rastgele yerleştir
      st.players.forEach(function (p, i) { autoPlace(st, i, st.setupLeft[i]); st.setupLeft[i] = 0; });
      log(st, 'Bölgeler ve ordular rastgele dağıtıldı.');
      beginPlay(st);
    }
    st.phase === 'claim' && log(st, 'Bölge seçimi: sırayla boş bir bölgeye tıklayın.');
    return st;
  }

  function autoPlace(st, idx, n) {
    var mine = territoriesOf(st, idx);
    if (!mine.length) return;
    // sınır bölgelerine ağırlık ver
    var border = mine.filter(function (t) { return MAP.territories[t].adj.some(function (a) { return st.owner[a] !== idx; }); });
    var pool = border.length ? border : mine;
    for (var k = 0; k < n; k++) { var t = pool[rnd(pool.length)]; st.armies[t]++; }
  }

  function connected(st, idx, from, to) {
    if (from === to) return false;
    var seen = {}; seen[from] = 1; var q = [from];
    while (q.length) {
      var c = q.shift();
      var adj = MAP.territories[c].adj;
      for (var i = 0; i < adj.length; i++) {
        var a = adj[i];
        if (seen[a] || st.owner[a] !== idx) continue;
        if (a === to) return true;
        seen[a] = 1; q.push(a);
      }
    }
    return false;
  }

  function drawCard(st, idx) {
    if (!st.deck.length) { st.deck = shuffle(st.discard); st.discard = []; }
    if (!st.deck.length) return;
    st.players[idx].cards.push(st.deck.pop());
  }

  function missionDone(st, idx) {
    var p = st.players[idx], m = p.mission;
    if (!m) return false;
    if (m.kill) {
      var victimIdx = -1;
      st.players.forEach(function (q, i) { if (q.color === m.kill) victimIdx = i; });
      if (victimIdx === -1 || victimIdx === idx || (st.players[victimIdx].eliminatedBy != null && st.players[victimIdx].eliminatedBy !== idx)) {
        return playersOwned(st, idx) >= 24;
      }
      return !st.players[victimIdx].alive && st.players[victimIdx].eliminatedBy === idx;
    }
    if (m.terr) {
      var list = territoriesOf(st, idx).filter(function (t) { return st.armies[t] >= (m.min || 1); });
      return list.length >= m.terr;
    }
    if (m.conts) {
      if (!m.conts.every(function (c) { return ownsContinent(st, idx, c); })) return false;
      if (m.extra) {
        var others = Object.keys(MAP.continents).filter(function (c) { return m.conts.indexOf(c) === -1 && ownsContinent(st, idx, c); });
        return others.length >= m.extra;
      }
      return true;
    }
    return false;
  }

  function checkWin(st) {
    var idx = st.turn;
    var others = st.players.filter(function (p, i) { return i !== idx && p.alive && !p.neutral; });
    if (!others.length) { win(st, idx, 'Tüm rakipleri yok etti!'); return true; }
    if (st.settings.mode === 'mission' && missionDone(st, idx)) { win(st, idx, 'Gizli görevini tamamladı: ' + st.players[idx].mission.text); return true; }
    return false;
  }
  function win(st, idx, why) {
    st.phase = 'over'; st.winner = idx; st.winReason = why;
    log(st, '🏆 ' + pname(st, idx) + ' KAZANDI! ' + why);
  }

  function rollDice(n) { var a = []; for (var i = 0; i < n; i++) a.push(1 + rnd(6)); return a.sort(function (x, y) { return y - x; }); }

  function doAttackRoll(st, from, to, dice) {
    var me = st.turn;
    var ad = Math.min(dice, 3, st.armies[from] - 1);
    var dd = Math.min(2, st.armies[to]);
    var a = rollDice(ad), d = rollDice(dd);
    var al = 0, dl = 0;
    for (var i = 0; i < Math.min(ad, dd); i++) { if (a[i] > d[i]) dl++; else al++; }
    st.armies[from] -= al; st.armies[to] -= dl;
    if (st.stats) { var sa = st.stats[me], sd = st.stats[st.owner[to]]; sa.rolls++; sa.kill += dl; sa.lost += al; if (sd) { sd.kill += al; sd.lost += dl; } }
    st.lastRoll = { from: from, to: to, a: a, d: d, al: al, dl: dl, by: me, def: st.owner[to] };
    if (st.armies[to] <= 0) {
      conquer(st, from, to, ad);
      return true;
    }
    return false;
  }

  function conquer(st, from, to, diceUsed) {
    var me = st.turn, victim = st.owner[to];
    st.owner[to] = me; st.armies[to] = 0;
    st.conquered = true;
    if (st.stats) st.stats[me].conq++;
    var min = Math.min(diceUsed, st.armies[from] - 1), max = st.armies[from] - 1;
    st.pending = { from: from, to: to, min: Math.max(1, min), max: max };
    st.stage = 'occupy';
    log(st, pname(st, me) + ', ' + MAP.territories[to].name + ' bölgesini ele geçirdi.');
    if (playersOwned(st, victim) === 0) {
      var v = st.players[victim];
      v.alive = false; v.eliminatedBy = me;
      if (st.stats) st.stats[me].elim++;
      log(st, '💀 ' + v.name + ' oyundan elendi (' + pname(st, me) + ' tarafından).');
      if (!v.neutral && v.cards.length) {
        st.players[me].cards = st.players[me].cards.concat(v.cards);
        log(st, pname(st, me) + ', ' + v.name + '\'in ' + v.cards.length + ' kartını aldı.');
        v.cards = [];
      }
    }
  }

  function tradeCards(st, idx, cards) {
    var p = st.players[idx];
    cards.forEach(function (c) { if (p.cards.indexOf(c) === -1) throw new Error('Kart sende yok'); });
    if (new Set(cards).size !== 3) throw new Error('3 farklı kart seç');
    if (!isValidSet(cards)) throw new Error('Geçersiz set');
    var val = tradeValue(st.tradeCount);
    st.tradeCount++;
    if (st.stats && st.stats[idx]) st.stats[idx].trades++;
    p.cards = p.cards.filter(function (c) { return cards.indexOf(c) === -1; });
    st.discard = st.discard.concat(cards);
    st.reinforcements += val;
    var msg = pname(st, idx) + ' kart takası yaptı: +' + val + ' ordu.';
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.indexOf('joker') !== 0 && st.owner[c] === idx) {
        st.armies[c] += 2;
        msg += ' (' + MAP.territories[c].name + ' kartı eşleşti: +2 ordu oraya)';
        break;
      }
    }
    log(st, msg);
  }

  // ---------------- Eylem uygulayıcı ----------------
  function apply(state, actorId, a) {
    var st = clone(state);
    var actorIdx = -1;
    st.players.forEach(function (p, i) { if (p.id === actorId) actorIdx = i; });
    var isHost = st.hostId === actorId;
    function need(c, m) { if (!c) throw new Error(m); }

    switch (a.type) {
      // --- lobi ---
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı, katılım kapalı');
        if (actorIdx !== -1) { st.players[actorIdx].name = a.name; return st; }
        need(st.players.length < 6, 'Oda dolu (en fazla 6)');
        var used = st.players.map(function (p) { return p.color; });
        var color = COLORS.filter(function (c) { return used.indexOf(c.key) === -1; })[0].key;
        st.players.push({ id: actorId, name: a.name, color: color, alive: true, cards: [] });
        log(st, a.name + ' odaya katıldı.');
        return st;
      }
      case 'leave': {
        need(st.phase === 'lobby' && actorIdx !== -1, '');
        log(st, pname(st, actorIdx) + ' odadan ayrıldı.');
        st.players.splice(actorIdx, 1);
        if (isHost && st.players.length) st.hostId = st.players[0].id;
        return st;
      }
      case 'kick': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        st.players = st.players.filter(function (p) { return p.id !== a.id || p.id === st.hostId; });
        return st;
      }
      case 'color': {
        need(st.phase === 'lobby' && actorIdx !== -1, '');
        need(!st.players.some(function (p) { return p.color === a.color; }), 'Bu renk alınmış');
        st.players[actorIdx].color = a.color;
        return st;
      }
      case 'addBot': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        need(st.players.length < 6, 'Oda dolu (en fazla 6)');
        var usedC = st.players.map(function (p) { return p.color; });
        var bc = COLORS.filter(function (c) { return usedC.indexOf(c.key) === -1; })[0].key;
        var usedN = st.players.map(function (p) { return p.name; });
        var bn = BOT_NAMES.filter(function (n) { return usedN.indexOf(n) === -1; })[0] || ('Bot ' + st.players.length);
        st.players.push({ id: 'bot_' + Math.random().toString(36).slice(2, 9), name: bn, color: bc, alive: true, cards: [], bot: true, level: a.level || 'orta' });
        log(st, bn + ' (bilgisayar) odaya eklendi.');
        return st;
      }
      case 'botLevel': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        need(['kolay', 'orta', 'zor'].indexOf(a.level) !== -1, '');
        st.players.forEach(function (p) { if (p.id === a.id && p.bot) p.level = a.level; });
        return st;
      }
      case 'settings': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu');
        if (a.mode) st.settings.mode = a.mode;
        if (a.setup) st.settings.setup = a.setup;
        if (a.turnTime != null) st.settings.turnTime = a.turnTime | 0;
        if (a.quiz != null) st.settings.quiz = !!a.quiz;
        return st;
      }
      case 'start': {
        need(st.phase === 'lobby' && isHost, 'Sadece kurucu başlatabilir');
        var sg = startGame(st);
        // Soru sırası cihazda kaldığı yerden devam eder: oyunlar arasında aynı sorular gelmez
        if (a.qc && typeof a.qc.s === 'number' && typeof a.qc.p === 'number' && a.qc.p >= 0) { sg.qSeed = a.qc.s >>> 0; sg.qPos = Math.floor(a.qc.p); }
        return sg;
      }
      case 'claimSeat': {
        // cihaz değiştiren oyuncu koltuğunu geri alır
        need(st.phase !== 'lobby', '');
        var seat = st.players[a.seat];
        need(seat && !seat.neutral && (!seat.bot || seat.wasHuman), 'Geçersiz');
        need(!st.players.some(function (p) { return p.id === actorId; }), 'Zaten oyundasın');
        need((st.kicked || []).indexOf(actorId) === -1, 'Kurucu seni bu oyundan çıkardı');
        if (seat.id === st.hostId || st.players.every(function (p) { return p.bot || p.neutral || p === seat; })) st.hostId = actorId;
        seat.id = actorId;
        if (seat.wasHuman) { seat.bot = false; delete seat.wasHuman; }
        log(st, seat.name + ' yeni bir cihazdan bağlandı.');
        return st;
      }
      case 'quit': {
        // oyun sırasında çıkan oyuncunun yerini bilgisayar alır
        need(st.phase !== 'lobby' && actorIdx !== -1, '');
        var qp = st.players[actorIdx];
        need(!qp.bot && !qp.neutral, '');
        qp.bot = true; qp.level = qp.level || 'orta'; qp.wasHuman = true; qp.id = 'bot_' + Math.random().toString(36).slice(2, 9);
        log(st, '🚪 ' + qp.name + ' oyundan ayrıldı, yerini bilgisayar aldı.');
        botTakeover(st, actorIdx);
        if (isHost) {
          var nh = st.players.filter(function (p) { return !p.bot && !p.neutral; })[0];
          if (nh) { st.hostId = nh.id; log(st, nh.name + ' artık oda kurucusu.'); }
          else st.hostId = qp.id;
        }
        return st;
      }
      case 'kickPlayer': {
        need(isHost && st.phase !== 'lobby' && st.phase !== 'over', 'Sadece kurucu');
        var ki = -1; st.players.forEach(function (p, i) { if (p.id === a.id) ki = i; });
        need(ki !== -1 && st.players[ki].id !== st.hostId && !st.players[ki].neutral, 'Geçersiz oyuncu');
        var kp = st.players[ki];
        need(kp.alive, 'Bu oyuncu zaten elendi');
        st.kicked = (st.kicked || []).concat(kp.bot ? [] : [kp.id]);
        kp.bot = true; kp.level = kp.level || 'orta'; kp.wasHuman = false; kp.id = 'bot_' + Math.random().toString(36).slice(2, 9);
        log(st, '⛔ ' + kp.name + ' kurucu tarafından oyundan atıldı, yerini bilgisayar aldı.');
        botTakeover(st, ki);
        return st;
      }
      case 'newGame': {
        need(isHost && st.phase !== 'lobby', 'Sadece kurucu');
        var keep = st.players.filter(function (p) { return !p.neutral && !p.wasHuman; }).map(function (p) { return { id: p.id, name: p.name, color: p.color, alive: true, cards: [], bot: p.bot, level: p.level }; });
        var fresh = { v: 1, phase: 'lobby', hostId: st.hostId, settings: st.settings, players: keep, log: [], created: Date.now() };
        log(fresh, st.phase === 'over' ? 'Yeni oyun için lobiye dönüldü.' : 'Kurucu oyunu yeniden başlattı.');
        return fresh;
      }
      case 'skipTurn': {
        need(isHost && st.phase === 'play', 'Sadece kurucu');
        log(st, 'Kurucu, ' + pname(st, st.turn) + ' sırasını atladı.');
        startTurn(st, nextActive(st, st.turn));
        return st;
      }
      case 'answer': {
        need(st.phase === 'play' && st.quiz && st.quiz.id === a.qid, 'Soru artık geçerli değil');
        need(actorIdx !== -1 && st.quiz.players.indexOf(actorIdx) !== -1, 'Bu soru sana sorulmadı');
        need(!st.quiz.ans[actorIdx], 'Zaten cevapladın');
        var ch = a.ch | 0; need(ch >= 0 && ch < 4, 'Geçersiz seçenek');
        st.quiz.ans[actorIdx] = { ch: ch, ms: Math.max(0, Math.min(60000, a.ms | 0)) };
        if (st.quiz.players.every(function (i) { return st.quiz.ans[i]; })) resolveQuiz(st);
        return st;
      }
      case 'qTimeout': {
        need(st.phase === 'play' && st.quiz && st.quiz.id === a.qid, 'Soru artık geçerli değil');
        need(Date.now() >= st.quiz.deadline - 1500, 'Süre dolmadı');
        resolveQuiz(st);
        return st;
      }
      case 'timeout': {
        var lim = (st.settings.turnTime | 0) * 1000;
        need(lim > 0 && (st.phase === 'claim' || st.phase === 'place' || st.phase === 'play'), '');
        need(a.turnStarted === st.turnStarted && Date.now() - st.turnStarted >= lim - 3000, 'Süre dolmadı');
        forceFinish(st);
        return st;
      }
    }

    // --- kurulum ---
    if (st.phase === 'claim') {
      need(a.type === 'claim', 'Geçersiz eylem');
      need(actorIdx === st.turn, 'Sıra sende değil');
      need(st.owner[a.t] == null, 'Bu bölge alınmış');
      st.owner[a.t] = actorIdx; st.armies[a.t] = 1; st.setupLeft[actorIdx]--;
      if (Object.keys(st.owner).length === 42) {
        st.phase = 'place';
        log(st, 'Tüm bölgeler seçildi. Şimdi kalan orduları sırayla yerleştirin.');
        var n0 = st.setupLeft[0] > 0 ? 0 : nextSetup(st, 0);
        if (n0 === -1) beginPlay(st); else { st.turn = n0; st.turnStarted = Date.now(); }
      } else {
        st.turn = (st.turn + 1) % st.players.length;
        st.turnStarted = Date.now();
      }
      return st;
    }
    if (st.phase === 'place') {
      need(actorIdx === st.turn, 'Sıra sende değil');
      if (a.type === 'place') {
        need(st.owner[a.t] === actorIdx, 'Kendi bölgene yerleştir');
        st.armies[a.t]++; st.setupLeft[actorIdx]--;
      } else if (a.type === 'autoPlaceRest') {
        autoPlace(st, actorIdx, st.setupLeft[actorIdx]);
        log(st, pname(st, actorIdx) + ' kalan ordularını otomatik dağıttı.');
        st.setupLeft[actorIdx] = 0;
      } else throw new Error('Geçersiz eylem');
      var nx = nextSetup(st, st.turn);
      if (nx === -1) { log(st, 'Kurulum tamamlandı. Savaş başlasın!'); beginPlay(st); }
      else { if (nx !== st.turn) st.turnStarted = Date.now(); st.turn = nx; }
      return st;
    }

    need(st.phase === 'play', 'Oyun aktif değil');
    need(actorIdx === st.turn, 'Sıra sende değil');
    var me = actorIdx, p = st.players[me];
    need(!st.quiz, st.quiz && st.quiz.kind === 'duel' ? 'Düello sürüyor, cevapları bekle' : 'Önce tur sorusunu cevapla');

    switch (a.type) {
      case 'duel': {
        need(quizOn(st), 'Bilgi Savaşı kapalı');
        need(st.stage === 'attack', 'Düello sadece saldırı aşamasında');
        need((st.duels || 0) < DUELS_PER_TURN, 'Bu tur en fazla ' + DUELS_PER_TURN + ' düello yapabilirsin');
        need(st.owner[a.from] === me && st.owner[a.to] !== me && st.owner[a.to] != null, 'Geçersiz hedef');
        need(MAP.territories[a.from].adj.indexOf(a.to) !== -1, 'Bölgeler komşu değil');
        need(st.armies[a.from] >= 2, 'Düello için en az 2 ordu gerekir');
        var dz = makeQuiz(st, 'duel', [me, st.owner[a.to]], QUIZ_DUEL_MS);
        need(dz, 'Soru bulunamadı');
        dz.from = a.from; dz.to = a.to;
        st.quiz = dz; st.duels = (st.duels || 0) + 1;
        log(st, '⚔️ ' + pname(st, me) + ', ' + MAP.territories[a.to].name + ' (' + pname(st, st.owner[a.to]) + ') için bilgi düellosu başlattı!');
        return st;
      }
      case 'trade': {
        need(st.stage === 'reinforce', 'Kart takası sadece takviye aşamasında');
        tradeCards(st, me, a.cards);
        return st;
      }
      case 'place': {
        need(st.stage === 'reinforce', 'Takviye aşamasında değilsin');
        need(st.owner[a.t] === me, 'Kendi bölgene yerleştir');
        var n = Math.max(1, Math.min(a.n || 1, st.reinforcements));
        need(st.reinforcements > 0, 'Yerleştirecek ordun kalmadı');
        st.armies[a.t] += n; st.reinforcements -= n;
        if (st.settings.mode === 'mission') checkWin(st);
        return st;
      }
      case 'toAttack': {
        need(st.stage === 'reinforce', '');
        need(st.reinforcements === 0, 'Önce tüm takviyeleri yerleştir');
        need(p.cards.length < 5, '5 veya daha fazla kartın var: önce takas yapmalısın');
        st.stage = 'attack'; st.midTurn = false;
        return st;
      }
      case 'attack': {
        need(st.stage === 'attack', 'Saldırı aşamasında değilsin');
        need(st.owner[a.from] === me && st.owner[a.to] !== me, 'Geçersiz hedef');
        need(MAP.territories[a.from].adj.indexOf(a.to) !== -1, 'Bölgeler komşu değil');
        need(st.armies[a.from] >= 2, 'Saldırmak için en az 2 ordu gerekir');
        var dice = Math.max(1, Math.min(a.dice || 3, 3, st.armies[a.from] - 1));
        var startA = st.armies[a.from], startD = st.armies[a.to], defName = pname(st, st.owner[a.to]);
        var won = false, rolls = 0;
        if (a.blitz) {
          while (st.armies[a.from] >= 2 && !won && rolls < 500) {
            won = doAttackRoll(st, a.from, a.to, Math.min(dice, st.armies[a.from] - 1)); rolls++;
            if (!won && a.stopAt && st.armies[a.from] <= a.stopAt) break;
          }
        } else { won = doAttackRoll(st, a.from, a.to, dice); rolls = 1; }
        st.lastRoll.rolls = rolls;
        st.lastRoll.lostA = startA - st.armies[a.from];
        st.lastRoll.lostD = startD - Math.max(0, st.armies[a.to]);
        if (!won) log(st, pname(st, me) + ' → ' + MAP.territories[a.to].name + ' (' + defName + '): saldıran ' + st.lastRoll.lostA + ', savunan ' + st.lastRoll.lostD + ' kayıp' + (rolls > 1 ? ' (' + rolls + ' atış)' : '') + '.');
        if (won) checkWin(st);
        return st;
      }
      case 'occupy': {
        need(st.stage === 'occupy' && st.pending, '');
        var pd = st.pending;
        var m = Math.max(pd.min, Math.min(pd.max, a.n | 0));
        st.armies[pd.from] -= m; st.armies[pd.to] += m;
        st.pending = null;
        if (p.cards.length >= 6) {
          st.stage = 'reinforce'; st.midTurn = true; st.reinforcements = 0;
          log(st, pname(st, me) + ' 6+ karta ulaştı: hemen takas yapmalı.');
        } else st.stage = 'attack';
        if (st.phase === 'play' && st.settings.mode === 'mission') checkWin(st);
        return st;
      }
      case 'toFortify': {
        need(st.stage === 'attack', '');
        st.stage = 'fortify';
        return st;
      }
      case 'fortify': {
        need(st.stage === 'fortify' || st.stage === 'attack', 'Tahkim aşamasında değilsin');
        need(!st.fortified, 'Bu tur zaten tahkim yaptın');
        need(st.owner[a.from] === me && st.owner[a.to] === me, 'Kendi bölgelerin arasında taşıyabilirsin');
        need(connected(st, me, a.from, a.to), 'Bölgeler senin topraklarınla bağlı değil');
        var k = a.n | 0;
        need(k >= 1 && k <= st.armies[a.from] - 1, 'Geçersiz sayı');
        st.armies[a.from] -= k; st.armies[a.to] += k;
        st.fortified = true;
        log(st, pname(st, me) + ' tahkim: ' + MAP.territories[a.from].name + ' → ' + MAP.territories[a.to].name + ' (' + k + ' ordu).');
        if (st.settings.mode === 'mission' && checkWin(st)) return st;
        endTurn(st);
        return st;
      }
      case 'endTurn': {
        need(st.stage === 'attack' || st.stage === 'fortify', 'Önce takviyeleri yerleştir');
        endTurn(st);
        return st;
      }
    }
    throw new Error('Bilinmeyen eylem');
  }

  // Süre dolunca: sıradaki oyuncunun hamlesini otomatik tamamla
  function forceFinish(st) {
    var me = st.turn, nm = pname(st, me);
    if (st.phase === 'claim') {
      var free = MAP.order.filter(function (t) { return st.owner[t] == null; });
      log(st, '⏰ ' + nm + ' süresi doldu, bölge rastgele seçildi.');
      var ft = free[rnd(free.length)];
      st.owner[ft] = me; st.armies[ft] = 1; st.setupLeft[me]--;
      if (Object.keys(st.owner).length === 42) {
        st.phase = 'place';
        var n0 = st.setupLeft[0] > 0 ? 0 : nextSetup(st, 0);
        if (n0 === -1) beginPlay(st); else st.turn = n0;
      } else st.turn = (st.turn + 1) % st.players.length;
      st.turnStarted = Date.now();
      return;
    }
    if (st.phase === 'place') {
      autoPlace(st, me, st.setupLeft[me]); st.setupLeft[me] = 0;
      log(st, '⏰ ' + nm + ' süresi doldu, ordular otomatik yerleştirildi.');
      var nx = nextSetup(st, me);
      if (nx === -1) beginPlay(st); else { st.turn = nx; st.turnStarted = Date.now(); }
      return;
    }
    var p = st.players[me];
    if (st.quiz) { resolveQuiz(st); if (st.phase !== 'play') return; }
    if (st.stage === 'occupy' && st.pending) {
      st.armies[st.pending.from] -= st.pending.min; st.armies[st.pending.to] += st.pending.min; st.pending = null; st.stage = 'attack';
    }
    if (st.stage === 'reinforce') {
      while (p.cards.length >= 5) {
        var c = p.cards, done = false;
        for (var i = 0; i < c.length && !done; i++) for (var j = i + 1; j < c.length && !done; j++) for (var k = j + 1; k < c.length && !done; k++)
          if (isValidSet([c[i], c[j], c[k]])) { tradeCards(st, me, [c[i], c[j], c[k]]); done = true; }
        if (!done) break;
      }
      autoPlace(st, me, st.reinforcements); st.reinforcements = 0;
    }
    log(st, '⏰ ' + nm + ' süresi doldu, tur otomatik bitirildi.');
    if (st.conquered) drawCard(st, me);
    startTurn(st, nextActive(st, me));
  }

  function endTurn(st) {
    var me = st.turn;
    if (st.settings.mode === 'mission' && checkWin(st)) return;
    if (st.conquered) { drawCard(st, me); log(st, pname(st, me) + ' bir kart çekti.'); }
    startTurn(st, nextActive(st, me));
  }

  var api = {
    COLORS: COLORS, NEUTRAL: NEUTRAL, SYMBOLS: SYMBOLS, START_ARMIES: START_ARMIES,
    colorOf: colorOf, cardSymbol: cardSymbol, tradeValue: tradeValue, isValidSet: isValidSet, hasValidSet: hasValidSet,
    newRoom: newRoom, apply: apply, calcReinforcements: calcReinforcements, playersOwned: playersOwned,
    connected: connected, ownsContinent: ownsContinent, BOT_NAMES: BOT_NAMES, continentBonus: continentBonus, missionDone: missionDone, territoriesOf: territoriesOf,
    QUIZ: { TURN_MS: QUIZ_TURN_MS, DUEL_MS: QUIZ_DUEL_MS, DUELS: DUELS_PER_TURN, BONUS: QUIZ_BONUS, LOSS: DUEL_LOSS }, bank: bank, perm: perm, quizOn: quizOn
  };
  root.FetihEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
