(function(){
'use strict';
var SUPA_URL = 'https://szxvlrcqgaiufsrutuko.supabase.co';
var SUPA_KEY = 'sb_publishable_V1wsbCaTjIr2XtCxSYAmPQ_Qz6oILUq';
var sb = supabase.createClient(SUPA_URL, SUPA_KEY);
var E = window.EmlakEngine, BOT = window.EmlakBot, B = E.BOARD;

function $(id){ return document.getElementById(id); }
function el(tag, attrs, kids){
  var e = document.createElement(tag);
  if (attrs) for (var k in attrs){ if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else if (k.slice(0,2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); }
  (kids || []).forEach(function(c){ if (c != null) e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
  return e;
}
function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e){ return null; } }
var M = E.money;

var pid = store('fetih_pid');
if (!pid){ pid = 'p' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); store('fetih_pid', pid); }
var myName = store('fetih_name') || '';
var watching = false;
var room = null, channel = null, pollTimer = null;
var ui = { zoom: 1, tradeTo: null, tGive: { props: [], money: 0, cards: 0 }, tGet: { props: [], money: 0, cards: 0 } };

function toast(msg, info){
  var t = $('toast'); t.textContent = msg; t.className = 'toast' + (info ? ' info' : '');
  clearTimeout(toast._t); toast._t = setTimeout(function(){ t.classList.add('hidden'); }, 2800);
}
var _fitted = false;
function show(id){
  ['home','lobby','seat','game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); });
  document.body.classList.toggle('locked', id === 'game');
  if (id === 'game'){ setTimeout(layoutBoard, 20); if (!_fitted){ _fitted = true; if (!store('emlak_guided')) setTimeout(function(){ openGuide(0); }, 500); } }
}

// ---------- Senkron (Fetih ile aynı altyapı) ----------
function genCode(){ var a = 'ABCDEFGHJKLMNPRSTUVYZ23456789', s = ''; for (var i = 0; i < 5; i++) s += a[Math.floor(Math.random()*a.length)]; return s; }
async function fetchRoom(code){
  var r = await sb.from('fetih_rooms').select('code,state,version').eq('code', code).maybeSingle();
  if (r.error) throw r.error;
  return r.data;
}
var server = null, queue = [], inflight = false, lastRemoteAt = 0, online = true;
function setRoom(data){
  if (!data) return;
  if (data.state && data.state.game !== 'emlak'){ location.href = '../' + (data.state.game || 'fetih') + '/?oda=' + data.code; return; }
  if (server && room && room.code === data.code && data.version <= server.version) return;
  lastRemoteAt = Date.now();
  server = { version: data.version, state: data.state };
  if (queue.length && room && room.code === data.code) return;
  var prev = room && room.code === data.code ? room.state : null;
  room = { code: data.code, version: data.version, state: data.state };
  render(prev);
}
function setOnline(v){ if (online === v) return; online = v; $('netDot').style.background = v ? 'var(--ok)' : 'var(--danger)'; }
function subscribe(code){
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('fetih-room-' + code, { config: { broadcast: { self: false, ack: false } } })
    .on('broadcast', { event: 'state' }, function(m){ var p = m.payload; if (p && p.state) setRoom({ code: code, version: p.version, state: p.state }); })
    .on('broadcast', { event: 'chat' }, function(m){ var p = m.payload; if (p && p.id && typeof p.body === 'string') addMsg({ id: p.id, name: String(p.name).slice(0, 20), color: p.color, body: p.body.slice(0, 200), created_at: p.created_at }); })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fetih_chat', filter: 'code=eq.' + code }, function(p){ if (p.new) addMsg(p.new); })
    .on('broadcast', { event: 'voice' }, function(m){ window.Voice.onMsg(m.payload); })
    .on('broadcast', { event: 'emoji' }, function(m){ var p = m.payload; if (p && EMOJIS.indexOf(p.e) !== -1){ showBubble(String(p.n).slice(0, 16), p.c, p.e); sfx('pop'); } })
    .subscribe(function(status){
      setOnline(status === 'SUBSCRIBED');
      if (status === 'SUBSCRIBED') refresh();
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT'){ clearTimeout(subscribe._t); var me = channel; subscribe._t = setTimeout(function(){ if (room && room.code === code && channel === me) subscribe(code); }, 2000); }
    });
  window.Voice.setChannel(channel, pid, function(){ var i = myIdx(); return i >= 0 ? room.state.players[i].name : (myName || 'İzleyici'); });
  clearInterval(pollTimer);
  // Hafif yoklama: sadece sürüm numarası sorulur; değişmişse oda çekilir. Kopan bağlantı kendini yeniler.
  pollTimer = setInterval(function(){
    if (!room || inflight || queue.length || document.hidden) return;
    var now = Date.now();
    if (now - lastRemoteAt < 2000 || now - (window.__ahbapChk || 0) < 2000) return;
    window.__ahbapChk = now;
    sb.rpc('fetih_ver', { p_code: room.code }).then(function(r){ if (r.error || (r.data != null && room && r.data > room.version)) refresh(); }, function(){});
    if (channel && channel.state && channel.state !== 'joined' && channel.state !== 'joining' && now - (subscribe._at || 0) > 6000){ subscribe._at = now; subscribe(room.code); }
  }, 700);
}
document.addEventListener('visibilitychange', function(){ if (document.hidden || !room) return; refresh(); if (channel && channel.state && channel.state !== 'joined'){ subscribe._at = Date.now(); subscribe(room.code); } });
window.addEventListener('online', function(){ if (room){ refresh(); subscribe(room.code); } });
async function refresh(){ if (!room || inflight || queue.length) return; try { var d = await fetchRoom(room.code); lastRemoteAt = Date.now(); setRoom(d); } catch(e){} }

function act(action, asId){
  if (!room) return Promise.resolve(false);
  var who = asId || pid, next;
  var base0 = window.AhbapAFK ? AhbapAFK.back(room.state, pid, action, asId) : room.state;
  if (base0 !== room.state && !asId) toast('👋 Tekrar hoş geldin! Yerine oynayan bot çekildi.', true);
  try { next = E.apply(base0, who, action); if (window.AhbapAFK) next = AhbapAFK.after(base0, next, action, asId); }
  catch(err){
    if (asId) return Promise.resolve(false);
    if (queue.length || inflight || act._retry){ if (err.message) toast(err.message); return Promise.resolve(false); }
    return fetchRoom(room.code).then(function(d){
      if (d && d.version !== room.version){ setRoom(d); act._retry = true; try { return act(action); } finally { act._retry = false; } }
      if (err.message) toast(err.message); return false;
    }).catch(function(){ if (err.message) toast(err.message); return false; });
  }
  queue.push({ a: action, as: who });
  var prev = room.state;
  room = { code: room.code, version: room.version, state: next };
  render(prev);
  flush();
  return Promise.resolve(true);
}
var flushWaiters = [];
function waitFlush(){ return (!queue.length && !inflight) ? Promise.resolve() : new Promise(function(r){ flushWaiters.push(r); }); }
async function flush(){
  if (inflight || !queue.length || !server) return;
  inflight = true;
  var snapshot = room.state, n = queue.length, base = room.version;
  try {
    var r = await sb.rpc('fetih_save', { p_code: room.code, p_version: base, p_state: snapshot });
    if (r.error) throw r.error;
    if (r.data){
      server = { version: r.data, state: snapshot }; queue.splice(0, n); room.version = r.data; setOnline(true);
      if (channel) channel.send({ type: 'broadcast', event: 'state', payload: { version: r.data, state: snapshot } });
    } else {
      var fresh = await fetchRoom(room.code);
      server = { version: fresh.version, state: fresh.state };
      var st = fresh.state, kept = [];
      queue.forEach(function(q){ try { st = E.apply(st, q.as, q.a); kept.push(q); } catch(e){} });
      if (kept.length < queue.length) toast('Durum güncellendi, son hamlen geçersiz kaldı.');
      queue = kept;
      var pv = room.state; room = { code: room.code, version: fresh.version, state: st }; render(pv);
    }
  } catch(e){
    setOnline(false); toast('Bağlantı zayıf, tekrar deneniyor…');
    await new Promise(function(res){ setTimeout(res, 1500); });
  } finally { inflight = false; }
  if (queue.length) flush();
  else { var w = flushWaiters; flushWaiters = []; w.forEach(function(f){ f(); }); }
}
async function createRoom(){
  var name = $('nameIn').value.trim();
  if (!name){ toast('Önce adını yaz'); return; }
  myName = name; store('fetih_name', name);
  for (var i = 0; i < 5; i++){
    var code = genCode();
    var r = await sb.rpc('fetih_create', { p_code: code, p_state: E.newRoom(pid, name) });
    if (r.error){ toast('Oda kurulamadı: ' + r.error.message); return; }
    if (r.data){ goRoom(code); return; }
  }
}
async function goRoom(code){
  code = code.toUpperCase().trim();
  history.replaceState(null, '', location.pathname + '?oda=' + code);
  var data;
  try { data = await fetchRoom(code); } catch(e){ toast('Bağlantı hatası'); show('home'); return; }
  if (!data){ toast('Oda bulunamadı: ' + code); if (store('emlak_last') === code) store('emlak_last', ''); history.replaceState(null, '', location.pathname); renderHome(); show('home'); return; }
  if (data.state.game !== 'emlak'){ location.href = '../' + (data.state.game || 'fetih') + '/?oda=' + code; return; }
  store('emlak_last', code);
  room = null; server = null; queue = []; setRoom(data); subscribe(code); loadChat(code);
}

// ---------- Ekranlar ----------
function myIdx(st){ st = st || (room && room.state); if (!st) return -1; for (var i = 0; i < st.players.length; i++) if (st.players[i].id === pid) return i; return -1; }
function hex(st, i){ return E.colorOf(st.players[i].color).hex; }
function myTurn(st){ return st.phase === 'play' && st.players[st.turn] && st.players[st.turn].id === pid; }
var lastChangeAt = Date.now();

function render(prev){
  var st = room.state, mi = myIdx();
  lastChangeAt = Date.now();
  if (st.phase === 'lobby'){ renderLobby(st, mi); show('lobby'); return; }
  if (mi === -1 && !watching){ renderSeat(st); show('seat'); return; }
  if ($('game').classList.contains('hidden')) show('game');
  renderGame(st, mi, prev);
}

function renderHome(){
  var last = store('emlak_last');
  $('resumeBox').classList.toggle('hidden', !last);
  if (last) $('resumeBtn').textContent = '↩ Son oyununa dön (' + last + ')';
}

function segSet(id, val, enabled, fn){
  $(id).querySelectorAll('button').forEach(function(b){ b.classList.toggle('on', String(val) === b.getAttribute('data-v')); b.disabled = !enabled; b.onclick = function(){ fn(b.getAttribute('data-v')); }; });
}
function renderLobby(st, mi){
  $('lobbyCode').textContent = room.code;
  var host = st.hostId === pid;
  $('pcount').textContent = st.players.length;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p){
    var li = el('li', null, [ el('span', { text: p.token, style: 'font-size:20px' }), el('span', { class: 'dot', style: 'background:' + E.colorOf(p.color).hex }), el('span', { text: (p.bot ? '🤖 ' : '') + p.name, style: 'flex:1' }) ]);
    if (p.id === st.hostId) li.appendChild(el('span', { class: 'muted', text: 'kurucu', style: 'font-size:12px' }));
    if (p.id === pid) li.appendChild(el('span', { text: '(sen)', style: 'font-size:12px;color:var(--gold2)' }));
    if (p.bot){
      var LV = { kolay: 'Kolay', orta: 'Orta', zor: 'Zor' }, nx = { kolay: 'orta', orta: 'zor', zor: 'kolay' }, l = p.level || 'orta';
      var b = el('button', { class: 'small lvl lv-' + l, text: LV[l], onclick: function(){ act({ type: 'botLevel', id: p.id, level: nx[l] }); } }); b.disabled = !host; li.appendChild(b);
    }
    if (host && p.id !== pid) li.appendChild(el('button', { class: 'small', text: 'Çıkar', onclick: function(){ act({ type: 'kick', id: p.id }); } }));
    ul.appendChild(li);
  });
  $('addBotBtn').classList.toggle('hidden', !host || st.players.length >= 6);
  $('joinBox').classList.toggle('hidden', mi !== -1);
  if (mi === -1 && !$('nameIn2').value) $('nameIn2').value = myName;
  $('pickBox').classList.toggle('hidden', mi === -1);
  var sw = $('swatches'); sw.innerHTML = ''; var tk = $('tokens'); tk.innerHTML = '';
  if (mi !== -1){
    E.COLORS.forEach(function(c){
      var taken = st.players.some(function(p){ return p.color === c.key && p.id !== pid; }), on = st.players[mi].color === c.key;
      sw.appendChild(el('button', { class: 'sw' + (on ? ' on' : '') + (taken ? ' taken' : ''), style: 'background:' + c.hex, title: c.name, onclick: function(){ if (!taken && !on) act({ type: 'color', color: c.key }); } }));
    });
    E.TOKENS.forEach(function(t){
      var taken = st.players.some(function(p){ return p.token === t && p.id !== pid; }), on = st.players[mi].token === t;
      tk.appendChild(el('button', { class: 'tk' + (on ? ' on' : '') + (taken ? ' taken' : ''), text: t, onclick: function(){ if (!taken && !on) act({ type: 'token', token: t }); } }));
    });
  }
  segSet('moneySeg', st.settings.startMoney, host, function(v){ act({ type: 'settings', startMoney: +v }); });
  segSet('roundSeg', st.settings.roundLimit || 0, host, function(v){ act({ type: 'settings', roundLimit: +v }); });
  segSet('auctionSeg', st.settings.auction ? 1 : 0, host, function(v){ act({ type: 'settings', auction: v === '1' }); });
  segSet('timeSeg', st.settings.turnTime || 0, host, function(v){ act({ type: 'settings', turnTime: +v }); });
  $('startBtn').classList.toggle('hidden', !host);
  $('startBtn').disabled = st.players.length < 2;
  $('startBtn').textContent = st.players.length < 2 ? 'En az 2 oyuncu gerekli (bot ekleyebilirsin)' : 'Oyunu Başlat (' + st.players.length + ' oyuncu)';
  $('waitHost').textContent = host ? 'Linki arkadaşlarına gönder, herkes oturunca başlat.' : (mi === -1 ? '' : 'Kurucunun oyunu başlatması bekleniyor…');
  $('leaveBtn').classList.toggle('hidden', mi === -1);
}
function renderSeat(st){
  var ul = $('seatList'); ul.innerHTML = '';
  if ((st.kicked || []).indexOf(pid) !== -1){ ul.appendChild(el('li', null, [ '⛔ Kurucu seni bu oyundan çıkardı. İzlemeye devam edebilirsin.' ])); return; }
  st.players.forEach(function(p, i){
    if (p.bot && !p.wasHuman) return;
    ul.appendChild(el('li', null, [ el('span', { text: p.token, style: 'font-size:20px' }), el('span', { text: p.name, style: 'flex:1' }),
      el('button', { class: 'small', text: 'Bu benim', onclick: function(){ if (confirm(p.name + ' olarak devam edilsin mi?')) act({ type: 'claimSeat', seat: i }); } }) ]));
  });
}

// ---------- Tahta ----------
var cellEls = [], boardBuilt = false, tokEls = {}, dispPos = {}, animQ = {};
function cellRC(i){
  if (i === 0) return [11, 11]; if (i < 10) return [11, 11 - i]; if (i === 10) return [11, 1];
  if (i < 20) return [11 - (i - 10), 1]; if (i === 20) return [1, 1]; if (i < 30) return [1, i - 19];
  if (i === 30) return [1, 11]; return [i - 29, 11];
}
function sideOf(i){ return i < 10 ? 'b' : i < 20 ? 'l' : i < 30 ? 't' : 'r'; }
var ICON = { go: '➡️', jail: '🚔', park: '🅿️', gotojail: '👮', chance: '❓', chest: '💼', tax: '💰', rail: '🚂', util: '' };
function buildBoard(){
  var bd = $('board');
  B.forEach(function(sq, i){
    var rc = cellRC(i), c;
    if (i % 10 === 0){
      var lbl = { 0: ['➡️', 'BAŞLA', '+200₺'], 10: ['🚔', 'HAPİS', 'Ziyaret'], 20: ['🅿️', 'OTOPARK', ''], 30: ['👮', 'HAPSE', 'GİR'] }[i];
      c = el('div', { class: 'cell corner' }, [ el('div', { class: 'ic', text: lbl[0] }), el('div', { text: lbl[1] }), el('div', { text: lbl[2], style: 'font-size:.8em;color:#555' }) ]);
    } else {
      c = el('div', { class: 'cell side-' + sideOf(i) });
      var band = el('div', { class: 'band' });
      if (sq.t === 'street') band.style.background = E.G[sq.g].hex; else band.style.display = 'none';
      var ic = sq.t === 'util' ? (i === 12 ? '💡' : '🚰') : ICON[sq.t];
      var txt = el('div', { class: 'txt' }, [
        (function(){ var nmT = sq.t === 'rail' ? sq.name.replace(' Garı', '') : sq.name; return el('div', { class: 'nm' + (nmT.length > 9 ? ' long' : ''), text: nmT }); })(),
        ic ? el('div', { class: 'ic', text: ic }) : null,
        el('div', { class: 'pr', text: sq.price ? sq.price + '₺' : sq.amount ? sq.amount + '₺' : '' })
      ]);
      c.appendChild(band); c.appendChild(txt);
      c.appendChild(el('div', { class: 'own' }));
      c._band = band;
    }
    c.style.gridRow = rc[0]; c.style.gridColumn = rc[1];
    c.addEventListener('click', function(){ openDeed(i); });
    bd.appendChild(c); cellEls[i] = c;
  });
  boardBuilt = true;
}
function layoutBoard(){
  var w = $('boardwrap'); if (!w.clientWidth) return;
  var avail = Math.min(w.clientWidth - 16, w.clientHeight - 16);
  var size = Math.max(200, avail);
  var bd = $('board'); bd.style.width = size + 'px'; bd.style.height = size + 'px'; bd.style.setProperty('--u', (size / 100) + 'px');
  placeTokens(true);
}
window.addEventListener('resize', function(){ if (room && room.state.phase !== 'lobby') layoutBoard(); });

function cellCenter(i, k, n){
  var c = cellEls[i]; if (!c) return [0, 0];
  var x = c.offsetLeft + c.offsetWidth / 2, y = c.offsetTop + c.offsetHeight / 2;
  if (n > 1){ var ang = (k / n) * Math.PI * 2, r = Math.min(c.offsetWidth, c.offsetHeight) * 0.24; x += Math.cos(ang) * r; y += Math.sin(ang) * r; }
  if (i === 10 && room){ /* hapiste olanlar köşenin içine, ziyaretçiler kenara */ }
  return [x, y];
}
function placeTokens(instant){
  if (!room || !room.state.players) return;
  var st = room.state, groups = {};
  st.players.forEach(function(p, i){ if (p.bankrupt) return; var pos = dispPos[i] != null ? dispPos[i] : p.pos; (groups[pos] = groups[pos] || []).push(i); });
  Object.keys(groups).forEach(function(pos){
    groups[pos].forEach(function(i, k){
      var t = tokEls[i]; if (!t) return;
      var xy = cellCenter(+pos, k, groups[pos].length);
      if (instant) t.style.transition = 'none';
      t.style.left = xy[0] + 'px'; t.style.top = xy[1] + 'px';
      if (instant){ void t.offsetWidth; t.style.transition = ''; }
    });
  });
}
function syncTokens(st, prev){
  var layer = $('tokenLayer');
  st.players.forEach(function(p, i){
    var t = tokEls[i];
    if (!t){ t = el('div', { class: 'tok' }); layer.appendChild(t); tokEls[i] = t; }
    t.textContent = p.token; t.style.removeProperty('background'); t.style.setProperty('--tc', E.colorOf(p.color).hex);
    t.style.display = p.bankrupt ? 'none' : '';
    t.classList.toggle('cur', st.turn === i && st.phase === 'play');
    if (dispPos[i] == null || !prev){ dispPos[i] = p.pos; return; }
    if (dispPos[i] === p.pos && !animQ[i]) return;
    // zar hareketi ise kare kare yürüt
    var path = [];
    var lm = st.lastMove;
    if (lm && lm.idx === i && lm.id !== (syncTokens.seen || {})[i]){
      (syncTokens.seen = syncTokens.seen || {})[i] = lm.id;
      for (var s = 1; s <= lm.steps; s++) path.push((lm.from + s) % 40);
    }
    if (path[path.length - 1] !== p.pos) path.push(p.pos);
    animQ[i] = path;
    stepToken(i);
  });
  for (var k in tokEls) if (+k >= st.players.length){ tokEls[k].remove(); delete tokEls[k]; }
}
function stepToken(i){
  if (stepToken['t' + i]) return;
  (function step(){
    var q = animQ[i];
    if (!q || !q.length){ stepToken['t' + i] = null; animQ[i] = null; return; }
    dispPos[i] = q.shift();
    placeTokens(false);
    if (q.length) sfx('step');
    stepToken['t' + i] = setTimeout(step, q.length ? 170 : 0);
  })();
}

function renderCells(st, mi){
  var hl = st.phase === 'play' && st.landed != null ? st.landed : -1;
  B.forEach(function(sq, i){
    var c = cellEls[i]; if (!c) return;
    c.classList.toggle('hl', i === hl);
    if (!c._band) return;
    var pr = st.props && st.props[i];
    var own = c.querySelector('.own');
    own.style.background = pr ? hex(st, pr.owner) : 'transparent';
    c.classList.toggle('mort', !!(pr && pr.mort));
    if (sq.t === 'street'){
      var h = pr ? pr.houses : 0, key = h;
      if (c._h !== key){
        c._band.innerHTML = '';
        if (h === 5) c._band.appendChild(el('i', { class: 'ht' }));
        else for (var k = 0; k < h; k++) c._band.appendChild(el('i', { class: 'hs' }));
        c._h = key;
      }
    }
  });
}

function renderCenter(st){
  var d = st.dice || [0, 0];
  [['d1', d[0]], ['d2', d[1]]].forEach(function(x){ var e = $(x[0]); if (e._v === x[1]) return; e._v = x[1]; e.innerHTML = '';
    var P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[x[1]] || [];
    for (var k = 0; k < 9; k++) e.appendChild(el('i', { class: P.indexOf(k) !== -1 ? 'on' : '' })); });
  if (st.rollId && renderCenter.roll !== st.rollId){
    if (renderCenter.roll != null){ var cd = $('cdice'); cd.classList.remove('roll'); void cd.offsetWidth; cd.classList.add('roll'); sfx('dice'); }
    renderCenter.roll = st.rollId;
  }
  var cc = $('ccard'), lc = st.lastCard;
  if (lc && lc.t >= (st.turnStarted || 0) - 50 && st.phase === 'play'){
    cc.className = 'ccard' + (lc.deck === 'chest' ? ' chest' : '');
    cc.innerHTML = '';
    cc.appendChild(el('b', { text: lc.deck === 'chest' ? '💼 KASA' : '❓ ŞANS' }));
    cc.appendChild(document.createTextNode(lc.text));
    if (renderCenter.card !== lc.t){ renderCenter.card = lc.t; sfx('pop'); }
  } else cc.className = 'ccard hidden';
  var info = '';
  if (st.phase === 'play'){
    var cp = st.players[st.turn];
    info = cp.token + ' ' + cp.name + (st.round ? ' · ' + st.round + '. tur' + (st.settings.roundLimit ? '/' + st.settings.roundLimit : '') : '');
  }
  $('cinfo').textContent = info;
}

function renderGame(st, mi, prev){
  if (!boardBuilt) buildBoard();
  $('sideCode').textContent = room.code;
  renderCells(st, mi);
  renderCenter(st);
  syncTokens(st, prev);
  if (!prev) setTimeout(function(){ placeTokens(true); }, 30);
  renderTop(st, mi);
  renderStrip(st, mi);
  renderPlayers(st, mi);
  renderLog(st);
  renderBottom(st, mi);
  if (!$('assets').classList.contains('hidden')) renderAssets();
  if (!$('trade').classList.contains('hidden')) renderTrade();
  if (!$('deed').classList.contains('hidden') && ui.deed != null) openDeed(ui.deed, true);
  renderWinner(st);
  var tk = st.phase + ':' + st.turn + ':' + (st.round || 0) + ':' + (st.turnStarted || 0);
  if (prev && renderGame.tk && renderGame.tk !== tk && myTurn(st) && prev.turn !== st.turn){ toast('Sıra sende! Zar at 🎲', true); sfx('turn'); try { navigator.vibrate && navigator.vibrate([80, 60, 120]); } catch(e){} }
  renderGame.tk = tk;
  // yeni gelen takas teklifi
  var mineIn = (st.trades || []).filter(function(t){ return t.to === mi; });
  var seen = renderGame.seenT || {};
  mineIn.forEach(function(t){ if (!seen[t.id]){ seen[t.id] = 1; if (prev){ toast('🤝 ' + st.players[t.from].name + ' sana takas teklif etti!', true); sfx('turn'); } } });
  renderGame.seenT = seen;
  document.title = (myTurn(st) ? '🔔 Sıra sende — ' : '') + 'ŞEHİRLERİN KRALI';
}

function renderTop(st, mi){
  var pill = $('turnPill'); pill.innerHTML = '';
  if (st.phase === 'over'){ pill.appendChild(el('span', { text: '🏆 ' + st.players[st.winner].name + ' kazandı' })); return; }
  var cp = st.players[st.turn];
  pill.appendChild(el('span', { class: 'dot', style: 'background:' + hex(st, st.turn) }));
  pill.appendChild(el('span', { text: myTurn(st) ? 'Sıra sende!' : (cp.bot ? '🤖 ' : '') + cp.name + (cp.bot ? ' düşünüyor…' : ' oynuyor') }));
  if (st.settings.turnTime && !cp.bot) pill.appendChild(el('span', { class: 'timer', id: 'timerEl' }));
  tickTimer();
}
function tickTimer(){
  var t = $('timerEl'); if (!t || !room) return;
  var st = room.state, lim = (st.settings.turnTime | 0) * 1000;
  var left = Math.max(0, Math.ceil((st.turnStarted + lim - Date.now()) / 1000));
  t.textContent = '⏱ ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
  t.classList.toggle('low', left <= 10);
}
setInterval(tickTimer, 1000);

// Liste yeniden çizilince kaydırma sıfırlanmasın; sıra değişince sıradaki oyuncu ortalansın
function keepScroll(box, horiz, turnKey, fn){
  var pos = horiz ? box.scrollLeft : box.scrollTop;
  fn();
  if (horiz) box.scrollLeft = pos; else box.scrollTop = pos;
  if (box._tk === turnKey) return;
  box._tk = turnKey;
  var c = box.querySelector('.cur'); if (!c) return;
  requestAnimationFrame(function(){
    var t = horiz ? c.offsetLeft - (box.clientWidth - c.offsetWidth) / 2 : c.offsetTop - (box.clientHeight - c.offsetHeight) / 2;
    try { box.scrollTo(horiz ? { left: Math.max(0, t), behavior: 'smooth' } : { top: Math.max(0, t), behavior: 'smooth' }); } catch(e){ if (horiz) box.scrollLeft = t; else box.scrollTop = t; }
  });
}
function renderStrip(st, mi){ keepScroll($('pstrip'), true, st.phase + ':' + st.turn, function(){ renderStrip0(st, mi); }); }
function renderStrip0(st, mi){
  var s = $('pstrip'); s.innerHTML = '';
  st.players.forEach(function(p, i){
    s.appendChild(el('div', { class: 'pchip' + (i === st.turn && st.phase === 'play' ? ' cur' : '') + (p.bankrupt ? ' out' : ''), onclick: function(){ if (i !== mi && !p.bankrupt && mi >= 0 && st.phase === 'play') openTrade(i); } }, [
      el('span', { class: 'tkn', text: p.token }), el('span', { class: 'dot', style: 'width:9px;height:9px;background:' + hex(st, i) }),
      el('span', { text: p.name + (i === mi ? ' (sen)' : '') }), el('b', { text: p.bankrupt ? 'iflas' : M(p.money) }), p.jail ? el('span', { text: '🚔' }) : null
    ]));
  });
}
function renderPlayers(st, mi){ keepScroll($('players'), false, st.phase + ':' + st.turn, function(){ renderPlayers0(st, mi); }); }
function renderPlayers0(st, mi){
  var box = $('players'); box.innerHTML = '';
  st.players.forEach(function(p, i){
    var props = E.propsOf(st, i);
    var sets = Object.keys(E.G).filter(function(g){ return E.ownsGroup(st, i, g); });
    var nm = el('span', { class: 'nm' }, [ p.token + ' ' + (p.bot ? '🤖 ' : '') + p.name + (i === mi ? ' (sen)' : '') ]);
    var sub = el('div', { style: 'display:flex;gap:3px;margin-top:3px;flex-wrap:wrap' });
    sets.forEach(function(g){ sub.appendChild(el('i', { style: 'width:11px;height:11px;border-radius:2px;background:' + E.G[g].hex, title: E.G[g].name + ' seti' })); });
    nm.appendChild(sub);
    var rowEl = el('div', { class: 'pl' + (i === st.turn && st.phase === 'play' ? ' cur' : '') + (p.bankrupt ? ' out' : '') }, [
      el('span', { class: 'dot', style: 'background:' + hex(st, i) }), nm,
      el('span', { class: 'st' }, [ el('b', { text: M(p.money) }), el('br'), props.length + ' mülk · servet ' + M(E.netWorth(st, i)) ])
    ]);
    if (st.hostId === pid && st.phase === 'play' && p.id !== pid && !p.bankrupt) rowEl.appendChild(el('button', { class: 'small', text: '⛔', title: 'Oyundan at', onclick: function(){ openKick(i); } }));
    box.appendChild(rowEl);
  });
  var ht = $('hostTools'); ht.innerHTML = '';
  if (st.hostId === pid && st.phase === 'play' && !myTurn(st) && !st.players[st.turn].bot)
    ht.appendChild(el('button', { class: 'small', text: '⏭ ' + st.players[st.turn].name + ' sırasını atla', onclick: function(){ if (confirm('Bu oyuncunun sırası atlansın mı?')) act({ type: 'skipTurn' }); } }));
}
function renderLog(st){
  var lk = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0);
  if (lk === renderLog.k) return; renderLog.k = lk;
  var box = $('log'); box.innerHTML = '';
  st.log.slice(-50).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); });
}

