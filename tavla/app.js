(function(){
'use strict';
var E = window.TavlaEngine, BOT = window.TavlaBot;
var ui = { sel: null, tab: 'chat' };
var K = RoomKit({ game: 'tavla', E: E, render: render, colorHex: function(k){ return k === 'siyah' ? '#c0392b' : '#f3ead8'; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '😡', '😱', '🎲', '🔥', '🤝', '👑'],
  sounds: { chk: [[260, 0, .05, 'triangle'], [180, .03, .06, 'triangle']], dice: [[220, 0, .04, 'square'], [300, .05, .04, 'square'], [180, .1, .05, 'square']] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
var NS = 'http://www.w3.org/2000/svg';
function S(tag, a, kids){ var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); (kids || []).forEach(function(c){ e.appendChild(c); }); return e; }
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var CH = ['#f3ead8', '#5a1d16'];

// ---------- Tahta ----------
function pointX(v){ if (v < 6) return 905 - 70 * v; if (v < 12) return 425 - 70 * (v - 6); if (v < 18) return 75 + 70 * (v - 12); return 555 + 70 * (v - 18); }
function isTop(v){ return v >= 12; }
function vOf(r, me){ return me === 1 ? 23 - r : r; }
function rOf(v, me){ return me === 1 ? 23 - v : v; }
function defs(svg){
  svg.appendChild(S('defs', {}, [
    grad('wood', [['0', '#8a4f24'], ['.5', '#6b3a18'], ['1', '#4a250d']], true),
    grad('felt', [['0', '#ead8b0'], ['1', '#d4bb8c']]),
    rgrad('c0', '#ffffff', '#cfc6b3'), rgrad('c1', '#8a3328', '#2b0c09'), rgrad('glow', 'rgba(255,230,140,.9)', 'rgba(255,230,140,0)')
  ]));
  function grad(id, st, diag){ var g = S('linearGradient', diag ? { id: id, x1: 0, y1: 0, x2: 1, y2: 1 } : { id: id, x1: 0, y1: 0, x2: 0, y2: 1 }); st.forEach(function(s){ g.appendChild(S('stop', { offset: s[0], 'stop-color': s[1] })); }); return g; }
  function rgrad(id, a, b){ var g = S('radialGradient', { id: id, cx: '35%', cy: '30%' }); g.appendChild(S('stop', { offset: '0', 'stop-color': a })); g.appendChild(S('stop', { offset: '1', 'stop-color': b })); return g; }
}
function checker(x, y, p, label, hl){
  var g = S('g', { class: 'chk' });
  g.appendChild(S('circle', { cx: x + 1.5, cy: y + 4, r: 29, fill: 'rgba(0,0,0,.35)' }));
  g.appendChild(S('circle', { cx: x, cy: y, r: 29, fill: 'url(#c' + p + ')', stroke: p ? '#1a0604' : '#9c9381', 'stroke-width': 2 }));
  g.appendChild(S('circle', { cx: x, cy: y, r: 19, fill: 'none', stroke: p ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.12)', 'stroke-width': 2 }));
  if (hl) g.appendChild(S('circle', { cx: x, cy: y, r: 31, fill: 'none', stroke: '#ffd166', 'stroke-width': 5 }));
  if (label){ var t = S('text', { x: x, y: y + 9, 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 900, fill: p ? '#fff' : '#3a2306', 'font-family': 'Inter,Arial' }); t.textContent = label; g.appendChild(t); }
  return g;
}
function die(x, y, n, used){
  var g = S('g', { opacity: used ? .35 : 1 });
  g.appendChild(S('rect', { x: x - 30 + 2, y: y - 30 + 5, width: 60, height: 60, rx: 12, fill: 'rgba(0,0,0,.35)' }));
  g.appendChild(S('rect', { x: x - 30, y: y - 30, width: 60, height: 60, rx: 12, fill: '#fffdf6', stroke: '#c8bfa8', 'stroke-width': 2 }));
  var P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] }[n] || [];
  P.forEach(function(q){ g.appendChild(S('circle', { cx: x + q[0] * 15, cy: y + q[1] * 15, r: 6, fill: '#a3201b' })); });
  return g;
}
function drawBoard(st, mi){
  var svg = $('bd'); svg.innerHTML = ''; defs(svg);
  var me = mi === 1 ? 1 : 0, myTurn = st.phase === 'play' && st.turn === mi;
  var L = myTurn && st.stage === 'move' ? E.legal(st) : [];
  var srcs = {}, dsts = {};
  L.forEach(function(m){ srcs[m.from] = 1; if (String(m.from) === String(ui.sel)) dsts[m.to] = 1; });
  if (ui.sel != null && !srcs[ui.sel]) ui.sel = null;
  if (ui.sel == null && myTurn && st.bar[mi] && srcs.bar) ui.sel = 'bar';
  if (ui.sel != null){ dsts = {}; L.forEach(function(m){ if (String(m.from) === String(ui.sel)) dsts[m.to] = 1; }); }
  svg.appendChild(S('rect', { x: 0, y: 0, width: 1000, height: 720, rx: 22, fill: 'url(#wood)' }));
  svg.appendChild(S('rect', { x: 36, y: 26, width: 428, height: 668, rx: 6, fill: 'url(#felt)' }));
  svg.appendChild(S('rect', { x: 516, y: 26, width: 428, height: 668, rx: 6, fill: 'url(#felt)' }));
  svg.appendChild(S('rect', { x: 464, y: 18, width: 52, height: 684, fill: '#3a1d0b' }));
  svg.appendChild(S('rect', { x: 950, y: 26, width: 44, height: 668, rx: 6, fill: '#3a1d0b' }));
  var last = st.last && st.last.moves ? st.last.moves : [];
  for (var v = 0; v < 24; v++){
    var r = rOf(v, me), x = pointX(v), top = isTop(v);
    var col = v % 2 ? '#2f5d4a' : '#7a2a24';
    var tri = S('path', { d: top ? 'M' + (x - 33) + ' 26 L' + (x + 33) + ' 26 L' + x + ' 320Z' : 'M' + (x - 33) + ' 694 L' + (x + 33) + ' 694 L' + x + ' 400Z', fill: col });
    svg.appendChild(tri);
    if (dsts[r]) svg.appendChild(S('path', { d: top ? 'M' + (x - 33) + ' 26 L' + (x + 33) + ' 26 L' + x + ' 320Z' : 'M' + (x - 33) + ' 694 L' + (x + 33) + ' 694 L' + x + ' 400Z', fill: 'rgba(255,209,102,.55)' }));
    var wasLast = last.some(function(m){ return m.to === r || m.from === r; });
    if (wasLast) svg.appendChild(S('rect', { x: x - 33, y: top ? 26 : 688, width: 66, height: 6, fill: '#ffd166' }));
    var n = st.board[r], p = n > 0 ? 0 : 1, c = Math.abs(n);
    for (var k = 0; k < Math.min(c, 5); k++){
      var y = top ? 58 + k * 56 : 662 - k * 56;
      svg.appendChild(checker(x, y, p, k === 4 && c > 5 ? '' + c : '', k === Math.min(c, 5) - 1 && String(ui.sel) === String(r)));
    }
    var hit = S('rect', { x: x - 35, y: top ? 26 : 360, width: 70, height: 334, fill: 'transparent', class: 'pt' });
    (function(r){ hit.addEventListener('click', function(){ onPoint(r); }); })(r);
    svg.appendChild(hit);
  }
  // kırık pullar (bar)
  [0, 1].forEach(function(p){
    var n = st.bar[p], mineSide = p === me;
    for (var k = 0; k < Math.min(n, 4); k++) svg.appendChild(checker(490, mineSide ? 470 + k * 50 : 250 - k * 50, p, k === 3 && n > 4 ? '' + n : '', mineSide && ui.sel === 'bar' && k === 0));
  });
  var bh = S('rect', { x: 464, y: 360, width: 52, height: 340, fill: 'transparent', class: 'pt' }); bh.addEventListener('click', function(){ onPoint('bar'); }); svg.appendChild(bh);
  // toplanan pullar
  [0, 1].forEach(function(p){
    var n = st.off[p], mineSide = p === me;
    for (var k = 0; k < n; k++) svg.appendChild(S('rect', { x: 956, y: mineSide ? 682 - k * 20 : 32 + k * 20, width: 32, height: 16, rx: 4, fill: p ? '#5a1d16' : '#f3ead8', stroke: '#000', 'stroke-opacity': .4 }));
  });
  if (dsts.off){ var oh = S('rect', { x: 948, y: 360, width: 48, height: 334, rx: 8, fill: 'rgba(255,209,102,.5)', class: 'pt' }); oh.addEventListener('click', function(){ onPoint('off'); }); svg.appendChild(oh); }
  // zarlar
  if (st.dice){
    var dx = st.turn === me ? 730 : 250, used = st.left.slice(), shown = st.dice[0] === st.dice[1] ? [st.dice[0], st.dice[0], st.dice[0], st.dice[0]] : st.dice.slice();
    var g = S('g', { class: 'dice' });
    shown.forEach(function(d, i){ var u = used.indexOf(d); var isUsed = u === -1; if (!isUsed) used.splice(u, 1); g.appendChild(die(dx + (i - (shown.length - 1) / 2) * 72, 360, d, isUsed)); });
    svg.appendChild(g);
  } else if (st.phase === 'play' && myTurn){
    var rb = S('g', { class: 'pt' });
    rb.appendChild(S('rect', { x: 640, y: 325, width: 180, height: 70, rx: 35, fill: '#ffd98a', stroke: '#7a520e', 'stroke-width': 3 }));
    var tt = S('text', { x: 730, y: 370, 'text-anchor': 'middle', 'font-size': 30, 'font-weight': 900, fill: '#3a2306', 'font-family': 'Inter,Arial' }); tt.textContent = '🎲 ZAR AT'; rb.appendChild(tt);
    rb.addEventListener('click', roll); svg.appendChild(rb);
  }
}
function onPoint(r){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase !== 'play' || st.turn !== mi || st.stage !== 'move') return;
  var L = E.legal(st);
  if (ui.sel != null){
    var m = L.filter(function(x){ return String(x.from) === String(ui.sel) && String(x.to) === String(r); });
    if (m.length){ var from = ui.sel; ui.sel = null; K.act({ type: 'move', from: from, to: r }).then(function(ok){ if (ok) K.sfx('chk'); }); return; }
  }
  if (L.some(function(x){ return String(x.from) === String(r); })){ ui.sel = r; drawBoard(st, mi); return; }
  // tek dokunuşla: yalnız tek hedef varsa direkt oyna
  ui.sel = null; drawBoard(st, mi);
}
function roll(){ K.act({ type: 'roll' }).then(function(ok){ if (ok) K.sfx('dice'); }); }

// ---------- Ekranlar ----------
function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  if (prev && prev.turn !== st.turn) ui.sel = null;
  renderTop(st, mi); drawBoard(st, mi); renderBottom(st, mi); renderLog(st);
  if (prev && st.rollId !== prev.rollId && st.turn !== mi) K.sfx('dice');
  if (prev && prev.turn !== st.turn && st.turn === mi && st.phase === 'play'){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(30); } catch(e){} }
  if (st.phase === 'gameover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || st.players.length >= 2);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { style: 'width:22px;height:22px;border-radius:50%;background:' + CH[i] + ';border:2px solid #000' }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') + (p.bot ? ' · ' + p.level : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  if (st.players.length < 2) ul.appendChild(el('li', { class: 'muted' }, [ '⏳ Rakip bekleniyor… linki paylaş ya da bota karşı oyna' ]));
  $('addBotBtn').classList.toggle('hidden', !host || st.players.length >= 2);
  var bot = st.players[1] && st.players[1].bot;
  $('lvlSeg').classList.toggle('hidden', !bot || !host); if (bot) segOn('lvlSeg', 'data-l', st.players[1].level, host);
  segOn('targetSeg', 'data-t', st.settings.target, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = st.players.length < 2;
  $('waitNote').textContent = host ? '' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderTop(st, mi){
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · Maç ' + st.settings.target + ' sayıya · ' + st.gameNo + '. oyun';
  var box = $('pl'); box.innerHTML = '';
  var order = mi === 1 ? [1, 0] : [0, 1];
  order.forEach(function(i){
    var p = st.players[i]; if (!p) return;
    box.appendChild(el('div', { class: 'pcard' + (st.turn === i && st.phase === 'play' ? ' cur' : '') }, [ el('span', { class: 'chk', style: 'background:radial-gradient(circle at 35% 30%,' + (i ? '#8a3328,#2b0c09' : '#fff,#cfc6b3') + ')' }),
      el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: p.name + (i === mi ? ' (sen)' : '') }), el('small', { text: 'Kalan yol ' + E.pips(st, i) + ' · toplanan ' + st.off[i] + '/15' }) ]), el('span', { class: 'sc', text: p.score || 0 }) ]));
  });
}
function renderBottom(st, mi){
  var B = $('bottom'); B.innerHTML = '';
  var myTurn = st.phase === 'play' && st.turn === mi, txt = '';
  if (mi < 0) txt = '👀 İzliyorsun';
  else if (st.phase !== 'play') txt = '';
  else if (!myTurn) txt = st.players[st.turn].name + ' oynuyor…';
  else if (st.stage === 'roll') txt = '🎲 Sıra sende! Zar at.';
  else if (st.stage === 'move') txt = st.bar[mi] ? '💥 Önce kırık pulunu oyuna sok.' : ui.sel != null ? 'Altın renkli yere dokun.' : 'Oynamak istediğin pula dokun. Kalan zar: ' + st.left.join(', ');
  else txt = (st.moves || []).length ? '✅ Hamlen bitti. Onayla ya da geri al.' : '🚫 Oynayacak hamlen yok.';
  B.appendChild(el('span', { class: 'grow', text: txt }));
  if (myTurn && st.stage === 'roll') B.appendChild(el('button', { class: 'primary', text: '🎲 Zar at', onclick: roll }));
  if (myTurn && st.snap && (st.moves || []).length) B.appendChild(el('button', { text: '↩ Geri al', onclick: function(){ ui.sel = null; K.act({ type: 'undo' }); } }));
  if (myTurn && (st.stage === 'done' || (st.stage === 'move' && !E.legal(st).length))) B.appendChild(el('button', { class: 'primary', text: '✔ Bitir', onclick: function(){ K.act({ type: 'end' }); } }));
  if (st.phase === 'play') B.appendChild(el('span', { class: 'tm', id: 'tm' }));
  tick();
}
function tick(){ var t = $('tm'); if (!t || !K.room) return; var st = K.room.state; var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)); t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 10); }
setInterval(tick, 500);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function renderResult(st, mi, prev){
  var key = st.phase + st.gameNo; if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('tavla', K.room.code + ':' + st.log[st.log.length - 1].t, st.winner === mi); } catch(e){}
  var r = st.result || {}, w = st.players[r.w] || {}, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Maç bitti' : '🏁 Oyun bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { class: 'big', text: (r.mars ? '💥 MARS! ' : '') + w.name + (st.phase === 'over' ? ' maçı kazandı!' : ' kazandı (+' + r.pts + ')') }));
  b.appendChild(el('div', { style: 'text-align:center;font-size:30px;font-weight:900;margin:10px 0' }, [ st.players[0].name + ' ' + (st.players[0].score || 0) + ' – ' + (st.players[1].score || 0) + ' ' + st.players[1].name ]));
  var row = el('div', { class: 'row', style: 'justify-content:center' });
  if (st.phase === 'gameover') row.appendChild(el('button', { class: 'primary', text: '▶ Sonraki oyun', onclick: function(){ K.act({ type: 'next' }); } }));
  else K.overButtons(row);
  b.appendChild(row);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); }, prev && prev.phase === 'play' ? 900 : 0);
  if (prev && prev.phase === 'play') K.sfx(r.w === mi ? 'good' : 'bad');
}

