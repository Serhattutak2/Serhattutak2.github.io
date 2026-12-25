(function(){
'use strict';
var E = window.BatakEngine, BOT = window.BatakBot;
var ui = { tab: 'chat' };
var K = RoomKit({ game: 'batak', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, bubble: function(n, c, e, t){ return seatBubble(n, c, e, t); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  sounds: { play: [[330, 0, .06, 'triangle'], [520, .04, .08, 'triangle']], win: [[523, 0, .1], [659, .1, .1], [784, .2, .2]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
var CT = window.CardTable; AhbapCards.backTheme = 'blue';
function card(c, cls){ return AhbapCards.card(c, cls); }
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1150); }
var TEAMC = ['#3a7bd5', '#e0533d'];
function seatBox(st, mi, i){ var k = CT.pos(4, mi, i); return k === 0 ? $('meplate') : $('seat' + k); }
function seatBubble(name, color, e, txt){
  var st = K.room && K.room.state; if (!st || $('game').classList.contains('hidden')) return false;
  var mi = K.myIdx(st), idx = -1; st.players.forEach(function(p, i){ if (p.name === name) idx = i; }); if (idx < 0) return false;
  CT.bubble(seatBox(st, mi, idx), CT.pos(4, mi, idx), txt, e); return true;
}

function render(prev){
  var st = K.room.state, mi = K.myIdx(st); window.__ahbapMuted = !K.soundOn();
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.handNo + '/' + st.settings.hands + '. el · ' + (st.settings.mode === 'esli' ? 'Eşli' : 'Tekli');
  var newHand = prev && prev.handNo !== st.handNo;
  renderSeats(st, mi); renderInfo(st, mi); renderTable(st, mi, prev); renderMe(st, mi); renderLog(st);
  if ((newHand || (prev && prev.phase === 'lobby')) && st.phase === 'bid'){ AhbapCards.shuffle(); CT.deal($('trick'), [$('seat1'), $('seat2'), $('seat3'), $('hand')], 3); }
  if (prev && st.trump && !prev.trump) fx(SUIT[st.trump]);
  if (prev && (prev.turn !== st.turn || prev.phase !== st.phase) && st.turn === mi && ['bid', 'trump', 'play'].indexOf(st.phase) !== -1){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.phase === 'handover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length, esli = st.settings.mode === 'esli';
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 4);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){
    ul.appendChild(el('li', null, [ el('span', { text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') + (esli && n === 4 ? ' · ' + (i % 2 ? 'B' : 'A') : '') }),
      host && esli && n === 4 ? el('button', { class: 'small ghost', title: 'Yer değiştir', text: '⇅', onclick: function(){ K.act({ type: 'swapSeat', i: i, j: (i + 1) % 4 }); } }) : null,
      host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ]));
  });
  for (var e = n; e < 4; e++) ul.appendChild(el('li', { class: 'empty', text: '🪑 Boş sandalye' }));
  $('addBotBtn').classList.toggle('hidden', !host || n >= 4);
  segOn('modeSeg', 'data-m', st.settings.mode, host); segOn('targetSeg', 'data-t', st.settings.hands, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n !== 4;
  $('startBtn').textContent = n < 4 ? (4 - n) + ' kişi eksik · bot ekleyebilirsin' : 'Oyunu Başlat ♠';
  $('waitNote').textContent = host ? (esli ? 'Eşlide 1. ile 3., 2. ile 4. oyuncu ortak. ⇅ ile yer değiştirebilirsin.' : 'Herkes kendi için oynar.') : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function active(st){ return ['bid', 'trump', 'play'].indexOf(st.phase) !== -1; }
function seatSub(st, i){
  if (st.phase === 'bid'){ var b = st.bids[i]; return b == null ? (st.turn === i ? 'düşünüyor…' : '') : b === 0 ? 'pas' : 'ihale ' + b; }
  return '';
}
function renderSeats(st, mi){
  var me = mi >= 0 ? mi : 0, esli = st.settings.mode === 'esli';
  [1, 2, 3].forEach(function(k){
    var i = (me + k) % 4, p = st.players[i], cur = st.turn === i && active(st);
    var chip = st.phase === 'bid' ? null : '🂠 ' + st.tricks[i] + (st.bidder === i ? ' / 🔨' + st.bid : '');
    CT.seat($('seat' + k), { k: k, av: p.av, name: p.name, bot: p.bot, cur: cur, n: st.n[i] || 0,
      sub: seatSub(st, i) || (cur ? 'oynuyor…' : esli ? '' : 'Puan ' + st.score[i]), chip: chip, chipCls: st.bidder === i && st.phase !== 'bid' ? 'y' : st.phase === 'bid' && st.high && st.high.i === i ? 'y' : '',
      badge: null, team: esli ? { c: TEAMC[E.side(st, i)], t: E.side(st, i) ? 'B' : 'A' } : null });
  });
}
function renderInfo(st, mi){
  var I = $('info'); I.innerHTML = '';
  if (st.trump) I.appendChild(el('div', { class: 'box' }, [ el('span', { class: 'big' + (st.trump === 'H' || st.trump === 'D' ? ' r' : ''), text: SUIT[st.trump] }), el('span', null, [ 'Koz: ' + E.SN[st.trump], el('br'), el('small', { style: 'opacity:.8', text: st.broken ? 'açıldı' : 'açılmadı' }) ]) ]));
  if (st.bidder != null && st.phase !== 'bid') I.appendChild(el('div', { class: 'box', text: '🔨 ' + st.players[st.bidder].name + ' · ' + st.bid }));
  else if (st.phase === 'bid') I.appendChild(el('div', { class: 'box', text: '🔨 En yüksek: ' + (st.high ? st.high.n + ' · ' + st.players[st.high.i].name : '—') }));
  var S = $('score'); S.innerHTML = '';
  if (st.settings.mode !== 'esli') return;
  for (var t = 0; t < E.sides(st); t++){
    var tricks = 0; st.tricks.forEach(function(n, i){ if (E.side(st, i) === t) tricks += n; });
    S.appendChild(el('div', { class: 'row1' + (active(st) && E.side(st, st.turn) === t ? ' cur' : '') }, [ el('span', { text: (t ? 'B takımı' : 'A takımı') + (mi >= 0 && E.side(st, mi) === t ? ' (sen)' : '') }), el('span', null, [ '🂠' + tricks + ' ', el('b', { text: st.score[t] }) ]) ]));
  }
}
function spotFor(st, mi, i){ return $('trick').querySelector('.spot.s' + CT.pos(4, mi, i)); }
function renderTable(st, mi, prev){
  var T = $('trick'), me = mi >= 0 ? mi : 0;
  var collect = prev && prev.trick && prev.trick.length && !st.trick.length && st.lastTrick && (!prev.lastTrick || prev.lastTrick.t !== st.lastTrick.t);
  var showing = st.trick.length ? st.trick : (st.lastTrick && Date.now() - st.lastTrick.t < 1500 ? st.lastTrick.cards : []);
  var winner = !st.trick.length && st.lastTrick && showing === st.lastTrick.cards ? st.lastTrick.w : -1;
  T.innerHTML = '';
  showing.forEach(function(x){ T.appendChild(el('div', { class: 'spot s' + CT.pos(4, mi, x.i) + (winner === x.i ? ' win' : '') }, [ card(x.c) ])); });
  // yeni atılan kart: oyuncunun yerinden masaya uçar
  if (prev && st.lastPlay && (!prev.lastPlay || prev.lastPlay.t !== st.lastPlay.t)){
    var lp = st.lastPlay, sp = spotFor(st, mi, lp.i), tgt = sp && sp.querySelector('.pc');
    var from = lp.i === mi && ui.playRect ? ui.playRect : CT.rect((seatBox(st, mi, lp.i) || {}).querySelector ? seatBox(st, mi, lp.i).querySelector('.ct-avw') : null);
    ui.playRect = null;
    if (tgt){ tgt.style.visibility = 'hidden'; CT.fly(card(lp.c), from, CT.rect(tgt), { r0: -10, r1: 0 }, function(){ tgt.style.visibility = ''; AhbapCards.sound('play'); }); }
    else AhbapCards.sound('play');
  }
  if (collect) AhbapCards.sound('deal');
  if (winner !== -1){
    clearTimeout(ui.colT);
    ui.colT = setTimeout(function(){
      if (!K.room || K.room.state !== st) return;
      var w = seatBox(st, mi, winner), to = CT.rect(w && (w.querySelector('.ct-avw') || w));
      Array.prototype.forEach.call(T.querySelectorAll('.spot .pc'), function(c){ var r = c.getBoundingClientRect(); var n = c.cloneNode(true); c.style.visibility = 'hidden'; CT.fly(n, r, { left: to.left, top: to.top, width: r.width * .4, height: r.height * .4 }, { ms: 420, fade: true }); });
      AhbapCards.sound('deal');
      setTimeout(function(){ if (K.room && K.room.state === st) renderTable(st, mi); }, 430);
    }, Math.max(0, 1500 - (Date.now() - st.lastTrick.t)));
  }
  // ihale / koz paneli
  var P = $('panel'); P.innerHTML = ''; P.className = 'hidden';
  var my = mi >= 0 && st.turn === mi;
  if (st.phase === 'bid' && my){
    var min = st.high ? st.high.n + 1 : 5, g = el('div', { class: 'grid' });
    if (!E.mustBid(st, mi)) g.appendChild(el('button', { text: 'Pas', onclick: function(){ K.act({ type: 'bid', n: 0 }); } }));
    for (var n = min; n <= 13; n++) (function(n){ g.appendChild(el('button', { class: n === min ? 'primary' : '', text: n, onclick: function(){ K.act({ type: 'bid', n: n }); } })); })(n);
    P.className = 'ct-panel'; P.appendChild(el('h4', { text: E.mustBid(st, mi) ? 'Herkes pas dedi: ihaleyi almak zorundasın' : '🔨 İhale: kaç el alırsın?' })); P.appendChild(g);
  } else if (st.phase === 'trump' && my){
    var h = E.hand(st, mi), sg = el('div', { class: 'grid' });
    ['S', 'H', 'D', 'C'].forEach(function(s){ var cnt = h.filter(function(c){ return E.suit(c) === s; }).length; sg.appendChild(el('button', { class: 'suitb' + (s === 'H' || s === 'D' ? ' r' : ''), onclick: function(){ K.act({ type: 'trump', s: s }); } }, [ SUIT[s], el('small', { text: E.SN[s] + ' · ' + cnt }) ])); });
    P.className = 'ct-panel'; P.appendChild(el('h4', { text: '👑 İhale senin! Kozu seç' })); P.appendChild(sg);
  }
  var s2 = $('status'), mine = my && active(st);
  s2.className = 'ct-status' + (mine ? ' mine' : '');
  var who = st.players[st.turn] ? st.players[st.turn].name : '';
  s2.textContent = st.phase === 'bid' ? (my ? 'İhale sende' : who + ' ihale düşünüyor…') : st.phase === 'trump' ? (my ? 'Kozu seç' : who + ' kozu seçiyor…')
    : st.phase === 'play' ? (my ? (st.trick.length ? 'Sıra sende: renge uy, yükselt' : 'Sıra sende: ilk kartı at') : who + ' oynuyor…') : '🧮 El bitti';
}
function renderMe(st, mi){
  var A = $('acts'), M = $('meplate'); A.innerHTML = ''; M.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); CT.hand($('hand'), { cards: [] }); return; }
  var h = E.hand(st, mi), my = st.turn === mi && active(st), esli = st.settings.mode === 'esli';
  M.className = 'ct-meplate' + (my ? ' cur' : '');
  M.appendChild(CT.avatar(st.players[mi].av, null, esli ? { c: TEAMC[E.side(st, mi)], t: E.side(st, mi) ? 'B' : 'A' } : null));
  M.appendChild(el('div', { class: 'nmb' }, [ document.createTextNode(st.players[mi].name), el('small', { text: (esli ? '' : 'Puan ' + st.score[mi] + ' · ') + (st.phase === 'bid' ? (my ? 'ihale sende' : 'ihale sürüyor') : '🂠 ' + st.tricks[mi] + ' el' + (st.bidder === mi ? ' / ihale ' + st.bid : '')) }) ]));
  if (active(st)) A.appendChild(el('span', { class: 'ct-tm', id: 'tm' }));
  var L = st.phase === 'play' && my ? E.legal(st, mi) : null;
  CT.hand($('hand'), { cards: h, legal: L ? function(c){ return L.indexOf(c) !== -1; } : null, onPlay: function(c, r){ ui.playRect = r; K.act({ type: 'play', c: c }); } });
  tick();
}
function tick(){
  if (!K.room) return; var st = K.room.state; if (!st || !active(st)) return;
  var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)), t = $('tm');
  if (t){ t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8 && st.turn === K.myIdx(st)); }
  CT.ring(st.turnAt, E.TURN_MS);
}
setInterval(tick, 300);
window.addEventListener('resize', function(){ if (K.room && K.room.state.phase !== 'lobby') renderMe(K.room.state, K.myIdx()); });
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function renderResult(st, mi, prev){
  var key = st.phase + st.handNo; if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('batak', K.room.code + ':' + st.log[st.log.length - 1].t, E.side(st, mi) === st.winner); } catch(e){}
  var r = st.handRes || { t: [], pts: [] }, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🧮 ' + st.handNo + '. el bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  if (st.phase === 'over') b.appendChild(el('div', { class: 'big', text: '🏆 ' + E.sname(st, st.winner) + ' kazandı!' }));
  b.appendChild(el('p', { style: 'text-align:center;font-weight:800', text: (r.made ? '✅ ' : '💥 ') + E.sname(st, r.bs) + (r.made ? ' ihaleyi tuttu' : ' battı') + ' (' + r.t[r.bs] + ' / ' + r.bid + ')' }));
  var tb = el('table', { class: 'rt' });
  tb.appendChild(el('tr', null, [ el('td', { text: '' }), el('td', { text: 'Aldığı' }), el('td', { text: 'Bu el' }), el('td', { text: 'Toplam' }) ]));
  for (var t = 0; t < E.sides(st); t++) tb.appendChild(el('tr', null, [ el('td', { text: E.sname(st, t) + (t === r.bs ? ' 🔨' : '') }), el('td', { text: r.t[t] }), el('td', { text: (r.pts[t] > 0 ? '+' : '') + r.pts[t] }), el('td', { style: 'font-weight:900;color:#ffd166', text: st.score[t] }) ]));
  b.appendChild(tb);
  b.appendChild(el('p', { class: 'muted', style: 'font-size:12.5px', text: 'İhaleyi tutan aldığı el kadar yazar, tutamayan ihale kadar düşer. Diğerleri aldıkları el kadar yazar.' }));
  var bar = el('div', { class: 'row', style: 'justify-content:center;margin-top:10px' });
  if (st.phase === 'handover') bar.appendChild(el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextHand' }); } }));
  else K.overButtons(bar, 'Batak');
  b.appendChild(bar);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); }, prev && prev.phase === 'play' ? 1700 : 0);
}

