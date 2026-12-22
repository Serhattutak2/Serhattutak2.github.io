(function(){
'use strict';
var E = window.PistiEngine, BOT = window.PistiBot;
var ui = { tab: 'chat' };
var K = RoomKit({ game: 'pisti', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  sounds: { play: [[330, 0, .06, 'triangle'], [520, .04, .08, 'triangle']], pisti: [[660, 0, .1], [880, .1, .1], [1100, .2, .2]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' }, FACE = { J: 'V', Q: 'K', K: 'P', A: 'A' };
function card(c, cls){
  if (!c) return el('div', { class: 'pc back' + (cls ? ' ' + cls : '') });
  var r = E.rank(c), s = E.suit(c), red = s === 'H' || s === 'D', lab = FACE[r] || r;
  var mid = /[JQK]/.test(r) ? el('div', { class: 'mid face' }, [ el('b', { text: lab + SUIT[s] }) ]) : el('div', { class: 'mid', text: SUIT[s] });
  return el('div', { class: 'pc' + (red ? ' r' : '') + (cls ? ' ' + cls : ''), title: E.cname(c) }, [ el('div', { class: 'tl' }, [ lab, el('i', { text: SUIT[s] }) ]), mid, el('div', { class: 'br' }, [ lab, el('i', { text: SUIT[s] }) ]) ]);
}
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1150); }

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.handNo + '. el · ' + st.settings.target + ' puana';
  renderScore(st, mi); renderTable(st, mi, prev); renderMe(st, mi); renderLog(st);
  if (prev && st.lastPlay && (!prev.lastPlay || prev.lastPlay.t !== st.lastPlay.t)){
    if (st.lastPlay.pis){ fx('PİŞTİ!'); K.sfx('pisti'); try { navigator.vibrate && navigator.vibrate([40, 40, 80]); } catch(e){} }
    else K.sfx('play');
  }
  if (prev && prev.turn !== st.turn && st.turn === mi && st.phase === 'play'){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.phase === 'handover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 4);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') + (n === 4 ? ' · ' + (i % 2 ? 'B' : 'A') + ' takımı' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  $('addBotBtn').classList.toggle('hidden', !host || n >= 4);
  segOn('targetSeg', 'data-t', st.settings.target, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = !(n === 2 || n === 4);
  $('startBtn').textContent = n === 3 ? '3 kişide oynanmaz: 1 kişi daha ekle' : n < 2 ? 'En az 2 kişi gerekli' : 'Oyunu Başlat 🂡';
  $('waitNote').textContent = host ? '4 kişide karşılıklı oturanlar takım olur (1. ile 3., 2. ile 4.).' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderScore(st, mi){
  var box = $('score'); box.innerHTML = ''; var T = E.teams(st);
  for (var t = 0; t < T; t++){
    var cur = E.team(st, st.turn) === t && st.phase === 'play';
    box.appendChild(el('div', { class: 'tm0' + (cur ? ' cur' : '') }, [ el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: E.tname(st, t) + (mi >= 0 && E.team(st, mi) === t ? ' (sen)' : '') }), el('small', { text: '🂠 ' + (st.cap ? st.cap[t].length : 0) + ' kart · ✨ ' + (st.pis ? st.pis[t] : 0) }) ]), el('b', { text: st.score[t] }) ]));
  }
}
function renderTable(st, mi, prev){
  var O = $('opps'); O.innerHTML = '';
  var n = st.players.length;
  for (var k = 1; k < n; k++){
    var i = mi >= 0 ? (mi + k) % n : k - 1; var p = st.players[i];
    var fan = el('div', { class: 'fan' }); for (var c = 0; c < (st.n[i] || 0); c++) fan.appendChild(card(null));
    O.appendChild(el('div', { class: 'opp' + (st.turn === i ? ' cur' : '') }, [ fan, el('span', { class: 'nm', text: p.av + ' ' + p.name + (n === 4 && E.team(st, i) === E.team(st, mi) ? ' 🤝' : '') + (st.turn === i ? ' ⏳' : '') }) ]));
  }
  var D = $('deck'); D.innerHTML = ''; if (st.deck && st.deck.length){ D.appendChild(card(null)); } D.appendChild(el('div', { class: 'cnt', text: (st.deck ? st.deck.length : 0) + ' kart' }));
  var P = $('pile'), key = (st.pile || []).join(',');
  if (P._k !== key){
    P._k = key; P.innerHTML = '';
    var pile = st.pile || [], show2 = pile.slice(-4);
    show2.forEach(function(c, j){
      var real = pile.length - show2.length + j, hidden = real < (st.hidden || 0);
      var e = card(hidden ? null : c, j === show2.length - 1 && prev ? 'slam' : '');
      e.style.transform = 'translate(' + (j * 14 - 20) + 'px,' + (j % 2 ? -4 : 4) + 'px) rotate(' + ((real * 47) % 24 - 12) + 'deg)';
      P.appendChild(e);
    });
    if (!pile.length) P.appendChild(el('div', { class: 'cnt', style: 'bottom:45%', text: 'Yer boş' }));
    else P.appendChild(el('div', { class: 'cnt', text: 'Yerde ' + pile.length + ' kart' }));
  }
  var s = $('status'), my = st.phase === 'play' && st.turn === mi;
  s.className = 'status' + (my ? ' mine' : '');
  var top = st.pile && st.pile.length ? st.pile[st.pile.length - 1] : null;
  s.textContent = st.phase !== 'play' ? '🧮 El bitti' : my ? (top ? 'Sıra sende! ' + E.cname(top) + ' yerde' + (st.pile.length === 1 ? ' — pişti şansı!' : '') : 'Sıra sende! Yer boş.') : st.players[st.turn].name + ' oynuyor…';
}
function renderMe(st, mi){
  var A = $('acts'), H = $('hand'); A.innerHTML = ''; H.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); return; }
  var h = E.hand(st, mi), my = st.phase === 'play' && st.turn === mi, top = st.pile && st.pile.length ? st.pile[st.pile.length - 1] : null;
  A.appendChild(el('span', { class: 'grow muted', style: 'font-size:13px', text: my ? 'Oynamak istediğin karta dokun' : 'Elin' }));
  if (st.phase === 'play'){ A.appendChild(el('span', { class: 'tm', id: 'tm' })); tick(); }
  h.forEach(function(c, k){
    var e = card(c, my ? 'ok' : '');
    if (my && top && (E.rank(c) === E.rank(top) || E.rank(c) === 'J')) e.style.boxShadow = '0 0 0 3px #5fd08b,0 0 18px rgba(95,208,139,.7)';
    if (my) e.onclick = function(){ K.act({ type: 'play', i: k }); };
    H.appendChild(e);
  });
}
function tick(){ var t = $('tm'); if (!t || !K.room) return; var st = K.room.state; var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)); t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8); }
setInterval(tick, 500);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function renderResult(st, mi, prev){
  var key = st.phase + st.handNo; if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('pisti', K.room.code + ':' + st.log[st.log.length - 1].t, E.team(st, mi) === st.winner); } catch(e){}
  var r = st.handRes || { pts: [], cnt: [], pis: [] }, b = $('resInner'), T = E.teams(st); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🧮 ' + st.handNo + '. el bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  if (st.phase === 'over') b.appendChild(el('div', { class: 'big', text: '🏆 ' + E.tname(st, st.winner) + ' kazandı!' }));
  var tb = el('table', { class: 'rt' });
  tb.appendChild(el('tr', null, [ el('td', { text: '' }), el('td', { text: 'Kart' }), el('td', { text: 'Pişti' }), el('td', { text: 'Bu el' }), el('td', { text: 'Toplam' }) ]));
  for (var t = 0; t < T; t++) tb.appendChild(el('tr', null, [ el('td', { text: E.tname(st, t) + (r.most === t ? ' (+3 çok kart)' : '') }), el('td', { text: r.cnt[t] }), el('td', { text: r.pis[t] }), el('td', { text: '+' + r.pts[t] }), el('td', { style: 'font-weight:900;color:#ffd166', text: st.score[t] }) ]));
  b.appendChild(tb);
  b.appendChild(el('p', { class: 'muted', style: 'font-size:12.5px', text: 'Puanlar: As ve Vale 1, Sinek 2\'si 2, Karo 10\'u 3, pişti 10, valeyle pişti 20, en çok kart 3.' }));
  var row = el('div', { class: 'row', style: 'justify-content:center' });
  if (st.phase === 'handover') row.appendChild(el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextHand' }); } }));
  else row.appendChild(st.hostId === K.pid ? el('button', { class: 'primary', text: '🔁 Yeni oyun', onclick: function(){ K.act({ type: 'again' }); } }) : el('a', { class: 'back', href: '../', text: '← Ahbap Masası' }));
  b.appendChild(row);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); }, prev && prev.phase === 'play' ? 1200 : 0);
}