// ---------- Alt panel ----------
function renderBottom(st, mi){
  var b = $('bottom'); b.innerHTML = '';
  if (st.phase === 'over'){
    var ov = el('div', { class: 'actions' });
    if (st.hostId === pid) ov.appendChild(el('button', { class: 'primary', text: '🔁 Rövanş', onclick: function(){ act({ type: 'newGame' }); } }));
    if (st.hostId === pid && window.AhbapSwitch) ov.appendChild(el('button', { text: '🎲 Başka oyun', onclick: function(){ AhbapSwitch.open({ code: room.code, version: room.version, state: room.state, pid: pid, current: 'emlak' }); } }));
    ov.appendChild(el('button', { text: '🏆 Sonuçlar', onclick: function(){ renderWinner.shown = false; renderWinner(st); } }));
    ov.appendChild(el('button', { text: '🏠 Oyun salonu', onclick: function(){ location.href = '../'; } }));
    b.appendChild(ov); return;
  }
  var me = mi >= 0 ? st.players[mi] : null, cp = st.players[st.turn], mine = myTurn(st);
  // gelen teklifler
  var inc = (st.trades || []).filter(function(t){ return t.to === mi; });
  if (inc.length) b.appendChild(el('div', { class: 'offer', style: 'padding:8px 10px;display:flex;align-items:center;gap:8px' }, [
    el('span', { text: '🤝 ' + inc.length + ' takas teklifi var', style: 'flex:1' }), el('button', { class: 'small primary', text: 'Gör', onclick: function(){ openTrade(null); } }) ]));
  // açık artırma
  if (st.stage === 'auction' && st.auction){
    var a = st.auction, sq = B[a.pos];
    var left = Math.max(0, Math.ceil((a.deadline - Date.now()) / 1000));
    var box = el('div', { class: 'auc' }, [
      el('div', { class: 'row', style: 'justify-content:space-between' }, [ el('b', { text: (a.fore != null ? '🔨 Haciz artırması: ' : '🔨 Açık artırma: ') + sq.name }), el('span', { class: 'muted', id: 'aucLeft', text: left + ' sn' }) ]),
      a.fore != null ? el('div', { class: 'muted', style: 'font-size:12px;margin-top:4px', text: st.players[a.fore].name + ' ipoteği ' + E.MORT_HANDS + ' el boyunca kaldırmadı. Banka önce ' + M(a.debt) + ' borcunu alır, artanı ' + st.players[a.fore].name + '\'e gider. Sahibi teklif veremez.' }) : '',
      el('div', { class: 'row', style: 'margin:6px 0' }, [ el('span', { class: 'big', text: a.bid ? M(a.bid) : 'Teklif yok' }), el('span', { class: 'muted', text: a.bidder >= 0 ? '· ' + st.players[a.bidder].name : '· başlangıç 10₺' }), el('span', { class: 'muted', text: '· liste fiyatı ' + M(sq.price) }) ])
    ]);
    if (me && !me.bankrupt && a.fore === mi) box.appendChild(el('div', { class: 'muted', style: 'font-size:12.5px;margin-top:6px', text: 'Bu senin haczedilen mülkün, teklif veremezsin.' }));
    else if (me && !me.bankrupt){
      var ab = el('div', { class: 'actions' });
      [10, 50, 100].forEach(function(inc2){
        var amt = Math.max(10, a.bid + inc2);
        var bb = el('button', { class: inc2 === 10 ? 'primary' : '', text: '+' + inc2 + ' → ' + M(amt), onclick: function(){ act({ type: 'bid', amount: amt }); } });
        bb.disabled = a.bidder === mi || me.money < amt; ab.appendChild(bb);
      });
      ab.appendChild(el('button', { class: 'small', text: 'Kartı gör', onclick: function(){ openDeed(a.pos); } }));
      box.appendChild(ab);
      if (a.bidder === mi) box.appendChild(el('div', { class: 'muted', style: 'font-size:12px;margin-top:6px', text: 'En yüksek teklif senin. Süre bitince mülk senin olur.' }));
    }
    b.appendChild(box);
    return;
  }
  var head = el('div', { class: 'stage' });
  var A = el('div', { class: 'actions' });
  if (!mine){
    head.appendChild(el('span', { text: (cp.bot ? '🤖 ' : '') + cp.name + ' oynuyor…' }));
  } else if (st.stage === 'roll'){
    if (me.jail){
      head.appendChild(el('span', null, [ el('b', { text: '🚔 Hapistesin' }), ' (' + me.jail + '. tur). Çift atarsan çıkarsın; 3. denemede 50₺ ödeyip çıkarsın.' ]));
      A.appendChild(el('button', { class: 'primary', text: '🎲 Çift atmayı dene', onclick: function(){ act({ type: 'roll' }); } }));
      var pj = el('button', { text: '50₺ öde, çık', onclick: function(){ act({ type: 'payJail' }); } }); pj.disabled = me.money < 50; A.appendChild(pj);
      if (me.jailCards) A.appendChild(el('button', { text: '🎟 Kartı kullan (' + me.jailCards + ')', onclick: function(){ act({ type: 'useCard' }); } }));
    } else {
      head.appendChild(el('span', null, [ el('b', { text: st.doubles ? 'Çift attın, bir daha at!' : 'Sıra sende' }), ' · Zar at ve ilerle.' ]));
      A.appendChild(el('button', { class: 'primary', text: '🎲 Zar at', style: 'flex:1;font-size:17px', onclick: function(){ act({ type: 'roll' }); } }));
    }
  } else if (st.stage === 'buy'){
    var sqb = B[me.pos];
    head.appendChild(el('span', null, [ el('b', { text: sqb.name }), ' sahipsiz. Fiyatı ', el('b', { text: M(sqb.price) }), ' · Paran ', el('b', { text: M(me.money) }) ]));
    var bb2 = el('button', { class: 'primary', text: '🏷 Satın al (' + M(sqb.price) + ')', onclick: function(){ act({ type: 'buy' }); } });
    bb2.disabled = me.money < sqb.price; A.appendChild(bb2);
    A.appendChild(el('button', { text: st.settings.auction ? 'Almıyorum (açık artırma)' : 'Almıyorum', onclick: function(){ act({ type: 'decline' }); } }));
    A.appendChild(el('button', { class: 'small', text: 'Kartı gör', onclick: function(){ openDeed(me.pos); } }));
  } else if (st.stage === 'end'){
    head.appendChild(el('span', { text: 'Ev kurabilir, takas yapabilir ya da turu bitirebilirsin.' }));
    A.appendChild(el('button', { class: 'primary', text: 'Turu bitir ✓', onclick: function(){ act({ type: 'endTurn' }); } }));
  }
  if (me && !me.bankrupt){
    A.appendChild(el('span', { class: 'grow' }));
    A.appendChild(el('button', { class: 'small', text: '🏠 Mülklerim (' + E.propsOf(st, mi).length + ')', onclick: openAssets }));
    A.appendChild(el('button', { class: 'small', text: '🤝 Takas', onclick: function(){ openTrade(null); } }));
  }
  b.appendChild(head); b.appendChild(A);
}
setInterval(function(){ var e = $('aucLeft'); if (e && room && room.state.auction) e.textContent = Math.max(0, Math.ceil((room.state.auction.deadline - Date.now()) / 1000)) + ' sn'; }, 500);

