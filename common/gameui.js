/* Ahbap Masası — yeni oyunların ortak arayüz iskeleti: giriş, lobi, oyuncu şeridi, sohbet, menü, süre, botlar, sonuç. */
(function(){
'use strict';
window.AhbapGame = function(cfg){
  var E = cfg.E, BOT = cfg.BOT, ui = { tab: 'chat' }, G = { ui: ui };
  var K = RoomKit({ game: cfg.game, E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
    chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
    onHome: function(){ renderHome(); show('home'); }, emojis: cfg.emojis || ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'], sounds: cfg.sounds || {} });
  var $ = K.$, el = K.el, toast = K.toast;
  G.K = K; G.$ = $; G.el = el; G.toast = toast;
  function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
  function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
  G.hex = function(st, i){ return E.colorOf(st.players[i].color).hex; };
  G.fx = function(t, ms){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(G.fx._t); G.fx._t = setTimeout(function(){ f.innerHTML = ''; }, ms || 1250); };
  G.mine = function(st){ var mi = K.myIdx(st); return st.phase === 'play' && mi >= 0 && st.turn === mi; };
  // kısa tık/tak sesi (taş, pul)
  G.tick = function(freq, len){
    if (!K.soundOn()) return;
    try { var A = G.tick.a || (G.tick.a = new (window.AudioContext || window.webkitAudioContext)()), t = A.currentTime, L = len || .05, b = A.createBuffer(1, Math.max(1, A.sampleRate * L), A.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6);
      var s = A.createBufferSource(); s.buffer = b; var f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 1600; f.Q.value = 1.3; var g = A.createGain(); g.gain.value = .9; s.connect(f); f.connect(g); g.connect(A.destination); s.start(t); } catch(e){}
  };
  function render(prev){
    var st = K.room.state, mi = K.myIdx(st);
    window.__ahbapMuted = !K.soundOn();
    if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
    show('game');
    $('topTxt').textContent = 'Oda ' + K.room.code + (cfg.topText ? ' · ' + cfg.topText(st, mi) : '');
    renderPlayers(st, mi);
    cfg.render(st, mi, prev, G);
    renderLog(st); tick();
    if (prev && st.phase === 'play' && prev.turn !== st.turn && st.turn === mi){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
    if (st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
  }
  G.render = function(){ if (K.room) render(null); };
  function renderPlayers(st, mi){
    var box = $('pls'); box.innerHTML = '';
    st.players.forEach(function(p, i){
      var o = cfg.player ? cfg.player(st, i, mi) || {} : {};
      var cur = o.cur != null ? o.cur : (st.phase === 'play' && st.turn === i);
      var d = el('div', { class: 'pcd' + (cur ? ' cur' : '') + (o.out ? ' out' : ''), style: '--pc:' + G.hex(st, i), 'data-i': i }, [ el('span', { class: 'av', text: p.av }),
        el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: p.name + (i === mi ? ' (sen)' : '') + (p.afk ? ' 💤' : p.bot ? ' 🤖' : '') }), o.sub ? el('small', { text: o.sub }) : null ]), o.sc != null ? el('span', { class: 'sc', text: o.sc }) : null ]);
      box.appendChild(d);
    });
  }
  function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
  function renderLobby(st, mi){
    var host = st.hostId === K.pid;
    $('lobbyCode').textContent = K.room.code;
    $('joinBox').classList.toggle('hidden', mi !== -1);
    if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
    $('countLbl').textContent = 'Oyuncular (' + st.players.length + '/' + E.MAX + ')';
    var ul = $('lobbyPlayers'); ul.innerHTML = '';
    st.players.forEach(function(p, i){
      ul.appendChild(el('li', null, [ el('span', { class: 'av', style: 'border-color:' + G.hex(st, i), text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }),
        host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ]));
    });
    $('addBotBtn').classList.toggle('hidden', !!(!host || st.players.length >= E.MAX || cfg.noBots));
    var S = $('lobbySettings'); S.innerHTML = '';
    (cfg.settings || []).forEach(function(s){
      var seg = el('div', { class: 'seg' });
      s.opts.forEach(function(o){ var b = el('button', { class: String(st.settings[s.key]) === String(o[0]) ? 'on' : '', disabled: host ? null : 'disabled', text: o[1], onclick: function(){ var a = { type: 'settings' }; a[s.key] = o[0]; K.act(a); } }); seg.appendChild(b); });
      S.appendChild(el('div', null, [ el('label', { class: 'lbl', text: s.label }), seg ]));
    });
    var okN = st.players.length >= E.MIN && (!cfg.validCount || cfg.validCount(st.players.length));
    $('startBtn').classList.toggle('hidden', !host);
    $('startBtn').disabled = !okN;
    $('waitNote').textContent = host ? (okN ? 'Hazırsanız başlat!' : (cfg.needText || ('En az ' + E.MIN + ' kişi gerekli. Bot ekleyebilirsin.'))) : '👑 Kurucunun oyunu başlatması bekleniyor…';
  }
  function tick(){
    if (!K.room) return; var st = K.room.state, t = $('tm'); if (!t) return;
    var on = cfg.timerOn ? cfg.timerOn(st) : st.phase === 'play';
    t.classList.toggle('hidden', !on); if (!on) return;
    var end = st.deadline || (st.turnAt + E.TURN_MS), left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8 && G.mine(st));
  }
  setInterval(tick, 400);
  function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
  function renderResult(st, mi, prev){
    var key = 'over' + (st.gameNo || 0) + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (ui.resShown === key) return; ui.resShown = key;
    var won = cfg.iWon ? cfg.iWon(st, mi) : st.winner === mi;
    try { if (window.Acct && mi >= 0) Acct.gameOver(cfg.game, K.room.code + ':' + key, !!won); } catch(e){}
    var b = $('resInner'); b.innerHTML = '';
    b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '🏁 Oyun bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
    b.appendChild(el('div', { class: 'big', text: cfg.winnerText ? cfg.winnerText(st, mi) : '🏆 ' + (st.players[st.winner] || {}).name + ' kazandı!' }));
    if (cfg.resultExtra) cfg.resultExtra(st, mi, b, G);
    var row = el('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }); K.overButtons(row); b.appendChild(row);
    setTimeout(function(){ if (K.room && K.room.state.phase === 'over') $('resModal').classList.remove('hidden'); }, prev && prev.phase !== 'over' ? 1300 : 0);
    if (prev && prev.phase !== 'over') K.sfx(won ? 'good' : 'bad');
  }
  // ---------- botlar ve süre ----------
  var botAt = 0;
  setInterval(function(){
    if (!K.room || K.busy()) return;
    var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - (K.droveAt || 0) < 15000 || Date.now() - K.lastChangeAt > 9000;
    if (st.phase === 'lobby' || st.phase === 'over') return;
    if (!host && !idle) return;
    if (st.deadline){ if (Date.now() > st.deadline + (host ? 250 : 4000)) K.act({ type: 'timeout' }); }
    else if (st.phase === 'play' && Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 5000)){ K.act({ type: 'timeout' }); return; }
    if (Date.now() < botAt) return;
    var who = cfg.botWho ? cfg.botWho(st) : (st.phase === 'play' ? st.turn : -1);
    if (who == null || who < 0) return;
    var p = st.players[who]; if (!p || !p.bot) return;
    if (Date.now() - (st.turnAt || 0) < (cfg.botWait || 900)) return;
    if (cfg.botAsync){
      if (G.botBusy) return; G.botBusy = true; var ver = K.room.version, pid2 = p.id;
      cfg.botAsync(st, who).then(function(a){ G.botBusy = false; if (!a || !K.room || K.room.version !== ver) return; K.act(a, pid2); botAt = Date.now() + (cfg.botGap || 500); }, function(){ G.botBusy = false; });
      return;
    }
    var a = BOT.decide(st, who); if (!a) return;
    K.act(a, p.id); botAt = Date.now() + (cfg.botGap || 500);
  }, 300);
  // ---------- menü, sohbet, rehber, lobi ----------
  function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
  $('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
  $('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
  function openGuide(){
    var b = $('guideInner'); b.innerHTML = '';
    b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 ' + cfg.title + ' nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
    b.appendChild(el('div', { html: cfg.guide }));
    $('guide').classList.remove('hidden');
  }
  G.openGuide = openGuide;
  $('menuBtn').onclick = function(){ K.openMenu({ guide: openGuide, title: cfg.title, share: cfg.share }); };
  ['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
  document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
  var ph = $('phrases'), pb = $('phraseBtn');
  if (ph && pb){
    pb.onclick = function(){
      if (!ph.classList.contains('hidden')){ ph.classList.add('hidden'); return; }
      ph.innerHTML = ''; (cfg.phrases || ['Hadi, sıra sende 😴', 'Vay be! 😱', 'Helal olsun 👏', 'Şansa bak 🍀', 'Çay söyleyin ☕']).forEach(function(t){ ph.appendChild(el('button', { class: 'small', text: t, onclick: function(){ ph.classList.add('hidden'); K.sendChat(t); } })); });
      ph.classList.remove('hidden');
    };
    document.addEventListener('click', function(e){ if (!ph.classList.contains('hidden') && !e.target.closest('#phrases,#phraseBtn')) ph.classList.add('hidden'); });
  }
  $('shareBtn').onclick = function(){ K.share(cfg.title, cfg.share); };
  $('copyBtn').onclick = K.copy;
  $('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
  $('startBtn').onclick = function(){ K.act({ type: 'start' }); };
  $('leaveBtn').onclick = function(){ if (K.myIdx() >= 0) K.act({ type: 'leaveLobby' }); setTimeout(function(){ K.leave(); renderHome(); show('home'); }, 300); };
  $('joinRoomBtn').onclick = function(){ var n = $('joinName').value.trim(); if (!n) return toast('Adını yaz'); K.myName = n; K.store('fetih_name', n); K.act({ type: 'join', name: n }); };
  $('createBtn').onclick = function(){ K.createRoom($('nameIn').value); };
  $('joinBtn').onclick = function(){ var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); K.goRoom(c); };
  $('resumeBtn').onclick = function(){ K.goRoom(K.lastCode()); };
  window.__ahbapG = G;
  if (cfg.init) cfg.init(G);
  K.initUI(); renderHome();
  var q = new URLSearchParams(location.search).get('oda');
  if (q) K.goRoom(q); else show('home');
  return G;
};
})();
