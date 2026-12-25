(function(){
'use strict';
var E = window.OkeyEngine, BOT = window.OkeyBot;
var ui = { tab: 'chat', sel: null, slots: null, slotKey: null, want: null, srcRect: null };
var K = RoomKit({ game: 'okey', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  bubble: seatBubble,
  sounds: { play: [[300, 0, .05, 'square'], [200, .03, .06, 'square']], win: [[660, 0, .1], [880, .1, .1], [1100, .2, .25]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var SVGNS = 'http://www.w3.org/2000/svg';
function clover(){
  var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 40 40');
  s.innerHTML = '<g fill="currentColor"><circle cx="20" cy="11" r="7.5"/><circle cx="11" cy="20" r="7.5"/><circle cx="29" cy="20" r="7.5"/><circle cx="20" cy="29" r="7.5"/><circle cx="20" cy="20" r="5" fill="#fffef6"/><circle cx="20" cy="20" r="2.6"/></g>';
  return s;
}
function tile(st, id, cls){
  if (id == null) return el('div', { class: 'tile back' + (cls ? ' ' + cls : '') });
  if (id >= 104){ var f = el('div', { class: 'tile fake' + (cls ? ' ' + cls : ''), title: 'Sahte okey' }); f.appendChild(clover()); f.appendChild(el('small', { text: 'OKEY' })); return f; }
  var jk = E.isJoker(st, id);
  return el('div', { class: 'tile c' + E.col(id) + (jk ? ' jk' : '') + (cls ? ' ' + cls : ''), title: E.tname(st, id) }, [ el('b', { text: String(E.num(id)) }), el('i') ]);
}
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1250); }
function seatIdx(st, mi){ var me = mi >= 0 ? mi : 0; return function(i){ return (i - me + 4) % 4; }; } // 0 ben, 1 sağ, 2 karşı, 3 sol
function pileEl(st, mi, i){ return $('pile' + seatIdx(st, mi)(i)); }
function seatEl(st, mi, i){ var k = seatIdx(st, mi)(i); return k === 0 ? $('meplate') : $('seat' + k); }

// ---------- Sesler: gerçekçi taş "tak" sesi ----------
var AC = null;
function tak(v, delay){
  if (!K.soundOn()) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    var t = AC.currentTime + (delay || 0), len = .06, sr = AC.sampleRate;
    var buf = AC.createBuffer(1, Math.floor(sr * len), sr), d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 7);
    var src = AC.createBufferSource(); src.buffer = buf;
    var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 900; bp.Q.value = 1.4;
    var g = AC.createGain(); g.gain.value = .85 * (v || 1);
    src.connect(bp); bp.connect(g); g.connect(AC.destination); src.start(t);
    var o = AC.createOscillator(), g2 = AC.createGain();
    o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(80, t + .07);
    g2.gain.setValueAtTime(.22 * (v || 1), t); g2.gain.exponentialRampToValueAtTime(.0005, t + .09);
    o.connect(g2); g2.connect(AC.destination); o.start(t); o.stop(t + .11);
  } catch(e){}
}
function shuffleSound(){ for (var i = 0; i < 14; i++) tak(.35 + Math.random() * .4, i * .045 + Math.random() * .03); }

// ---------- Koltuk yanında konuşma balonu ----------
function seatBubble(name, color, e, txt){
  var st = K.room && K.room.state; if (!st || $('game').classList.contains('hidden')) return false;
  var mi = K.myIdx(st), idx = -1;
  st.players.forEach(function(p, i){ if (p.name === name) idx = i; });
  if (idx < 0) return false;
  var k = seatIdx(st, mi)(idx), host = seatEl(st, mi, idx); if (!host) return false;
  var av = host.querySelector('.avw') || host, r = av.getBoundingClientRect();
  var b = el('div', { class: 'sb ' + (txt ? '' : 'e ') + (k === 2 ? 'up' : k === 3 ? 'lft' : k === 1 ? 'rgt' : 'down'), text: txt || e });
  document.body.appendChild(b);
  var w = b.offsetWidth, h = b.offsetHeight, x, y;
  if (k === 2){ x = r.left + r.width / 2 - w / 2; y = r.bottom + 10; }
  else if (k === 3){ x = r.right + 10; y = r.top + r.height / 2 - h / 2; }
  else if (k === 1){ x = r.left - w - 10; y = r.top + r.height / 2 - h / 2; }
  else { x = r.left; y = r.top - h - 10; }
  b.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + 'px'; b.style.top = Math.max(6, y) + 'px';
  setTimeout(function(){ b.style.transition = 'opacity .3s'; b.style.opacity = '0'; setTimeout(function(){ b.remove(); }, 320); }, txt ? 3600 : 2200);
  if (e === '💬') tak(.2);
  return true;
}

// ---------- Uçan taş animasyonu ----------
function fly(node, from, to, done){
  if (!from || !to || !from.width || matchMedia('(prefers-reduced-motion: reduce)').matches){ done && done(); return; }
  var L = $('fly'); node.style.setProperty('--tw', from.width + 'px'); node.style.left = from.left + 'px'; node.style.top = from.top + 'px';
  L.appendChild(node);
  var sx = to.width / from.width, dx = to.left - from.left, dy = to.top - from.top;
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ node.style.transformOrigin = '0 0'; node.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ') rotate(' + (Math.random() * 10 - 5) + 'deg)'; }); });
  setTimeout(function(){ node.remove(); done && done(); }, 450);
}
function rectOf(node){ return node ? node.getBoundingClientRect() : null; }
function tileRect(container){ var t = container && container.querySelector('.tile:last-child'); return rectOf(t || container); }
function animateLast(st, prev, mi){
  var l = st.last; if (!l) return;
  var i = l.i, mine = i === mi;
  if (l.kind === 'at' || l.kind === 'bitir'){
    var pile = pileEl(st, mi, i), top = pile && pile.querySelector('.slotp .tile:last-child');
    var from = mine && ui.srcRect ? ui.srcRect : tileRect(seatEl(st, mi, i).querySelector('.mini') || seatEl(st, mi, i));
    ui.srcRect = null;
    if (top){ top.style.visibility = 'hidden'; fly(tile(st, l.id), from, rectOf(top), function(){ top.style.visibility = ''; tak(1); }); } else tak(1);
  } else {
    var src = l.kind === 'orta' ? tileRect($('deck')) : (function(){ var pv = prev && prev.disc ? pileEl(st, mi, (i + 3) % 4) : null; return rectOf(pv && pv.querySelector('.slotp')); })();
    var dst, hideEl = null;
    if (mine){ hideEl = document.querySelector('#rack .tile.new') || null; dst = rectOf(hideEl); }
    else dst = tileRect(seatEl(st, mi, i).querySelector('.mini'));
    if (hideEl) hideEl.style.visibility = 'hidden';
    var node = l.kind === 'sol' && l.id != null ? tile(st, l.id) : (mine && st.drawn != null && hideEl ? tile(st, st.drawn) : tile(st, null));
    fly(node, src, dst, function(){ if (hideEl) hideEl.style.visibility = ''; tak(.55); });
  }
}