// ---------- Mülk kartı ----------
function openDeed(i, keep){
  var sq = B[i]; if (!sq.price && !sq.amount && !['chance','chest','go','jail','park','gotojail'].includes(sq.t)) return;
  ui.deed = i;
  var st = room ? room.state : null, mi = myIdx(), pr = st && st.props ? st.props[i] : null;
  var box = $('deedInner'); box.innerHTML = '';
  var col = sq.t === 'street' ? E.G[sq.g].hex : sq.t === 'rail' ? '#333' : sq.t === 'util' ? '#5b6b75' : '#13503a';
  box.appendChild(el('div', { class: 'deedhead', style: 'background:' + col + (sq.g === 'yellow' || sq.g === 'lblue' ? ';color:#1f2a24;text-shadow:none' : '') }, [ el('small', { text: sq.t === 'street' ? 'TAPU SENEDİ' : sq.t === 'rail' ? 'GAR' : sq.t === 'util' ? 'İDARE' : 'KARE' }), sq.name,
    el('button', { class: 'deedx', text: '✕', title: 'Kapat', onclick: function(){ $('deed').classList.add('hidden'); ui.deed = null; } }) ]));
  var body = el('div', { class: 'deedbody' });
  var DESC = { go: 'Buradan her geçişte 200₺ alırsın.', jail: 'Hapse düşen oyuncular burada bekler. Sadece üstüne gelen ziyaretçidir, ceza yok.', park: 'Dinlenme alanı. Hiçbir şey olmaz.', gotojail: 'Buraya gelen doğrudan hapse girer; BAŞLA\'dan geçse de 200₺ almaz.', chance: 'Bir Şans kartı çek: para, ceza ya da başka bir kareye gitme olabilir.', chest: 'Bir Kasa kartı çek: çoğunlukla para alır ya da ödersin.', tax: 'Buraya gelen bankaya ' + (sq.amount || 0) + '₺ öder.' };
  if (DESC[sq.t]){ body.appendChild(el('p', { text: DESC[sq.t] })); }
  else {
    var tb = el('table'), cur = pr && !pr.mort ? (sq.t === 'street' ? pr.houses : -1) : -9;
    function row(a, b2, on){ tb.appendChild(el('tr', { class: on ? 'on' : '' }, [ el('td', { text: a }), el('td', { text: b2 }) ])); }
    if (sq.t === 'street'){
      var full = st && pr && E.ownsGroup(st, pr.owner, sq.g);
      row('Kira', M(sq.rent[0]), cur === 0 && !full);
      row('Rengin tamamı sendeyse', M(sq.rent[0] * 2), cur === 0 && full);
      for (var h = 1; h <= 4; h++) row(h + ' ev', M(sq.rent[h]), cur === h);
      row('Otel', M(sq.rent[5]), cur === 5);
    } else if (sq.t === 'rail'){
      var n = pr ? E.groupCount(st, pr.owner, 'rail') : 0;
      [1, 2, 3, 4].forEach(function(k){ row(k + ' gar sahibiyse', M(E.RAIL_RENT[k]), n === k && cur !== -9); });
    } else {
      var n2 = pr ? E.groupCount(st, pr.owner, 'util') : 0;
      row('Tek idare', 'Zar × 4', n2 === 1); row('İki idare', 'Zar × 10', n2 === 2);
    }
    body.appendChild(tb);
    var meta = 'Fiyat ' + M(sq.price) + ' · İpotek değeri ' + M(sq.price / 2);
    if (sq.t === 'street') meta += ' · Ev/otel ' + M(E.G[sq.g].house);
    body.appendChild(el('div', { class: 'meta', text: meta }));
    body.appendChild(el('div', { class: 'meta', text: pr ? 'Sahibi: ' + st.players[pr.owner].token + ' ' + st.players[pr.owner].name + (pr.mort ? ' · İPOTEKLİ' + (E.mortLeft(st, i) > 0 ? ' · ⏳ ' + E.mortLeft(st, i) + ' el kaldı' : ' · ⚠️ SON EL') : '') + (pr.houses ? ' · ' + (pr.houses === 5 ? 'otel' : pr.houses + ' ev') : '') : 'Sahipsiz (bankada)' }));
    if (pr && pr.owner === mi && st.phase === 'play') body.appendChild(propActions(st, mi, i));
    if (!pr && st && myTurn(st) && st.stage === 'buy' && st.players[mi].pos === i){
      var bb = el('button', { class: 'primary', text: 'Satın al (' + M(sq.price) + ')', onclick: function(){ act({ type: 'buy' }); $('deed').classList.add('hidden'); } });
      bb.disabled = st.players[mi].money < sq.price;
      body.appendChild(el('div', { class: 'acts' }, [ bb ]));
    }
  }
  body.appendChild(el('div', { class: 'acts' }, [ el('button', { text: 'Kapat', onclick: function(){ $('deed').classList.add('hidden'); ui.deed = null; } }) ]));
  box.appendChild(body);
  $('deed').classList.remove('hidden');
}
$('deed').onclick = function(e){ if (e.target === $('deed')){ $('deed').classList.add('hidden'); ui.deed = null; } };

