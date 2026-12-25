(function(){
'use strict';
var E = window.ZarEngine, BOT = window.ZarBot;
var ui = { tab: 'chat', q: 1, f: 2, hide: false };
var K = RoomKit({ game: 'zar', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['😏', '😂', '😱', '🤥', '🎲', '🍺', '🔥', '👑'],
  sounds: { shake: [[200, 0, .05, 'square'], [260, .06, .05, 'square'], [180, .12, .05, 'square'], [240, .18, .06, 'square']], liar: [[440, 0, .12, 'sawtooth'], [330, .14, .2, 'sawtooth']] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
function die(n, cls){ var d = el('span', { class: 'dz' + (cls ? ' ' + cls : '') }); for (var k = 0; k < 9; k++) d.appendChild(el('i', { class: n && PIPS[n].indexOf(k) !== -1 ? 'on' : '' })); return d; }
var CUP = '<svg viewBox="0 0 120 130" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="lt" x1="0" x2="1"><stop offset="0" stop-color="#3a1a08"/><stop offset=".35" stop-color="#8a4a22"/><stop offset=".55" stop-color="#a65d2c"/><stop offset="1" stop-color="#2e1305"/></linearGradient><linearGradient id="lr" x1="0" x2="1"><stop offset="0" stop-color="#2a1004"/><stop offset=".45" stop-color="#6e3a18"/><stop offset="1" stop-color="#1e0b02"/></linearGradient></defs>'
  + '<ellipse cx="60" cy="122" rx="52" ry="7" fill="rgba(0,0,0,.45)"/><path d="M14 118 L24 16 Q60 6 96 16 L106 118 Q60 130 14 118Z" fill="url(#lt)"/><path d="M14 118 Q60 130 106 118 L104 104 Q60 116 16 104Z" fill="url(#lr)"/>'
  + '<path d="M18 108 Q60 120 102 108" fill="none" stroke="#e2b06a" stroke-width="1.6" stroke-dasharray="4 3" opacity=".8"/><path d="M24 22 Q60 12 96 22" fill="none" stroke="#e2b06a" stroke-width="1.6" stroke-dasharray="4 3" opacity=".8"/>'
  + '<ellipse cx="60" cy="16" rx="36" ry="7" fill="#1c0a02"/><path d="M38 30 Q36 70 40 104" stroke="#fff" stroke-opacity=".14" stroke-width="7" fill="none" stroke-linecap="round"/>'
  + '<text x="60" y="72" text-anchor="middle" font-family="Georgia,serif" font-weight="900" font-size="20" fill="#e2b06a" opacity=".85">ZAR</text></svg>';
function rattle(){
  if (!K.soundOn()) return;
  try { var A = rattle.a || (rattle.a = new (window.AudioContext || window.webkitAudioContext)());
    for (var i = 0; i < 9; i++){ var t = A.currentTime + i * .09 + Math.random() * .03, len = .03, b = A.createBuffer(1, A.sampleRate * len, A.sampleRate), d = b.getChannelData(0);
      for (var j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 5);
      var src = A.createBufferSource(); src.buffer = b; var f = A.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 1500; var g = A.createGain(); g.gain.value = .5; src.connect(f); f.connect(g); g.connect(A.destination); src.start(t); } } catch(e){}
}
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1150); }

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.round + '. tur · masada ' + E.total(st) + ' zar' + (st.wild ? ' · 1\'ler joker' : '');
  if ((prev && prev.round !== st.round) || (prev && prev.phase === 'lobby' && st.phase === 'play')){ K.sfx('shake'); rattle(); ui.hide = false; ui.shakeUntil = Date.now() + 1100; }
  if (st.phase === 'play' && st.turn === mi && (!prev || prev.turn !== mi || prev.phase !== 'play')) presetBid(st);
  renderPlayers(st, mi); renderBid(st, mi); renderMe(st, mi); renderLog(st);
  if (prev && prev.phase === 'play' && st.reveal && (st.phase === 'reveal' || st.phase === 'over')){ fx('YALAN!'); K.sfx('liar'); try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch(e){} }
  if (prev && prev.turn !== st.turn && st.turn === mi && st.phase === 'play'){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.phase === 'reveal' || st.phase === 'over') renderReveal(st, mi, prev); else $('resModal').classList.add('hidden');
}
function presetBid(st){
  var b = st.bid; ui.f = b ? b.f : 2; ui.q = b ? b.q : 1;
  if (b && !E.valid(st, ui.q, ui.f)){ ui.q = b.q + (b.f === 6 ? 1 : 0); if (b.f < 6 && b.f !== 1) ui.f = b.f + 1; else if (b.f === 1){ ui.q = b.q * 2 + 1; ui.f = 2; } }
  var g = 0; while (!E.valid(st, ui.q, ui.f) && g++ < 50) ui.q++;
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 6);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  $('addBotBtn').classList.toggle('hidden', !host || n >= 6);
  segOn('wildSeg', 'data-v', st.settings.wild ? 1 : 0, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n < 2; $('startBtn').textContent = n < 2 ? 'En az 2 kişi gerekli' : 'Zarları At 🎲';
  $('waitNote').textContent = host ? '3-6 kişi en eğlencelisi. Kişi eksikse bot ekle.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderPlayers(st, mi){
  var box = $('players'), pos = box.scrollLeft; box.innerHTML = '';
  st.players.forEach(function(p, i){
    var mini = el('div', { class: 'mini' }); for (var k = 0; k < p.n; k++) mini.appendChild(el('span'));
    box.appendChild(el('div', { class: 'pz' + (st.turn === i && st.phase === 'play' ? ' cur' : '') + (p.n <= 0 ? ' out' : '') }, [ el('div', { class: 'nm', text: p.av + ' ' + p.name + (i === mi ? ' (sen)' : '') }), p.n > 0 ? mini : el('small', { class: 'muted', text: '☠️ elendi' }) ]));
  });
  box.scrollLeft = pos;
  if (box._tk !== st.round + ':' + st.turn){ box._tk = st.round + ':' + st.turn; var c = box.querySelector('.cur'); if (c) try { box.scrollTo({ left: Math.max(0, c.offsetLeft - (box.clientWidth - c.offsetWidth) / 2), behavior: 'smooth' }); } catch(e){} }
}
function renderBid(st, mi){
  var B = $('bidbox'); B.innerHTML = '';
  var b = st.bid;
  if (b){
    B.appendChild(el('div', { class: 'bubble2' }, [ el('span', { text: b.q + ' ×' }), die(b.f, b.f === 1 ? 'wild' : '') ]));
    B.appendChild(el('div', { class: 'who', text: st.players[b.i].name + ' diyor ki: masada en az ' + b.q + ' tane ' + b.f + (st.wild && b.f !== 1 ? ' (1\'ler dahil)' : '') + ' var' }));
    var h = el('div', { class: 'hist' }); (st.history || []).slice(-6, -1).forEach(function(x){ h.appendChild(el('span', { text: st.players[x.i].name.split(' ').pop() + ': ' + x.q + '×' + x.f })); }); B.appendChild(h);
  } else if (st.phase === 'play') B.appendChild(el('div', { class: 'who', style: 'font-size:16px', text: '🎲 Herkes zarını attı. İlk söz ' + st.players[st.turn].name + '\'de.' }));
  var s = $('status'), my = st.phase === 'play' && st.turn === mi;
  s.className = 'status' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🫵 Zarlar açıldı!' : my ? (b ? 'Sıra sende: sözü artır ya da YALAN de!' : 'Sıra sende: ilk sözü söyle!') : st.players[st.turn].name + ' düşünüyor…';
}
function renderMe(st, mi){
  var C = $('cup'), R = $('ctrl'); C.innerHTML = ''; R.innerHTML = '';
  if (mi < 0){ C.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); return; }
  var me = st.players[mi];
  if (me.n <= 0){ C.appendChild(el('span', { class: 'muted', text: '☠️ Elendin. Oyunu izleyebilirsin.' })); return; }
  var d = E.dice(st, mi), shaking = Date.now() < (ui.shakeUntil || 0);
  var row = el('div', { class: 'drow' });
  d.forEach(function(n, k){ var e = die(n, st.wild && n === 1 ? 'wild' : ''); e.style.setProperty('--r', ((n * 37 + k * 53) % 24 - 12) + 'deg'); e.style.animationDelay = (k * 70) + 'ms'; if (ui.popRound === st.round && !shaking) e.classList.add('pop'); row.appendChild(e); });
  var cw = el('div', { class: 'cupwrap' + (ui.hide || shaking ? '' : ' open') + (shaking ? ' shake' : '') }, [ row, el('div', { class: 'leather', html: CUP, onclick: function(){ ui.hide = !ui.hide; renderMe(K.room.state, K.myIdx()); } }) ]);
  C.appendChild(cw);
  C.appendChild(el('button', { class: 'small ghost', text: ui.hide ? '👁 Bak' : '🙈 Kapat', title: 'Zarlarını gizle', onclick: function(){ ui.hide = !ui.hide; renderMe(K.room.state, K.myIdx()); } }));
  if (shaking){ clearTimeout(ui.shT); ui.shT = setTimeout(function(){ ui.popRound = K.room.state.round; renderMe(K.room.state, K.myIdx()); setTimeout(function(){ ui.popRound = -1; }, 900); }, ui.shakeUntil - Date.now() + 20); }
  if (!(st.phase === 'play' && st.turn === mi)){ if (st.phase === 'play') R.appendChild(el('div', { class: 'row' }, [ el('span', { class: 'tm', id: 'tm' }) ])); tick(); return; }
  var faces = el('div', { class: 'faces' });
  [1, 2, 3, 4, 5, 6].forEach(function(f){ var b = el('button', { class: ui.f === f ? 'on' : '', onclick: function(){ ui.f = f; var g = 0; ui.q = st.bid ? 1 : ui.q; while (!E.valid(st, ui.q, ui.f) && g++ < 60) ui.q++; renderMe(K.room.state, K.myIdx()); } }, [ die(f, f === 1 && st.wild ? 'wild' : '') ]); faces.appendChild(b); });
  var ok = E.valid(st, ui.q, ui.f);
  var qty = el('div', { class: 'qty' }, [ el('button', { text: '−', onclick: function(){ if (ui.q > 1){ ui.q--; renderMe(K.room.state, K.myIdx()); } } }), el('b', { text: ui.q + '×' }), el('button', { text: '+', onclick: function(){ if (ui.q < E.total(st)){ ui.q++; renderMe(K.room.state, K.myIdx()); } } }) ]);
  R.appendChild(faces);
  R.appendChild(el('div', { class: 'row' }, [ qty, el('button', { class: 'primary', disabled: ok ? null : 'disabled', text: '🗣 "' + ui.q + ' tane ' + ui.f + '"', onclick: function(){ K.act({ type: 'bid', q: ui.q, f: ui.f }); } }),
    st.bid ? el('button', { class: 'liar', text: '🫵 YALAN!', onclick: function(){ K.act({ type: 'call' }); } }) : null, el('span', { class: 'tm', id: 'tm' }) ]));
  if (!ok) R.appendChild(el('div', { class: 'muted', style: 'text-align:center;font-size:12px', text: 'Söz bir öncekinden yüksek olmalı (daha çok adet ya da aynı adette daha büyük zar).' }));
  tick();
}
function tick(){ var t = $('tm'); if (!t || !K.room) return; var st = K.room.state; if (st.phase !== 'play') return; var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)); t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8); }
setInterval(tick, 500);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function renderReveal(st, mi, prev){
  var key = st.phase + st.round; if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('zar', K.room.code + ':' + st.log[st.log.length - 1].t, st.winner === mi); } catch(e){}
  var r = st.reveal, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🫵 Zarlar açıldı' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  if (r){
    b.appendChild(el('div', { class: 'big', text: st.players[r.caller].name + ' "YALAN!" dedi' }));
    b.appendChild(el('p', { style: 'text-align:center;margin:0', text: 'Söz: ' + r.bid.q + ' tane ' + r.bid.f + ' · Masada: ' + r.real + ' tane → ' + (r.real >= r.bid.q ? 'söz DOĞRU çıktı' : 'söz YALAN çıktı') }));
    var g = el('div', { class: 'rv' });
    Object.keys(r.all).forEach(function(i){ var row = el('div', null, [ el('b', { text: st.players[i].name }) ]); r.all[i].forEach(function(n){ row.appendChild(die(n, (n === r.bid.f || (r.wild && r.bid.f !== 1 && n === 1)) ? 'hit' : '')); }); g.appendChild(row); });
    b.appendChild(g);
    b.appendChild(el('p', { style: 'text-align:center;font-weight:800;color:#ff5468', text: '💔 ' + st.players[r.loser].name + ' bir zar kaybetti.' }));
  }
  if (st.phase === 'over'){ b.appendChild(el('div', { class: 'big', text: '🏆 ' + st.players[st.winner].name + ' kazandı!' })); var orow = el('div', { class: 'row', style: 'justify-content:center' }); K.overButtons(orow); b.appendChild(orow); }
  else b.appendChild(el('p', { class: 'muted', style: 'text-align:center;font-size:12px', text: 'Yeni tur birkaç saniye içinde başlıyor…' }));
  $('resModal').classList.remove('hidden');
}