// ---------- Istaka düzeni (sadece bu cihazda) ----------
function loadSlots(st, h){
  var key = 'okey_rack_' + K.room.code + '_' + st.hk;
  if (ui.slotKey !== key){
    ui.slotKey = key; ui.sel = null;
    try { ui.slots = JSON.parse(store(key) || 'null'); } catch(e){ ui.slots = null; }
    if (!ui.slots || ui.slots.length !== 30){ ui.slots = new Array(30).fill(null); arrange('seri', st, h); }
  }
  ui.slots = ui.slots.map(function(x){ return x != null && h.indexOf(x) !== -1 ? x : null; });
  h.forEach(function(id){
    if (ui.slots.indexOf(id) !== -1) return;
    var k;
    if (ui.want != null && ui.slots[ui.want] == null) k = ui.want;
    else { var last = -1; ui.slots.forEach(function(x, j){ if (x != null) last = j; }); k = ui.slots.indexOf(null, last + 1); if (k === -1) k = ui.slots.indexOf(null); }
    ui.slots[k] = id; ui.fresh = id; ui.want = null;
  });
  store(key, JSON.stringify(ui.slots));
}
function groupsOf(mode, st, h){
  var v = function(id){ return E.isJoker(st, id) ? { c: 9, n: 99 } : E.val(st, id); };
  var groups = [];
  if (mode === 'cift'){
    var by = {}; h.forEach(function(id){ var w = v(id), k = w.c + ':' + w.n; (by[k] = by[k] || []).push(id); });
    Object.keys(by).sort(function(a, b){ return by[b].length - by[a].length; }).forEach(function(k){ groups.push(by[k]); });
  } else {
    var jk = h.filter(function(id){ return E.isJoker(st, id); }), rest = h.filter(function(id){ return !E.isJoker(st, id); });
    var byN = {}; rest.forEach(function(id){ var w = v(id); (byN[w.n] = byN[w.n] || {}); if (!byN[w.n][w.c]) byN[w.n][w.c] = id; });
    var used = {}, byC = [[], [], [], []]; rest.forEach(function(id){ byC[v(id).c].push(id); });
    byC.forEach(function(arr){
      arr.sort(function(a, b){ return v(a).n - v(b).n; });
      var run = [];
      arr.forEach(function(id){
        if (run.length && v(id).n === v(run[run.length - 1]).n) return;
        if (run.length && v(id).n !== v(run[run.length - 1]).n + 1){ if (run.length >= 3){ groups.push(run); run.forEach(function(x){ used[x] = 1; }); } run = []; }
        run.push(id);
      });
      if (run.length >= 3){ groups.push(run); run.forEach(function(x){ used[x] = 1; }); }
    });
    Object.keys(byN).forEach(function(n){ var g = Object.keys(byN[n]).map(function(c){ return byN[n][c]; }).filter(function(x){ return !used[x]; }); if (g.length >= 3){ groups.push(g); g.forEach(function(x){ used[x] = 1; }); } });
    var left = rest.filter(function(x){ return !used[x]; }).sort(function(a, b){ var x = v(a), y = v(b); return x.c - y.c || x.n - y.n; });
    var cur = []; left.forEach(function(id){ if (cur.length && v(cur[0]).c !== v(id).c){ groups.push(cur); cur = []; } cur.push(id); }); if (cur.length) groups.push(cur);
    if (jk.length) groups.push(jk);
  }
  return groups;
}
function arrange(mode, st, h){
  var groups = groupsOf(mode, st, h);
  var slots = new Array(30).fill(null), pos = 0;
  groups.forEach(function(g){
    var row = pos < 15 ? 0 : 1, end = row === 0 ? 15 : 30;
    if (pos + g.length > end && row === 0) pos = 15;
    g.forEach(function(id){ if (pos < 30) slots[pos++] = id; else slots[slots.indexOf(null)] = id; });
    if (pos < 30 && pos !== 15) pos++;
  });
  h.forEach(function(id){ if (slots.indexOf(id) === -1) slots[slots.indexOf(null)] = id; });
  ui.slots = slots; ui.sel = null;
  if (ui.slotKey) store(ui.slotKey, JSON.stringify(slots));
}
function moveTo(id, j){ // taşı j yuvasına koy; doluysa sırayı kaydır
  var S = ui.slots, from = S.indexOf(id); if (from === -1 || from === j) return;
  S[from] = null;
  if (S[j] == null){ S[j] = id; }
  else {
    var r0 = j < 15 ? 0 : 15, r1 = r0 + 15, e = -1, best = 99;
    for (var x = r0; x < r1; x++) if (S[x] == null && Math.abs(x - j) < best){ best = Math.abs(x - j); e = x; }
    if (e === -1){ S[from] = S[j]; S[j] = id; }
    else if (e > j){ for (var y = e; y > j; y--) S[y] = S[y - 1]; S[j] = id; }
    else { for (var z = e; z < j; z++) S[z] = S[z + 1]; S[j] = id; }
  }
  store(ui.slotKey, JSON.stringify(S)); tak(.3);
}

