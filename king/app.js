(function(){
'use strict';
var E = window.KingEngine, BOT = window.KingBot;
var ui = { tab: 'chat' };
var K = RoomKit({ game: 'king', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  sounds: { play: [[330, 0, .06, 'triangle'], [520, .04, .08, 'triangle']], win: [[523, 0, .1], [659, .1, .1], [784, .2, .2]] } });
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
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.handNo + '/' + st.settings.len + '. el' + (st.contract ? ' · ' + E.CONTRACTS[st.contract].name + (st.contract === 'koz' ? ' ' + SUIT[st.trump] : '') : '');
  renderScore(st, mi); renderTable(st, mi, prev); renderMe(st, mi); renderLog(st);
  if (prev && st.lastPlay && (!prev.lastPlay || prev.lastPlay.t !== st.lastPlay.t)) K.sfx('play');
  if (prev && st.contract && !prev.contract) fx(st.contract === 'koz' ? SUIT[st.trump] : E.CONTRACTS[st.contract].name);
  if (prev && (prev.turn !== st.turn || prev.phase !== st.phase) && st.turn === mi && ['choose', 'play'].indexOf(st.phase) !== -1){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.phase === 'handover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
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
function renderScore(st, mi){
  var box = $('score'); box.innerHTML = '';
  st.players.forEach(function(p, i){
    var u = st.used[i];
    box.appendChild(el('div', { class: 'tm0' + (st.turn === i && (st.phase === 'play' || st.phase === 'choose') ? ' cur' : '') }, [ el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: p.av + ' ' + p.name + (i === mi ? ' (sen)' : '') }), el('small', { text: 'Koz ' + u.koz + '/2 · Ceza ' + u.pen + '/3' + (st.phase === 'play' && st.handPts[i] ? ' · ' + (st.handPts[i] > 0 ? '+' : '') + st.handPts[i] : '') }) ]), el('b', { text: st.score[i] }) ]));
  });
}
function renderTable(st, mi, prev){
  var O = $('opps'); O.innerHTML = ''; var me = mi >= 0 ? mi : 0;
  [1, 2, 3].forEach(function(k){
    var i = (me + k) % 4, p = st.players[i], pts = st.handPts[i];
    O.appendChild(el('div', { class: 'opp' + (st.turn === i && ['choose', 'play'].indexOf(st.phase) !== -1 ? ' cur' : '') }, [
      el('span', { class: 'nm', text: p.av + ' ' + p.name + (st.chooser === i ? ' 📜' : '') }),
      el('span', { class: 'meta', text: (st.n[i] || 0) + ' kart' }), el('span', { class: 'chip' + (pts ? ' y' : ''), text: pts ? (pts > 0 ? '+' : '') + pts : '0' }) ]));
  });
  var T = $('trick'); T.innerHTML = '';
  var showing = st.trick.length ? st.trick : (st.lastTrick && Date.now() - st.lastTrick.t < 1600 ? st.lastTrick.cards : []);
  var winner = !st.trick.length && st.lastTrick && showing === st.lastTrick.cards ? st.lastTrick.w : -1;
  if (st.contract === 'koz') T.appendChild(el('div', { class: 'trump' }, [ el('b', { class: st.trump === 'H' || st.trump === 'D' ? 'r' : '', text: SUIT[st.trump] }), 'Koz · ' + E.SN[st.trump] ]));
  else if (st.contract) T.appendChild(el('div', { class: 'trump' }, [ el('span', { class: 'ctag', text: E.CONTRACTS[st.contract].name }), el('div', { style: 'margin-top:4px', text: E.CONTRACTS[st.contract].desc }) ]));
  else if (st.phase === 'choose') T.appendChild(el('div', { class: 'trump' }, [ el('b', { text: '📜' }), st.players[st.chooser].name + ' seçiyor' ]));
  showing.forEach(function(x){
    var pos = (x.i - me + 4) % 4, isNew = prev && st.lastPlay && x.c === st.lastPlay.c && (!prev.lastPlay || prev.lastPlay.t !== st.lastPlay.t);
    var s = el('div', { class: 'slot s' + pos + (winner === x.i ? ' win' : '') }, [ card(x.c) ]);
    T.appendChild(s);
    if (isNew) s.animate([{ opacity: 0, translate: '0 30px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'ease-out' });
  });
  if (winner !== -1) setTimeout(function(){ if (K.room && K.room.state === st) renderTable(st, mi); }, 1650);
  var s2 = $('status'), my = st.turn === mi && ['choose', 'play'].indexOf(st.phase) !== -1;
  s2.className = 'status' + (my ? ' mine' : '');
  var who = st.players[st.turn] ? st.players[st.turn].name : '';
  s2.textContent = st.phase === 'choose' ? (my ? 'Seçim sende: koz mu ceza mı?' : who + ' seçim yapıyor…')
    : st.phase === 'play' ? (my ? (st.trick.length ? 'Sıra sende: renge uy' : 'Sıra sende: ilk kartı at') : who + ' oynuyor…') : '🧮 El bitti';
}
function renderMe(st, mi){
  var A = $('acts'), H = $('hand'); A.innerHTML = ''; H.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); return; }
  var h = E.hand(st, mi), my = st.turn === mi;
  if (st.phase === 'choose' && my){
    var ops = E.options(st, mi), g = el('div', { class: 'cgrid' });
    ['koz'].concat(E.PEN_KEYS).forEach(function(k){
      var c = E.CONTRACTS[k], can = ops.indexOf(k) !== -1, used = k === 'koz' ? '' : ' · ' + (st.penCount[k] || 0) + '/2';
      g.appendChild(el('button', { class: k === 'koz' ? 'koz' : '', disabled: can ? null : 'disabled', onclick: function(){ if (k === 'koz') ui.pickTrump = true, renderMe(K.room.state, mi); else K.act({ type: 'choose', k: k }); } }, [ (k === 'koz' ? '👑 ' : '⛔ ') + c.name + used, el('small', { text: c.desc }) ]));
    });
    if (ui.pickTrump){
      A.appendChild(el('div', { class: 'muted', style: 'width:100%;font-size:13px;margin-bottom:4px', text: 'Koz rengini seç:' }));
      var sg = el('div', { class: 'suits' });
      ['S', 'H', 'D', 'C'].forEach(function(s){ var cnt = h.filter(function(c){ return E.suit(c) === s; }).length; sg.appendChild(el('button', { class: s === 'H' || s === 'D' ? 'r' : '', onclick: function(){ ui.pickTrump = false; K.act({ type: 'choose', k: 'koz', trump: s }); } }, [ SUIT[s], el('small', { style: 'display:block;font-size:11px;color:var(--muted)', text: cnt + ' kart' }) ])); });
      A.appendChild(sg);
      A.appendChild(el('button', { class: 'small ghost', text: '← Geri', onclick: function(){ ui.pickTrump = false; renderMe(K.room.state, mi); } }));
    } else A.appendChild(g);
  } else {
    A.appendChild(el('span', { class: 'grow muted', style: 'font-size:13px', text: st.phase === 'play' ? (my ? 'Parlayan kartlardan birine dokun' : 'Elin') : 'Elin' }));
  }
  if (['choose', 'play'].indexOf(st.phase) !== -1){ A.appendChild(el('span', { class: 'tm', id: 'tm' })); tick(); }
  var L = st.phase === 'play' && my ? E.legal(st, mi) : [];
  var W = H.clientWidth || window.innerWidth, cw = Math.min(74, Math.max(50, W * .15)), ov = Math.min(2, (W - 26 - h.length * cw) / Math.max(1, h.length - 1));
  h.forEach(function(c, k){
    var ok = L.indexOf(c) !== -1, e = card(c, ok ? 'ok' : (L.length ? 'no' : ''));
    if (k) e.style.marginLeft = ov + 'px';
    if (ok) e.onclick = function(){ K.act({ type: 'play', c: c }); };
    H.appendChild(e);
  });
}
function tick(){ var t = $('tm'); if (!t || !K.room) return; var st = K.room.state; var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)); t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8); }
setInterval(tick, 500);
window.addEventListener('resize', function(){ if (K.room && K.room.state.phase !== 'lobby') renderMe(K.room.state, K.myIdx()); });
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
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - K.lastChangeAt > 10000;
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
