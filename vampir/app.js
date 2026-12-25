(function(){
'use strict';
var SUPA_URL = 'https://szxvlrcqgaiufsrutuko.supabase.co';
var SUPA_KEY = 'sb_publishable_V1wsbCaTjIr2XtCxSYAmPQ_Qz6oILUq';
var sb = supabase.createClient(SUPA_URL, SUPA_KEY);
var E = window.VampirEngine, BOT = window.VampirBot, R = E.ROLES;

function $(id){ return document.getElementById(id); }
function el(tag, attrs, kids){
  var e = document.createElement(tag);
  if (attrs) for (var k in attrs){ var v = attrs[k]; if (v == null) continue; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k === 'class') e.className = v; else if (k.slice(0, 2) === 'on') e[k] = v; else e.setAttribute(k, v); }
  (kids || []).forEach(function(c){ if (c == null || c === '') return; e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
  return e;
}
function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e){ return null; } }
var pid = store('fetih_pid'); if (!pid){ pid = 'p' + Math.random().toString(36).slice(2, 12); store('fetih_pid', pid); }
var myName = store('fetih_name') || '';
var room = null, channel = null, pollTimer = null;
var ui = { hideRole: store('vampir_hide') === '1', seenAnn: {}, lastLogN: 0, vcRead: 0 };
var GAME_DIR = { fetih: 'fetih', emlak: 'emlak', vampir: 'vampir', renk: 'renk', ciz: 'ciz' };

function toast(msg, info){ var t = $('toast'); t.textContent = msg; t.className = 'toast' + (info ? ' info' : ''); clearTimeout(toast._t); toast._t = setTimeout(function(){ t.classList.add('hidden'); }, 2800); }
function show(id){
  ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); });
  document.body.classList.toggle('locked', id === 'game');
}

// ---------- Senkron ----------
function genCode(){ var a = 'ABCDEFGHJKLMNPRSTUVYZ23456789', s = ''; for (var i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
async function fetchRoom(code){ var r = await sb.from('fetih_rooms').select('code,state,version').eq('code', code).maybeSingle(); if (r.error) throw r.error; return r.data; }
var server = null, queue = [], inflight = false, lastRemoteAt = 0, online = true, lastChangeAt = Date.now();
function wrongGame(data){ var g = (data.state && data.state.game) || 'fetih'; if (g !== 'vampir'){ location.href = '../' + (GAME_DIR[g] || 'fetih') + '/?oda=' + data.code; return true; } return false; }
function setRoom(data){
  if (!data) return;
  if (wrongGame(data)) return;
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
  try { next = E.apply(room.state, who, action); }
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
  render(prev); flush();
  return Promise.resolve(true);
}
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
      queue = kept;
      var pv = room.state; room = { code: room.code, version: fresh.version, state: st }; render(pv);
    }
  } catch(e){
    setOnline(false); toast('Bağlantı zayıf, tekrar deneniyor…');
    await new Promise(function(res){ setTimeout(res, 1500); });
  } finally { inflight = false; }
  if (queue.length) flush();
}
async function createRoom(){
  var name = $('nameIn').value.trim(); if (!name){ toast('Önce adını yaz'); return; }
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
  if (!data){ toast('Oda bulunamadı: ' + code); if (store('vampir_last') === code) store('vampir_last', ''); history.replaceState(null, '', location.pathname); renderHome(); show('home'); return; }
  if (wrongGame(data)) return;
  store('vampir_last', code);
  room = null; server = null; queue = []; ui.seenAnn = {}; ui.firstRender = true;
  setRoom(data); subscribe(code); loadChat(code);
}

// ---------- Yardımcılar ----------
function myIdx(st){ st = st || (room && room.state); if (!st) return -1; for (var i = 0; i < st.players.length; i++) if (st.players[i].id === pid) return i; return -1; }
function hex(st, i){ return E.colorOf(st.players[i].color).hex; }
function myRole(st){ var mi = myIdx(st); return mi >= 0 && st.r ? E.roleOf(st, mi) : null; }
function knowsAll(st){ var mi = myIdx(st); return st.phase === 'over' || (mi >= 0 && !st.players[mi].alive && st.phase !== 'lobby'); }
function aliveN(st){ return E.alive(st).length; }

