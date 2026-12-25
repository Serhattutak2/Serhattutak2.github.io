(function(){
'use strict';
var E = window.KingEngine, BOT = window.KingBot;
var ui = { tab: 'chat' };
var K = RoomKit({ game: 'king', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, bubble: function(n, c, e, t){ return seatBubble(n, c, e, t); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  sounds: { play: [[330, 0, .06, 'triangle'], [520, .04, .08, 'triangle']], win: [[523, 0, .1], [659, .1, .1], [784, .2, .2]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' };
var CT = window.CardTable; AhbapCards.backTheme = 'wine';
function card(c, cls){ return AhbapCards.card(c, cls); }
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1150); }
function seatBox(st, mi, i){ var k = CT.pos(4, mi, i); return k === 0 ? $('meplate') : $('seat' + k); }
function seatBubble(name, color, e, txt){
  var st = K.room && K.room.state; if (!st || $('game').classList.contains('hidden')) return false;
  var mi = K.myIdx(st), idx = -1; st.players.forEach(function(p, i){ if (p.name === name) idx = i; }); if (idx < 0) return false;
  CT.bubble(seatBox(st, mi, idx), CT.pos(4, mi, idx), txt, e); return true;
}
function active(st){ return ['choose', 'play'].indexOf(st.phase) !== -1; }
function render(prev){
  var st = K.room.state, mi = K.myIdx(st); window.__ahbapMuted = !K.soundOn();
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.handNo + '/' + st.settings.len + '. el';
  renderSeats(st, mi); renderInfo(st, mi); renderTable(st, mi, prev); renderMe(st, mi); renderLog(st);
  if (((prev && prev.handNo !== st.handNo) || (prev && prev.phase === 'lobby')) && st.phase === 'choose'){ AhbapCards.shuffle(); CT.deal($('trick'), [$('seat1'), $('seat2'), $('seat3'), $('hand')], 3); }
  if (prev && st.contract && !prev.contract) fx(st.contract === 'koz' ? SUIT[st.trump] : E.CONTRACTS[st.contract].name);
  if (prev && (prev.turn !== st.turn || prev.phase !== st.phase) && st.turn === mi && active(st)){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.phase === 'handover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderSeats(st, mi){
  var me = mi >= 0 ? mi : 0;
  [1, 2, 3].forEach(function(k){
    var i = (me + k) % 4, p = st.players[i], cur = st.turn === i && active(st), pts = st.handPts[i];
    CT.seat($('seat' + k), { k: k, av: p.av, name: p.name + (st.chooser === i ? ' 📜' : ''), bot: p.bot, cur: cur, n: st.n[i] || 0,
      sub: cur ? (st.phase === 'choose' ? 'seçiyor…' : 'oynuyor…') : 'Puan ' + st.score[i], chip: st.phase === 'play' ? (pts ? (pts > 0 ? '+' : '') + pts : '0') : null, chipCls: pts > 0 ? 'g' : pts < 0 ? 'r' : '' });
  });
}
function renderInfo(st, mi){
  var I = $('info'); I.innerHTML = '';
  if (st.contract === 'koz') I.appendChild(el('div', { class: 'box' }, [ el('span', { class: 'big' + (st.trump === 'H' || st.trump === 'D' ? ' r' : ''), text: SUIT[st.trump] }), el('span', null, [ '👑 Koz: ' + E.SN[st.trump], el('br'), el('small', { style: 'opacity:.8', text: 'her el +50' }) ]) ]));
  else if (st.contract) I.appendChild(el('div', { class: 'box' }, [ el('span', { class: 'big', text: '⛔' }), el('span', null, [ E.CONTRACTS[st.contract].name, el('br'), el('small', { style: 'opacity:.8', text: E.CONTRACTS[st.contract].desc }) ]) ]));
  else if (st.phase === 'choose') I.appendChild(el('div', { class: 'box', text: '📜 ' + st.players[st.chooser].name + ' seçiyor' }));
  $('score').innerHTML = '';
}
function spotFor(st, mi, i){ return $('trick').querySelector('.spot.s' + CT.pos(4, mi, i)); }
function renderTable(st, mi, prev){
  var T = $('trick');
  var showing = st.trick.length ? st.trick : (st.lastTrick && Date.now() - st.lastTrick.t < 1500 ? st.lastTrick.cards : []);
  var winner = !st.trick.length && st.lastTrick && showing === st.lastTrick.cards ? st.lastTrick.w : -1;
  T.innerHTML = '';
  showing.forEach(function(x){ T.appendChild(el('div', { class: 'spot s' + CT.pos(4, mi, x.i) + (winner === x.i ? ' win' : '') }, [ card(x.c) ])); });
  if (prev && st.lastPlay && (!prev.lastPlay || prev.lastPlay.t !== st.lastPlay.t)){
    var lp = st.lastPlay, sp = spotFor(st, mi, lp.i), tgt = sp && sp.querySelector('.pc'), sb = seatBox(st, mi, lp.i);
    var from = lp.i === mi && ui.playRect ? ui.playRect : CT.rect(sb && sb.querySelector('.ct-avw')); ui.playRect = null;
    if (tgt){ tgt.style.visibility = 'hidden'; CT.fly(card(lp.c), from, CT.rect(tgt), { r0: -10 }, function(){ tgt.style.visibility = ''; AhbapCards.sound('play'); }); } else AhbapCards.sound('play');
  }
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
  var P = $('panel'); P.innerHTML = ''; P.className = 'hidden';
  var my = mi >= 0 && st.turn === mi;
  if (st.phase === 'choose' && my){
    var h = E.hand(st, mi);
    P.className = 'ct-panel';
    if (ui.pickTrump){
      P.appendChild(el('h4', { text: '👑 Koz rengini seç' }));
      var sg = el('div', { class: 'grid' });
      ['S', 'H', 'D', 'C'].forEach(function(s){ var cnt = h.filter(function(c){ return E.suit(c) === s; }).length; sg.appendChild(el('button', { class: 'suitb' + (s === 'H' || s === 'D' ? ' r' : ''), onclick: function(){ ui.pickTrump = false; K.act({ type: 'choose', k: 'koz', trump: s }); } }, [ SUIT[s], el('small', { text: E.SN[s] + ' · ' + cnt }) ])); });
      P.appendChild(sg); P.appendChild(el('button', { class: 'small ghost', style: 'margin-top:8px', text: '← Geri', onclick: function(){ ui.pickTrump = false; renderTable(K.room.state, mi); } }));
    } else {
      var ops = E.options(st, mi), g = el('div', { class: 'grid kgrid' });
      P.appendChild(el('h4', { text: '📜 Seçim sende: koz mu, ceza mı?' }));
      ['koz'].concat(E.PEN_KEYS).forEach(function(k){
        var c = E.CONTRACTS[k], can = ops.indexOf(k) !== -1, used = k === 'koz' ? '' : ' ' + (st.penCount[k] || 0) + '/2';
        g.appendChild(el('button', { class: 'kbtn' + (k === 'koz' ? ' primary' : ''), disabled: can ? null : 'disabled', onclick: function(){ if (k === 'koz'){ ui.pickTrump = true; renderTable(K.room.state, mi); } else K.act({ type: 'choose', k: k }); } }, [ (k === 'koz' ? '👑 ' : '⛔ ') + c.name + used, el('small', { text: c.desc }) ]));
      });
      P.appendChild(g);
      var u = st.used[mi]; P.appendChild(el('div', { style: 'font-size:12px;opacity:.8;margin-top:8px', text: 'Hakların: koz ' + (2 - u.koz) + ' · ceza ' + (3 - u.pen) }));
    }
  }
  var s2 = $('status'), mine = my && active(st);
  s2.className = 'ct-status' + (mine ? ' mine' : '');
  var who = st.players[st.turn] ? st.players[st.turn].name : '';
  s2.textContent = st.phase === 'choose' ? (my ? 'Seçim sende' : who + ' seçim yapıyor…') : st.phase === 'play' ? (my ? (st.trick.length ? 'Sıra sende: renge uy' : 'Sıra sende: ilk kartı at') : who + ' oynuyor…') : '🧮 El bitti';
}
function renderMe(st, mi){
  var A = $('acts'), M = $('meplate'); A.innerHTML = ''; M.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); CT.hand($('hand'), { cards: [] }); return; }
  var h = E.hand(st, mi), my = st.turn === mi && active(st), pts = st.handPts[mi], u = st.used[mi];
  M.className = 'ct-meplate' + (my ? ' cur' : '');
  M.appendChild(CT.avatar(st.players[mi].av, null));
  M.appendChild(el('div', { class: 'nmb' }, [ document.createTextNode(st.players[mi].name + (st.chooser === mi ? ' 📜' : '')), el('small', { text: 'Puan ' + st.score[mi] + (st.phase === 'play' ? ' · bu el ' + (pts > 0 ? '+' : '') + (pts || 0) : '') + ' · koz ' + u.koz + '/2 · ceza ' + u.pen + '/3' }) ]));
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
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 4);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  $('addBotBtn').classList.toggle('hidden', !host || n >= 4);
  segOn('targetSeg', 'data-t', st.settings.len, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n !== 4;
  $('startBtn').textContent = n < 4 ? (4 - n) + ' kişi eksik · bot ekleyebilirsin' : 'Oyunu Başlat 👑';
  $('waitNote').textContent = host ? 'Her oyuncu sırası gelince 2 kez koz, 3 kez ceza seçer. Her ceza oyunda en fazla 2 kez oynanır.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function renderResult(st, mi, prev){
  var key = st.phase + st.handNo; if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('king', K.room.code + ':' + st.log[st.log.length - 1].t, mi === st.winner); } catch(e){}
  var r = st.handRes || { pts: [] }, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🧮 ' + st.handNo + '. el: ' + E.CONTRACTS[r.k].name + (r.k === 'koz' ? ' ' + SUIT[r.trump] : '') }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  if (st.phase === 'over') b.appendChild(el('div', { class: 'big', text: '🏆 ' + st.players[st.winner].name + ' kazandı!' }));
  var tb = el('table', { class: 'rt' });
  tb.appendChild(el('tr', null, [ el('td', { text: '' }), el('td', { text: 'Bu el' }), el('td', { text: 'Toplam' }) ]));
  st.players.forEach(function(p, i){ tb.appendChild(el('tr', null, [ el('td', { text: p.av + ' ' + p.name }), el('td', { text: (r.pts[i] > 0 ? '+' : '') + r.pts[i] }), el('td', { style: 'font-weight:900;color:#ffd166', text: st.score[i] }) ])); });
  b.appendChild(tb);
  var bar = el('div', { class: 'row', style: 'justify-content:center;margin-top:10px' });
  if (st.phase === 'handover') bar.appendChild(el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextHand' }); } }));
  else K.overButtons(bar, 'King');
  b.appendChild(bar);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); }, prev && prev.phase === 'play' ? 1700 : 0);
}

// ---------- Botlar ve süre ----------
var botAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - (K.droveAt || 0) < 15000 || Date.now() - K.lastChangeAt > 10000;
  if (st.phase === 'handover'){ if (host && Date.now() - st.log[st.log.length - 1].t > 15000) K.act({ type: 'nextHand' }); return; }
  if (['choose', 'play'].indexOf(st.phase) === -1 || (!host && !idle)) return;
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
$('menuBtn').onclick = function(){ K.openMenu({ title: 'King', share: '👑 King masası kurduk, gel!', guide: openGuide }); };
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 King nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>52 kart, herkese 13 kart. 20 el oynanır, her el sırası gelen oyuncu oyunu seçer.</p><h3>📜 Seçim hakkı</h3><p>Her oyuncu toplamda <b>2 kez koz</b>, <b>3 kez ceza</b> seçer. Her ceza oyunda en fazla 2 kez oynanabilir.</p><h3>⛔ Cezalar</h3><ul><li><b>El almaz:</b> her el −50</li><li><b>Kupa almaz:</b> her kupa −30</li><li><b>Erkek almaz:</b> her papaz ve vale −60</li><li><b>Kız almaz:</b> her kız −100</li><li><b>Rıfkı:</b> kupa papazı −320</li><li><b>Son iki:</b> son iki elin her biri −180</li></ul><h3>👑 Koz</h3><p>Seçen kozu belirler, her alınan el +50.</p><h3>🃏 Kurallar</h3><ul><li>Renge uymak zorunlu. Kozda renk yoksa koz atmak zorunlu.</li><li>Kupa almaz ve Rıfkı\'da kupa açılmadan kupayla başlanmaz.</li><li>Cezada rengin yoksa ceza kartını (kız, erkek, kupa papazı) atmak zorundasın.</li><li>Ceza kartları bitince el erken kapanır.</li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('King', '👑 King masası kurduk, gel!'); };
$('copyBtn').onclick = K.copy;
CT.phrases($('phraseBtn'), $('phrases'), ['Hadi, sıra sende 😴', 'Rıfkı kimde? 😏', 'Kızlar bende değil 🙄', 'Koz zamanı 👑', 'Eyvah eyvah 😱', 'Helal olsun 👏', 'Çay söyleyin ☕'], function(t){ K.sendChat(t); var st = K.room.state, mi = K.myIdx(st); if (mi >= 0) CT.bubble($('meplate'), 0, t); });
CT.rotateHint();
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', len: +t }); };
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