// ---------- Sürükle bırak ----------
var drag = null;
function beginDrag(e, srcEl, o){
  if (e.button != null && e.button > 0) return;
  drag = { x0: e.clientX, y0: e.clientY, src: srcEl, moved: false, o: o };
}
function targetAt(x, y){
  var t = document.elementFromPoint(x, y); if (!t) return {};
  var s = t.closest('#rack .slot'); if (s) return { slot: +s.getAttribute('data-k'), el: s };
  if (t.closest('#pile0')) return { pile: true, el: $('pile0') };
  return {};
}
document.addEventListener('pointermove', function(e){
  if (!drag) return;
  if (!drag.moved){
    if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 8) return;
    drag.moved = true;
    var r = drag.src.getBoundingClientRect();
    drag.g = drag.src.cloneNode(true); drag.g.classList.remove('sel', 'new', 'fin'); drag.g.classList.add('ghost');
    drag.g.style.setProperty('--tw', r.width + 'px'); drag.w = r.width; drag.h = r.height;
    document.body.appendChild(drag.g); drag.src.classList.add('dragsrc'); tak(.25);
  }
  drag.g.style.left = (e.clientX - drag.w / 2) + 'px'; drag.g.style.top = (e.clientY - drag.h * .7) + 'px';
  var t = targetAt(e.clientX, e.clientY);
  document.querySelectorAll('#rack .slot.over,.pile.drop').forEach(function(x){ x.classList.remove('over', 'drop'); });
  if (t.slot != null) t.el.classList.add('over');
  if (t.pile && drag.o.canPile) t.el.classList.add('drop');
}, { passive: true });
function endDrag(e){
  if (!drag) return; var d = drag; drag = null;
  document.querySelectorAll('#rack .slot.over,.pile.drop').forEach(function(x){ x.classList.remove('over', 'drop'); });
  if (d.g){ d.g.remove(); d.src.classList.remove('dragsrc'); }
  if (!d.moved){ d.o.tap && d.o.tap(); return; }
  var t = e && e.type !== 'pointercancel' ? targetAt(e.clientX, e.clientY) : {};
  if (d.g) ui.srcRect = d.g.getBoundingClientRect();
  d.o.drop && d.o.drop(t);
}
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);