// ---------- Ekranlar ----------
function render(prev){
  var st = room.state, mi = myIdx(st);
  document.body.classList.toggle('day', st.phase === 'day' || st.phase === 'hunter');
  document.body.classList.toggle('vote', st.phase === 'vote');
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('overModal').classList.add('hidden'); return; }
  show('game');
  renderTop(st); renderHouses(st, mi); renderBottom(st, mi); renderLog(st); renderVamp(st, mi); renderChatState(st, mi);
  announce(st, prev, mi);
  if (st.phase === 'over') renderOver(st, mi); else $('overModal').classList.add('hidden');
  if (!prev || prev.phase !== st.phase) lastChangeAt = Date.now();
  if (prev && prev.phase !== st.phase){ sfx(st.phase === 'night' ? 'night' : st.phase === 'day' ? 'day' : st.phase === 'vote' ? 'vote' : 'pop'); try { navigator.vibrate && navigator.vibrate(40); } catch(e){} }
  ui.firstRender = false;
}
function renderHome(){
  $('nameIn').value = myName;
  var last = store('vampir_last');
  $('resumeBox').classList.toggle('hidden', !last);
  if (last) $('resumeBtn').textContent = '↩ Son köye dön (' + last + ')';
}
function segOn(box, attr, val, enabled){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !enabled; }); }
function renderLobby(st, mi){
  var host = st.hostId === pid;
  $('lobbyCode').textContent = room.code;
  $('joinBox').classList.toggle('hidden', mi !== -1);
  if (mi === -1 && !$('joinName').value) $('joinName').value = myName;
  $('countLbl').textContent = 'Köylüler (' + st.players.length + '/12)';
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){
    ul.appendChild(el('li', null, [ el('span', { class: 'av', style: 'border-color:' + hex(st, i), text: p.av }), el('span', { class: 'nm', text: (p.bot ? '🤖 ' : '') + p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }),
      host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', title: 'Çıkar', onclick: function(){ act({ type: 'removePlayer', i: i }); } }) : null ]));
  });
  $('addBotBtn').classList.toggle('hidden', !host || st.players.length >= 12);
  Array.prototype.forEach.call($('roleSeg').querySelectorAll('button'), function(b){ var r = b.getAttribute('data-r'); b.classList.toggle('on', !!st.settings[r]); b.disabled = !host; });
  segOn('discSeg', 'data-d', st.settings.discuss, host);
  segOn('revSeg', 'data-v', st.settings.reveal ? 1 : 0, host);
  var n = Math.max(5, st.players.length), roles = E.roleSet(n, st.settings), c = {};
  roles.forEach(function(r){ c[r] = (c[r] || 0) + 1; });
  var pv = $('rolePreview'); pv.innerHTML = '';
  ['vampir', 'doktor', 'gozcu', 'avci', 'koylu'].forEach(function(r){ if (c[r]) pv.appendChild(el('span', { text: R[r].icon + ' ' + (c[r] > 1 ? c[r] + ' ' : '') + R[r].name })); });
  if (st.players.length < 5) pv.appendChild(el('span', { class: 'muted', text: '(' + n + ' kişi için)' }));
  $('startBtn').classList.toggle('hidden', !host);
  $('startBtn').disabled = st.players.length < 5;
  $('startBtn').textContent = st.players.length < 5 ? 'En az 5 kişi gerekli (' + st.players.length + '/5)' : 'Oyunu Başlat 🌙';
  $('waitNote').textContent = host ? 'Arkadaşlarını linkle çağır ya da bot ekle. 6-10 kişi en eğlencelisi.' : mi === -1 ? '' : 'Kurucunun oyunu başlatması bekleniyor…';
}
var PH = { night: ['🌙', 'Gece'], day: ['☀️', 'Gündüz · Tartışma'], vote: ['⚖️', 'Oylama'], hunter: ['🏹', 'Avcının son oku'], over: ['🏁', 'Oyun bitti'] };
function renderTop(st){
  var ph = PH[st.phase] || ['', ''];
  $('phIcon').textContent = ph[0];
  $('phText').textContent = (st.phase === 'over' ? '' : st.day + '. ' + (st.phase === 'night' ? 'gece' : 'gün') + ' · ') + ph[1] + (st.phase !== 'over' ? ' · ' + aliveN(st) + ' kişi hayatta' : '');
  tickTimer();
}
function tickTimer(){
  var t = $('timer'); if (!room || !room.state.deadline || room.state.phase === 'over' || room.state.phase === 'lobby'){ t.classList.add('hidden'); return; }
  var left = Math.max(0, Math.ceil((room.state.deadline - Date.now()) / 1000));
  t.classList.remove('hidden');
  t.textContent = '⏱ ' + Math.floor(left / 60) + ':' + ('0' + left % 60).slice(-2);
  t.classList.toggle('low', left <= 10);
}
setInterval(tickTimer, 250);

// Şu anda benim yapmam gereken seçim
function myPick(st, mi){
  if (mi < 0 || !st.players[mi].alive && st.phase !== 'hunter') return null;
  var role = myRole(st), al = E.alive(st);
  if (st.phase === 'night' && st.night){
    if (role === 'vampir') return { type: 'vkill', sel: st.night.v[mi], ok: function(i){ return al.indexOf(i) !== -1 && !E.isVamp(st, i); }, hint: '🧛 Bu gece <b>kimi ısıracağınızı</b> seç. Diğer vampirlerle aynı kişiyi seçin.' };
    if (role === 'doktor' && st.night.doc == null) return { type: 'protect', ok: function(i){ return al.indexOf(i) !== -1 && i !== st.lastDoc; }, hint: '🩺 Bu gece <b>kimi koruyacağını</b> seç' + (st.lastDoc != null ? ' (dün koruduğunu seçemezsin)' : '') + '.' };
    if (role === 'gozcu' && st.night.see == null) return { type: 'see', ok: function(i){ return al.indexOf(i) !== -1 && i !== mi; }, hint: '🔮 Bu gece <b>kimin gerçek yüzüne bakacağını</b> seç.' };
    return null;
  }
  if (st.phase === 'vote') return { type: 'vote', sel: st.votes ? st.votes[mi] : null, ok: function(i){ return al.indexOf(i) !== -1 && i !== mi; }, hint: '⚖️ <b>Kimi asalım?</b> Birini seç ya da pas geç. Oyunu değiştirebilirsin.' };
  if (st.phase === 'hunter' && st.hunter && st.hunter.i === mi) return { type: 'shoot', ok: function(i){ return al.indexOf(i) !== -1; }, hint: '🏹 Öldün ama son okun hazır! <b>Kimi yanında götüreceksin?</b>' };
  return null;
}
function hintText(st, mi, pick){
  if (pick) return pick.hint;
  var role = myRole(st), me = mi >= 0 ? st.players[mi] : null;
  if (st.phase === 'over') return st.winner === 'k' ? '🎉 Köylüler kazandı!' : '🧛 Vampirler kazandı!';
  if (mi < 0) return '👀 İzleyicisin. Rolleri göremezsin.';
  if (!me.alive) return '👻 Öldün. Artık herkesin rolünü görüyorsun ama konuşamazsın.';
  if (st.phase === 'night'){
    if (role === 'doktor') return '🩺 Korumanı seçtin. Sabahı bekle…';
    if (role === 'gozcu') return '🔮 Baktığın kişinin sırrı aşağıda yazıyor. Sabahı bekle…';
    return '😴 Köy uyuyor. Gözlerini kapat, sabahı bekle… Vampirler avda.';
  }
  if (st.phase === 'day') return '☀️ <b>Tartışma zamanı.</b> Kim şüpheli? Konuşun, sonra oylamaya geçin.';
  if (st.phase === 'hunter') return '🏹 ' + st.players[st.hunter.i].name + ' son okunu atıyor…';
  if (st.phase === 'vote') return '⚖️ Oyunu verdin. Diğerleri bekleniyor…';
  return '';
}
function renderHouses(st, mi){
  var box = $('houses'); box.innerHTML = '';
  var pick = myPick(st, mi), all = knowsAll(st), role = myRole(st), meVamp = role === 'vampir';
  var votes = st.phase === 'vote' && st.votes ? st.votes : (st.phase === 'night' && meVamp && st.night ? st.night.v : null);
  var counts = {}, voters = {};
  if (votes) Object.keys(votes).forEach(function(k){ var t = votes[k]; if (t == null || t < 0) return; counts[t] = (counts[t] || 0) + 1; (voters[t] = voters[t] || []).push(+k); });
  var seen = {}; if (role === 'gozcu') E.seenOf(st, mi).forEach(function(x){ seen[x[0]] = x[1]; });
  $('hint').innerHTML = hintText(st, mi, pick);
  st.players.forEach(function(p, i){
    var r = all ? (st.reveal ? st.reveal[i] : E.roleOf(st, i)) : (p.shown || null);
    var canPick = pick && pick.ok(i);
    var cls = 'house' + (i === mi ? ' me' : '') + (!p.alive ? ' dead' : '') + (canPick ? ' pick' : '') + (pick && pick.sel === i ? ' sel' : '');
    var h = el('div', { class: cls }, [
      el('div', { class: 'face', style: 'border-color:' + hex(st, i), text: !p.alive ? '💀' : p.av }),
      el('div', { class: 'n', text: (p.bot ? '🤖 ' : '') + p.name + (i === mi ? ' (sen)' : '') }),
      el('div', { class: 's', text: r ? R[r].icon + ' ' + R[r].name : !p.alive ? 'öldü' : '' })
    ]);
    if (!p.alive) h.appendChild(el('span', { class: 'tomb', text: '🪦' }));
    else if (meVamp && E.isVamp(st, i) && i !== mi && !all) h.appendChild(el('span', { class: 'mate', title: 'Vampir dostun', text: '🧛' }));
    else if (st.phase === 'day' && st.ready && st.ready[i]) h.appendChild(el('span', { class: 'rd', title: 'Oylamaya hazır', text: '✋' }));
    if (seen[i] != null && p.alive) h.appendChild(el('span', { class: 'seen', title: 'Gözcü bilgisi', text: seen[i] ? '🩸' : '✅' }));
    if (counts[i]){
      h.appendChild(el('span', { class: 'votes', text: counts[i] }));
      var w = el('div', { class: 'who' }); voters[i].forEach(function(v){ w.appendChild(el('i', { style: 'background:' + hex(st, v), title: st.players[v].name })); }); h.appendChild(w);
    }
    if (canPick) h.onclick = function(){ act({ type: pick.type, t: i }).then(function(ok){ if (ok) sfx('pop'); }); };
    box.appendChild(h);
  });
}
function renderBottom(st, mi){
  var B = $('bottom'); B.innerHTML = '';
  var bar = el('div', { class: 'bar' });
  var role = myRole(st);
  if (mi >= 0 && role){
    var rc = el('div', { class: 'mycard' + (role === 'vampir' ? ' v' : '') + (ui.hideRole ? ' hide' : ''), title: 'Rol kartın', onclick: openRole }, [
      el('span', { class: 'ri', text: R[role].icon }), el('div', null, [ el('small', { text: 'Rolün' }), el('b', { text: R[role].name }) ]) ]);
    bar.appendChild(rc);
    bar.appendChild(el('button', { class: 'small ghost', title: 'Rolü gizle/göster', text: ui.hideRole ? '👁' : '🙈', onclick: function(){ ui.hideRole = !ui.hideRole; store('vampir_hide', ui.hideRole ? '1' : '0'); renderBottom(room.state, myIdx()); } }));
  } else if (mi < 0) bar.appendChild(el('span', { class: 'muted', text: '👀 İzleyici' }));
  bar.appendChild(el('span', { class: 'grow' }));
  var me = mi >= 0 ? st.players[mi] : null;
  if (st.phase === 'day'){
    if (me && me.alive && !me.bot){
      var hum = E.alive(st).filter(function(k){ return !st.players[k].bot; }), rn = hum.filter(function(k){ return st.ready && st.ready[k]; }).length;
      bar.appendChild(el('button', { class: st.ready && st.ready[mi] ? 'on' : '', text: (st.ready && st.ready[mi] ? '✋ Hazırım' : '✋ Oylamaya hazırım') + ' (' + rn + '/' + hum.length + ')', onclick: function(){ act({ type: 'ready' }); } }));
    }
    if (st.hostId === pid) bar.appendChild(el('button', { class: 'primary', text: '⏩ Oylamayı başlat', onclick: function(){ act({ type: 'toVote' }); } }));
  }
  if (st.phase === 'vote' && me && me.alive){
    bar.appendChild(el('button', { class: st.votes && st.votes[mi] === -1 ? 'on' : '', text: '🤐 Pas geç', onclick: function(){ act({ type: 'vote', t: -1 }); } }));
  }
  if (st.phase === 'night' && role === 'vampir' && me && me.alive){
    bar.appendChild(el('button', { class: 'small', text: '🧛 Vampir sohbeti', onclick: function(){ setTab('vamp'); openSide(); } }));
  }
  if (st.phase === 'over'){
    bar.appendChild(el('button', { class: 'primary', text: '🏁 Sonuçlar', onclick: function(){ renderOver(st, mi, true); } }));
  }
  B.appendChild(bar);
}
function openRole(){
  var st = room.state, mi = myIdx(st), role = myRole(st); if (!role) return;
  var box = $('roleInner'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: 'Rol kartın' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('roleModal').classList.add('hidden'); } }) ]));
  var c = el('div', { class: 'rolecard' }, [ el('div', { class: 'ri', text: R[role].icon }), el('h2', { text: R[role].name }),
    el('span', { class: 'team ' + R[role].team, text: R[role].team === 'v' ? 'VAMPİR TAKIMI' : 'KÖY TAKIMI' }), el('p', { text: R[role].desc }) ]);
  if (role === 'vampir'){
    var mates = st.players.map(function(p, i){ return i; }).filter(function(i){ return i !== mi && E.isVamp(st, i); });
    c.appendChild(el('p', { class: 'muted', text: mates.length ? 'Vampir dostların: ' + mates.map(function(i){ return st.players[i].name; }).join(', ') : 'Bu köydeki tek vampir sensin.' }));
  }
  if (role === 'gozcu'){
    var s = E.seenOf(st, mi);
    c.appendChild(el('p', { class: 'muted', text: s.length ? s.map(function(x){ return x[2] + '. gece: ' + st.players[x[0]].name + (x[1] ? ' 🩸 VAMPİR!' : ' ✅ vampir değil'); }).join(' · ') : 'Henüz kimseye bakmadın.' }));
  }
  box.appendChild(c);
  $('roleModal').classList.remove('hidden');
}
function renderLog(st){
  var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k;
  var box = $('log'); box.innerHTML = '';
  st.log.slice(-80).reverse().forEach(function(l){ box.appendChild(el('div', { class: l.k || '', text: l.m })); });
}