// ---------- Botlar ve süre ----------
var botAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - (K.droveAt || 0) < 15000 || Date.now() - K.lastChangeAt > 10000;
  if (st.phase === 'handover'){ if (host && Date.now() - st.log[st.log.length - 1].t > 15000) K.act({ type: 'nextHand' }); return; }
  if (['bid', 'trump', 'play'].indexOf(st.phase) === -1 || (!host && !idle)) return;
  if (Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 5000)){ K.act({ type: 'timeout' }); return; }
  var p = st.players[st.turn]; if (!p.bot || Date.now() < botAt) return;
  var wait = st.phase === 'play' && !st.trick.length && st.lastTrick && Date.now() - st.lastTrick.t < 1500;
  if (wait) return;
  K.act(BOT.decide(st, st.turn), p.id); botAt = Date.now() + 750 + Math.random() * 600;
}, 300);

// ---------- Menü, rehber, lobi ----------
function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){ K.openMenu({ title: 'Batak', share: '♠ Batak masası kurduk, gel!', guide: openGuide }); };
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 İhaleli Batak nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>52 kart, herkese 13 kart. Her elde 13 tur (el) oynanır.</p><h3>🔨 İhale</h3><ul><li>Sırayla kaç el alacağını söylersin (en az 5) ya da pas dersin.</li><li>En yüksek sözü veren ihaleyi alır ve <b>kozu</b> seçer.</li><li>Herkes pas derse son oyuncu en az 5 ile almak zorundadır.</li></ul><h3>🃏 Oynanış</h3><ul><li>İlk kartı ihaleyi alan atar. Diğerleri <b>aynı renkten</b> atmak zorundadır.</li><li>Elinde o renkten daha büyük kart varsa <b>yükseltmek zorundasın</b>.</li><li>O renk yoksa <b>koz atmak</b> zorundasın; biri koz attıysa daha büyük kozla geçmelisin.</li><li>Koz açılmadan kozla başlanmaz.</li><li>En büyük koz, koz yoksa açılan rengin en büyüğü eli alır.</li></ul><h3>🧮 Puan</h3><ul><li>İhaleyi tutan aldığı el kadar yazar, tutamayan ihale kadar düşer (batar).</li><li>Diğerleri aldıkları el kadar yazar.</li><li>Eşlide karşılıklı oturanlar ortaktır, elleri birlikte sayılır.</li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Batak', '♠ Batak masası kurduk, gel!'); };
$('copyBtn').onclick = K.copy;
CT.phrases($('phraseBtn'), $('phrases'), ['Hadi, sıra sende 😴', 'Bu ihale benim 😏', 'Koz kimde? 🤔', 'Ortak, dikkat! 🤝', 'Battın battın 😂', 'Helal olsun 👏', 'Çay söyleyin ☕'], function(t){ K.sendChat(t); var st = K.room.state, mi = K.myIdx(st); if (mi >= 0) CT.bubble($('meplate'), 0, t); });
CT.rotateHint();
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', hands: +t }); };
$('modeSeg').onclick = function(e){ var m = e.target.getAttribute('data-m'); if (m) K.act({ type: 'settings', mode: m }); };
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