// ---------- Botlar ve süre ----------
var botAt = 0, botPlan = null;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state; if (st.phase !== 'play') { if (st.phase === 'gameover' && Date.now() - st.log[st.log.length - 1].t > 15000 && st.hostId === K.pid) K.act({ type: 'next' }); return; }
  var mi = K.myIdx(st), host = st.hostId === K.pid, idle = Date.now() - K.lastChangeAt > 12000;
  if (!host && !idle) return;
  if (Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 5000)){ K.act({ type: 'timeout' }); return; }
  var p = st.players[st.turn]; if (!p.bot || Date.now() < botAt) return;
  if (st.stage === 'roll'){ K.act({ type: 'roll' }, p.id); botAt = Date.now() + 900; botPlan = null; return; }
  if (st.stage === 'move'){
    if (!botPlan || botPlan.id !== st.rollId) botPlan = { id: st.rollId, path: BOT.plan(st) };
    var m = botPlan.path.shift();
    if (m){ K.act({ type: 'move', from: m.from, to: m.to }, p.id); K.sfx('chk'); botAt = Date.now() + 650; return; }
  }
  K.act({ type: 'end' }, p.id); botAt = Date.now() + 600;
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
  l.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: function(){ K.share('Tavla', '🎲 Tavla atalım mı? Masaya gel!'); } }));
  if (st.hostId === K.pid) l.appendChild(el('button', { style: 'width:100%', text: '🎲 Bu odada başka oyuna geç', onclick: function(){ $('menu').classList.add('hidden'); K.switchGame(); } }));
  if (host && st.phase !== 'over'){ st.players.forEach(function(p, i){ if (i !== mi && !p.bot) l.appendChild(el('button', { style: 'width:100%', text: '⛔ ' + p.name + ' oyundan at', onclick: function(){ if (confirm(p.name + ' atılsın mı? Yerine bot oynar.')){ K.act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); }); }
  if (mi >= 0 && st.phase === 'play') l.appendChild(el('button', { style: 'width:100%', text: '🚪 Masadan kalk (yerine bot oynar)', onclick: function(){ if (confirm('Emin misin?')){ K.act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
  l.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:10px', text: '← Ahbap Masası' }));
  box.appendChild(l); $('menu').classList.remove('hidden');
};
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Tavla nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Amaç 15 pulunu da kendi evine (sağ alt köşe) getirip ilk toplayan olmak.</p><h3>🎲 Zar ve hamle</h3><p>Zar atınca her zar ayrı bir hamledir. Bir pula dokun, gidebileceği yerler altın renkte yanar, oraya dokun. Çift atarsan (düşeş, dü beş…) dört kez oynarsın.</p><h3>🚪 Kapı ve kırma</h3><ul><li>Rakibin 2 ya da daha fazla pulu olan haneye giremezsin (kapı).</li><li>Tek pulun üstüne gelirsen onu <b>kırarsın</b>; kırılan pul ortaya (bara) gider ve önce onu oyuna sokmak gerekir.</li></ul><h3>🏁 Toplama ve mars</h3><p>Bütün pulların evine gelince toplamaya başlarsın. Rakibin hiç pul toplamadan bitirirsen <b>MARS</b> olur ve 2 sayı alırsın.</p><h3>💡 Kurallar</h3><ul><li>Oynayabildiğin kadar zar oynamak zorundasın; sadece biri oynanabiliyorsa büyüğü oynanır (sistem bunu kendisi kontrol eder).</li><li>Yanlış oynadıysan "Geri al" ile turun başına dönebilirsin; "Bitir"e basınca sıra geçer.</li><li>Her tur için 60 saniyen var.</li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Tavla', '🎲 Tavla atalım mı? Masaya gel!'); };
$('copyBtn').onclick = K.copy;
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot', level: 'orta' }); };
$('lvlSeg').onclick = function(e){ var l = e.target.getAttribute('data-l'); if (l) K.act({ type: 'settings', level: l }); };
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