// ---------- Duyurular ----------
function announce(st, prev, mi){
  if (!prev || ui.firstRender){ ui.lastLogN = st.log.length; ui.lastLogT = st.log.length ? st.log[st.log.length - 1].t : 0; if (!prev && st.phase !== 'over' && st.day === 1 && st.phase === 'night' && mi >= 0 && !ui.seenAnn['role' + room.code]){ ui.seenAnn['role' + room.code] = 1; showRoleAnn(st, mi); } return; }
  if (prev.phase === 'lobby' && st.phase === 'night'){ showRoleAnn(st, mi); ui.lastLogT = st.log.length ? st.log[st.log.length - 1].t : 0; return; }
  var fresh = st.log.filter(function(l){ return l.t > (ui.lastLogT || 0); });
  if (st.log.length) ui.lastLogT = st.log[st.log.length - 1].t;
  if (prev.phase === st.phase && st.phase !== 'hunter') return;
  var lines = fresh.filter(function(l){ return ['death', 'safe', 'vote', 'hunter', 'win'].indexOf(l.k) !== -1; }).map(function(l){ return l.m; });
  if (st.phase === 'day') showAnn('☀️', 'Sabah oldu', lines.length ? lines : ['Köy uyandı.']);
  else if (st.phase === 'night' && prev.phase !== 'lobby') showAnn('🌙', st.day + '. gece çöktü', lines.concat(['Herkes evine çekiliyor…']));
  else if (st.phase === 'vote') showAnn('⚖️', 'Oylama başladı', ['Şüphelendiğin kişinin evine dokun.'], 2600);
  else if (st.phase === 'hunter') showAnn('🏹', 'Avcının son oku', lines);
  else if (st.phase === 'over') showAnn(st.winner === 'k' ? '🎉' : '🧛', st.winner === 'k' ? 'Köylüler kazandı!' : 'Vampirler kazandı!', lines.filter(function(m){ return m.indexOf('KAZANDI') === -1; }), 4000, st.winner === 'v');
}
function showAnn(icon, title, lines, ms, v){
  var box = $('announceBox'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'big', text: icon })); box.appendChild(el('h2', { text: title }));
  (lines || []).forEach(function(m){ box.appendChild(el('p', { text: m })); });
  box.appendChild(el('p', { class: 'muted', style: 'font-size:12px;margin-top:12px', text: 'Kapatmak için dokun' }));
  var a = $('announce'); a.classList.toggle('v', !!v); a.classList.remove('hidden');
  clearTimeout(showAnn._t); showAnn._t = setTimeout(function(){ a.classList.add('hidden'); }, ms || 5200);
}
$('announce').onclick = function(){ $('announce').classList.add('hidden'); };
function showRoleAnn(st, mi){
  if (mi < 0) return;
  var role = myRole(st); if (!role) return;
  var mates = role === 'vampir' ? st.players.map(function(p, i){ return i; }).filter(function(i){ return i !== mi && E.isVamp(st, i); }).map(function(i){ return st.players[i].name; }) : [];
  showAnn(R[role].icon, 'Sen bir ' + R[role].name + 'sın!', [R[role].desc].concat(mates.length ? ['Vampir dostların: ' + mates.join(', ')] : []), 9000, role === 'vampir');
  sfx(role === 'vampir' ? 'death' : 'day');
}
function renderOver(st, mi, force){
  if (!force && ui.overShown === room.code + st.log.length) return;
  ui.overShown = room.code + st.log.length;
  try { if (window.Acct && mi >= 0 && st.reveal) Acct.gameOver('vampir', room.code + ':' + (st.log && st.log.length ? st.log[st.log.length - 1].t : 0), R[st.reveal[mi]].team === st.winner); } catch(e){}
  setTimeout(function(){
    var box = $('overInner'); box.innerHTML = '';
    box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '🏁 Oyun bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('overModal').classList.add('hidden'); } }) ]));
    var meTeam = mi >= 0 && st.reveal ? R[st.reveal[mi]].team : null, won = meTeam && meTeam === st.winner;
    box.appendChild(el('div', { class: 'winbanner', style: 'color:' + (st.winner === 'v' ? 'var(--blood2)' : 'var(--ok)'), text: st.winner === 'v' ? '🧛 Vampirler kazandı' : '🎉 Köylüler kazandı' }));
    if (meTeam) box.appendChild(el('p', { style: 'text-align:center;margin:0', text: won ? 'Tebrikler, takımın kazandı! 🏆' : 'Bu sefer kaybettin. Rövanş?' }));
    var g = el('div', { class: 'reveal' });
    st.players.forEach(function(p, i){ var r = st.reveal ? st.reveal[i] : 'koylu'; g.appendChild(el('div', { class: (r === 'vampir' ? 'v' : '') + (p.alive ? '' : ' dead') }, [ el('span', { text: R[r].icon }), el('span', { text: p.name + ' · ' + R[r].name + (p.alive ? '' : ' 💀') }) ])); });
    box.appendChild(g);
    var row = el('div', { class: 'row', style: 'margin-top:14px;justify-content:center' });
    if (st.hostId === pid) row.appendChild(el('button', { class: 'primary', text: '🔁 Rövanş', onclick: function(){ $('overModal').classList.add('hidden'); act({ type: 'again' }); } }));
    if (st.hostId === pid && window.AhbapSwitch) row.appendChild(el('button', { text: '🎲 Başka oyun', onclick: function(){ AhbapSwitch.open({ code: room.code, version: room.version, state: room.state, pid: pid, current: 'vampir' }); } }));
    if (st.hostId !== pid) row.appendChild(el('span', { class: 'muted', text: 'Kurucu yeni oyunu başlatabilir.' }));
    row.appendChild(el('a', { class: 'back', href: '../', text: '← Ahbap Masası' }));
    box.appendChild(row);
    $('overModal').classList.remove('hidden');
  }, force ? 0 : 3500);
}

