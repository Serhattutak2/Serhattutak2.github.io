/* Ahbap Masası ortak oda altyapısı: oda kurma/katılma, senkron, sohbet, emoji, sesli oda.
   Kullanım: var K = RoomKit({ game: 'renk', E: Engine, render: function(prev){...}, colorHex: function(key){...} }) */
(function(){
'use strict';
var SUPA_URL = 'https://szxvlrcqgaiufsrutuko.supabase.co';
var SUPA_KEY = 'sb_publishable_V1wsbCaTjIr2XtCxSYAmPQ_Qz6oILUq';

function $(id){ return document.getElementById(id); }
function el(tag, attrs, kids){
  var e = document.createElement(tag);
  if (attrs) for (var k in attrs){ var v = attrs[k]; if (v == null) continue; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k === 'class') e.className = v; else if (k.slice(0, 2) === 'on') e[k] = v; else e.setAttribute(k, v); }
  (kids || []).forEach(function(c){ if (c == null || c === '') return; e.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c); });
  return e;
}
function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e){ return null; } }
function toast(msg, info){ var t = $('toast'); if (!t) return; t.textContent = msg; t.className = 'toast' + (info ? ' info' : ''); clearTimeout(toast._t); toast._t = setTimeout(function(){ t.classList.add('hidden'); }, 2800); }