function propActions(st, mi, i){
  var sq = B[i], pr = st.props[i], wrap = el('div', { class: 'acts' });
  function btn(txt, type, err, cls){
    var b = el('button', { class: cls || '', text: txt, onclick: function(){ act({ type: type, pos: i }); } });
    if (err){ b.disabled = true; b.title = err; }
    wrap.appendChild(b);
  }
  if (sq.t === 'street'){
    var ce = E.canBuild(st, mi, i);
    btn((pr.houses === 4 ? '🏨 Otel kur' : '🏠 Ev kur') + ' (−' + M(E.G[sq.g].house) + ')', 'build', ce, ce ? '' : 'primary');
    if (pr.houses) btn('Bina sat (+' + M(E.G[sq.g].house / 2) + ')', 'sell', E.canSell(st, mi, i));
  }
  if (pr.mort) btn('İpoteği kaldır (−' + M(E.unmortCost(i)) + ')', 'unmortgage', st.players[mi].money < E.unmortCost(i) ? 'Paran yetmiyor' : null);
  else btn('İpotek et (+' + M(sq.price / 2) + ')', 'mortgage', E.canMortgage(st, mi, i));
  return wrap;
}

// ---------- Mülklerim ----------
function openAssets(){ $('assets').classList.remove('hidden'); renderAssets(); }
function renderAssets(){
  var st = room.state, mi = myIdx(), box = $('assetsInner'); box.innerHTML = '';
  var me = st.players[mi];
  box.appendChild(el('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:10px' }, [ el('b', { text: '🏠 Mülklerim · ' + M(me.money) }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('assets').classList.add('hidden'); } }) ]));
  box.appendChild(el('div', { class: 'muted', style: 'font-size:12.5px;margin-bottom:10px', text: 'Ev kurmak için bir rengin bütün mülkleri senin olmalı. Evler eşit dağıtılır. Paraya sıkışınca ipotek edebilirsin; ipotekli mülkten kira alınmaz. İpoteği 3 el içinde kaldırmazsan banka mülke el koyup açık artırmaya çıkarır.' }));
  var mine = E.propsOf(st, mi);
  if (!mine.length) box.appendChild(el('div', { class: 'muted', text: 'Henüz mülkün yok. Sahipsiz bir kareye gelince satın alabilirsin.' }));
  var groups = {};
  mine.forEach(function(q){ var k = B[q].t === 'street' ? B[q].g : B[q].t; (groups[k] = groups[k] || []).push(q); });
  Object.keys(groups).forEach(function(k){
    var g = el('div', { class: 'group' });
    var gname = E.G[k] ? E.G[k].name + (E.ownsGroup(st, mi, k) ? ' · SET TAMAM ✓' : ' · ' + groups[k].length + '/' + E.GROUPS[k].length) : k === 'rail' ? 'Garlar · ' + groups[k].length + '/4' : 'İdareler · ' + groups[k].length + '/2';
    g.appendChild(el('div', { class: 'gh' }, [ el('i', { style: 'background:' + (E.G[k] ? E.G[k].hex : '#666') }), gname ]));
    groups[k].forEach(function(q){
      var pr = st.props[q];
      var status = pr.mort ? 'İpotekli' + (E.mortLeft(st, q) > 0 ? ' · ⏳ ' + E.mortLeft(st, q) + ' el kaldı' : ' · ⚠️ SON EL') : B[q].t === 'street' ? (pr.houses === 5 ? 'Otel' : pr.houses ? pr.houses + ' ev' : 'Boş arsa') : '';
      var rent = E.rentOf(st, q, 7);
      var row = el('div', { class: 'prow' }, [ el('div', { class: 'pn', onclick: function(){ openDeed(q); } }, [ el('b', { text: B[q].name }), el('small', { text: status + (pr.mort ? '' : ' · kira ' + (B[q].t === 'util' ? 'zar×' + (E.groupCount(st, mi, 'util') === 2 ? 10 : 4) : M(rent))) }) ]) ]);
      var acts = propActions(st, mi, q); acts.className = ''; acts.style.display = 'flex'; acts.style.gap = '5px'; acts.style.flexWrap = 'wrap'; acts.style.justifyContent = 'flex-end';
      row.appendChild(acts);
      g.appendChild(row);
    });
    box.appendChild(g);
  });
  if (me.jailCards) box.appendChild(el('div', { class: 'muted', text: '🎟 Hapisten Çıkış kartı: ' + me.jailCards }));
}
$('assets').onclick = function(e){ if (e.target === $('assets')) $('assets').classList.add('hidden'); };