// ---------- Otomatik akış: süreler ve botlar ----------
var nextBotAt = 0, botTalked = {}, droveAt = 0;
function autoTick(){
  if (!room || queue.length || inflight) return;
  var st = room.state; if (st.phase === 'lobby' || st.phase === 'over') return;
  var host = st.hostId === pid, idle = Date.now() - lastChangeAt > 10000 + (myIdx(st) >= 0 ? myIdx(st) * 1500 : 30000);
  if (!host && !idle && Date.now() - droveAt > 15000) return;
  if (!host) droveAt = Date.now();
  if (st.deadline && Date.now() > st.deadline + (host ? 300 : 4000)){ act({ type: 'timeout' }); return; }
  if (Date.now() < nextBotAt) return;
  for (var i = 0; i < st.players.length; i++){
    var p = st.players[i]; if (!p.bot) continue;
    if (st.phase === 'hunter' && st.hunter && st.hunter.i === i){ var t = E.alive(st)[0]; act({ type: 'shoot', t: t }, p.id); nextBotAt = Date.now() + 1500; return; }
    var a = BOT.decide(st, i);
    if (a){ act(a, p.id); nextBotAt = Date.now() + 900 + Math.random() * (st.phase === 'vote' ? 2600 : 1800); return; }
  }
  if (st.phase === 'day' && host){
    var bots = E.alive(st).filter(function(k){ return st.players[k].bot; });
    var k = bots[Math.floor(Math.random() * bots.length)];
    var key = st.day + ':' + k;
    if (k != null && (botTalked[key] || 0) < 2 && Math.random() < .18){
      var line = BOT.talk(st, k); if (line){ botTalked[key] = (botTalked[key] || 0) + 1; sendChat(line, k); nextBotAt = Date.now() + 2500 + Math.random() * 4000; }
    }
  }
}
setInterval(autoTick, 700);

