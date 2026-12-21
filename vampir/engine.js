/* VAMPİR KÖYLÜ — saf oyun motoru. apply(state, actorId, action) -> yeni state */
(function (root, factory) {
  var api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.VampirEngine = api;
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  var COLORS = [
    { key: 'kirmizi', hex: '#e0484d' }, { key: 'mavi', hex: '#4a8fe0' }, { key: 'yesil', hex: '#3fb36b' },
    { key: 'sari', hex: '#e6b730' }, { key: 'mor', hex: '#9a63e0' }, { key: 'turuncu', hex: '#ee8a3a' },
    { key: 'pembe', hex: '#e66aa8' }, { key: 'turkuaz', hex: '#2fc0c0' }, { key: 'kahve', hex: '#a9744f' },
    { key: 'gri', hex: '#9aa3ad' }, { key: 'lacivert', hex: '#5866c9' }, { key: 'zeytin', hex: '#8f9c3c' }
  ];
  var AVATARS = ['🧔', '👩', '👨‍🌾', '👵', '🧑‍🍳', '👨‍🦰', '👩‍🦱', '🧓', '👱', '👩‍🌾', '🧕', '👨‍🔧'];
  var BOT_NAMES = ['Hasan Usta', 'Fadime Nine', 'Kör Ali', 'Muhtar Rıza', 'Değirmenci Cemal', 'Ebe Hatice', 'Çoban Yusuf', 'Bakkal Nuri', 'Demirci Kazım', 'Hoca Efendi', 'Terzi Necla', 'Bekçi Sabri'];
  var ROLES = {
    vampir: { name: 'Vampir', icon: '🧛', team: 'v', desc: 'Her gece diğer vampirlerle birlikte bir köylüyü öldürürsün. Gündüz köylü gibi davran, yakalanma!' },
    koylu: { name: 'Köylü', icon: '🧑‍🌾', team: 'k', desc: 'Özel gücün yok ama oyun hakkın var. Gündüz konuş, şüphelileri bul ve vampirleri as.' },
    doktor: { name: 'Doktor', icon: '🩺', team: 'k', desc: 'Her gece bir kişiyi korursun; vampirler onu seçerse ölmez. Aynı kişiyi üst üste iki gece koruyamazsın.' },
    gozcu: { name: 'Gözcü', icon: '🔮', team: 'k', desc: 'Her gece bir kişinin vampir olup olmadığını öğrenirsin. Bildiğini dikkatli paylaş, vampirler seni hedef alır.' },
    avci: { name: 'Avcı', icon: '🏹', team: 'k', desc: 'Ölürsen (gece ya da asılarak) son nefesinde birini vurup yanında götürürsün.' }
  };
  var NIGHT_MS = 45000, VOTE_MS = 45000, HUNTER_MS = 25000;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function need(c, m) { if (!c) throw new Error(m || 'Geçersiz hamle'); }
  function log(st, m, k) { st.log.push({ t: Date.now(), m: m, k: k || '' }); if (st.log.length > 120) st.log.splice(0, st.log.length - 120); }
  function colorOf(k) { for (var i = 0; i < COLORS.length; i++) if (COLORS[i].key === k) return COLORS[i]; return COLORS[0]; }

  // Roller düz metin olarak durmasın (arkadaşlar arası "kopya çekmeyi" zorlaştırır)
  function enc(key, s) { var o = ''; for (var i = 0; i < s.length; i++) o += String.fromCharCode(s.charCodeAt(i) ^ key.charCodeAt(i % key.length)); return b64(o); }
  function dec(key, s) { try { var d = ub64(s), o = ''; for (var i = 0; i < d.length; i++) o += String.fromCharCode(d.charCodeAt(i) ^ key.charCodeAt(i % key.length)); return o; } catch (e) { return ''; } }
  function b64(s) { return typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64'); }
  function ub64(s) { return typeof atob === 'function' ? decodeURIComponent(escape(atob(s))) : Buffer.from(s, 'base64').toString('utf8'); }
  function keyFor(st, i) { return st.rk + ':' + st.players[i].id + ':' + i; }
  function roleOf(st, i) { if (!st.r || st.r[i] == null) return null; return dec(keyFor(st, i), st.r[i]); }
  function setRole(st, i, role) { st.r[i] = enc(keyFor(st, i), role); }
  function isVamp(st, i) { return roleOf(st, i) === 'vampir'; }
  function alive(st) { var a = []; st.players.forEach(function (p, i) { if (p.alive) a.push(i); }); return a; }
  function pname(st, i) { return st.players[i] ? st.players[i].name : '?'; }

  function newRoom(hostId, hostName) {
    return {
      game: 'vampir', phase: 'lobby', hostId: hostId,
      players: [{ id: hostId, name: hostName, color: COLORS[0].key, av: AVATARS[0], alive: true }],
      settings: { discuss: 120, doktor: true, gozcu: true, avci: true, reveal: true },
      log: [], day: 0, kicked: [], winner: null
    };
  }
  function freeColor(st) { var u = st.players.map(function (p) { return p.color; }); var f = COLORS.filter(function (c) { return u.indexOf(c.key) === -1; }); return (f[0] || COLORS[rnd(COLORS.length)]).key; }
  function freeAv(st) { var u = st.players.map(function (p) { return p.av; }); var f = AVATARS.filter(function (c) { return u.indexOf(c) === -1; }); return f[0] || AVATARS[rnd(AVATARS.length)]; }

  function roleSet(n, s) {
    var v = n <= 6 ? 1 : n <= 9 ? 2 : 3;
    var roles = []; for (var i = 0; i < v; i++) roles.push('vampir');
    if (s.doktor && n >= 5) roles.push('doktor');
    if (s.gozcu && n >= 5) roles.push('gozcu');
    if (s.avci && n >= 7) roles.push('avci');
    while (roles.length < n) roles.push('koylu');
    return roles;
  }

  function startNight(st) {
    st.phase = 'night'; st.night = { v: {}, doc: null, see: null };
    st.deadline = Date.now() + NIGHT_MS; st.votes = null; st.ready = null;
    log(st, '🌙 ' + st.day + '. gece çöktü. Köy uyuyor…', 'night');
  }
  function startDay(st) {
    st.phase = 'day'; st.deadline = Date.now() + st.settings.discuss * 1000; st.ready = {};
  }
  function startVote(st) {
    st.phase = 'vote'; st.votes = {}; st.deadline = Date.now() + VOTE_MS; st.ready = null;
    log(st, '⚖️ Oylama başladı! Kimi asalım?', 'vote');
  }

  function checkWin(st) {
    var a = alive(st), v = a.filter(function (i) { return isVamp(st, i); }).length, k = a.length - v;
    if (v === 0) st.winner = 'k'; else if (v >= k) st.winner = 'v';
    if (st.winner) {
      st.phase = 'over'; st.deadline = null;
      st.reveal = st.players.map(function (p, i) { return roleOf(st, i); });
      log(st, st.winner === 'k' ? '🎉 Bütün vampirler yok edildi. KÖYLÜLER KAZANDI!' : '🧛 Vampirler köyü ele geçirdi. VAMPİRLER KAZANDI!', 'win');
      return true;
    }
    return false;
  }

  function kill(st, i, how) {
    var p = st.players[i]; if (!p.alive) return;
    p.alive = false; p.died = st.day; p.how = how;
    var role = roleOf(st, i);
    if (st.settings.reveal) p.shown = role;
    var rtxt = st.settings.reveal ? ' O bir ' + ROLES[role].name + ' ' + ROLES[role].icon + ' idi.' : '';
    if (how === 'gece') log(st, '🩸 ' + p.name + ' bu gece vampirler tarafından öldürüldü.' + rtxt, 'death');
    else if (how === 'asildi') log(st, '🪢 Köy ' + p.name + ' adlı kişiyi astı.' + rtxt, 'death');
    else if (how === 'avci') log(st, '🏹 Avcının oku ' + p.name + ' adlı kişiyi vurdu.' + rtxt, 'death');
    else log(st, '🚪 ' + p.name + ' köyü terk etti.' + rtxt, 'death');
    if (role === 'avci' && how !== 'ayrildi') st.hunter = { i: i, then: how === 'gece' ? 'day' : 'night' };
  }

  // Avcı ölünce hedef seçer, sonra oyun kaldığı yerden devam eder
  function afterDeaths(st, next) {
    if (st.hunter && !alive(st).filter(function (k) { return k !== st.hunter.i; }).length) st.hunter = null;
    if (!st.hunter && checkWin(st)) return;
    if (st.hunter) {
      if (st.players[st.hunter.i].bot) { var t = pick(alive(st).filter(function (k) { return k !== st.hunter.i; })); var h = st.hunter; st.hunter = null; if (t != null) kill(st, t, 'avci'); return afterDeaths(st, h.then); }
      st.phase = 'hunter'; st.deadline = Date.now() + HUNTER_MS; st.hunter.then = st.hunter.then || next;
      log(st, '🏹 ' + pname(st, st.hunter.i) + ' bir Avcıydı! Son nefesinde birini vuracak…', 'hunter');
      return;
    }
    if (next === 'day') { startDay(st); } else { st.day++; startNight(st); }
  }
  function pick(a) { return a.length ? a[rnd(a.length)] : null; }
  function plurality(map) {
    var c = {}; Object.keys(map).forEach(function (k) { var t = map[k]; if (t == null || t < 0) return; c[t] = (c[t] || 0) + 1; });
    var best = -1, top = []; Object.keys(c).forEach(function (t) { if (c[t] > best) { best = c[t]; top = [+t]; } else if (c[t] === best) top.push(+t); });
    return { top: top, n: best, counts: c };
  }

  function nightDone(st) {
    var a = alive(st), n = st.night;
    for (var k = 0; k < a.length; k++) {
      var i = a[k], r = roleOf(st, i);
      if (r === 'vampir' && n.v[i] == null) return false;
      if (r === 'doktor' && n.doc == null) return false;
      if (r === 'gozcu' && n.see == null) return false;
    }
    return true;
  }
  function resolveNight(st) {
    var n = st.night, pl = plurality(n.v), victim = pl.top.length ? pick(pl.top) : null;
    // gözcü sonucu
    if (n.see != null) {
      var seer = alive(st).filter(function (i) { return roleOf(st, i) === 'gozcu'; })[0];
      if (seer != null) { st.seen = st.seen || {}; var arr = JSON.parse(st.seen[seer] ? dec(keyFor(st, seer), st.seen[seer]) || '[]' : '[]'); arr.push([n.see, isVamp(st, n.see) ? 1 : 0, st.day]); st.seen[seer] = enc(keyFor(st, seer), JSON.stringify(arr)); }
    }
    st.lastDoc = n.doc;
    st.night = null; st.day = st.day;
    log(st, '☀️ Sabah oldu.', 'sun');
    if (victim == null) { log(st, '😮‍💨 Bu gece kimse ölmedi.', 'safe'); return afterDeaths(st, 'day'); }
    if (n.doc === victim) { log(st, '🩺 Vampirler saldırdı ama doktor kurbanı kurtardı! Bu gece kimse ölmedi.', 'safe'); return afterDeaths(st, 'day'); }
    kill(st, victim, 'gece');
    afterDeaths(st, 'day');
  }
  function resolveVote(st) {
    var v = st.votes || {}, pl = plurality(v), voters = alive(st).length;
    var skips = Object.keys(v).filter(function (k) { return v[k] === -1; }).length;
    st.lastVote = { votes: clone(v), day: st.day };
    st.votes = null;
    if (!pl.top.length || pl.top.length > 1 || pl.n <= skips) {
      log(st, pl.top.length > 1 ? '⚖️ Oylar eşit çıktı, kimse asılmadı.' : '⚖️ Köy karar veremedi, kimse asılmadı.', 'vote');
      return afterDeaths(st, 'night');
    }
    kill(st, pl.top[0], 'asildi');
    afterDeaths(st, 'night');
  }

  function apply(state, actorId, a) {
    var st = clone(state), me = -1;
    for (var i = 0; i < st.players.length; i++) if (st.players[i].id === actorId) me = i;
    var host = actorId === st.hostId;
    switch (a.type) {
      case 'join': {
        need(st.phase === 'lobby', 'Oyun başladı, artık katılamazsın');
        need((st.kicked || []).indexOf(actorId) === -1, 'Bu odadan çıkarıldın');
        if (me !== -1) { st.players[me].name = String(a.name || st.players[me].name).slice(0, 16); return st; }
        need(st.players.length < 12, 'Oda dolu (en fazla 12 kişi)');
        var nm = String(a.name || 'Oyuncu').trim().slice(0, 16) || 'Oyuncu';
        need(!st.players.some(function (p) { return p.name.toLowerCase() === nm.toLowerCase(); }), 'Bu isim alınmış');
        st.players.push({ id: actorId, name: nm, color: freeColor(st), av: freeAv(st), alive: true });
        log(st, '👋 ' + nm + ' köye geldi.');
        return st;
      }
      case 'leaveLobby': {
        need(st.phase === 'lobby' && me !== -1, '');
        st.players.splice(me, 1);
        if (host && st.players.length) { var nh = st.players.filter(function (p) { return !p.bot; })[0]; if (nh) st.hostId = nh.id; }
        return st;
      }
      case 'addBot': {
        need(host && st.phase === 'lobby', 'Sadece kurucu ekleyebilir');
        need(st.players.length < 12, 'Oda dolu');
        var used = st.players.map(function (p) { return p.name; }), bn = BOT_NAMES.filter(function (n) { return used.indexOf(n) === -1; })[0] || ('Bot ' + st.players.length);
        st.players.push({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name: bn, color: freeColor(st), av: freeAv(st), bot: true, alive: true });
        return st;
      }
      case 'removePlayer': {
        need(host && st.phase === 'lobby', '');
        var t = a.i | 0; need(st.players[t] && st.players[t].id !== st.hostId, '');
        if (!st.players[t].bot) st.kicked.push(st.players[t].id);
        st.players.splice(t, 1);
        return st;
      }
      case 'settings': {
        need(host && st.phase === 'lobby', 'Ayarları sadece kurucu değiştirir');
        ['doktor', 'gozcu', 'avci', 'reveal'].forEach(function (k) { if (a[k] != null) st.settings[k] = !!a[k]; });
        if (a.discuss != null) st.settings.discuss = Math.max(30, Math.min(300, a.discuss | 0));
        return st;
      }
      case 'start': {
        need(host && st.phase === 'lobby', 'Oyunu kurucu başlatır');
        need(st.players.length >= 5, 'En az 5 kişi gerekli (bot ekleyebilirsin)');
        st.rk = Math.random().toString(36).slice(2) + Date.now().toString(36);
        st.r = {}; st.seen = {}; st.vc = []; st.lastDoc = null; st.lastVote = null; st.hunter = null; st.winner = null; st.reveal = null;
        var roles = shuffle(roleSet(st.players.length, st.settings));
        st.players.forEach(function (p, i) { p.alive = true; delete p.died; delete p.how; delete p.shown; setRole(st, i, roles[i]); });
        st.counts = {}; roles.forEach(function (r) { st.counts[r] = (st.counts[r] || 0) + 1; });
        st.log = []; st.day = 1;
        log(st, '🏚️ Köyde ' + st.players.length + ' kişi var. Aralarında ' + st.counts.vampir + ' vampir saklanıyor…');
        startNight(st);
        return st;
      }
      case 'again': {
        need(host && st.phase === 'over', '');
        st.phase = 'lobby'; st.r = null; st.seen = null; st.vc = null; st.reveal = null; st.winner = null; st.night = null; st.votes = null; st.deadline = null;
        st.players.forEach(function (p) { p.alive = true; delete p.died; delete p.how; delete p.shown; });
        st.log = []; log(st, '🔁 Yeni oyun için masa kuruldu.');
        return st;
      }
      case 'quit':
      case 'kick': {
        need(st.phase !== 'lobby' && st.phase !== 'over', '');
        var who = a.type === 'quit' ? me : (a.i | 0);
        if (a.type === 'kick') { need(host && who !== me, 'Sadece kurucu atabilir'); st.kicked.push(st.players[who].id); }
        need(who !== -1 && st.players[who] && st.players[who].alive, '');
        if (st.hunter && st.hunter.i === who) st.hunter = null;
        kill(st, who, 'ayrildi');
        if (st.night) { delete st.night.v[who]; }
        if (st.votes) delete st.votes[who];
        if (checkWin(st)) return st;
        if (st.phase === 'night' && nightDone(st)) resolveNight(st);
        return st;
      }
      case 'vkill': {
        need(st.phase === 'night' && me !== -1 && st.players[me].alive && isVamp(st, me), '');
        var tv = a.t | 0; need(st.players[tv] && st.players[tv].alive && !isVamp(st, tv), 'Bu kişiyi seçemezsin');
        st.night.v[me] = tv;
        if (nightDone(st)) resolveNight(st);
        return st;
      }
      case 'protect': {
        need(st.phase === 'night' && me !== -1 && st.players[me].alive && roleOf(st, me) === 'doktor', '');
        var tp = a.t | 0; need(st.players[tp] && st.players[tp].alive, '');
        need(tp !== st.lastDoc, 'Aynı kişiyi üst üste iki gece koruyamazsın');
        need(st.night.doc == null, 'Bu gece zaten birini korudun');
        st.night.doc = tp;
        if (nightDone(st)) resolveNight(st);
        return st;
      }
      case 'see': {
        need(st.phase === 'night' && me !== -1 && st.players[me].alive && roleOf(st, me) === 'gozcu', '');
        var ts = a.t | 0; need(st.players[ts] && st.players[ts].alive && ts !== me, '');
        need(st.night.see == null, 'Bu gece zaten baktın');
        st.night.see = ts;
        if (nightDone(st)) resolveNight(st);
        return st;
      }
      case 'vsay': {
        need(st.phase !== 'lobby' && me !== -1 && isVamp(st, me), '');
        var msg = String(a.m || '').trim().slice(0, 160); need(msg, '');
        st.vc.push({ i: me, m: enc(st.rk + ':vc', msg), t: Date.now() });
        if (st.vc.length > 40) st.vc.splice(0, st.vc.length - 40);
        return st;
      }
      case 'ready': {
        need(st.phase === 'day' && me !== -1 && st.players[me].alive, '');
        st.ready[me] = !st.ready[me];
        var hum = alive(st).filter(function (k) { return !st.players[k].bot; });
        if (hum.length && hum.every(function (k) { return st.ready[k]; })) startVote(st);
        return st;
      }
      case 'toVote': {
        need(st.phase === 'day', '');
        need(host || Date.now() >= st.deadline - 1500, 'Tartışma süresi bitmedi');
        startVote(st);
        return st;
      }
      case 'vote': {
        need(st.phase === 'vote' && me !== -1 && st.players[me].alive, 'Ölüler oy kullanamaz');
        var tt = a.t | 0; need(tt === -1 || (st.players[tt] && st.players[tt].alive), '');
        st.votes[me] = tt;
        if (alive(st).every(function (k) { return st.votes[k] != null; })) resolveVote(st);
        return st;
      }
      case 'shoot': {
        need(st.phase === 'hunter' && st.hunter && me === st.hunter.i, '');
        var th = a.t | 0; need(st.players[th] && st.players[th].alive, '');
        var hh = st.hunter; st.hunter = null;
        kill(st, th, 'avci');
        afterDeaths(st, hh.then);
        return st;
      }
      case 'timeout': {
        need(st.deadline && Date.now() >= st.deadline - 1500, 'Süre dolmadı');
        if (st.phase === 'night') { fillBots(st); resolveNight(st); }
        else if (st.phase === 'day') startVote(st);
        else if (st.phase === 'vote') resolveVote(st);
        else if (st.phase === 'hunter') { var h2 = st.hunter; st.hunter = null; log(st, '🏹 Avcı kimseyi vuramadan öldü.'); afterDeaths(st, h2 ? h2.then : 'night'); }
        return st;
      }
      case 'kickLobby': return st;
    }
    throw new Error('Bilinmeyen hamle');
  }
  function fillBots(st) { /* süresi dolan gecede seçmeyenler pas geçmiş sayılır */ }

  return {
    newRoom: newRoom, apply: apply, ROLES: ROLES, COLORS: COLORS, colorOf: colorOf, roleOf: roleOf, isVamp: isVamp, alive: alive,
    roleSet: roleSet, plurality: plurality, decVc: function (st, m) { return dec(st.rk + ':vc', m); },
    seenOf: function (st, i) { if (!st.seen || !st.seen[i]) return []; try { return JSON.parse(dec(keyFor(st, i), st.seen[i])) || []; } catch (e) { return []; } },
    NIGHT_MS: NIGHT_MS, VOTE_MS: VOTE_MS
  };
});
