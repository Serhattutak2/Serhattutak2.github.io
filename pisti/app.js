(function(){
'use strict';
var E = window.PistiEngine, BOT = window.PistiBot;
var ui = { tab: 'chat' };
var K = RoomKit({ game: 'pisti', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, bubble: function(n, c, e, t){ return seatBubble(n, c, e, t); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  sounds: { play: [[330, 0, .06, 'triangle'], [520, .04, .08, 'triangle']], pisti: [[660, 0, .1], [880, .1, .1], [1100, .2, .2]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
var CT = window.CardTable; AhbapCards.backTheme = 'red';
function card(c, cls){ return AhbapCards.card(c, cls); }
function fx(t, big){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { class: big ? 'pisti' : '', text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, big ? 1700 : 1150); }
function N(st){ return st.players.length; }
function seatBox(st, mi, i){ var k = CT.pos(N(st), mi < 0 ? 0 : mi, i); return k === 0 ? $('meplate') : $('seat' + k); }
function seatBubble(name, color, e, txt){
  var st = K.room && K.room.state; if (!st || $('game').classList.contains('hidden')) return false;
  var mi = K.myIdx(st), idx = -1; st.players.forEach(function(p, i){ if (p.name === name) idx = i; }); if (idx < 0) return false;
  CT.bubble(seatBox(st, mi, idx), CT.pos(N(st), mi < 0 ? 0 : mi, idx), txt, e); return true;
}
function render(prev){
  var st = K.room.state, mi = K.myIdx(st); window.__ahbapMuted = !K.soundOn();
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.handNo + '. el · ' + st.settings.target + ' puana';
  renderSeats(st, mi); renderScore(st, mi); renderTable(st, mi, prev); renderMe(st, mi); renderLog(st);
  if (prev && (prev.phase === 'lobby' || prev.handNo !== st.handNo || (prev.deck && st.deck && st.deck.length < prev.deck.length - 1))){
    AhbapCards.shuffle(); var tg = [$('hand')]; for (var k = 1; k < 4; k++) if ($('seat' + k).childNodes.length) tg.push($('seat' + k));
    CT.deal($('deck'), tg, 2);
  }
  if (prev && st.lastPlay && (!prev.lastPlay || prev.lastPlay.t !== st.lastPlay.t)){
    var lp = st.lastPlay;
    if (lp.pis){ setTimeout(function(){ fx(lp.pis === 20 ? 'VALE PİŞTİ! +20' : 'PİŞTİ! +10', true); K.sfx('pisti'); }, 380); try { navigator.vibrate && navigator.vibrate([40, 40, 80]); } catch(e){} }
  }
  if (prev && prev.turn !== st.turn && st.turn === mi && st.phase === 'play'){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.phase === 'handover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderSeats(st, mi){
  var n = N(st), me = mi >= 0 ? mi : 0;
  [1, 2, 3].forEach(function(k){ $('seat' + k).innerHTML = ''; $('seat' + k).className = ''; });
  for (var j = 1; j < n; j++){
    var i = (me + j) % n, p = st.players[i], k = CT.pos(n, me, i), t = E.team(st, i), cur = st.turn === i && st.phase === 'play';
    CT.seat($('seat' + k), { k: k, av: p.av, name: p.name, bot: p.bot, cur: cur, n: st.n[i] || 0, team: n === 4 ? (E.team(st, me) === t ? '🤝' : null) : null,
      sub: cur ? 'oynuyor…' : '🂠 ' + (st.cap ? st.cap[t].length : 0) + (st.pis && st.pis[t] ? ' · ✨' + st.pis[t] : ''), chip: n === 2 ? String(st.score[t]) : null, chipCls: 'y' });
  }
}
function renderScore(st, mi){
  var I = $('info'); I.innerHTML = '';
  var S = $('score'); S.innerHTML = ''; var T = E.teams(st);
  I.appendChild(el('div', { class: 'box' }, [ el('span', { class: 'big', text: '🎯' }), el('span', null, [ st.settings.target + ' puana', el('br'), el('small', { style: 'opacity:.8', text: st.handNo + '. el' }) ]) ]));
  for (var t = 0; t < T; t++){
    var cur = E.team(st, st.turn) === t && st.phase === 'play';
    S.appendChild(el('div', { class: 'row1' + (cur ? ' cur' : '') }, [ el('span', { text: E.tname(st, t).replace(/Bot /g, '') + (mi >= 0 && E.team(st, mi) === t ? ' (sen)' : '') }), el('span', null, [ '✨' + (st.pis ? st.pis[t] : 0) + ' ', el('b', { text: st.score[t] }) ]) ]));
  }
}
function pileNode(pile, hidden){
  var box = el('div', { class: 'ppile' }), show2 = pile.slice(-6);
  show2.forEach(function(c, j){
    var real = pile.length - show2.length + j, hid = real < (hidden || 0);
    var e = card(hid ? null : c); e.style.transform = 'translate(-50%,-50%) translate(' + ((real * 37) % 17 - 8) + 'px,' + ((real * 23) % 11 - 5) + 'px) rotate(' + ((real * 47) % 30 - 15) + 'deg)'; e.style.zIndex = j + 1;
    box.appendChild(e);
  });
  return box;
}
function drawPile(st, pile, hidden, top){
  var T = $('trick'); T.innerHTML = '';
  if (!pile.length) T.appendChild(el('div', { class: 'pempty', text: 'Yer boş' }));
  else { T.appendChild(pileNode(pile, hidden)); T.appendChild(el('div', { class: 'pcnt', text: 'Yerde ' + pile.length })); }
  var D = $('deck'); D.innerHTML = '';
  var dl = st.deck ? st.deck.length : 0;
  for (var k = 0; k < Math.min(4, Math.ceil(dl / 12)); k++){ var b = card(null); b.style.transform = 'translate(' + (-k * 1.5) + 'px,' + (-k * 1.5) + 'px)'; D.appendChild(b); }
  D.appendChild(el('div', { class: 'pcnt', text: dl ? dl + ' kart' : 'Deste bitti' }));
}
function renderTable(st, mi, prev){
  var lp = st.lastPlay, fresh = prev && lp && (!prev.lastPlay || prev.lastPlay.t !== lp.t);
  clearTimeout(ui.colT);
  if (fresh && lp.cap){
    // önce yere at, sonra topla
    var before = (prev.pile || []).concat([lp.c]);
    drawPile(st, before, prev.hidden || 0);
    flyIn(st, mi, lp);
    var t = E.team(st, lp.i);
    ui.colT = setTimeout(function(){
      if (!K.room || K.room.state !== st) return;
      var to = CT.rect(seatBox(st, mi, lp.i).querySelector('.ct-avw') || seatBox(st, mi, lp.i));
      Array.prototype.forEach.call($('trick').querySelectorAll('.ppile .pc'), function(c, j){ var r = c.getBoundingClientRect(), nd = card(before[before.length - $('trick').querySelectorAll('.ppile .pc').length + j]); c.style.visibility = 'hidden'; CT.fly(nd, r, { left: to.left, top: to.top, width: r.width * .4, height: r.height * .4 }, { ms: 460, fade: true, r1: 30 }); });
      AhbapCards.sound('deal');
      setTimeout(function(){ if (K.room && K.room.state === st) drawPile(st, st.pile || [], st.hidden || 0); }, 470);
    }, lp.pis ? 1500 : 950);
  } else {
    drawPile(st, st.pile || [], st.hidden || 0);
    if (fresh) flyIn(st, mi, lp);
  }
  var s = $('status'), my = st.phase === 'play' && st.turn === mi;
  s.className = 'ct-status' + (my ? ' mine' : '');
  var top = st.pile && st.pile.length ? st.pile[st.pile.length - 1] : null;
  s.textContent = st.phase !== 'play' ? '🧮 El bitti' : my ? (top ? 'Sıra sende! ' + E.cname(top) + ' yerde' + (st.pile.length === 1 ? ' — pişti şansı!' : '') : 'Sıra sende! Yer boş.') : st.players[st.turn].name + ' oynuyor…';
}
function flyIn(st, mi, lp){
  var pc = $('trick').querySelectorAll('.ppile .pc'), tgt = pc[pc.length - 1]; if (!tgt) { AhbapCards.sound('play'); return; }
  var sb = seatBox(st, mi, lp.i), from = lp.i === mi && ui.playRect ? ui.playRect : CT.rect(sb && sb.querySelector('.ct-avw')); ui.playRect = null;
  tgt.style.visibility = 'hidden';
  CT.fly(card(lp.c), from, CT.rect(tgt), { r0: -14 }, function(){ tgt.style.visibility = ''; AhbapCards.sound('play'); if (lp.cap) tgt.parentNode && tgt.parentNode.classList.add('hit'); });
}
function renderMe(st, mi){
  var A = $('acts'), M = $('meplate'); A.innerHTML = ''; M.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); CT.hand($('hand'), { cards: [] }); return; }
  var h = E.hand(st, mi), my = st.phase === 'play' && st.turn === mi, top = st.pile && st.pile.length ? st.pile[st.pile.length - 1] : null, t = E.team(st, mi);
  M.className = 'ct-meplate' + (my ? ' cur' : '');
  M.appendChild(CT.avatar(st.players[mi].av, null));
  M.appendChild(el('div', { class: 'nmb' }, [ document.createTextNode(st.players[mi].name), el('small', { text: (N(st) === 2 ? 'Puan ' + st.score[t] + ' · ' : '') + '🂠 ' + (st.cap ? st.cap[t].length : 0) + ' kart · ✨ ' + (st.pis ? st.pis[t] : 0) }) ]));
  if (st.phase === 'play') A.appendChild(el('span', { class: 'ct-tm', id: 'tm' }));
  CT.hand($('hand'), { cards: h, legal: my ? function(){ return true; } : null, onPlay: function(c, r){ ui.playRect = r; K.act({ type: 'play', i: E.hand(K.room.state, mi).indexOf(c) }); } });
  if (my && top) Array.prototype.forEach.call($('hand').querySelectorAll('.pc'), function(e, k){ var c = h[k]; if (E.rank(c) === E.rank(top) || E.rank(c) === 'J') e.classList.add('take'); });
  tick();
}
function tick(){
  if (!K.room) return; var st = K.room.state; if (!st || st.phase !== 'play') return;
  var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)), t = $('tm');
  if (t){ t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8 && st.turn === K.myIdx(st)); }
  CT.ring(st.turnAt, E.TURN_MS);
}
setInterval(tick, 300);
window.addEventListener('resize', function(){ if (K.room && K.room.state.phase !== 'lobby') renderMe(K.room.state, K.myIdx()); });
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
  else K.overButtons(row);
  b.appendChild(row);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); }, prev && prev.phase === 'play' ? 1200 : 0);
}

// ---------- Botlar ve süre ----------
var botAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - (K.droveAt || 0) < 15000 || Date.now() - K.lastChangeAt > 10000;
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
  if (st.hostId === K.pid) l.appendChild(el('button', { style: 'width:100%', text: '🎲 Bu odada başka oyuna geç', onclick: function(){ $('menu').classList.add('hidden'); K.switchGame(); } }));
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
CT.phrases($('phraseBtn'), $('phrases'), ['Hadi, sıra sende 😴', 'Pişti geliyor 😏', 'Valeyi sakladım 🤫', 'Vay be! 😱', 'Helal olsun 👏', 'Şansa bak 🍀', 'Çay söyleyin ☕'], function(t){ K.sendChat(t); var st = K.room.state, mi = K.myIdx(st); if (mi >= 0) CT.bubble($('meplate'), 0, t); });
CT.rotateHint();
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