// ---------- Botlar ve süre ----------
var botAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - (K.droveAt || 0) < 15000 || Date.now() - K.lastChangeAt > 9000;
  if (!host && !idle) return;
  if (st.phase === 'reveal'){ if (Date.now() > st.deadline + (host ? 200 : 4000)) K.act({ type: 'timeout' }); return; }
  if (st.phase !== 'play') return;
  if (Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 5000)){ K.act({ type: 'timeout' }); return; }
  var p = st.players[st.turn]; if (!p.bot || Date.now() < botAt) return;
  if (Date.now() - st.turnAt < 1300) return;
  K.act(BOT.decide(st, st.turn), p.id); botAt = Date.now() + 600;
}, 300);

// ---------- Menü, rehber, lobi ----------
function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){
  var st = K.room.state, mi = K.myIdx(st), host = st.hostId === K.pid, box = $('menuInner'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '☰ Menü' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('menu').classList.add('hidden'); } }) ]));
  var l = el('div', { class: 'stack' });
  l.appendChild(el('button', { style: 'width:100%', text: '📖 Kurallar', onclick: function(){ $('menu').classList.add('hidden'); openGuide(); } }));
  l.appendChild(el('button', { style: 'width:100%', text: K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı', onclick: function(){ K.soundOn(!K.soundOn()); this.textContent = K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı'; } }));
  l.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: function(){ K.share('Yalancı Zar', '🎲 Yalancı Zar oynuyoruz, gel!'); } }));
  if (st.hostId === K.pid) l.appendChild(el('button', { style: 'width:100%', text: '🎲 Bu odada başka oyuna geç', onclick: function(){ $('menu').classList.add('hidden'); K.switchGame(); } }));
  if (host && st.phase !== 'over') st.players.forEach(function(p, i){ if (i !== mi && !p.bot) l.appendChild(el('button', { style: 'width:100%', text: '⛔ ' + p.name + ' oyundan at', onclick: function(){ if (confirm(p.name + ' atılsın mı? Yerine bot oynar.')){ K.act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); });
  if (mi >= 0 && st.phase === 'play') l.appendChild(el('button', { style: 'width:100%', text: '🚪 Masadan kalk (yerine bot oynar)', onclick: function(){ if (confirm('Emin misin?')){ K.act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
  l.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:10px', text: '← Ahbap Masası' }));
  box.appendChild(l); $('menu').classList.remove('hidden');
};
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Yalancı Zar nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Herkesin 5 zarı var ve zarlarını sadece kendisi görür.</p><h3>🗣 Söz söylemek</h3><p>Sırası gelen, masadaki <b>bütün</b> zarlar hakkında bir söz söyler: "Masada en az 3 tane 4 var." Sonraki kişi ya sözü <b>artırır</b> (daha çok adet, ya da aynı adette daha büyük zar) ya da <b>YALAN!</b> der.</p><h3>🫵 Yalan!</h3><p>Herkes zarını açar. Söz doğruysa yalan diyen, yanlışsa söz söyleyen 1 zar kaybeder. Kaybeden yeni turu başlatır.</p><h3>⭐ 1\'ler joker</h3><p>Ayar açıksa 1\'ler her sayının yerine geçer (söz 1 üzerine değilse). 1 üzerine söz söylerken adet yarıya iner; 1\'den başka sayıya dönerken ikiye katlayıp bir eklemek gerekir.</p><h3>🏆 Kazanan</h3><p>Zarı kalan son kişi kazanır. Telefonunu başkası görüyorsa 🙈 ile zarlarını gizle.</p>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Yalancı Zar', '🎲 Yalancı Zar oynuyoruz, gel!'); };
$('copyBtn').onclick = K.copy;
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('wildSeg').onclick = function(e){ var v = e.target.getAttribute('data-v'); if (v != null) K.act({ type: 'settings', wild: v === '1' }); };
$('startBtn').onclick = function(){ K.act({ type: 'start' }); };
$('leaveBtn').onclick = function(){ if (K.myIdx() >= 0) K.act({ type: 'leaveLobby' }); setTimeout(function(){ K.leave(); renderHome(); show('home'); }, 300); };
$('joinRoomBtn').onclick = function(){ var n = $('joinName').value.trim(); if (!n) return toast('Adını yaz'); K.myName = n; store('fetih_name', n); K.act({ type: 'join', name: n }); };
$('createBtn').onclick = function(){ K.createRoom($('nameIn').value); };
$('joinBtn').onclick = function(){ var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); K.goRoom(c); };
$('resumeBtn').onclick = function(){ K.goRoom(K.lastCode()); };
K.initUI(); renderHome();
var q = new URLSearchParams(location.search).get('oda');
if (q) K.goRoom(q); else show('home');
})();