// ---------- Sohbet ----------
var chat = { msgs: [], ids: {}, unread: 0, tab: 'chat', lastSent: 0 };
var QUICK = ['Ben köylüyüm 🙏', 'Şüpheli buluyorum 🤔', 'Kanıtın ne? 👀', 'Oylamaya geçelim ⚖️', 'İyi geceler 🌙'];
QUICK.forEach(function(q){ $('quick').appendChild(el('button', { text: q, type: 'button', onclick: function(){ sendChat(q); } })); });
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function openSide(){ if (!sideDocked()) $('side').classList.add('open'); }
function chatVisible(){ if (chat.tab !== 'chat' || $('game').classList.contains('hidden')) return false; return sideDocked() || $('side').classList.contains('open'); }
function setUnread(n){ chat.unread = n; [$('chatBadge'), $('chatBadge2')].forEach(function(b){ b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n); }); }
function fmtTime(t){ var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function addMsg(m, quiet){
  if (!m || chat.ids[m.id]) return;
  chat.ids[m.id] = 1; chat.msgs.push(m); chat.msgs.sort(function(a, b){ return a.id - b.id; });
  if (chat.msgs.length > 150) chat.msgs.shift();
  renderChat();
  if (!quiet){ var mi = myIdx(), mine = room && mi >= 0 && room.state.players[mi].name === m.name; if (!mine && !chatVisible()){ setUnread(chat.unread + 1); showBubble(m.name, m.color, '💬', m.body); sfx('pop'); } }
}
function renderChat(){
  var box = $('chatList'), atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
  box.innerHTML = '';
  if (!chat.msgs.length) box.appendChild(el('div', { class: 'msg sys', text: 'Henüz kimse konuşmadı.' }));
  chat.msgs.forEach(function(m){ box.appendChild(el('div', { class: 'msg' }, [ el('b', { text: m.name, style: 'color:' + E.colorOf(m.color).hex }), m.body, el('span', { class: 'tm', text: fmtTime(m.created_at) }) ])); });
  if (atBottom || chat.forceBottom){ box.scrollTop = box.scrollHeight; chat.forceBottom = false; }
}
function canChat(st, mi){
  if (mi < 0) return 'İzleyiciler köy sohbetine yazamaz.';
  if (st.phase === 'lobby' || st.phase === 'over') return null;
  if (!st.players[mi].alive) return '👻 Ölüler konuşamaz. Oyunu izleyebilirsin.';
  if (st.phase === 'night') return '🌙 Gece köy susar. ' + (myRole(st) === 'vampir' ? 'Vampir sohbetini kullan.' : 'Sabahı bekle…');
  return null;
}
function renderChatState(st, mi){
  var why = canChat(st, mi);
  $('deadNote').textContent = why || ''; $('deadNote').classList.toggle('hidden', !why);
  $('chatForm').classList.toggle('hidden', !!why); $('quick').classList.toggle('hidden', !!why);
}
async function loadChat(code){
  chat = { msgs: [], ids: {}, unread: 0, tab: chat.tab, lastSent: 0, forceBottom: true };
  setUnread(0); renderChat();
  try { var r = await sb.from('fetih_chat').select('id,name,color,body,created_at').eq('code', code).order('id', { ascending: false }).limit(60);
    if (!r.error && r.data){ chat.forceBottom = true; r.data.reverse().forEach(function(m){ addMsg(m, true); }); } } catch(e){}
}
async function sendChat(text, asBot){
  text = String(text || '').trim().slice(0, 200); if (!text || !room) return;
  var st = room.state, mi = asBot != null ? asBot : myIdx();
  if (asBot == null){ var why = canChat(st, mi); if (why) return toast(why); if (Date.now() - chat.lastSent < 800) return; chat.lastSent = Date.now(); }
  var me = st.players[mi];
  var r = await sb.from('fetih_chat').insert({ code: room.code, name: me.name.slice(0, 20), color: me.color, body: text }).select('id,name,color,body,created_at').single();
  if (r.error){ if (asBot == null) toast('Mesaj gönderilemedi'); return; }
  chat.forceBottom = true; addMsg(r.data, true);
  if (channel) channel.send({ type: 'broadcast', event: 'chat', payload: r.data });
}
function renderVamp(st, mi){
  var isV = mi >= 0 && myRole(st) === 'vampir';
  $('tabVamp').classList.toggle('hidden', !isV);
  if (!isV){ if (chat.tab === 'vamp') setTab('chat'); return; }
  var vc = st.vc || [], box = $('vampList');
  var k = vc.length + ':' + (vc.length ? vc[vc.length - 1].t : 0);
  if (k !== renderVamp.k){
    renderVamp.k = k; box.innerHTML = '';
    if (!vc.length) box.appendChild(el('div', { class: 'msg sys', text: 'Burayı sadece vampirler görür. Kurbanı birlikte seçin. 🩸' }));
    vc.forEach(function(m){ var p = st.players[m.i]; box.appendChild(el('div', { class: 'msg v' }, [ el('b', { text: p.name, style: 'color:' + hex(st, m.i) }), E.decVc(st, m.m), el('span', { class: 'tm', text: fmtTime(m.t) }) ])); });
    box.scrollTop = box.scrollHeight;
    var unread = vc.filter(function(m){ return m.t > ui.vcRead && m.i !== mi; }).length;
    if (chat.tab === 'vamp' && (sideDocked() || $('side').classList.contains('open'))){ ui.vcRead = Date.now(); unread = 0; }
    $('vampBadge').textContent = unread; $('vampBadge').classList.toggle('hidden', !unread);
  }
  $('vampForm').classList.toggle('hidden', !st.players[mi].alive || st.phase === 'over');
}
function setTab(t){
  chat.tab = t;
  $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('tabVamp').classList.toggle('on', t === 'vamp');
  $('chatPane').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); $('vampPane').classList.toggle('hidden', t !== 'vamp');
  if (t === 'chat'){ setUnread(0); chat.forceBottom = true; renderChat(); }
  if (t === 'vamp'){ ui.vcRead = Date.now(); $('vampBadge').classList.add('hidden'); var b = $('vampList'); b.scrollTop = b.scrollHeight; }
}
$('tabChat').onclick = function(){ setTab('chat'); };
$('tabLog').onclick = function(){ setTab('log'); };
$('tabVamp').onclick = function(){ setTab('vamp'); };
$('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('chatForm').onsubmit = function(e){ e.preventDefault(); var v = $('chatIn').value; $('chatIn').value = ''; sendChat(v); };
$('vampForm').onsubmit = function(e){ e.preventDefault(); var v = $('vampIn').value; $('vampIn').value = ''; if (v.trim()) act({ type: 'vsay', m: v }); };
$('chatBtn').onclick = function(){ setTab(chat.tab === 'vamp' ? 'vamp' : 'chat'); openSide(); };

// ---------- Emoji, ses ----------
var EMOJIS = ['👍', '😂', '😱', '🤔', '🧛', '🩸', '🙏', '😡'], lastEmojiAt = 0;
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
$('voiceBtn').onclick = function(){ window.Voice.open(); };
window.Voice.onChange(function(){ var n = window.Voice.count(), b = $('voiceBadge'); b.textContent = n; b.classList.toggle('hidden', !n); $('voiceBtn').style.background = window.Voice.isJoined() ? '#1f6b47' : ''; });

var soundOn = store('vampir_sound') !== '0', actx = null;
function sfx(kind){
  if (!soundOn) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    var t0 = actx.currentTime;
    var seq = { night: [[392, 0, .5, 'sine'], [311, .35, .7, 'sine'], [233, .8, 1, 'sine']], day: [[523, 0, .2, 'triangle'], [659, .18, .2, 'triangle'], [784, .36, .35, 'triangle']],
      vote: [[440, 0, .12, 'square'], [440, .2, .12, 'square']], death: [[196, 0, .9, 'sawtooth'], [147, .25, 1.1, 'sine']], pop: [[620, 0, .07, 'sine']] }[kind] || [];
    seq.forEach(function(n){
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = n[3] || 'sine'; o.frequency.value = n[0];
      var vol = n[3] === 'square' || n[3] === 'sawtooth' ? .035 : .12;
      g.gain.setValueAtTime(vol, t0 + n[1]); g.gain.exponentialRampToValueAtTime(.0001, t0 + n[1] + n[2]);
      o.connect(g); g.connect(actx.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + .05);
    });
  } catch(e){}
}