window.RoomKit = function(opts){
  var sb = supabase.createClient(SUPA_URL, SUPA_KEY);
  var E = opts.E, GAME = opts.game, LAST = GAME + '_last';
  var pid = store('fetih_pid'); if (!pid){ pid = 'p' + Math.random().toString(36).slice(2, 12); store('fetih_pid', pid); }
  var K = { sb: sb, pid: pid, room: null, channel: null, myName: store('fetih_name') || '', lastChangeAt: Date.now(), $: $, el: el, store: store, toast: toast, listeners: {} };
  var server = null, queue = [], inflight = false, lastRemoteAt = 0, online = true, pollTimer = null;
  function colorHex(k){ return opts.colorHex ? opts.colorHex(k) : '#ccc'; }

  function genCode(){ var a = 'ABCDEFGHJKLMNPRSTUVYZ23456789', s = ''; for (var i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  async function fetchRoom(code){ var r = await sb.from('fetih_rooms').select('code,state,version').eq('code', code).maybeSingle(); if (r.error) throw r.error; return r.data; }
  function wrongGame(data){ var g = (data.state && data.state.game) || 'fetih'; if (g !== GAME){ location.href = '../' + g + '/?oda=' + data.code; return true; } return false; }
  function setRoom(data){
    if (!data || wrongGame(data)) return;
    if (server && K.room && K.room.code === data.code && data.version <= server.version) return;
    lastRemoteAt = Date.now();
    server = { version: data.version, state: data.state };
    if (queue.length && K.room && K.room.code === data.code) return;
    var prev = K.room && K.room.code === data.code ? K.room.state : null;
    K.room = { code: data.code, version: data.version, state: data.state };
    doRender(prev);
  }
  var rPending = false, rPrev = null;
  function doRender(prev){
    var st = K.room.state;
    if (!prev || JSON.stringify([prev.phase, prev.turn]) !== JSON.stringify([st.phase, st.turn])) K.lastChangeAt = Date.now();
    // Art arda gelen güncellemeler tek çizimde birleşir (telefonda takılmayı önler)
    if (rPending) return;
    rPending = true; rPrev = prev;
    var go = function(){ if (!rPending) return; rPending = false; if (K.room) opts.render(rPrev); };
    if (document.hidden) setTimeout(go, 0); else { requestAnimationFrame(go); setTimeout(go, 120); }
  }
  function setOnline(v){ if (online === v) return; online = v; var d = $('netDot'); if (d) d.style.background = v ? 'var(--ok)' : 'var(--danger)'; }
  function subscribe(code){
    if (K.channel) sb.removeChannel(K.channel);
    var ch = sb.channel('fetih-room-' + code, { config: { broadcast: { self: false, ack: false } } })
      .on('broadcast', { event: 'state' }, function(m){ var p = m.payload; if (p && p.state) setRoom({ code: code, version: p.version, state: p.state }); })
      .on('broadcast', { event: 'chat' }, function(m){ var p = m.payload; if (p && p.id && typeof p.body === 'string') addMsg({ id: p.id, name: String(p.name).slice(0, 20), color: p.color, body: p.body.slice(0, 200), created_at: p.created_at }); })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fetih_chat', filter: 'code=eq.' + code }, function(p){ if (p.new) addMsg(p.new); })
      .on('broadcast', { event: 'voice' }, function(m){ if (window.Voice) window.Voice.onMsg(m.payload); })
      .on('broadcast', { event: 'emoji' }, function(m){ var p = m.payload; if (p && EMOJIS.indexOf(p.e) !== -1){ showBubble(String(p.n).slice(0, 16), p.c, p.e); K.sfx && K.sfx('pop'); } })
      .on('broadcast', { event: 'nudge' }, function(m){ gotNudge(m.payload); })
      .on('broadcast', { event: 'x' }, function(m){ var p = m.payload; if (p && p.k && K.listeners[p.k]) K.listeners[p.k](p.d); })
      .subscribe(function(status){
        if (ch !== K.channel) return;
        setOnline(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') refresh();
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED'){ clearTimeout(subscribe._t); subscribe._t = setTimeout(function(){ if (K.room && K.room.code === code && K.channel === ch) subscribe(code); }, 2000); }
      });
    K.channel = ch;
    if (window.Voice) window.Voice.setChannel(ch, pid, function(){ var i = K.myIdx(); return i >= 0 ? K.room.state.players[i].name : (K.myName || 'İzleyici'); });
    clearInterval(pollTimer);
    // Hafif yoklama: sadece sürüm numarası sorulur; değişmişse oda çekilir. Kopan bağlantı kendini yeniler.
    pollTimer = setInterval(function(){
      if (!K.room || inflight || queue.length || document.hidden) return;
      var now = Date.now();
      if (now - lastRemoteAt < 2000 || now - lastCheck < 2000) return;
      lastCheck = now; checkVersion();
      if (K.channel && K.channel.state && K.channel.state !== 'joined' && K.channel.state !== 'joining' && now - (subscribe._at || 0) > 6000){ subscribe._at = now; subscribe(K.room.code); }
    }, 700);
  }
  var lastCheck = 0;
  async function checkVersion(){
    try {
      var r = await sb.rpc('fetih_ver', { p_code: K.room.code });
      if (r.error){ setOnline(false); refresh(); return; }
      setOnline(true);
      if (r.data != null && K.room && r.data > (server ? server.version : 0)) refresh();
    } catch(e){ setOnline(false); }
  }
  // Oyuna özel anlık yayın (ör. çizim çizgileri)
  K.send = function(k, d){ if (K.channel) K.channel.send({ type: 'broadcast', event: 'x', payload: { k: k, d: d } }); };
  K.on = function(k, fn){ K.listeners[k] = fn; };
  document.addEventListener('visibilitychange', function(){ if (document.hidden || !K.room) return; refresh(); if (K.channel && K.channel.state && K.channel.state !== 'joined'){ subscribe._at = Date.now(); subscribe(K.room.code); } });
  window.addEventListener('online', function(){ if (K.room){ refresh(); subscribe(K.room.code); } });
  async function refresh(){ if (!K.room || inflight || queue.length) return; try { var d = await fetchRoom(K.room.code); lastRemoteAt = Date.now(); setRoom(d); } catch(e){} }
  K.refresh = refresh;
  K.busy = function(){ return inflight || queue.length > 0; };
  // Üst üste 2 kez süresini dolduran oyuncunun yerine bot geçer; geri gelince kendisi devam eder. Masa hiç donmaz.
  function afkCheck(prev, next){
    try {
      var t = prev.turn; if (t == null || !prev.players || !prev.players[t] || prev.deadline || ['play', 'bid', 'trump', 'choose', 'move'].indexOf(prev.phase) === -1) return next;
      var p = prev.players[t]; if (p.bot) return next;
      var id = p.id, np = next.players && next.players[t]; if (!np || np.id !== id) return next;
      next.afk = Object.assign({}, next.afk || {}); next.afk[id] = (next.afk[id] || 0) + 1;
      if (next.afk[id] >= 2 && !np.bot){ np.bot = true; np.afk = true; if (next.log) next.log.push({ t: Date.now(), m: '💤 ' + np.name + ' masada yok gibi, dönene kadar yerine bot oynuyor.' }); }
    } catch(e){}
    return next;
  }
  K.act = function act(action, asId){
    if (!K.room) return Promise.resolve(false);
    if (action && action.type === 'join' && !asId && !action.av && window.Acct && Acct.av && Acct.av()) action.av = Acct.av();
    var who = asId || pid, next, base = K.room.state;
    // uzaklaşıp geri dönen oyuncu: botu bırak, kendisi oynasın
    if (!asId && base.players && action && action.type !== 'timeout' && action.type !== 'qTimeout'){ for (var ri = 0; ri < base.players.length; ri++){ var rp = base.players[ri]; if (rp.id === pid && rp.afk){ base = JSON.parse(JSON.stringify(base)); base.players[ri].bot = false; delete base.players[ri].afk; if (base.afk) delete base.afk[pid]; toast('👋 Tekrar hoş geldin! Yerine oynayan bot çekildi.', true); break; } } }
    try { next = E.apply(base, who, action); next = K.tallyAfter(base, next); if (action && action.type === 'timeout') next = afkCheck(base, next); else if (action && !asId && next.afk && next.afk[who]){ next.afk = Object.assign({}, next.afk); delete next.afk[who]; } }
    catch(err){
      if (asId) return Promise.resolve(false);
      if (queue.length || inflight || act._retry){ if (err.message) toast(err.message); return Promise.resolve(false); }
      return fetchRoom(K.room.code).then(function(d){
        if (d && d.version !== K.room.version){ setRoom(d); act._retry = true; try { return act(action); } finally { act._retry = false; } }
        if (err.message) toast(err.message); return false;
      }).catch(function(){ if (err.message) toast(err.message); return false; });
    }
    queue.push({ a: action, as: who });
    if (asId && asId !== pid && K.room.state.hostId !== pid) K.droveAt = Date.now(); // kurucu yoksa botları ben sürüyorum: beklemeden devam
    var prev = K.room.state;
    K.room = { code: K.room.code, version: K.room.version, state: next };
    doRender(prev); flush();
    return Promise.resolve(true);
  };
  async function flush(){
    if (inflight || !queue.length || !server) return;
    inflight = true;
    var snapshot = K.room.state, n = queue.length, base = K.room.version;
    try {
      var r = await sb.rpc('fetih_save', { p_code: K.room.code, p_version: base, p_state: snapshot });
      if (r.error) throw r.error;
      if (r.data){
        server = { version: r.data, state: snapshot }; queue.splice(0, n); K.room.version = r.data; setOnline(true);
        if (K.channel) K.channel.send({ type: 'broadcast', event: 'state', payload: { version: r.data, state: snapshot } });
      } else {
        var fresh = await fetchRoom(K.room.code);
        server = { version: fresh.version, state: fresh.state };
        var st = fresh.state, kept = [];
        queue.forEach(function(q){ try { st = E.apply(st, q.as, q.a); kept.push(q); } catch(e){} });
        queue = kept;
        var pv = K.room.state; K.room = { code: K.room.code, version: fresh.version, state: st }; doRender(pv);
      }
    } catch(e){
      setOnline(false);
      await new Promise(function(res){ setTimeout(res, 1500); });
    } finally { inflight = false; }
    if (queue.length) flush();
  }
  K.createRoom = async function(name){
    name = String(name || '').trim(); if (!name){ toast('Önce adını yaz'); return; }
    K.myName = name; store('fetih_name', name);
    for (var i = 0; i < 5; i++){
      var code = genCode();
      var ns = E.newRoom(pid, name); try { var myAv = window.Acct && Acct.av && Acct.av(); if (myAv && ns.players && ns.players[0] && 'av' in ns.players[0]) ns.players[0].av = myAv; } catch(e){}
      var r = await sb.rpc('fetih_create', { p_code: code, p_state: ns });
      if (r.error){ toast('Oda kurulamadı: ' + r.error.message); return; }
      if (r.data){ K.goRoom(code); return; }
    }
  };
  K.goRoom = async function(code){
    code = String(code).toUpperCase().trim();
    history.replaceState(null, '', location.pathname + '?oda=' + code);
    var data;
    try { data = await fetchRoom(code); } catch(e){ toast('Bağlantı hatası'); opts.onHome && opts.onHome(); return; }
    if (!data){ toast('Oda bulunamadı: ' + code); if (store(LAST) === code) store(LAST, ''); history.replaceState(null, '', location.pathname); opts.onHome && opts.onHome(); return; }
    if (wrongGame(data)) return;
    store(LAST, code);
    K.room = null; server = null; queue = [];
    setRoom(data); subscribe(code); loadChat(code);
  };
  K.leave = function(){ history.replaceState(null, '', location.pathname); store(LAST, ''); K.room = null; if (K.channel) sb.removeChannel(K.channel); K.channel = null; clearInterval(pollTimer); };
  K.lastCode = function(){ return store(LAST); };
  K.myIdx = function(st){ st = st || (K.room && K.room.state); if (!st) return -1; for (var i = 0; i < st.players.length; i++) if (st.players[i].id === pid) return i; return -1; };
  K.shareUrl = function(){ return (window.AHBAP_WEB ? window.AHBAP_WEB + location.pathname.replace(/index\.html$/, '') : location.origin + location.pathname) + '?oda=' + K.room.code; };
  K.share = function(title, text){
    var url = K.shareUrl();
    if (navigator.share) navigator.share({ title: title, text: text + ' ' + url, url: url }).catch(function(){});
    else { try { navigator.clipboard.writeText(url); toast('Link kopyalandı', true); } catch(e){ prompt('Linki kopyala:', url); } }
  };
  K.copy = function(){ var url = K.shareUrl(); try { navigator.clipboard.writeText(url); toast('Link kopyalandı', true); } catch(e){ prompt('Linki kopyala:', url); } };

  // ---------- Sohbet ----------
  var chat = K.chat = { msgs: [], ids: {}, unread: 0, lastSent: 0 };
  function chatVisible(){ return opts.chatVisible ? opts.chatVisible() : true; }
  function setUnread(n){ chat.unread = n; ['chatBadge', 'chatBadge2'].forEach(function(id){ var b = $(id); if (!b) return; b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n); }); }
  K.setUnread = setUnread;
  function fmtTime(t){ var d = new Date(t); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function addMsg(m, quiet){
    if (!m || chat.ids[m.id]) return;
    chat.ids[m.id] = 1; chat.msgs.push(m); chat.msgs.sort(function(a, b){ return a.id - b.id; });
    if (chat.msgs.length > 150) chat.msgs.shift();
    if (opts.onChat && opts.onChat(m, quiet) === false) return;
    renderChat();
    if (!quiet){ var mi = K.myIdx(), mine = K.room && mi >= 0 && K.room.state.players[mi].name === m.name; if (!mine && !chatVisible()){ setUnread(chat.unread + 1); showBubble(m.name, m.color, '💬', m.body); K.sfx && K.sfx('pop'); } }
  }
  K.addMsg = addMsg;
  function renderChat(){
    var box = $('chatList'); if (!box) return;
    var atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
    box.innerHTML = '';
    if (!chat.msgs.length) box.appendChild(el('div', { class: 'msg sys', text: 'Henüz mesaj yok.' }));
    chat.msgs.forEach(function(m){ box.appendChild(el('div', { class: 'msg' + (m.ok ? ' okm' : '') }, [ el('b', { text: m.name, style: 'color:' + colorHex(m.color) }), m.body, el('span', { class: 'tm', text: fmtTime(m.created_at) }) ])); });
    if (atBottom || chat.forceBottom){ box.scrollTop = box.scrollHeight; chat.forceBottom = false; }
  }
  K.renderChat = function(){ chat.forceBottom = true; renderChat(); };
  async function loadChat(code){
    chat.msgs = []; chat.ids = {}; chat.forceBottom = true; setUnread(0); renderChat();
    try { var r = await sb.from('fetih_chat').select('id,name,color,body,created_at').eq('code', code).order('id', { ascending: false }).limit(60);
      if (!r.error && r.data){ chat.forceBottom = true; r.data.reverse().forEach(function(m){ addMsg(m, true); }); } } catch(e){}
  }
  K.sendChat = async function(text, asIdx){
    text = String(text || '').trim().slice(0, 200); if (!text || !K.room) return false;
    var st = K.room.state, mi = asIdx != null ? asIdx : K.myIdx();
    if (mi < 0) { toast('İzleyiciler mesaj yazamaz'); return false; }
    if (asIdx == null){ if (Date.now() - chat.lastSent < 700) return false; chat.lastSent = Date.now(); }
    var me = st.players[mi];
    var r = await sb.from('fetih_chat').insert({ code: K.room.code, name: me.name.slice(0, 20), color: me.color, body: text }).select('id,name,color,body,created_at').single();
    if (r.error){ if (asIdx == null) toast('Mesaj gönderilemedi'); return false; }
    chat.forceBottom = true; addMsg(r.data, true);
    if (K.channel) K.channel.send({ type: 'broadcast', event: 'chat', payload: r.data });
    return true;
  };

  // ---------- Emoji ----------
  var EMOJIS = opts.emojis || ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'], lastEmojiAt = 0;
  function showBubble(name, color, e, txt){
    if (!txt && window.AhbapFX && AhbapFX.floatAt) AhbapFX.floatAt(name, e);
    if (opts.bubble){ try { if (opts.bubble(name, color, e, txt)) return; } catch(err){} }
    var bx = $('bubbles'); if (!bx) return;
    var kids = [ el('span', { class: 'e', text: e }), el('span', { class: 'dot', style: 'background:' + colorHex(color) }), el('b', { text: name }) ];
    if (txt) kids.push(el('span', { class: 'txt', text: txt }));
    var b = el('div', { class: 'bubble' }, kids); bx.appendChild(b);
    setTimeout(function(){ b.remove(); }, 3300);
    while (bx.children.length > 4) bx.firstChild.remove();
  }
  K.showBubble = showBubble;
  // ---------- Dürtme: sırası gelen oyuncunun telefonu titrer ----------
  var lastNudge = 0;
  K.nudge = function(){
    var st = K.room && K.room.state; if (!st || st.turn == null || !st.players[st.turn]) return toast('Şu an dürtülecek kimse yok', true);
    var mi = K.myIdx(st), t = st.players[st.turn];
    if (st.turn === mi) return toast('Sıra zaten sende 🙂', true);
    if (t.bot) return toast(t.name + ' bot, dürtmeye gerek yok 🤖', true);
    if (Date.now() - lastNudge < 15000) return toast('Biraz bekle, az önce dürttün', true);
    lastNudge = Date.now();
    var me = mi >= 0 ? st.players[mi].name : (K.myName || 'Biri');
    if (K.channel) K.channel.send({ type: 'broadcast', event: 'nudge', payload: { to: t.id, from: me } });
    toast('👉 ' + t.name + ' dürtüldü', true); if (window.AhbapFX) AhbapFX.floatAt(t.name, '👉');
  };
  function gotNudge(p){
    if (!p || p.to !== pid) { if (p && window.AhbapFX && K.room){ var tp = K.room.state.players.filter(function(x){ return x.id === p.to; })[0]; if (tp) AhbapFX.floatAt(tp.name, '👉'); } return; }
    try { navigator.vibrate && navigator.vibrate([120, 80, 120, 80, 240]); } catch(e){}
    K.sfx && K.sfx('turn'); toast('👉 ' + String(p.from).slice(0, 16) + ' seni dürttü: sıra sende!');
    document.body.classList.remove('nudged'); void document.body.offsetWidth; document.body.classList.add('nudged');
  }
  K.initUI = function(){
    var eb = $('emojiBar');
    if (eb) EMOJIS.forEach(function(e){
      eb.appendChild(el('button', { text: e, onclick: function(){
        if (Date.now() - lastEmojiAt < 1200) return; lastEmojiAt = Date.now();
        var mi = K.myIdx(); if (mi < 0) return; var me = K.room.state.players[mi];
        showBubble(me.name, me.color, e);
        if (K.channel) K.channel.send({ type: 'broadcast', event: 'emoji', payload: { n: me.name, c: me.color, e: e } });
        eb.classList.add('hidden');
      } }));
    });
    if (eb) eb.appendChild(el('button', { class: 'nudge', title: 'Sırası geleni dürt', text: '👉', onclick: function(){ eb.classList.add('hidden'); K.nudge(); } }));
    if ($('emojiBtn')) $('emojiBtn').onclick = function(){ eb.classList.toggle('hidden'); };
    if ($('voiceBtn') && window.Voice){
      $('voiceBtn').onclick = function(){ window.Voice.open(); };
      window.Voice.onChange(function(){ var n = window.Voice.count(), b = $('voiceBadge'); if (b){ b.textContent = n; b.classList.toggle('hidden', !n); } $('voiceBtn').style.background = window.Voice.isJoined() ? '#1f6b47' : ''; });
    }
    if ($('chatForm')) $('chatForm').onsubmit = function(e){ e.preventDefault(); var v = $('chatIn').value; $('chatIn').value = ''; (opts.onSend || K.sendChat)(v); };
    document.addEventListener('gesturestart', function(e){ e.preventDefault(); });
  };

  // ---------- Oyun sonu: rövanş ve başka oyuna geçiş ----------
  K.switchGame = function(){
    if (!window.AhbapSwitch){ toast('Biraz sonra tekrar dene'); return; }
    if (K.busy()){ toast('Bir saniye, hamle kaydediliyor…'); return; }
    window.AhbapSwitch.open({ code: K.room.code, version: K.room.version, state: K.room.state, pid: pid, current: GAME });
  };
  // ---------- Masa skor tablosu: bu odada kim kaç kez kazandı ----------
  function winnersOf(st){
    var w = st.winner; if (w == null || w < 0 || !st.players) return [];
    var teamPl = st.players.filter(function(p){ return p.team === w; });
    if (st.players.some(function(p){ return p.team != null; }) && (w === 0 || w === 1) && teamPl.length && ['tabu', 'sessiz', 'sifre'].indexOf(st.game) !== -1) return teamPl.map(function(p){ return p.name; });
    if (Array.isArray(w)) return w.map(function(i){ return st.players[i] && st.players[i].name; }).filter(Boolean);
    return st.players[w] ? [st.players[w].name] : [];
  }
  function addTally(t, st){ t = Object.assign({}, t || {}); winnersOf(st).forEach(function(n){ n = String(n).replace(/^Bot /, '🤖 '); t[n] = (t[n] || 0) + 1; }); return t; }
  K.tallyAfter = function(prev, next){ if (prev && prev.phase === 'over' && next && next.phase !== 'over'){ next.tally = addTally(prev.tally, prev); } return next; };
  K.addTally = addTally; window.__ahbapAddTally = addTally;
  K.rematch = function(){ K.act({ type: 'again' }).then(function(ok){ if (ok){ var a = { type: 'start' }; if (K.startExtra){ var x = K.startExtra(); for (var k in x) a[k] = x[k]; } K.act(a); } }); };
  K.overButtons = function(bar, title){
    var st = K.room.state;
    var t = addTally(st.tally, st), names = Object.keys(t).sort(function(a, b){ return t[b] - t[a]; });
    if (names.length){
      var tb = el('div', { class: 'tallybox' }, [ el('b', { text: '🏅 Bu masada kim kaç kez kazandı' }) ]);
      names.slice(0, 8).forEach(function(n, k){ tb.appendChild(el('div', { class: 'tl' + (k === 0 ? ' top' : '') }, [ el('span', { text: (k === 0 ? '👑 ' : (k + 1) + '. ') + n }), el('b', { text: t[n] + ' 🏆' }) ])); });
      bar.appendChild(tb);
    }
    if (st.hostId === pid){
      bar.appendChild(el('button', { class: 'primary big2', text: '🔁 Aynı masayla tekrar', onclick: function(){ K.rematch(); } }));
      bar.appendChild(el('button', { class: 'big2', text: '🎲 Başka oyuna geç', onclick: function(){ K.switchGame(); } }));
      bar.appendChild(el('button', { class: 'small ghost', text: '⚙ Lobiye dön', onclick: function(){ K.act({ type: 'again' }); } }));
    } else {
      bar.appendChild(el('span', { class: 'muted', style: 'font-size:13px;width:100%;text-align:center', text: '👑 Kurucu rövanş ya da başka oyun seçecek, otomatik geçeceksin.' }));
      bar.appendChild(el('a', { class: 'back', href: '../', text: '← Ahbap Masası' }));
    }
  };
  K.openMenu = function(o){
    var st = K.room.state, mi = K.myIdx(st), host = st.hostId === pid, box = $('menuInner'); box.innerHTML = '';
    box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '☰ Menü' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('menu').classList.add('hidden'); } }) ]));
    var l = el('div', { class: 'stack' });
    if (o.guide) l.appendChild(el('button', { style: 'width:100%', text: '📖 Kurallar', onclick: function(){ $('menu').classList.add('hidden'); o.guide(); } }));
    l.appendChild(el('button', { style: 'width:100%', text: K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı', onclick: function(){ K.soundOn(!K.soundOn()); this.textContent = K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı'; } }));
    if (window.AhbapI18n){ var LC = AhbapI18n.current(); l.appendChild(el('button', { style: 'width:100%', 'data-noi18n': '', text: '🌐 ' + LC.f + ' ' + LC.n, onclick: function(){ $('menu').classList.add('hidden'); AhbapI18n.picker(); } })); }
    l.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: function(){ K.share(o.title, o.share); } }));
    if (host) l.appendChild(el('button', { style: 'width:100%', text: '🎲 Bu odada başka oyuna geç', onclick: function(){ if (st.phase === 'lobby' || st.phase === 'over' || confirm('Oyun yarıda kalacak. Başka oyuna geçilsin mi?')){ $('menu').classList.add('hidden'); K.switchGame(); } } }));
    if (o.extra) o.extra(l, st, mi, host);
    if (host && st.phase !== 'over' && st.phase !== 'lobby') st.players.forEach(function(p, i){ if (i !== mi && !p.bot) l.appendChild(el('button', { style: 'width:100%', text: '⛔ ' + p.name + ' oyundan at', onclick: function(){ if (confirm(p.name + ' atılsın mı?' + (o.noBots ? '' : ' Yerine bot oynar.'))){ K.act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); });
    if (mi >= 0 && st.phase !== 'lobby' && st.phase !== 'over') l.appendChild(el('button', { style: 'width:100%', text: o.noBots ? '🚪 Oyundan çık' : '🚪 Masadan kalk (yerine bot oynar)', onclick: function(){ if (confirm('Emin misin?')){ K.act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
    l.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:10px', text: '← Ahbap Masası' }));
    box.appendChild(l); $('menu').classList.remove('hidden');
  };
  // switch.js'yi kendiliğinden yükle
  if (!window.AhbapSwitch && !document.querySelector('script[src*="common/switch.js"]')){ var sw = document.createElement('script'); sw.src = '../common/switch.js?v=3'; document.head.appendChild(sw); }

  // ---------- Ses efektleri ----------
  var soundOn = store('ahbap_sound') !== '0', actx = null;
  K.soundOn = function(v){ if (v != null){ soundOn = v; store('ahbap_sound', v ? '1' : '0'); } return soundOn; };
  K.sfx = function(kind){
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t0 = actx.currentTime;
      var seq = (opts.sounds || {})[kind] || { pop: [[620, 0, .07]], turn: [[660, 0, .12], [880, .13, .18]], card: [[300, 0, .05, 'triangle'], [520, .03, .06, 'triangle']], good: [[523, 0, .12], [659, .1, .12], [784, .2, .2]], bad: [[220, 0, .25, 'sawtooth']] }[kind] || [];
      seq.forEach(function(n){
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = n[3] || 'sine'; o.frequency.value = n[0];
        var vol = n[3] === 'square' || n[3] === 'sawtooth' ? .035 : .13;
        g.gain.setValueAtTime(vol, t0 + n[1]); g.gain.exponentialRampToValueAtTime(.0001, t0 + n[1] + n[2]);
        o.connect(g); g.connect(actx.destination); o.start(t0 + n[1]); o.stop(t0 + n[1] + n[2] + .05);
      });
    } catch(e){}
  };
  return K;
};
})();