// ---------- Çizim ----------
function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  var ok = E.okeyOf(st.ind), tt = $('topTxt'); tt.innerHTML = '';
  tt.appendChild(document.createTextNode('Oda ' + K.room.code + ' · ' + st.handNo + '. el · '));
  var chip = el('span', { class: 'okchip' }, [ document.createTextNode('Okey:') ]);
  var okId = ok.c * 26 + (ok.n - 1); var ot = tile(st, okId, ''); ot.style.setProperty('--tw', '17px'); ot.style.verticalAlign = 'middle'; ot.classList.remove('jk'); chip.appendChild(ot);
  tt.appendChild(chip);
  renderSeats(st, mi); renderCenter(st, mi); renderMe(st, mi); renderLog(st);
  var changed = prev && st.last && (!prev.last || prev.last.t !== st.last.t);
  if (changed && prev.handNo === st.handNo){
    if (st.last.kind === 'bitir'){ fx('OKEY!'); K.sfx('win'); try { navigator.vibrate && navigator.vibrate([40, 40, 80]); } catch(e){} }
    animateLast(st, prev, mi);
  }
  if (prev && prev.handNo !== st.handNo && st.phase === 'play') shuffleSound();
  if (prev && st.gost && !prev.gost) fx('GÖSTERGE!');
  if (prev && (prev.turn !== st.turn || prev.phase !== st.phase) && st.turn === mi && st.phase === 'play'){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.kura && st.handNo === 1 && ui.kuraShown !== st.kura.t && Date.now() - st.kura.t < 8000) showKura(st, mi);
  if (st.phase === 'handover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 4);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { class: 'av', text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  for (var e = n; e < 4; e++) ul.appendChild(el('li', { class: 'empty', text: '🪑 Boş sandalye' }));
  $('addBotBtn').classList.toggle('hidden', !host || n >= 4);
  segOn('targetSeg', 'data-t', st.settings.start, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n !== 4;
  $('startBtn').textContent = n < 4 ? (4 - n) + ' kişi eksik · bot ekleyebilirsin' : 'Oyunu Başlat 🀄';
  $('waitNote').textContent = host ? 'Herkes ' + st.settings.start + ' puanla başlar. Eli bitiren olunca diğerleri 2 puan kaybeder.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function avatar(st, i){
  var p = st.players[i];
  return el('div', { class: 'avw' }, [ el('div', { class: 'ring' }), el('div', { class: 'face', text: p.av }), el('div', { class: 'sc', text: st.score ? st.score[i] : '' }) ]);
}
function renderSeats(st, mi){
  var me = mi >= 0 ? mi : 0;
  [1, 2, 3].forEach(function(k){
    var i = (me + k) % 4, p = st.players[i], box = $('seat' + k), cur = st.turn === i && st.phase === 'play';
    box.className = 'seat ' + (k === 2 ? 's-top' : k === 3 ? 's-left' : 's-right') + (cur ? ' cur' : '') + (p.bot ? ' bot' : '');
    box.innerHTML = '';
    var n = st.n[i] || 0, mini = el('div', { class: 'mini' });
    for (var x = 0; x < Math.min(n, 15); x++) mini.appendChild(el('i'));
    box.appendChild(avatar(st, i));
    box.appendChild(el('div', { class: 'plate' }, [ el('b', { text: p.name }), el('small', { text: cur ? (st.step === 'draw' ? 'çekiyor…' : 'atıyor…') : n + ' taş' }) ]));
    box.appendChild(mini);
  });
  for (var k = 0; k < 4; k++){
    var i = (me + k) % 4, d = st.disc[i] || [], pile = $('pile' + k); pile.innerHTML = '';
    var sp = el('div', { class: 'slotp' });
    if (d.length > 1) sp.appendChild(tile(st, d[d.length - 2], 'under'));
    if (d.length) sp.appendChild(tile(st, d[d.length - 1]));
    pile.appendChild(sp);
    pile.appendChild(el('span', { class: 'lab', text: k === 0 ? 'Buraya at' : k === 3 ? 'Soldan al' : st.players[i].name.replace(/^Bot /, '') }));
    pile.classList.remove('can');
  }
}
function renderCenter(st, mi){
  var my = mi >= 0 && st.phase === 'play' && st.turn === mi, me = mi >= 0 ? mi : 0;
  var D = $('deck'); D.innerHTML = ''; D.className = 'deck' + (my && st.step === 'draw' && st.cn ? ' can' : '');
  var layers = Math.min(4, Math.ceil((st.cn || 0) / 12));
  for (var x = 0; x < layers; x++){ var t = tile(st, null); t.style.top = (8 - x * 3) + 'px'; t.style.left = (x * 1.5) + 'px'; D.appendChild(t); }
  D.appendChild(el('span', { class: 'cnt', text: (st.cn || 0) + ' taş' }));
  D.onpointerdown = function(e){ if (!(my && st.step === 'draw' && st.cn)) return; var top = D.querySelector('.tile:last-of-type'); if (!top) return; beginDrag(e, top, { tap: function(){ K.act({ type: 'drawCenter' }); }, drop: function(t){ if (t.slot != null && ui.slots[t.slot] == null) ui.want = t.slot; K.act({ type: 'drawCenter' }); } }); };
  var I = $('indBox'); I.innerHTML = ''; I.appendChild(tile(st, st.ind)); I.appendChild(el('span', { class: 'lab', text: 'Gösterge' }));
  var L = $('pile3'), lt = (st.disc[(me + 3) % 4] || []).slice(-1)[0];
  if (my && st.step === 'draw' && lt != null){
    L.classList.add('can');
    L.onpointerdown = function(e){ var t = L.querySelector('.slotp .tile:last-child'); if (!t) return; beginDrag(e, t, { tap: function(){ K.act({ type: 'drawLeft' }); }, drop: function(tg){ if (tg.slot != null && ui.slots[tg.slot] == null) ui.want = tg.slot; K.act({ type: 'drawLeft' }); } }); };
  } else L.onpointerdown = null;
  var P = $('pile0');
  if (my && st.step === 'discard' && ui.sel != null) P.classList.add('can');
  P.onclick = function(){ var s = K.room.state; if (mi >= 0 && s.phase === 'play' && s.turn === mi && s.step === 'discard' && ui.sel != null){ var tEl = document.querySelector('#rack .tile.sel'); ui.srcRect = rectOf(tEl); doDiscard(s, mi); } };
  var s = $('status'); s.className = 'status' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🧮 El bitti' : my ? (st.step === 'draw' ? 'Sıra sende: taş çek' : 'Sıra sende: bir taş at ↘') : st.players[st.turn].name + (st.step === 'draw' ? ' taş çekiyor…' : ' taş atıyor…');
}
function finishers(st, h){ if (h.length !== 15) return []; return h.filter(function(id){ return E.canFinishWith(st, h, id); }); }
function doDiscard(st, mi, id){
  var h = E.hand(st, mi); id = id != null ? id : ui.sel; if (id == null) return;
  var fin = E.canFinishWith(st, h, id);
  K.act({ type: fin ? 'finish' : 'discard', id: id }); ui.sel = null;
}
function renderMe(st, mi){
  var A = $('acts'), R = $('rack'), M = $('meplate'); A.innerHTML = ''; R.innerHTML = ''; M.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); $('fbar').classList.add('hidden'); return; }
  var h = E.hand(st, mi), my = st.phase === 'play' && st.turn === mi;
  M.className = 'meplate' + (my ? ' cur' : '');
  M.appendChild(avatar(st, mi));
  M.appendChild(el('div', { class: 'nmb' }, [ document.createTextNode(st.players[mi].name), el('small', { text: my ? (st.step === 'draw' ? 'Sıra sende: taş çek' : 'Sıra sende: taş at') : h.length + ' taş' }) ]));
  loadSlots(st, h);
  if (ui.sel != null && h.indexOf(ui.sel) === -1) ui.sel = null;
  var fins = my && st.step === 'discard' ? finishers(st, h) : [];
  $('fbar').classList.toggle('hidden', !fins.length);
  if (fins.length) $('fbar').textContent = '🎉 Elin bitiyor! Yeşil çerçeveli taşı seç ve "Bitir"e bas';
  A.appendChild(el('button', { class: 'small', text: '🔢 Seri diz', onclick: function(){ arrange('seri', st, E.hand(st, mi)); shuffleSound(); renderMe(K.room.state, mi); } }));
  A.appendChild(el('button', { class: 'small', text: '👯 Çift diz', onclick: function(){ arrange('cift', st, E.hand(st, mi)); shuffleSound(); renderMe(K.room.state, mi); } }));
  if (st.phase === 'play' && !st.acted[mi] && !st.gost && h.some(function(x){ return x < 104 && E.col(x) === E.col(st.ind) && E.num(x) === E.num(st.ind); }))
    A.appendChild(el('button', { class: 'small primary', text: '👁 Gösterge göster', onclick: function(){ K.act({ type: 'gosterge' }); } }));
  if (st.phase === 'play'){ A.appendChild(el('span', { class: 'tm', id: 'tm' })); }
  if (my && st.step === 'discard'){
    var canFin = ui.sel != null && fins.indexOf(ui.sel) !== -1;
    A.appendChild(el('button', { class: 'small primary', text: canFin ? '🎉 Bitir' : '⬇ At', disabled: ui.sel == null ? 'disabled' : null, onclick: function(){ ui.srcRect = rectOf(document.querySelector('#rack .tile.sel')); doDiscard(K.room.state, mi); } }));
  }
  ui.slots.forEach(function(id, k){
    var slot = el('div', { class: 'slot' + (ui.sel != null && id == null ? ' tgt' : ''), 'data-k': k });
    slot.onclick = function(){
      if (id == null && ui.sel != null){ moveTo(ui.sel, k); ui.sel = null; renderMe(K.room.state, mi); renderCenter(K.room.state, mi); }
    };
    if (id != null){
      var t = tile(st, id, (ui.sel === id ? 'sel' : '') + (fins.indexOf(id) !== -1 ? ' fin' : '') + (ui.fresh === id ? ' new' : ''));
      t.onpointerdown = function(e){
        beginDrag(e, t, {
          canPile: my && st.step === 'discard',
          tap: function(){
            var s2 = K.room.state;
            if (ui.sel === id){ // ikinci dokunuş: sıradaysan at
              if (s2.phase === 'play' && s2.turn === mi && s2.step === 'discard'){ ui.srcRect = rectOf(t); doDiscard(s2, mi, id); return; }
              ui.sel = null;
            } else if (ui.sel != null && ui.slots.indexOf(ui.sel) !== -1){ moveTo(ui.sel, k); ui.sel = null; }
            else { ui.sel = id; tak(.15); }
            renderMe(K.room.state, mi); renderCenter(K.room.state, mi);
          },
          drop: function(tg){
            var s2 = K.room.state;
            if (tg.pile && s2.phase === 'play' && s2.turn === mi && s2.step === 'discard'){ doDiscard(s2, mi, id); return; }
            if (tg.slot != null) moveTo(id, tg.slot);
            ui.sel = null; renderMe(K.room.state, mi); renderCenter(K.room.state, mi);
          }
        });
      };
      slot.appendChild(t);
    }
    R.appendChild(slot);
  });
  ui.fresh = null; tick();
}
function tick(){
  if (!K.room) return; var st = K.room.state; if (!st || st.phase !== 'play') return;
  var leftMs = Math.max(0, st.turnAt + E.TURN_MS - Date.now()), left = Math.ceil(leftMs / 1000), p = leftMs / E.TURN_MS;
  var t = $('tm'); if (t){ t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8 && st.turn === K.myIdx(st)); }
  var cur = document.querySelector('.seat.cur .avw, .meplate.cur .avw');
  if (cur){ cur.style.setProperty('--p', p.toFixed(3)); cur.style.setProperty('--rc', p < .25 ? '#ff6b6b' : p < .5 ? '#ffb347' : '#ffcf5a'); }
}
setInterval(tick, 250);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }

// ---------- Kura, puan cetveli, sonuç ----------
function showKura(st, mi){
  ui.kuraShown = st.kura.t; var K0 = $('kura'); K0.innerHTML = '';
  var row = el('div', { class: 'row4' });
  st.players.forEach(function(p, i){ row.appendChild(el('div', { class: 'k' + (i === st.kura.w ? ' w' : '') }, [ el('span', { text: p.av + ' ' + p.name }), tile(st, st.kura.ids[i]) ])); });
  K0.appendChild(el('div', { class: 'box' }, [ el('h2', { text: '🎲 Kura' }), el('div', { class: 'muted', text: 'Herkes bir taş çekti, en büyüğü çeken başlar.' }), row, el('b', { text: '👑 ' + st.players[st.kura.w].name + ' başlıyor!' }) ]));
  K0.classList.remove('hidden'); shuffleSound();
  K0.onclick = function(){ K0.classList.add('hidden'); };
  setTimeout(function(){ K0.classList.add('hidden'); }, 3600);
}
function openSheet(){
  var st = K.room && K.room.state; if (!st || !st.score) return;
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📋 Puan cetveli' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  var tb = el('table', { class: 'rt' }), hr = el('tr', null, [ el('th', { text: 'El' }) ]);
  st.players.forEach(function(p){ hr.appendChild(el('th', { text: p.av + ' ' + p.name.replace(/^Bot /, '') })); }); tb.appendChild(hr);
  tb.appendChild(el('tr', null, [ el('td', { text: 'Başlangıç' }) ].concat(st.players.map(function(){ return el('td', { text: st.settings.start }); }))));
  (st.hist || []).forEach(function(h){
    var why = h.type === 'gosterge' ? ' 👁' : h.w == null ? ' 🀫' : (h.type === 'cift' ? ' 👯' : '') + (h.joker ? ' ★' : '');
    tb.appendChild(el('tr', null, [ el('td', { text: h.no + '.' + why }) ].concat(h.d.map(function(x, i){ return el('td', { class: x < 0 ? 'neg' : '', text: x < 0 ? String(x) : (h.w === i ? '✓' : '·') }); }))));
  });
  tb.appendChild(el('tr', { class: 'tot' }, [ el('td', { text: 'Toplam' }) ].concat(st.score.map(function(x){ return el('td', { text: x }); }))));
  b.appendChild(tb);
  b.appendChild(el('p', { class: 'muted', style: 'font-size:12.5px', text: '✓ eli bitiren · 👯 çiftten · ★ okey atarak · 👁 gösterge · 🀫 berabere' }));
  $('guide').classList.remove('hidden');
}
function sortedHand(st, id){ return E.hand(st, id).slice().sort(function(a, b){ var x = E.val(st, a), y = E.val(st, b); return (E.isJoker(st, a) - E.isJoker(st, b)) || x.c - y.c || x.n - y.n; }); }
function renderResult(st, mi, prev){
  var key = st.phase + st.handNo + (st.gost ? 'g' : ''); if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('okey', K.room.code + ':' + st.log[st.log.length - 1].t, mi === st.winner); } catch(e){}
  var r = st.handRes || {}, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🧮 ' + st.handNo + '. el bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  var hero = st.phase === 'over' ? st.winner : r.w;
  if (hero != null) b.appendChild(el('div', { class: 'winhead' }, [ avatar(st, hero), el('div', { class: 'big', text: st.phase === 'over' ? '🏆 ' + st.players[st.winner].name + ' kazandı!' : '🎉 ' + st.players[hero].name }) ]));
  if (r.w != null && r.type !== 'gosterge'){
    b.appendChild(el('p', { style: 'text-align:center;font-weight:800;margin:0', text: (r.type === 'cift' ? '👯 Çiftten ' : '') + (r.joker ? '★ Okey atarak ' : '') + 'eli bitirdi · diğerleri −' + r.loss }));
    var row = el('div', { class: 'winrack' }), wh = E.hand(st, r.w); groupsOf(r.type === 'cift' ? 'cift' : 'seri', st, wh).forEach(function(g, gi){ if (gi) row.appendChild(el('span', { style: 'width:calc(var(--tw)*.45)' })); g.forEach(function(id){ row.appendChild(tile(st, id)); }); }); b.appendChild(row);
  } else if (r.type === 'gosterge') b.appendChild(el('p', { style: 'text-align:center', text: '👁 Gösterge ile puan bitti.' }));
  else b.appendChild(el('p', { style: 'text-align:center', text: '🀫 Ortada taş kalmadı, kimse kaybetmedi.' }));
  var last = (st.hist || []).slice(-1)[0], tb = el('table', { class: 'rt' });
  tb.appendChild(el('tr', null, [ el('th', { text: 'Oyuncu' }), el('th', { text: 'Bu el' }), el('th', { text: 'Puan' }) ]));
  st.players.forEach(function(p, i){ var dd = last ? last.d[i] : 0; tb.appendChild(el('tr', null, [ el('td', { text: p.av + ' ' + p.name }), el('td', { class: dd < 0 ? 'neg' : '', text: dd < 0 ? String(dd) : '—' }), el('td', { style: 'font-weight:900;color:#ffcf5a', text: st.score[i] }) ])); });
  b.appendChild(tb);
  var bar = el('div', { class: 'row', style: 'justify-content:center;margin-top:12px' });
  bar.appendChild(el('button', { class: 'small', text: '📋 Puan cetveli', onclick: openSheet }));
  if (st.phase === 'handover') bar.appendChild(el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextHand' }); } }));
  else K.overButtons(bar, 'Okey');
  b.appendChild(bar);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); if (st.phase === 'over' && st.winner === mi && window.Acct && Acct.confetti) try { Acct.confetti(); } catch(e){} }, prev && prev.phase === 'play' ? 1400 : 0);
}