// ---------- Takas ----------
function openTrade(to){
  ui.tradeTo = to; ui.tGive = { props: [], money: 0, cards: 0 }; ui.tGet = { props: [], money: 0, cards: 0 };
  $('trade').classList.remove('hidden'); renderTrade();
}
function renderTrade(){
  var st = room.state, mi = myIdx(), box = $('tradeInner'); box.innerHTML = '';
  if (mi < 0) return;
  box.appendChild(el('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:10px' }, [ el('b', { text: '🤝 Takas' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('trade').classList.add('hidden'); } }) ]));
  // gelen / giden teklifler
  (st.trades || []).forEach(function(t){
    if (t.to !== mi && t.from !== mi) return;
    var inc = t.to === mi, other = inc ? t.from : t.to;
    var o = el('div', { class: 'offer' }, [
      el('b', { text: inc ? st.players[t.from].token + ' ' + st.players[t.from].name + ' sana teklif ediyor:' : 'Senin teklifin → ' + st.players[t.to].name }),
      el('div', { class: 'sides' }, [
        el('div', null, [ el('div', { class: 'muted', text: inc ? 'Sen alırsın' : 'Sen verirsin' }), E.describeSide(st, t.give) ]),
        el('div', null, [ el('div', { class: 'muted', text: inc ? 'Sen verirsin' : 'Sen alırsın' }), E.describeSide(st, t.get) ])
      ])
    ]);
    var r = el('div', { class: 'actions' });
    if (inc){
      r.appendChild(el('button', { class: 'primary', text: '✓ Kabul et', onclick: function(){ act({ type: 'answer', id: t.id, accept: true }); } }));
      r.appendChild(el('button', { class: 'danger', text: '✕ Reddet', onclick: function(){ act({ type: 'answer', id: t.id, accept: false }); } }));
    } else r.appendChild(el('button', { class: 'small', text: 'Teklifi geri çek', onclick: function(){ act({ type: 'answer', id: t.id, accept: false }); } }));
    o.appendChild(r); box.appendChild(o);
  });
  // yeni teklif
  box.appendChild(el('div', { class: 'muted', style: 'font-size:12.5px;margin:6px 0 8px', text: 'Yeni teklif: kiminle takas yapacaksın? (Binalı renklerdeki mülkler takas edilemez.)' }));
  var pr = el('div', { class: 'row', style: 'margin-bottom:10px' });
  st.players.forEach(function(p, i){
    if (i === mi || p.bankrupt) return;
    pr.appendChild(el('button', { class: 'chip' + (ui.tradeTo === i ? ' primary' : ''), text: p.token + ' ' + p.name, onclick: function(){ ui.tradeTo = i; ui.tGive = { props: [], money: 0, cards: 0 }; ui.tGet = { props: [], money: 0, cards: 0 }; renderTrade(); } }));
  });
  box.appendChild(pr);
  if (ui.tradeTo == null || !st.players[ui.tradeTo] || st.players[ui.tradeTo].bankrupt) return;
  var to = ui.tradeTo;
  function col(idx, side, title){
    var c = el('div', { class: 'tcol' }, [ el('h4', { text: title }) ]);
    var list = E.propsOf(st, idx).filter(function(q){ return B[q].t !== 'street' || !E.GROUPS[B[q].g].some(function(x){ return st.props[x] && st.props[x].houses; }); });
    if (!list.length) c.appendChild(el('div', { class: 'muted', style: 'font-size:12px', text: 'Takas edilebilir mülk yok' }));
    list.forEach(function(q){
      var on = side.props.indexOf(q) !== -1;
      c.appendChild(el('div', { class: 'titem' + (on ? ' on' : ''), onclick: function(){ if (on) side.props.splice(side.props.indexOf(q), 1); else side.props.push(q); renderTrade(); } }, [
        el('i', { style: 'background:' + (B[q].t === 'street' ? E.G[B[q].g].hex : '#777') }), B[q].name + (st.props[q].mort ? ' (ipotekli)' : '') ]));
    });
    var mx = st.players[idx].money;
    var inp = el('input', { type: 'number', min: 0, max: mx, step: 10, value: side.money || '', placeholder: 'Para (en fazla ' + mx + ')', style: 'margin-top:8px;padding:8px' });
    inp.addEventListener('input', function(){ side.money = Math.max(0, Math.min(mx, parseInt(inp.value, 10) || 0)); });
    c.appendChild(inp);
    if (st.players[idx].jailCards){
      var cb = el('div', { class: 'titem' + (side.cards ? ' on' : ''), onclick: function(){ side.cards = side.cards ? 0 : 1; renderTrade(); } }, [ '🎟 Hapisten çıkış kartı' ]);
      c.appendChild(cb);
    }
    return c;
  }
  box.appendChild(el('div', { class: 'tsel' }, [ col(mi, ui.tGive, 'Sen veriyorsun'), col(to, ui.tGet, st.players[to].name + ' veriyor') ]));
  box.appendChild(el('button', { class: 'primary', style: 'width:100%;margin-top:12px', text: 'Teklifi gönder', onclick: function(){
    act({ type: 'offer', to: to, give: ui.tGive, get: ui.tGet }).then(function(ok){ if (ok){ toast('Teklif gönderildi', true); ui.tradeTo = null; renderTrade(); } });
  } }));
}
$('trade').onclick = function(e){ if (e.target === $('trade')) $('trade').classList.add('hidden'); };