// ---------- Botlar ve süre ----------
var botAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - K.lastChangeAt > 10000;
  if (st.phase === 'handover'){ if (host && Date.now() - st.log[st.log.length - 1].t > 15000) K.act({ type: 'nextHand' }); return; }
  if (st.phase !== 'play' || (!host && !idle)) return;
  if (Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 5000)){ K.act({ type: 'timeout' }); return; }
  var p = st.players[st.turn]; if (!p.bot || Date.now() < botAt) return;
  K.act(BOT.decide(st, st.turn), p.id); botAt = Date.now() + 900 + Math.random() * 700;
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
  l.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: function(){ K.share('Pişti', '🂡 Pişti oynuyoruz, gel!'); } }));
  if (host && st.phase !== 'over') st.players.forEach(function(p, i){ if (i !== mi && !p.bot) l.appendChild(el('button', { style: 'width:100%', text: '⛔ ' + p.name + ' oyundan at', onclick: function(){ if (confirm(p.name + ' atılsın mı? Yerine bot oynar.')){ K.act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); });
  if (mi >= 0 && st.phase === 'play') l.appendChild(el('button', { style: 'width:100%', text: '🚪 Masadan kalk (yerine bot oynar)', onclick: function(){ if (confirm('Emin misin?')){ K.act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
  l.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:10px', text: '← Ahbap Masası' }));
  box.appendChild(l); $('menu').classList.remove('hidden');
};
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Pişti nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Herkese 4 kart dağıtılır, yere 4 kart konur (en üstteki açık). Sırayla birer kart atılır.</p><h3>🫳 Kart almak</h3><ul><li>Yerdeki en üst kartla <b>aynı değerde</b> kart atarsan yerdeki bütün kartları alırsın.</li><li><b>Vale (V)</b> her zaman yerdeki kartların hepsini alır.</li></ul><h3>✨ Pişti</h3><p>Yerde tek kart varken aynısını atarsan <b>PİŞTİ</b> olur: 10 puan. İki vale ile pişti 20 puan.</p><h3>🧮 Puanlar</h3><ul><li>Her As ve Vale: 1</li><li>Sinek 2\'si: 2, Karo 10\'u: 3</li><li>En çok kart alan: 3</li></ul><p>Eller bitince yerde kalan kartlar en son kart alana gider. Hedef puana ilk ulaşan kazanır.</p><h3>👥 4 kişi</h3><p>Karşılıklı oturanlar takım olur, aldıkları kartlar ortak sayılır.</p>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Pişti', '🂡 Pişti oynuyoruz, gel!'); };
$('copyBtn').onclick = K.copy;
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', target: +t }); };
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