// ---------- Menü ----------
$('menuBtn').onclick = function(){
  var st = room.state, mi = myIdx(st), host = st.hostId === pid;
  var box = $('menuInner'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '☰ Menü' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('menu').classList.add('hidden'); } }) ]));
  var list = el('div', { class: 'stack' });
  if (myRole(st)) list.appendChild(el('button', { style: 'width:100%', text: '🃏 Rol kartım', onclick: function(){ $('menu').classList.add('hidden'); openRole(); } }));
  list.appendChild(el('button', { style: 'width:100%', text: '📖 Kurallar', onclick: function(){ $('menu').classList.add('hidden'); openGuide(); } }));
  list.appendChild(el('button', { style: 'width:100%', text: soundOn ? '🔊 Ses açık' : '🔇 Ses kapalı', onclick: function(){ soundOn = !soundOn; store('vampir_sound', soundOn ? '1' : '0'); this.textContent = soundOn ? '🔊 Ses açık' : '🔇 Ses kapalı'; } }));
  list.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: share }));
  if (host && st.phase !== 'over'){
    var kl = el('div', null, [ el('div', { class: 'lbl', text: 'Oyundan at (ölmüş sayılır)' }) ]), rr = el('div', { class: 'row' });
    st.players.forEach(function(p, i){ if (i !== mi && p.alive && !p.bot) rr.appendChild(el('button', { class: 'small', text: '⛔ ' + p.name, onclick: function(){ if (confirm(p.name + ' oyundan atılsın mı?')){ act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); });
    if (rr.children.length){ kl.appendChild(rr); list.appendChild(kl); }
  }
  if (mi >= 0 && st.players[mi].alive && st.phase !== 'over') list.appendChild(el('button', { style: 'width:100%', text: '🚪 Oyundan ayrıl', onclick: function(){ if (confirm('Oyundan ayrılırsan köyde ölmüş sayılırsın. Emin misin?')){ act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
  list.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:12px', text: '← Ahbap Masası' }));
  box.appendChild(list);
  $('menu').classList.remove('hidden');
};
['menu', 'roleModal', 'overModal', 'guide'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });

function openGuide(){
  var box = $('guideInner'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Vampir Köylü nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  box.appendChild(el('div', { html:
    '<p>Köyde gizlice <b>vampirler</b> yaşıyor. Herkes oyunun başında gizli bir rol alır. Rolünü sadece sen görürsün.</p>' +
    '<h3>🎯 Amaç</h3><p><b>Köylüler:</b> bütün vampirleri bulup asmak.<br><b>Vampirler:</b> sayıca köylülere eşit olana kadar köylüleri yok etmek.</p>' +
    '<h3>🌙 Gece</h3><p>Köy uyur, sohbet kapanır. Vampirler kendi gizli sohbetlerinde konuşup birini öldürmek için seçer. Doktor birini korur, Gözcü birinin vampir olup olmadığına bakar.</p>' +
    '<h3>☀️ Gündüz</h3><p>Gece kimin öldüğü açıklanır. Hayatta kalanlar konuşur, şüphelileri tartışır. Herkes "Oylamaya hazırım" derse ya da süre biterse oylama başlar.</p>' +
    '<h3>⚖️ Oylama</h3><p>Herkes asmak istediği kişinin evine dokunur ya da pas geçer. En çok oyu alan asılır. Oylar eşitse kimse asılmaz.</p>' +
    '<h3>🎭 Roller</h3><ul>' +
    '<li>🧛 <b>Vampir:</b> ' + R.vampir.desc + '</li><li>🧑‍🌾 <b>Köylü:</b> ' + R.koylu.desc + '</li><li>🩺 <b>Doktor:</b> ' + R.doktor.desc + '</li><li>🔮 <b>Gözcü:</b> ' + R.gozcu.desc + '</li><li>🏹 <b>Avcı:</b> ' + R.avci.desc + '</li></ul>' +
    '<h3>👥 Kaç vampir?</h3><p>5-6 kişide 1, 7-9 kişide 2, 10-12 kişide 3 vampir olur. Avcı 7 kişiden itibaren gelir.</p>' +
    '<h3>💡 İpuçları</h3><ul><li>Telefonunu başkası görüyorsa alttaki 🙈 ile rolünü gizle.</li><li>Ölünce herkesin rolünü görürsün ama konuşamazsın, bilgi verme!</li><li>Sesli oda (🎙) ile oynamak çok daha eğlenceli.</li><li>Kişi eksikse kurucu bot ekleyebilir; botlar da konuşur ve oy verir.</li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });

// ---------- Lobi düğmeleri ----------
function share(){
  var url = (window.AHBAP_WEB ? window.AHBAP_WEB + location.pathname.replace(/index\.html$/, '') : location.origin + location.pathname) + '?oda=' + room.code;
  var txt = '🧛 VAMPİR KÖYLÜ oynuyoruz! Köye gel: ' + url;
  if (navigator.share) navigator.share({ title: 'Vampir Köylü', text: txt, url: url }).catch(function(){});
  else { try { navigator.clipboard.writeText(url); toast('Link kopyalandı', true); } catch(e){ prompt('Linki kopyala:', url); } }
}
$('shareBtn').onclick = share;
$('copyBtn').onclick = function(){ var url = (window.AHBAP_WEB ? window.AHBAP_WEB + location.pathname.replace(/index\.html$/, '') : location.origin + location.pathname) + '?oda=' + room.code; try { navigator.clipboard.writeText(url); toast('Link kopyalandı', true); } catch(e){ prompt('Linki kopyala:', url); } };
$('addBotBtn').onclick = function(){ act({ type: 'addBot' }); };
$('startBtn').onclick = function(){ act({ type: 'start' }); };
$('roleSeg').onclick = function(e){ var r = e.target.getAttribute('data-r'); if (r){ var o = {}; o.type = 'settings'; o[r] = !room.state.settings[r]; act(o); } };
$('discSeg').onclick = function(e){ var d = e.target.getAttribute('data-d'); if (d) act({ type: 'settings', discuss: +d }); };
$('revSeg').onclick = function(e){ var v = e.target.getAttribute('data-v'); if (v != null) act({ type: 'settings', reveal: v === '1' }); };
$('leaveBtn').onclick = function(){ if (myIdx() >= 0) act({ type: 'leaveLobby' }); history.replaceState(null, '', location.pathname); store('vampir_last', ''); room = null; if (channel) sb.removeChannel(channel); channel = null; renderHome(); show('home'); };
$('joinRoomBtn').onclick = function(){ var n = $('joinName').value.trim(); if (!n) return toast('Adını yaz'); myName = n; store('fetih_name', n); act({ type: 'join', name: n }); };
$('createBtn').onclick = createRoom;
$('joinBtn').onclick = function(){ var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); goRoom(c); };
$('resumeBtn').onclick = function(){ goRoom(store('vampir_last')); };
$('nameIn').onkeydown = function(e){ if (e.key === 'Enter') createRoom(); };
document.addEventListener('gesturestart', function(e){ e.preventDefault(); });

renderHome();
var q = new URLSearchParams(location.search).get('oda');
if (q) goRoom(q); else show('home');
})();