// ---------- Kazanan ----------
function renderWinner(st){
  var w = $('winner');
  if (st.phase !== 'over'){ w.classList.add('hidden'); renderWinner.shown = false; return; }
  if (renderWinner.shown) return; renderWinner.shown = true;
  try { var _mi = myIdx(st); if (window.Acct && _mi >= 0) Acct.gameOver('emlak', room.code + ':' + (st.log && st.log.length ? st.log[st.log.length - 1].t : 0), st.winner === _mi); } catch(e){}
  var inn = $('winnerInner'); inn.innerHTML = '';
  var p = st.players[st.winner];
  inn.appendChild(el('div', { style: 'font-size:52px', text: '👑' }));
  inn.appendChild(el('div', { class: 'ttl', style: 'font-size:26px;margin:6px 0', text: p.token + ' ' + p.name.toLocaleUpperCase('tr') }));
  inn.appendChild(el('div', { text: 'Şehirlerin Kralı oldu!' }));
  inn.appendChild(el('div', { class: 'muted', style: 'margin:8px 0 14px;font-size:13px', text: st.winReason || '' }));
  var order = st.players.map(function(q, i){ return i; }).sort(function(a, b){ return E.netWorth(st, b) - E.netWorth(st, a); });
  var tb = el('table', { class: 'stats' });
  tb.appendChild(el('tr', null, ['Oyuncu', 'Servet', 'Kira aldı', 'Kira ödedi', 'Bina'].map(function(h){ return el('th', { text: h }); })));
  order.forEach(function(i){
    var q = st.players[i], s = (st.stats || [])[i] || {};
    tb.appendChild(el('tr', null, [ el('td', { text: q.token + ' ' + q.name + (q.bankrupt ? ' (iflas)' : '') }), el('td', { text: M(E.netWorth(st, i)) }), el('td', { text: M(s.rent || 0) }), el('td', { text: M(s.paid || 0) }), el('td', { text: s.built || 0 }) ]));
  });
  inn.appendChild(tb);
  inn.appendChild(el('button', { class: 'primary', text: 'Tahtaya dön', onclick: function(){ w.classList.add('hidden'); } }));
  w.classList.remove('hidden');
}

// ---------- Botlar, açık artırma, süre ----------
var lastBotAt = 0, tradeSeenAt = {}, droveAt = 0;
function autoTick(){
  if (!room) return;
  var st = room.state; if (st.phase !== 'play') return;
  var mi = myIdx(); if (mi < 0) return;
  var isHost = st.hostId === pid, idle = Date.now() - lastChangeAt;
  var driver = isHost || idle > 9000 || Date.now() - droveAt < 15000;
  if (driver && !isHost) droveAt = Date.now();
  var now = Date.now();
  if (st.stage === 'auction' && st.auction){
    var a = st.auction;
    if (now >= a.deadline + (isHost ? 200 : 4000)){ act({ type: 'auctionEnd', n: a.n }); return; }
    if (driver && now - lastBotAt > 900){
      var bots = st.players.map(function(p, i){ return i; }).filter(function(i){ return st.players[i].bot && !st.players[i].bankrupt; });
      bots.sort(function(){ return Math.random() - .5; });
      for (var k = 0; k < bots.length; k++){
        var amt = BOT.bid(st, bots[k]);
        if (amt != null){ lastBotAt = now; act({ type: 'bid', amount: amt }, st.players[bots[k]].id); return; }
      }
    }
    return;
  }
  // botlara gelen takaslar
  if (driver){
    var tr = (st.trades || []).filter(function(t){ return st.players[t.to].bot; })[0];
    if (tr){
      tradeSeenAt[tr.id] = tradeSeenAt[tr.id] || now;
      if (now - tradeSeenAt[tr.id] > 1600){
        var ok = BOT.answer(st, tr.to, tr);
        act({ type: 'answer', id: tr.id, accept: ok }, st.players[tr.to].id);
        return;
      }
    }
  }
  var cp = st.players[st.turn];
  if (cp.bot && driver && idle > (st.stage === 'roll' ? 900 : 1300) && now - lastBotAt > 600){
    var d = null; try { d = BOT.decide(st, st.turn); } catch(e){}
    if (!d) d = st.stage === 'buy' ? { type: 'decline' } : st.stage === 'end' ? { type: 'endTurn' } : { type: 'roll' };
    lastBotAt = now;
    act(d, cp.id).then(function(ok){ if (!ok && d.type !== 'endTurn' && st.stage === 'end') act({ type: 'endTurn' }, cp.id); });
    return;
  }
  var lim = (st.settings.turnTime | 0) * 1000;
  if (lim && !cp.bot && now > st.turnStarted + lim + (isHost || cp.id === pid ? 300 : 8000) && now - lastBotAt > 3000){
    lastBotAt = now; act({ type: 'timeout', turnStarted: st.turnStarted }, cp.id);
  }
}
setInterval(autoTick, 400);