// ---------- Hazır laflar ----------
var PHRASES = ['Hadi abi, sıra sende 😴', 'Okey bende 😏', 'Bu el benim!', 'Çay söyleyin ☕', 'Eyvah eyvah 😱', 'Helal olsun 👏', 'Şans meleği yanımda 🍀', 'Bir taş da bana at be 😅'];
$('phraseBtn').onclick = function(){
  var P = $('phrases'); if (!P.classList.contains('hidden')){ P.classList.add('hidden'); return; }
  P.innerHTML = ''; PHRASES.forEach(function(t){ P.appendChild(el('button', { class: 'small', text: t, onclick: function(){ P.classList.add('hidden'); K.sendChat(t); var st = K.room.state, mi = K.myIdx(st); if (mi >= 0) seatBubble(st.players[mi].name, null, '💬', t); } })); });
  P.classList.remove('hidden');
};
document.addEventListener('click', function(e){ var P = $('phrases'); if (!P.classList.contains('hidden') && !e.target.closest('#phrases,#phraseBtn')) P.classList.add('hidden'); });
$('sheetBtn').onclick = openSheet;
(function(){ if (store('ahbap_rot_ok')) return; var r = el('div', { class: 'rotate' }, [ document.createTextNode('📱↻ Telefonunu yan çevir, masa büyüsün'), el('button', { class: 'small', text: '✕', onclick: function(){ r.remove(); store('ahbap_rot_ok', '1'); } }) ]); document.body.appendChild(r); setTimeout(function(){ r.remove(); }, 9000); })();

// ---------- Botlar ve süre ----------
var botAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - (K.droveAt || 0) < 15000 || Date.now() - K.lastChangeAt > 10000;
  if (st.phase === 'handover'){ if (host && Date.now() - st.log[st.log.length - 1].t > 15000) K.act({ type: 'nextHand' }); return; }
  if (st.phase !== 'play' || (!host && !idle)) return;
  if (Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 5000)){ K.act({ type: 'timeout' }); return; }
  if (Date.now() < botAt) return;
  if (st.kura && st.handNo === 1 && Date.now() - st.kura.t < 3800) return;
  for (var i = 0; i < 4; i++){ var p = st.players[i]; if (p.bot && !st.acted[i] && !st.gost){ var g = BOT.decide(st, i); if (g && g.type === 'gosterge'){ K.act(g, p.id); botAt = Date.now() + 900; return; } } }
  var cp = st.players[st.turn]; if (!cp.bot) return;
  var a = BOT.decide(st, st.turn); if (a && a.type === 'gosterge') a = null;
  if (a){ K.act(a, cp.id); botAt = Date.now() + 800 + Math.random() * 700; }
}, 300);

// ---------- Menü, rehber, lobi ----------
function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){ K.openMenu({ title: 'Okey', share: '🀄 Okey masası kurduk, gel!', guide: openGuide }); };
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Okey nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>4 renk (kırmızı, sarı, mavi, siyah), 1–13 arası sayılar, her taştan 2 tane ve 2 sahte okey (✿). Başlayan 15, diğerleri 14 taş alır.</p><h3>🃏 Okey taşı</h3><p>Ortadaki <b>gösterge</b> taşının bir üstü okeydir (gösterge Sarı 7 ise okey Sarı 8). Okey her taşın yerine geçer (★ ile işaretli). Sahte okey ise okey taşının kendisi gibi sayılır.</p><h3>🔄 Sıra</h3><ul><li>Ortadan bir taş çek ya da solundaki oyuncunun attığı taşı al.</li><li>Sonra bir taş at: taşı sağ alttaki yığına sürükle ya da taşa iki kez dokun.</li><li>Taşları ıstakada parmağınla sürükleyip istediğin yere koyabilirsin; desteden ya da soldan çektiğin taşı da ıstakada istediğin boşluğa sürükleyebilirsin. "Seri diz" ve "Çift diz" otomatik dizer.</li><li>İlk elde kura çekilir: herkes bir taş çeker, en büyüğü çeken başlar.</li></ul><h3>🎉 Eli bitirmek</h3><ul><li>14 taşın tamamı <b>seri</b> (aynı renk ardışık 3+, 12-13-1 olur) ve <b>grup</b> (aynı sayı, farklı renk 3–4) olursa 15. taşı atarak bitirirsin.</li><li>Ya da 7 <b>çift</b> ile bitirebilirsin.</li><li>Elin bitebildiğinde yeşil uyarı çıkar.</li></ul><h3>🧮 Puan</h3><ul><li>Herkes başlangıç puanıyla başlar. Eli bitiren olunca diğerleri <b>2</b> puan kaybeder.</li><li>Çiftten ya da okey atarak bitirme: <b>4</b>, ikisi birden: <b>8</b>.</li><li>Elinde göstergenin aynısı varsa ilk hamlenden önce gösterirsen diğerleri 1 kaybeder.</li><li>Biri 0\'a düşünce oyun biter, puanı en yüksek olan kazanır.</li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Okey', '🀄 Okey masası kurduk, gel!'); };
$('copyBtn').onclick = K.copy;
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', start: +t }); };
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