// ---------- Sohbet ----------
var chat = { msgs: [], ids: {}, unread: 0, tab: 'chat', lastSent: 0 };
var QUICK = ['Hadi zar at 😴', 'Takas yapalım mı? 🤝', 'Kiranı öde 😏', 'İflasa az kaldı 😂', 'GG 👏'];
QUICK.forEach(function(q){ $('quick').appendChild(el('button', { text: q, type: 'button', onclick: function(){ sendChat(q); } })); });
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function chatVisible(){ if (chat.tab !== 'chat' || $('game').classList.contains('hidden')) return false; return sideDocked() || $('side').classList.contains('open'); }
function setUnread(n){ chat.unread = n; [$('chatBadge'), $('chatBadge2')].forEach(function(b){ b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n); }); }
function fmtTime(t){ var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function addMsg(m, quiet){
  if (!m || chat.ids[m.id]) return;
  chat.ids[m.id] = 1; chat.msgs.push(m); chat.msgs.sort(function(a, b){ return a.id - b.id; });
  if (chat.msgs.length > 150) chat.msgs.shift();
  renderChat();
  if (!quiet){ var mine = room && myIdx() >= 0 && room.state.players[myIdx()].name === m.name; if (!mine && !chatVisible()){ setUnread(chat.unread + 1); showBubble(m.name, m.color, '💬', m.body); sfx('pop'); } }
}
function renderChat(){
  var box = $('chatList'), atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = '';
  if (!chat.msgs.length) box.appendChild(el('div', { class: 'msg sys', text: 'Henüz mesaj yok.' }));
  chat.msgs.forEach(function(m){ box.appendChild(el('div', { class: 'msg' }, [ el('b', { text: m.name, style: 'color:' + E.colorOf(m.color).hex }), m.body, el('span', { class: 'tm', text: fmtTime(m.created_at) }) ])); });
  if (atBottom || chat.forceBottom){ box.scrollTop = box.scrollHeight; chat.forceBottom = false; }
}
async function loadChat(code){
  chat = { msgs: [], ids: {}, unread: 0, tab: chat.tab, lastSent: 0, forceBottom: true };
  setUnread(0); renderChat();
  try { var r = await sb.from('fetih_chat').select('id,name,color,body,created_at').eq('code', code).order('id', { ascending: false }).limit(60);
    if (!r.error && r.data){ chat.forceBottom = true; r.data.reverse().forEach(function(m){ addMsg(m, true); }); } } catch(e){}
}
async function sendChat(text){
  text = String(text || '').trim().slice(0, 200); if (!text || !room) return;
  var mi = myIdx(); if (mi < 0) return toast('İzleyiciler mesaj yazamaz');
  if (Date.now() - chat.lastSent < 800) return; chat.lastSent = Date.now();
  var me = room.state.players[mi];
  var r = await sb.from('fetih_chat').insert({ code: room.code, name: me.name.slice(0, 20), color: me.color, body: text }).select('id,name,color,body,created_at').single();
  if (r.error){ toast('Mesaj gönderilemedi'); return; }
  chat.forceBottom = true; addMsg(r.data, true);
  if (channel) channel.send({ type: 'broadcast', event: 'chat', payload: r.data });
}
function setTab(t){
  chat.tab = t;
  $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log');
  $('chatWrap').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log');
  if (t === 'chat'){ setUnread(0); chat.forceBottom = true; renderChat(); }
}
$('tabChat').onclick = function(){ setTab('chat'); };
$('tabLog').onclick = function(){ setTab('log'); };
$('chatForm').onsubmit = function(e){ e.preventDefault(); var v = $('chatIn').value; $('chatIn').value = ''; sendChat(v); };
$('chatBtn').onclick = function(){ setTab('chat'); if (!sideDocked()) $('side').classList.add('open'); else $('chatIn').focus(); };

// ---------- Emoji ----------
var EMOJIS = ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'], lastEmojiAt = 0;
function showBubble(name, color, e, txt){
  var kids = [ el('span', { class: 'e', text: e }), el('span', { class: 'dot', style: 'background:' + E.colorOf(color).hex }), el('b', { text: name }) ];
  if (txt) kids.push(el('span', { class: 'txt', text: txt }));
  var b = el('div', { class: 'bubble' }, kids); $('bubbles').appendChild(b);
  setTimeout(function(){ b.remove(); }, 3300);
  while ($('bubbles').children.length > 4) $('bubbles').firstChild.remove();
}
EMOJIS.forEach(function(e){
  $('emojiBar').appendChild(el('button', { text: e, onclick: function(){
    if (Date.now() - lastEmojiAt < 1200) return; lastEmojiAt = Date.now();
    var mi = myIdx(); if (mi < 0) return; var me = room.state.players[mi];
    showBubble(me.name, me.color, e);
    if (channel) channel.send({ type: 'broadcast', event: 'emoji', payload: { n: me.name, c: me.color, e: e } });
    $('emojiBar').classList.add('hidden');
  } }));
});
$('emojiBtn').onclick = function(){ $('emojiBar').classList.toggle('hidden'); };

// ---------- Rehber ----------
var GUIDE = [
  { i: '👑', t: 'Oyunun amacı', h: '<p>Tahtanın etrafında zar atarak dolaşırsın. Sahipsiz mülkleri <b>satın alır</b>, üzerine gelen rakiplerden <b>kira</b> toplarsın.</p><p>Parası biten ve borcunu ödeyemeyen <b>iflas eder</b>. Son ayakta kalan kazanır. Tur sınırı seçildiyse süre sonunda <b>en zengin</b> oyuncu kazanır.</p>' },
  { i: '🎲', t: 'Sıra ve zar', h: '<p>Sıra sana gelince <b>🎲 Zar at</b>. Piyonun zarın toplamı kadar ilerler.</p><p><b>Çift</b> atarsan (iki zar aynı) işini bitirince <b>bir daha atarsın</b>. Üst üste 3 çift atan hapse girer!</p><p><b>BAŞLA</b>\'dan her geçişte bankadan <b>200₺</b> alırsın.</p>' },
  { i: '🏷', t: 'Mülk satın almak', h: '<p>Sahipsiz bir mülke gelirsen fiyatını ödeyip <b>satın alabilirsin</b>. Kenarda renkli şerit olanlar arsa, 🚂 garlar ve 💡🚰 idareler.</p><p>Almazsan mülk <b>açık artırmaya</b> çıkar: herkes teklif verebilir (sen de). En yüksek teklif sahibi alır; her yeni teklif süreyi uzatır.</p><p>Herhangi bir kareye dokunarak <b>tapu kartını</b> (fiyat, kira tablosu) görebilirsin.</p>' },
  { i: '💸', t: 'Kira', h: '<p>Başkasının mülküne gelince sahibine <b>kira ödersin</b>. Kira mülkün kartında yazar.</p><ul><li><b>Arsa:</b> rengin tamamı tek kişideyse kira 2 katı. Evler/otel kirayı katlar.</li><li><b>Gar:</b> sahibi kaç gara sahipse: 25 / 50 / 100 / 200₺.</li><li><b>İdare:</b> zarın 4 katı; ikisi de aynı kişideyse 10 katı.</li></ul><p>İpotekli mülkten kira alınmaz.</p>' },
  { i: '🏠', t: 'Set, ev ve otel', h: '<p>Bir rengin <b>bütün arsaları</b> senin olursa (ör. 3 sarı) o renge <b>ev kurabilirsin</b>. Kira çok büyür!</p><p class="gbox">4 ev → sonra 1 <b>otel</b>. Evleri eşit dağıtmalısın: birine 2. ev için diğerlerinde en az 1 ev olmalı.</p><p>🏠 <b>Mülklerim</b> butonundan ev kur, sat, ipotek et. Ev kurmak sıra sende olmasa da olur.</p><p>💡 En kârlısı her mülke <b>3 ev</b> kurmaktır.</p>' },
  { i: '❓', t: 'Şans, Kasa ve vergiler', h: '<p><b>❓ Şans</b> ve <b>💼 Kasa</b> karelerinde kart çekersin: para alabilir, ceza ödeyebilir, başka kareye gidebilir ya da <b>Hapisten Çıkış</b> kartı kazanabilirsin. Kart tahtanın ortasında görünür.</p><p><b>💰 Vergi</b> karelerinde bankaya ödeme yaparsın.</p>' },
  { i: '🚔', t: 'Hapis', h: '<p>Hapse girmenin yolları: <b>👮 Hapse Gir</b> karesi, kart ya da üst üste 3 çift.</p><p>Hapisteyken sıran gelince:</p><ul><li><b>Çift atmayı dene</b>: çift gelirse çıkarsın.</li><li><b>50₺ öde</b> ve normal zar at.</li><li><b>Hapisten Çıkış kartını</b> kullan.</li></ul><p>3. denemede de çift gelmezse 50₺ ödeyip çıkarsın. Hapisteyken de kira toplarsın!</p>' },
  { i: '🏦', t: 'İpotek, borç ve iflas', h: '<p>Paraya sıkışınca mülkünü <b>ipotek edip</b> fiyatının yarısını alabilirsin. İpoteği kaldırmak için bu tutar +%10 ödenir.</p><p class="gbox">⏳ İpotekli mülk <b>3 el</b> bekleyebilir. 3 el içinde ipoteği kaldırmazsan banka el koyar ve mülk <b>açık artırmaya</b> çıkar. Sen teklif veremezsin; banka satıştan önce ipotek borcunu alır, artan para sana kalır. Teklif gelmezse mülk bankaya geçer.</p><p>Borcunu ödeyemezsen oyun otomatik olarak önce mülk ipotek eder, sonra bina satar. Yine yetmezse <b>iflas</b> edersin: mülklerin alacaklına geçer.</p>' },
  { i: '🤝', t: 'Takas', h: '<p>İstediğin an <b>🤝 Takas</b> ile başka bir oyuncuya teklif yapabilirsin: mülk, para ve hapis kartı verip karşılığında bir şey istersin. Karşı taraf kabul ederse anında olur.</p><p>Üstteki oyuncu şeridinde bir oyuncuya dokunmak da takası açar.</p><p>💡 Seti tamamlamanın en hızlı yolu takastır. Botlar da adil teklifleri kabul eder.</p>' },
  { i: '💡', t: 'Kazanma taktikleri', h: '<ul><li><b>Turuncu ve kırmızı</b> en çok gelinen bölgeler (hapisten çıkanlar oraya gelir).</li><li>Erken oyunda <b>bulduğun her şeyi al</b>, sonra takasla set tamamla.</li><li>Set tamamlayınca hemen <b>3 ev</b> kur.</li><li>Kenarda biraz <b>nakit</b> tut, ani kiralara hazırlıklı ol.</li><li>Oyun sonunda hapiste kalmak işine yarayabilir: zar atmazsan kira ödemezsin.</li></ul>' },
  { i: '⚙', t: 'Menü ve iletişim', h: '<p><b>⚙ Menü</b>: rehber, ses, oda kurucusu için yeniden başlatma ve <b>🚪 oyundan çık</b>. Çıkarsan yerini bilgisayar oynar; aynı linkle girip "Bu benim" diyerek dönebilirsin.</p><p>💬 sohbet, 😀 emoji. Telefonda ☰ oyuncu listesini ve günlüğü açar.</p>' }
];
var guideIdx = 0;
function openGuide(i){ guideIdx = i || 0; renderGuide(); $('guide').classList.remove('hidden'); }
function renderGuide(){
  var g = GUIDE[guideIdx];
  $('gIcon').textContent = g.i; $('gTitle').textContent = g.t; $('gBody').innerHTML = g.h; // sabit metin
  $('gStep').textContent = (guideIdx + 1) + ' / ' + GUIDE.length;
  $('gPrev').disabled = guideIdx === 0;
  $('gNext').textContent = guideIdx === GUIDE.length - 1 ? 'Anladım, oynayalım!' : 'İleri →';
  var dots = $('gDots'); dots.innerHTML = '';
  GUIDE.forEach(function(_, k){ dots.appendChild(el('span', { class: k === guideIdx ? 'on' : '', onclick: function(){ guideIdx = k; renderGuide(); } })); });
}
$('gPrev').onclick = function(){ if (guideIdx > 0){ guideIdx--; renderGuide(); } };
$('gNext').onclick = function(){ if (guideIdx < GUIDE.length - 1){ guideIdx++; renderGuide(); } else { $('guide').classList.add('hidden'); store('emlak_guided', '1'); } };
$('gClose').onclick = function(){ $('guide').classList.add('hidden'); store('emlak_guided', '1'); };
document.querySelectorAll('[data-guide]').forEach(function(b){ b.onclick = function(){ openGuide(0); }; });

// ---------- Oyundan atma ----------
function openKick(i){
  var st = room.state, p = st.players[i], box = $('menuItems'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'muted', style: 'font-size:13px;margin-bottom:4px', text: p.token + ' ' + p.name + ' oyundan atılsın mı? Atılan oyuncu bu oyuna geri dönemez.' }));
  function item(txt, sub, fn, cls){ box.appendChild(el('button', { class: 'mitem ' + (cls || ''), onclick: function(){ $('menu').classList.add('hidden'); fn(); } }, [ el('b', { text: txt }), el('small', { text: sub }) ])); }
  item('🤖 At, yerine bilgisayar oynasın', 'Parası ve mülkleri bota geçer, oyun aynen sürer', function(){ act({ type: 'kickPlayer', id: p.id, mode: 'bot' }); }, 'warn');
  item('⛔ Tamamen çıkar', 'İflas sayılır, mülkleri bankaya döner', function(){ act({ type: 'kickPlayer', id: p.id, mode: 'remove' }); }, 'danger');
  item('Vazgeç', '', function(){});
  $('menu').classList.remove('hidden');
}

// ---------- Menü ----------
function openMenu(){
  var st = room && room.state, host = st && st.hostId === pid, mi = myIdx();
  var box = $('menuItems'); box.innerHTML = '';
  function item(txt, sub, fn, cls){ box.appendChild(el('button', { class: 'mitem ' + (cls || ''), onclick: function(){ $('menu').classList.add('hidden'); fn(); } }, [ el('b', { text: txt }), sub ? el('small', { text: sub }) : null ])); }
  item('📖 Nasıl oynanır?', 'Adım adım anlatım', function(){ openGuide(0); });
  item(soundOn ? '🔇 Sesi kapat' : '🔊 Sesi aç', null, function(){ soundOn = !soundOn; store('fetih_sound', soundOn ? '1' : '0'); if (soundOn) sfx('turn'); });
  if (host && st && st.phase !== 'lobby') item('🔄 Oyunu yeniden başlat', 'Herkes masaya döner, para ve mülkler sıfırlanır', function(){ if (confirm('Oyun sıfırlansın mı?')) act({ type: 'newGame' }); }, 'warn');
  if (mi >= 0 && st && st.phase === 'play' && !st.players[mi].bankrupt) item('🏳 Pes et (iflas)', 'Mülklerin bankaya döner, izlemeye devam edersin', function(){ if (confirm('Pes edip iflas etmek istiyor musun?')) act({ type: 'bankrupt' }); });
  item('🚪 Oyundan çık', st && st.phase === 'play' && mi >= 0 ? 'Yerini bilgisayar oynar, linkle geri dönebilirsin' : 'Oyun salonuna dön', quitGame, 'danger');
  $('menu').classList.remove('hidden');
}
async function quitGame(){
  var st = room && room.state, mi = myIdx();
  if (st && mi >= 0 && (st.phase === 'play' || st.phase === 'lobby')){
    var msg = st.phase === 'lobby' ? 'Masadan kalkılsın mı?' : 'Oyundan çıkmak istiyor musun?\n\nYerini bilgisayar oynayacak, oyun arkadaşların için devam edecek. İstersen aynı linkle girip "Bu benim" diyerek geri dönebilirsin.';
    if (!confirm(msg)) return;
    if (st.phase === 'lobby') store('emlak_last', '');
    if (st.phase === 'lobby' || !st.players[mi].bankrupt){ await act({ type: st.phase === 'lobby' ? 'leave' : 'quit' }); await waitFlush(); }
  }
  location.href = '../';
}
$('menuBtn').onclick = openMenu;
$('menuClose').onclick = function(){ $('menu').classList.add('hidden'); };
$('menu').onclick = function(e){ if (e.target === $('menu')) $('menu').classList.add('hidden'); };
$('guide').onclick = function(e){ if (e.target === $('guide')) $('guide').classList.add('hidden'); };

// ---------- Ses ----------
var soundOn = store('fetih_sound') !== '0', actx = null;
function sfx(kind){
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    var t0 = actx.currentTime;
    var seq = { turn: [[660, 0, .12], [880, .13, .18]], pop: [[520, 0, .07]], step: [[900, 0, .025]], dice: [[220, 0, .04], [300, .05, .04], [180, .1, .05]] }[kind] || [];
    seq.forEach(function(n){
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = kind === 'dice' ? 'square' : 'sine'; o.frequency.value = n[0];
      g.gain.setValueAtTime(kind === 'dice' || kind === 'step' ? .04 : .15, t0 + n[1]); g.gain.exponentialRampToValueAtTime(.0001, t0 + n[1] + n[2]);
      o.connect(g); g.connect(actx.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + .02);
    });
  } catch(e){}
}

document.addEventListener('gesturestart', function(e){ e.preventDefault(); });
// ---------- Olaylar ----------
$('createBtn').onclick = createRoom;
$('joinBtn').onclick = function(){ var n = $('nameIn').value.trim(); if (n){ myName = n; store('fetih_name', n); } var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); goRoom(c); };
$('joinRoomBtn').onclick = function(){ var n = $('nameIn2').value.trim(); if (!n) return toast('Adını yaz'); myName = n; store('fetih_name', n); act({ type: 'join', name: n }); };
$('leaveBtn').onclick = quitGame;
$('startBtn').onclick = function(){ act({ type: 'start' }); };
$('addBotBtn').onclick = function(){ act({ type: 'addBot' }); };
$('shareBtn').onclick = function(){
  var url = (window.AHBAP_WEB ? window.AHBAP_WEB + location.pathname.replace(/index\.html$/, '') : location.origin + location.pathname) + '?oda=' + room.code, text = 'ŞEHİRLERİN KRALI masasına gel! Oda: ' + room.code;
  if (navigator.share) navigator.share({ title: 'ŞEHİRLERİN KRALI', text: text, url: url }).catch(function(){});
  else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function(){ toast('Link kopyalandı', true); });
  else prompt('Linki kopyala:', url);
};
$('watchBtn').onclick = function(){ watching = true; render(); };
$('resumeBtn').onclick = function(){ var c = store('emlak_last'); if (c) goRoom(c); };
$('sideBtn').onclick = function(){ $('side').classList.add('open'); if (chat.tab === 'chat') setUnread(0); };
$('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('voiceBtn').onclick = function(){ window.Voice.open(); };
window.Voice.onChange(function(){ var n = window.Voice.count(), b = $('voiceBadge'); b.textContent = n; b.classList.toggle('hidden', !n); $('voiceBtn').style.background = window.Voice.isJoined() ? '#1f6b47' : ''; });
// dikey telefonda yan çevirme ipucu (+ destekleniyorsa tam ekran yatay)
(function(){
  var r = el('div', { class: 'rotate' }, [ '📱↻ Telefonu yan çevirirsen tahta büyür' ]);
  var fsOk = document.documentElement.requestFullscreen && screen.orientation && screen.orientation.lock;
  if (fsOk) r.appendChild(el('button', { class: 'small', text: 'Tam ekran yatay', onclick: function(){
    document.documentElement.requestFullscreen().then(function(){ return screen.orientation.lock('landscape'); }).catch(function(){ toast('Telefonu elle yan çevir'); });
  } }));
  $('pstrip').parentNode.insertBefore(r, $('pstrip'));
})();
window.addEventListener('orientationchange', function(){ setTimeout(layoutBoard, 250); });

$('nameIn').value = myName;
renderHome();
var q = new URLSearchParams(location.search).get('oda');
if (q) goRoom(q); else show('home');
// Boşluğa dokununca pencereyi kapat
['assets', 'trade', 'deed'].forEach(function(id){
  var m = $(id); if (!m) return;
  m.addEventListener('click', function(e){ if (e.target === m){ m.classList.add('hidden'); if (id === 'deed') ui.deed = null; } });
});
})();
