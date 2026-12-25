(function(){
'use strict';
var E = window.Okey101Engine, BOT = window.Okey101Bot;
var COLS = 11, SLOTS = 33;
function calcCols(){ COLS = matchMedia('(orientation:landscape)').matches ? 17 : 11; SLOTS = COLS * (COLS === 17 ? 2 : 3); return COLS; }
calcCols();
var ui = { tab: 'chat', sel: [], slots: null, slotKey: null, stage: [], stageType: null, want: null, srcRect: null };
var K = RoomKit({ game: 'okey101', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  bubble: seatBubble,
  sounds: { play: [[300, 0, .05, 'square'], [200, .03, .06, 'square']], open: [[520, 0, .08], [700, .08, .1]], win: [[660, 0, .1], [880, .1, .1], [1100, .2, .25]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
var SVGNS = 'http://www.w3.org/2000/svg';
function clover(){ var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('viewBox', '0 0 40 40'); s.innerHTML = '<g fill="currentColor"><circle cx="20" cy="11" r="7.5"/><circle cx="11" cy="20" r="7.5"/><circle cx="29" cy="20" r="7.5"/><circle cx="20" cy="29" r="7.5"/><circle cx="20" cy="20" r="5" fill="#fffef6"/><circle cx="20" cy="20" r="2.6"/></g>'; return s; }
function tile(st, id, cls){
  if (id == null) return el('div', { class: 'tile back' + (cls ? ' ' + cls : '') });
  if (id >= 104){ var f = el('div', { class: 'tile fake' + (cls ? ' ' + cls : ''), title: 'Sahte okey' }); f.appendChild(clover()); f.appendChild(el('small', { text: 'OKEY' })); return f; }
  return el('div', { class: 'tile c' + E.col(id) + (E.isJoker(st, id) ? ' jk' : '') + (cls ? ' ' + cls : ''), title: E.tname(st, id) }, [ el('b', { text: String(E.num(id)) }), el('i') ]);
}
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1250); }
function staged(){ var s = {}; ui.stage.forEach(function(m){ m.forEach(function(id){ s[id] = 1; }); }); return s; }
function seatIdx(st, mi){ var me = mi >= 0 ? mi : 0; return function(i){ return (i - me + 4) % 4; }; }
function pileEl(st, mi, i){ return $('pile' + seatIdx(st, mi)(i)); }
function seatEl(st, mi, i){ var k = seatIdx(st, mi)(i); return k === 0 ? $('meplate') : $('seat' + k); }
function rectOf(n){ return n ? n.getBoundingClientRect() : null; }
function tileRect(c){ var t = c && c.querySelector('.tile:last-child'); return rectOf(t || c); }

// ---------- Ses ----------
var AC = null;
function tak(v, delay){
  if (!K.soundOn()) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    var t = AC.currentTime + (delay || 0), sr = AC.sampleRate, buf = AC.createBuffer(1, Math.floor(sr * .06), sr), d = buf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 7);
    var src = AC.createBufferSource(); src.buffer = buf;
    var bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1500 + Math.random() * 900; bp.Q.value = 1.4;
    var g = AC.createGain(); g.gain.value = .85 * (v || 1); src.connect(bp); bp.connect(g); g.connect(AC.destination); src.start(t);
    var o = AC.createOscillator(), g2 = AC.createGain(); o.frequency.setValueAtTime(210, t); o.frequency.exponentialRampToValueAtTime(80, t + .07);
    g2.gain.setValueAtTime(.22 * (v || 1), t); g2.gain.exponentialRampToValueAtTime(.0005, t + .09); o.connect(g2); g2.connect(AC.destination); o.start(t); o.stop(t + .11);
  } catch(e){}
}
function shuffleSound(){ for (var i = 0; i < 14; i++) tak(.35 + Math.random() * .4, i * .045 + Math.random() * .03); }
function seatBubble(name, color, e, txt){
  var st = K.room && K.room.state; if (!st || $('game').classList.contains('hidden')) return false;
  var mi = K.myIdx(st), idx = -1; st.players.forEach(function(p, i){ if (p.name === name) idx = i; }); if (idx < 0) return false;
  var k = seatIdx(st, mi)(idx), host = seatEl(st, mi, idx); if (!host) return false;
  var r = (host.querySelector('.avw') || host).getBoundingClientRect();
  var b = el('div', { class: 'sb ' + (txt ? '' : 'e ') + (k === 2 ? 'up' : k === 3 ? 'lft' : k === 1 ? 'rgt' : 'down'), text: txt || e });
  document.body.appendChild(b);
  var w = b.offsetWidth, h = b.offsetHeight, x, y;
  if (k === 2){ x = r.left + r.width / 2 - w / 2; y = r.bottom + 10; } else if (k === 3){ x = r.right + 10; y = r.top + r.height / 2 - h / 2; } else if (k === 1){ x = r.left - w - 10; y = r.top + r.height / 2 - h / 2; } else { x = r.left; y = r.top - h - 10; }
  b.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + 'px'; b.style.top = Math.max(6, y) + 'px';
  setTimeout(function(){ b.style.transition = 'opacity .3s'; b.style.opacity = '0'; setTimeout(function(){ b.remove(); }, 320); }, txt ? 3600 : 2200);
  return true;
}
function fly(node, from, to, done){
  if (!from || !to || !from.width || matchMedia('(prefers-reduced-motion: reduce)').matches){ done && done(); return; }
  node.style.setProperty('--tw', from.width + 'px'); node.style.left = from.left + 'px'; node.style.top = from.top + 'px'; $('fly').appendChild(node);
  var sx = to.width / from.width;
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ node.style.transformOrigin = '0 0'; node.style.transform = 'translate(' + (to.left - from.left) + 'px,' + (to.top - from.top) + 'px) scale(' + sx + ')'; }); });
  setTimeout(function(){ node.remove(); done && done(); }, 450);
}
function animateLast(st, prev, mi){
  var l = st.last; if (!l) return; var i = l.i, mine = i === mi;
  if (l.kind === 'at'){
    var top = pileEl(st, mi, i).querySelector('.slotp .tile:last-child');
    var from = mine && ui.srcRect ? ui.srcRect : rectOf(seatEl(st, mi, i).querySelector('.avw')); ui.srcRect = null;
    if (top){ top.style.visibility = 'hidden'; fly(tile(st, l.id), from, rectOf(top), function(){ top.style.visibility = ''; tak(1); }); } else tak(1);
  } else if (l.kind === 'orta' || l.kind === 'sol'){
    var src = l.kind === 'orta' ? tileRect($('deck')) : rectOf(pileEl(st, mi, (i + 3) % 4).querySelector('.slotp'));
    var hideEl = mine ? document.querySelector('#rack .tile.new') : null, dst = mine ? rectOf(hideEl) : rectOf(seatEl(st, mi, i).querySelector('.avw'));
    if (hideEl) hideEl.style.visibility = 'hidden';
    var node = l.kind === 'sol' && l.id != null ? tile(st, l.id) : (mine && st.drawn != null ? tile(st, st.drawn) : tile(st, null));
    fly(node, src, dst, function(){ if (hideEl) hideEl.style.visibility = ''; tak(.55); });
  } else if (l.kind === 'geri'){ tak(.8); } else { for (var q = 0; q < 4; q++) tak(.6, q * .07); }
}

// ---------- Istaka ----------
function loadSlots(st, h){
  calcCols(); var key = 'o101_rack_' + COLS + '_' + K.room.code + '_' + st.hk;
  if (ui.slotKey !== key){
    ui.slotKey = key; ui.sel = []; ui.stage = []; ui.stageType = null;
    try { ui.slots = JSON.parse(store(key) || 'null'); } catch(e){ ui.slots = null; }
    if (!ui.slots || ui.slots.length !== SLOTS){ ui.slots = new Array(SLOTS).fill(null); arrange('seri', st, h); }
  }
  ui.slots = ui.slots.map(function(x){ return x != null && h.indexOf(x) !== -1 ? x : null; });
  h.forEach(function(id){
    if (ui.slots.indexOf(id) !== -1) return;
    var k = ui.want != null && ui.slots[ui.want] == null ? ui.want : ui.slots.lastIndexOf(null); if (k === -1) k = ui.slots.indexOf(null);
    ui.slots[k] = id; ui.fresh = id; ui.want = null;
  });
  ui.sel = ui.sel.filter(function(id){ return h.indexOf(id) !== -1; });
  ui.stage = ui.stage.filter(function(m){ return m.every(function(id){ return h.indexOf(id) !== -1; }); });
  store(key, JSON.stringify(ui.slots));
}
function groupsOf(mode, st, h){
  var groups = [];
  if (mode === 'cift'){
    var by = {}; h.forEach(function(id){ var v = E.isJoker(st, id) ? { c: 9, n: 99 } : E.val(st, id), k = v.c + ':' + v.n; (by[k] = by[k] || []).push(id); });
    Object.keys(by).sort(function(a, b){ return by[b].length - by[a].length; }).forEach(function(k){ groups.push(by[k]); });
  } else {
    var b = E.bestMelds(st, h), used = {};
    b.melds.forEach(function(m){ groups.push(m); m.forEach(function(id){ used[id] = 1; }); });
    var rest = h.filter(function(id){ return !used[id]; }).sort(function(p, q){ var x = E.isJoker(st, p) ? { c: 9, n: 0 } : E.val(st, p), y = E.isJoker(st, q) ? { c: 9, n: 0 } : E.val(st, q); return x.c - y.c || x.n - y.n; });
    var cur = []; rest.forEach(function(id){ var c = E.isJoker(st, id) ? 9 : E.val(st, id).c; if (cur.length && (E.isJoker(st, cur[0]) ? 9 : E.val(st, cur[0]).c) !== c){ groups.push(cur); cur = []; } cur.push(id); }); if (cur.length) groups.push(cur);
  }
  return groups;
}
function arrange(mode, st, h){
  var groups = groupsOf(mode, st, h);
  var slots = new Array(SLOTS).fill(null), pos = 0, W = COLS;
  groups.forEach(function(g){
    var rowEnd = (Math.floor(pos / W) + 1) * W;
    if (pos + g.length > rowEnd && g.length <= W && rowEnd < SLOTS) pos = rowEnd;
    g.forEach(function(id){ if (pos < SLOTS) slots[pos++] = id; else slots[slots.indexOf(null)] = id; });
    if (pos < SLOTS && pos % W !== 0) pos++;
  });
  h.forEach(function(id){ if (slots.indexOf(id) === -1) slots[slots.indexOf(null)] = id; });
  ui.slots = slots; ui.sel = [];
  if (ui.slotKey) store(ui.slotKey, JSON.stringify(slots));
}
function moveTo(id, j){
  var S = ui.slots, from = S.indexOf(id); if (from === -1 || from === j) return; S[from] = null;
  if (S[j] == null) S[j] = id;
  else {
    var r0 = Math.floor(j / COLS) * COLS, r1 = r0 + COLS, e = -1, best = 99;
    for (var x = r0; x < r1; x++) if (S[x] == null && Math.abs(x - j) < best){ best = Math.abs(x - j); e = x; }
    if (e === -1){ S[from] = S[j]; S[j] = id; }
    else if (e > j){ for (var y = e; y > j; y--) S[y] = S[y - 1]; S[j] = id; }
    else { for (var z = e; z < j; z++) S[z] = S[z + 1]; S[j] = id; }
  }
  store(ui.slotKey, JSON.stringify(S)); tak(.3);
}

// ---------- Sürükle bırak ----------
var drag = null;
function beginDrag(e, srcEl, o){ if (e.button != null && e.button > 0) return; drag = { x0: e.clientX, y0: e.clientY, src: srcEl, moved: false, o: o }; }
function targetAt(x, y){
  var t = document.elementFromPoint(x, y); if (!t) return {};
  var s = t.closest('#rack .slot'); if (s) return { slot: +s.getAttribute('data-k'), el: s };
  if (t.closest('#pile0')) return { pile: true, el: $('pile0') };
  var m = t.closest('.mld[data-m]'); if (m) return { meld: +m.getAttribute('data-m'), el: m };
  return {};
}
document.addEventListener('pointermove', function(e){
  if (!drag) return;
  if (!drag.moved){
    if (Math.abs(e.clientX - drag.x0) + Math.abs(e.clientY - drag.y0) < 8) return;
    drag.moved = true; var r = drag.src.getBoundingClientRect();
    drag.g = drag.src.cloneNode(true); drag.g.classList.remove('sel', 'new', 'stg'); drag.g.classList.add('ghost');
    drag.g.style.setProperty('--tw', r.width + 'px'); drag.w = r.width; drag.h = r.height; document.body.appendChild(drag.g); drag.src.classList.add('dragsrc'); tak(.25);
  }
  drag.g.style.left = (e.clientX - drag.w / 2) + 'px'; drag.g.style.top = (e.clientY - drag.h * .7) + 'px';
  var t = targetAt(e.clientX, e.clientY);
  document.querySelectorAll('#rack .slot.over,.pile.drop').forEach(function(x){ x.classList.remove('over', 'drop'); });
  if (t.slot != null) t.el.classList.add('over'); if (t.pile && drag.o.canPile) t.el.classList.add('drop');
}, { passive: true });
function endDrag(e){
  if (!drag) return; var d = drag; drag = null;
  document.querySelectorAll('#rack .slot.over,.pile.drop').forEach(function(x){ x.classList.remove('over', 'drop'); });
  if (d.g){ ui.srcRect = d.g.getBoundingClientRect(); d.g.remove(); d.src.classList.remove('dragsrc'); }
  if (!d.moved){ d.o.tap && d.o.tap(); return; }
  d.o.drop && d.o.drop(e && e.type !== 'pointercancel' ? targetAt(e.clientX, e.clientY) : {});
}
document.addEventListener('pointerup', endDrag); document.addEventListener('pointercancel', endDrag);

// ---------- Çizim ----------
function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  var ok = E.okeyOf(st.ind), tt = $('topTxt'); tt.innerHTML = '';
  tt.appendChild(document.createTextNode('Oda ' + K.room.code + ' · ' + st.handNo + '/' + st.settings.hands + '. el · '));
  var chip = el('span', { class: 'okchip' }, [ document.createTextNode('Okey:') ]), ot = tile(st, ok.c * 26 + ok.n - 1);
  ot.classList.remove('jk'); ot.style.setProperty('--tw', '17px'); ot.style.verticalAlign = 'middle'; chip.appendChild(ot); tt.appendChild(chip);
  renderSeats(st, mi); renderCenter(st, mi); renderMe(st, mi); renderLog(st);
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t) && prev.handNo === st.handNo){
    if (st.last.kind === 'ac'){ K.sfx('open'); if (st.last.i !== mi && (!prev.opened || !prev.opened[st.last.i])) fx('AÇTI!'); }
    animateLast(st, prev, mi);
  }
  if (prev && prev.handNo !== st.handNo && st.phase === 'play') shuffleSound();
  if (prev && (prev.turn !== st.turn || prev.phase !== st.phase) && st.turn === mi && st.phase === 'play'){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
  if (st.kura && st.handNo === 1 && ui.kuraShown !== st.kura.t && Date.now() - st.kura.t < 8000) showKura(st, mi);
  if (st.phase === 'handover' || st.phase === 'over') renderResult(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function avatar(st, i, scoreTxt){ return el('div', { class: 'avw' }, [ el('div', { class: 'ring' }), el('div', { class: 'face', text: st.players[i].av }), el('div', { class: 'sc', text: scoreTxt != null ? scoreTxt : (st.score ? st.score[i] : '') }) ]); }
function renderSeats(st, mi){
  var me = mi >= 0 ? mi : 0;
  [1, 2, 3].forEach(function(k){
    var i = (me + k) % 4, p = st.players[i], box = $('seat' + k), cur = st.turn === i && st.phase === 'play';
    box.className = 'seat ' + (k === 2 ? 's-top' : k === 3 ? 's-left' : 's-right') + (cur ? ' cur' : '') + (p.bot ? ' bot' : '');
    box.innerHTML = '';
    var n = st.n[i] || 0, mini = el('div', { class: 'mini' }); for (var x = 0; x < Math.min(n, 15); x++) mini.appendChild(el('i'));
    box.appendChild(avatar(st, i));
    box.appendChild(el('div', { class: 'plate' }, [ el('b', { text: p.name }), el('small', null, [ document.createTextNode(cur ? (st.step === 'draw' ? 'çekiyor… ' : 'oynuyor… ') : n + ' taş '), el('span', { class: 'chipo' + (st.opened[i] ? ' on' : ''), text: st.opened[i] ? (st.opened[i] === 2 ? 'çift' : 'açtı') : 'kapalı' }) ]) ]));
    box.appendChild(mini);
  });
  for (var k = 0; k < 4; k++){
    var i = (me + k) % 4, d = st.disc[i] || [], pile = $('pile' + k); pile.innerHTML = '';
    var sp = el('div', { class: 'slotp' });
    if (d.length > 1) sp.appendChild(tile(st, d[d.length - 2], 'under')); if (d.length) sp.appendChild(tile(st, d[d.length - 1]));
    pile.appendChild(sp); pile.appendChild(el('span', { class: 'lab', text: k === 0 ? 'Buraya at' : k === 3 ? 'Soldan al' : st.players[i].name.replace(/^Bot /, '') }));
    pile.classList.remove('can');
  }
}
function takeLeft(st, mi){ if (st.noLeft) { toast('Geri verdiğin taşı bu tur tekrar alamazsın'); return false; } K.act({ type: 'drawLeft' }); if (!st.opened[mi]) toast('Soldan aldın: bu taşla elini açmalısın. Açamazsan "Geri ver" (101 ceza).', 'info'); return true; }
function renderCenter(st, mi){
  var my = mi >= 0 && st.phase === 'play' && st.turn === mi, me = mi >= 0 ? mi : 0;
  var D = $('deck'); D.innerHTML = ''; D.className = 'deck' + (my && st.step === 'draw' && st.cn ? ' can' : '');
  var layers = Math.min(4, Math.ceil((st.cn || 0) / 8));
  for (var x = 0; x < layers; x++){ var t = tile(st, null); t.style.top = (8 - x * 3) + 'px'; t.style.left = (x * 1.5) + 'px'; D.appendChild(t); }
  D.appendChild(el('span', { class: 'cnt', text: (st.cn || 0) + ' taş' }));
  D.onpointerdown = function(e){ var s = K.room.state; if (!(mi >= 0 && s.turn === mi && s.step === 'draw' && s.cn)) return; var top = D.querySelector('.tile:last-of-type'); if (top) beginDrag(e, top, { tap: function(){ K.act({ type: 'drawCenter' }); }, drop: function(t){ if (t.slot != null && ui.slots[t.slot] == null) ui.want = t.slot; K.act({ type: 'drawCenter' }); } }); };
  var I = $('indBox'); I.innerHTML = ''; I.appendChild(tile(st, st.ind)); I.appendChild(el('span', { class: 'lab', text: 'Gösterge' }));
  var L = $('pile3'), lt = (st.disc[(me + 3) % 4] || []).slice(-1)[0];
  if (my && st.step === 'draw' && lt != null && !st.noLeft){
    L.classList.add('can');
    L.onpointerdown = function(e){ var t = L.querySelector('.slotp .tile:last-child'); if (t) beginDrag(e, t, { tap: function(){ takeLeft(K.room.state, mi); }, drop: function(tg){ if (tg.slot != null && ui.slots[tg.slot] == null) ui.want = tg.slot; if (!takeLeft(K.room.state, mi)) ui.want = null; } }); };
  } else L.onpointerdown = null;
  var P = $('pile0'), canDisc = my && st.step === 'discard' && ui.sel.length === 1 && st.tookLeft == null;
  if (canDisc) P.classList.add('can');
  P.onclick = function(){ var s = K.room.state; if (mi >= 0 && s.turn === mi && s.step === 'discard' && ui.sel.length === 1){ ui.srcRect = rectOf(document.querySelector('#rack .tile.sel')); doDiscard(); } };
  // masadaki perler, sahibine göre
  var T = $('tbl'); T.innerHTML = '';
  if (st.table.length){
    var byOwner = {}; st.table.forEach(function(m, k){ (byOwner[m.owner] = byOwner[m.owner] || []).push(k); });
    Object.keys(byOwner).forEach(function(o){
      var grp = el('div', { class: 'grp' }, [ el('span', { class: 'own', text: st.players[o].av + ' ' + st.players[o].name.replace(/^Bot /, '') + (st.openVal[o] ? ' · ' + st.openVal[o] : '') }) ]);
      byOwner[o].forEach(function(k){
        var m = st.table[k], can = my && st.step === 'discard' && st.opened[mi] && ui.sel.length && E.canAddTo(st, m, ui.sel);
        grp.appendChild(el('div', { class: 'mld' + (can ? ' can' : ''), 'data-m': k, onclick: function(){ if (can){ K.act({ type: 'addTo', m: k, ids: ui.sel.slice() }); ui.sel = []; } else if (ui.sel.length && my) toast('Seçtiğin taş bu pere işlenmez'); } }, m.ids.map(function(id){ return tile(st, id); })));
      });
      T.appendChild(grp);
    });
  }
  var s = $('status'); s.className = 'status' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🧮 El bitti' : my ? (st.step === 'draw' ? 'Sıra sende: taş çek' : (st.tookLeft != null ? 'Soldan aldın: bu el açmalısın' : st.opened[mi] ? 'Per indir, işle ya da taş at ↘' : 'Perlerini seç, 101 olunca "Aç"')) : st.players[st.turn].name + (st.step === 'draw' ? ' taş çekiyor…' : ' oynuyor…');
}
function doDiscard(id){
  var st = K.room.state; id = id != null ? id : (ui.sel.length === 1 ? ui.sel[0] : null);
  if (id == null) return toast('Atmak için tek taş seç');
  if (st.tookLeft != null) return toast('Soldan aldın: önce elini aç ya da "Geri ver"');
  var mi = K.myIdx(st);
  if (st.table.length && E.hand(st, mi).length > 1 && E.islek(st, id) !== -1 && ui.warned !== id){ ui.warned = id; return toast('⚠️ Bu taş masadaki bir pere işlenir! Atarsan 101 ceza yazılır. Yine de atmak için tekrar at.'); }
  ui.warned = null; K.act({ type: 'discard', id: id }); ui.sel = [];
}
function stageInfo(st){ var total = 0, ok = true; ui.stage.forEach(function(m){ var r = E.meld(st, m); if (!r.ok) ok = false; else total += r.value; }); return { total: total, ok: ok }; }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 4);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { class: 'av', text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  for (var e = n; e < 4; e++) ul.appendChild(el('li', { class: 'empty', text: '🪑 Boş sandalye' }));
  $('addBotBtn').classList.toggle('hidden', !host || n >= 4);
  segOn('targetSeg', 'data-t', st.settings.hands, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n !== 4;
  $('startBtn').textContent = n < 4 ? (4 - n) + ' kişi eksik · bot ekleyebilirsin' : 'Oyunu Başlat 🀄';
  $('waitNote').textContent = host ? 'Elini 101 ya da 5 çiftle açan perlerini indirir. En az cezayla bitiren kazanır.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderMe(st, mi){
  var A = $('acts'), R = $('rack'), SB = $('stagebar'), M = $('meplate'); A.innerHTML = ''; R.innerHTML = ''; SB.innerHTML = ''; M.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); SB.classList.add('hidden'); return; }
  var h = E.hand(st, mi), my = st.phase === 'play' && st.turn === mi, disc = my && st.step === 'discard';
  M.className = 'meplate' + (my ? ' cur' : '');
  M.appendChild(avatar(st, mi));
  M.appendChild(el('div', { class: 'nmb' }, [ document.createTextNode(st.players[mi].name + ' '), el('span', { class: 'chipo' + (st.opened[mi] ? ' on' : ''), text: st.opened[mi] ? (st.opened[mi] === 2 ? 'çift' : 'açtı') : 'kapalı' }), el('small', { text: my ? (st.step === 'draw' ? 'Sıra sende: taş çek' : 'Sıra sende') : h.length + ' taş · ceza ' + st.score[mi] }) ]));
  loadSlots(st, h);
  var stg = staged();
  SB.classList.toggle('hidden', !(disc && !st.opened[mi] && ui.stage.length));
  if (disc && !st.opened[mi] && ui.stage.length){
    var inf = stageInfo(st), pairs = ui.stageType === 'pair';
    ui.stage.forEach(function(m, k){ SB.appendChild(el('div', { class: 'mld stage', title: 'Kaldırmak için dokun', onclick: function(){ ui.stage.splice(k, 1); if (!ui.stage.length) ui.stageType = null; renderMe(K.room.state, mi); } }, m.map(function(id){ return tile(st, id); }))); });
    SB.appendChild(el('span', { class: 'tot', text: pairs ? ui.stage.length + '/' + E.PAIR_MIN + ' çift' : inf.total + '/' + E.OPEN_MIN }));
    var canOpen = pairs ? ui.stage.length >= E.PAIR_MIN : inf.total >= E.OPEN_MIN;
    SB.appendChild(el('button', { class: 'small primary', text: pairs ? '👯 Çiftle aç' : '📂 Aç', disabled: canOpen ? null : 'disabled', onclick: function(){ K.act(pairs ? { type: 'openPairs', pairs: ui.stage.slice() } : { type: 'open', melds: ui.stage.slice() }); ui.stage = []; ui.stageType = null; } }));
    SB.appendChild(el('button', { class: 'small ghost', text: 'Temizle', onclick: function(){ ui.stage = []; ui.stageType = null; renderMe(K.room.state, mi); } }));
  }
  A.appendChild(el('button', { class: 'small', text: '🔢 Diz', onclick: function(){ arrange('seri', st, E.hand(st, mi)); shuffleSound(); renderMe(K.room.state, mi); } }));
  A.appendChild(el('button', { class: 'small', text: '👯 Çift', onclick: function(){ arrange('cift', st, E.hand(st, mi)); shuffleSound(); renderMe(K.room.state, mi); } }));
  if (disc){
    var selM = ui.sel.length >= 2 ? E.meld(st, ui.sel) : null;
    if (!st.opened[mi]){
      A.appendChild(el('button', { class: 'small', text: '🪄 Bul', title: 'En iyi perleri otomatik seç', onclick: function(){ var b = E.bestMelds(st, h); if (!b.melds.length) return toast('Elinde per yok'); ui.stage = b.melds; ui.stageType = 'meld'; ui.sel = []; if (b.value < E.OPEN_MIN) toast('En iyi perlerin ' + b.value + ', 101 için yetmiyor'); renderMe(K.room.state, mi); } }));
      if (selM && selM.ok) A.appendChild(el('button', { class: 'small primary', text: '➕ ' + (selM.type === 'pair' ? 'Çift' : 'Per') + ' ekle (' + selM.value + ')', onclick: function(){
        var t = selM.type === 'pair' ? 'pair' : 'meld';
        if (ui.stageType && ui.stageType !== t) return toast(t === 'pair' ? 'Ya per ya çift: ikisini karıştıramazsın' : 'Çiftle açıyorsan sadece çift ekle');
        ui.stage.push(ui.sel.slice()); ui.stageType = t; ui.sel = []; renderMe(K.room.state, mi); } }));
    } else if (selM && selM.ok && (st.opened[mi] === 2) === (selM.type === 'pair')){
      A.appendChild(el('button', { class: 'small primary', text: '⬇ Per indir (' + selM.value + ')', onclick: function(){ K.act({ type: 'lay', ids: ui.sel.slice() }); ui.sel = []; } }));
    }
  }
  if (st.phase === 'play' && !st.opened[mi]){ var bv = E.bestMelds(st, h).value, np = E.pairsIn(st, h).length; A.appendChild(el('span', { class: 'goal' + (bv >= E.OPEN_MIN || np >= E.PAIR_MIN ? ' ok' : ''), title: 'Elindeki en iyi perlerin toplamı / çift sayısı', text: 'Per ' + bv + '/' + E.OPEN_MIN + ' · ' + np + ' çift' })); }
  if (disc && st.tookLeft != null) A.appendChild(el('button', { class: 'small', text: '↩ Geri ver (101 ceza)', onclick: function(){ K.act({ type: 'giveBack' }); } }));
  if (st.phase === 'play') A.appendChild(el('span', { class: 'tm', id: 'tm' }));
  if (disc) A.appendChild(el('button', { class: 'small primary', text: '⬇ At', disabled: ui.sel.length === 1 && st.tookLeft == null ? null : 'disabled', onclick: function(){ ui.srcRect = rectOf(document.querySelector('#rack .tile.sel')); doDiscard(); } }));
  R.style.setProperty('--cols', COLS);
  ui.slots.forEach(function(id, k){
    var slot = el('div', { class: 'slot', 'data-k': k });
    slot.onclick = function(){ if (id == null && ui.sel.length === 1){ moveTo(ui.sel[0], k); ui.sel = []; renderMe(K.room.state, mi); renderCenter(K.room.state, mi); } };
    if (id != null){
      var t = tile(st, id, (ui.sel.indexOf(id) !== -1 ? 'sel' : '') + (stg[id] ? ' stg' : '') + (ui.fresh === id ? ' new' : '') + (st.table.length && st.phase === 'play' && E.islek(st, id) !== -1 ? ' islek' : ''));
      t.onpointerdown = function(e){
        beginDrag(e, t, {
          canPile: disc,
          tap: function(){
            if (staged()[id]) return toast('Bu taş açılış perinde');
            var i = ui.sel.indexOf(id); if (i === -1) ui.sel.push(id); else ui.sel.splice(i, 1); tak(.15);
            renderMe(K.room.state, mi); renderCenter(K.room.state, mi);
          },
          drop: function(tg){
            var s2 = K.room.state;
            if (tg.pile && s2.phase === 'play' && s2.turn === mi && s2.step === 'discard'){ doDiscard(id); return; }
            if (tg.meld != null && s2.turn === mi && s2.step === 'discard' && s2.opened[mi]){
              var ids = ui.sel.indexOf(id) !== -1 ? ui.sel.slice() : [id];
              if (E.canAddTo(s2, s2.table[tg.meld], ids)){ K.act({ type: 'addTo', m: tg.meld, ids: ids }); ui.sel = []; return; }
              toast('Bu taş o pere işlenmez');
            }
            if (tg.slot != null) moveTo(id, tg.slot);
            renderMe(K.room.state, mi); renderCenter(K.room.state, mi);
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
  var t = $('tm'); if (t){ t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 10 && st.turn === K.myIdx(st)); }
  var cur = document.querySelector('.seat.cur .avw, .meplate.cur .avw');
  if (cur){ cur.style.setProperty('--p', p.toFixed(3)); cur.style.setProperty('--rc', p < .25 ? '#ff6b6b' : p < .5 ? '#ffb347' : '#ffcf5a'); }
}
setInterval(tick, 250);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function showKura(st, mi){
  ui.kuraShown = st.kura.t; var K0 = $('kura'); K0.innerHTML = '';
  var row = el('div', { class: 'row4' });
  st.players.forEach(function(p, i){ row.appendChild(el('div', { class: 'k' + (i === st.kura.w ? ' w' : '') }, [ el('span', { text: p.av + ' ' + p.name }), tile(st, st.kura.ids[i]) ])); });
  K0.appendChild(el('div', { class: 'box' }, [ el('h2', { text: '🎲 Kura' }), el('div', { class: 'muted', text: 'Herkes bir taş çekti, en büyüğü çeken başlar.' }), row, el('b', { text: '👑 ' + st.players[st.kura.w].name + ' başlıyor!' }) ]));
  K0.classList.remove('hidden'); shuffleSound(); K0.onclick = function(){ K0.classList.add('hidden'); };
  setTimeout(function(){ K0.classList.add('hidden'); }, 3600);
}
function openSheet(){
  var st = K.room && K.room.state; if (!st || !st.score) return;
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📋 Puan cetveli' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  var tb = el('table', { class: 'rt' }), hr = el('tr', null, [ el('th', { text: 'El' }) ]);
  st.players.forEach(function(p){ hr.appendChild(el('th', { text: p.av + ' ' + p.name.replace(/^Bot /, '') })); }); tb.appendChild(hr);
  (st.hist || []).forEach(function(h){ tb.appendChild(el('tr', null, [ el('td', { text: h.no + '.' + (h.joker ? ' ★' : '') }) ].concat(h.d.map(function(x, i){ return el('td', { class: x > 0 ? 'neg' : '', text: (x > 0 ? '+' : '') + x + (h.w === i ? ' ✓' : '') }); })))); });
  tb.appendChild(el('tr', { class: 'tot' }, [ el('td', { text: 'Toplam' }) ].concat(st.score.map(function(x){ return el('td', { text: x }); }))));
  b.appendChild(tb);
  b.appendChild(el('p', { class: 'muted', style: 'font-size:12.5px', text: 'Az puan iyidir. ✓ eli bitiren (−101) · ★ okeyle bitirdi, cezalar 2 kat' }));
  $('guide').classList.remove('hidden');
}
function renderResult(st, mi, prev){
  var key = st.phase + st.handNo; if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('okey101', K.room.code + ':' + st.log[st.log.length - 1].t, mi === st.winner); } catch(e){}
  var r = st.handRes || { pen: [] }, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🧮 ' + st.handNo + '. el bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  var hero = st.phase === 'over' ? st.winner : r.w;
  if (hero != null) b.appendChild(el('div', { class: 'winhead' }, [ avatar(st, hero), el('div', { class: 'big', text: st.phase === 'over' ? '🏆 ' + st.players[st.winner].name + ' kazandı!' : '🎉 ' + st.players[hero].name }) ]));
  b.appendChild(el('p', { style: 'text-align:center;font-weight:800;margin:0 0 8px', text: r.w != null ? 'eli bitirdi' + (r.joker ? ' (okeyle, cezalar 2 kat)' : '') : '🀫 Ortada taş bitti' }));
  var tb = el('table', { class: 'rt' });
  tb.appendChild(el('tr', null, [ el('th', { text: 'Oyuncu' }), el('th', { text: 'Bu el' }), el('th', { text: 'Toplam' }) ]));
  st.players.forEach(function(p, i){ tb.appendChild(el('tr', null, [ el('td', { text: p.av + ' ' + p.name }), el('td', { class: r.pen[i] > 0 ? 'neg' : '', text: (r.pen[i] > 0 ? '+' : '') + r.pen[i] }), el('td', { style: 'font-weight:900;color:#ffcf5a', text: st.score[i] }) ])); });
  b.appendChild(tb);
  b.appendChild(el('p', { class: 'muted', style: 'font-size:12.5px', text: 'Bitiren −101 alır. Açmayan 202 ceza yer, açan elinde kalan taşların toplamını yazar (okey 25). Az puan iyidir.' }));
  var bar = el('div', { class: 'row', style: 'justify-content:center;margin-top:12px' });
  bar.appendChild(el('button', { class: 'small', text: '📋 Puan cetveli', onclick: openSheet }));
  if (st.phase === 'handover') bar.appendChild(el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextHand' }); } }));
  else K.overButtons(bar, '101 Okey');
  b.appendChild(bar);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); if (st.phase === 'over' && st.winner === mi && window.Acct && Acct.confetti) try { Acct.confetti(); } catch(e){} }, prev && prev.phase === 'play' ? 1400 : 0);
}
var PHRASES = ['Hadi abi, sıra sende 😴', 'Açıyorum, hazır olun 😏', 'Bu el benim!', 'Çay söyleyin ☕', 'Eyvah eyvah 😱', 'Helal olsun 👏', 'İşleyecek yer bırakmadınız 😅', 'Bir taş da bana at be'];
$('phraseBtn').onclick = function(){
  var P = $('phrases'); if (!P.classList.contains('hidden')){ P.classList.add('hidden'); return; }
  P.innerHTML = ''; PHRASES.forEach(function(t){ P.appendChild(el('button', { class: 'small', text: t, onclick: function(){ P.classList.add('hidden'); K.sendChat(t); var st = K.room.state, mi = K.myIdx(st); if (mi >= 0) seatBubble(st.players[mi].name, null, '💬', t); } })); });
  P.classList.remove('hidden');
};
document.addEventListener('click', function(e){ var P = $('phrases'); if (!P.classList.contains('hidden') && !e.target.closest('#phrases,#phraseBtn')) P.classList.add('hidden'); });
$('sheetBtn').onclick = openSheet;
window.addEventListener('resize', function(){ var c = COLS; calcCols(); if (c !== COLS && K.room && K.room.state && K.room.state.phase !== 'lobby'){ ui.slotKey = null; renderMe(K.room.state, K.myIdx(K.room.state)); } });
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
  var cp = st.players[st.turn]; if (!cp.bot) return;
  var a = BOT.decide(st, st.turn);
  if (!a){ botAt = Date.now() + 2000; return; }
  K.act(a, cp.id); botAt = Date.now() + (a.type === 'discard' || a.type.indexOf('draw') === 0 ? 450 + Math.random() * 350 : 650);
}, 150);

// ---------- Menü, rehber, lobi ----------
function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){ K.openMenu({ title: '101 Okey', share: '🀄 101 Okey masası kurduk, gel!', guide: openGuide }); };
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 101 Okey nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Başlayan 22, diğerleri 21 taş alır. Gösterge ve okey normal okeydeki gibidir (★ okey, ✿ sahte okey).</p><h3>📂 Eli açmak</h3><ul><li>Perlerinin (seri ve grup) sayı toplamı <b>101 ya da üstü</b> olunca elini açarsın.</li><li>Ya da en az <b>5 çiftle</b> açabilirsin.</li><li>Taşlara dokunarak seç, "Per ekle" ile açılışa ekle, 101 olunca "Aç". "🪄 Bul" en iyi perleri senin için seçer.</li><li>Soldan taş alırsan o taşı kullanarak elini açmak zorundasın. Açamazsan "↩ Geri ver" ile taşı iade edersin ve 101 ceza yazılır.</li></ul><h3>➕ Açtıktan sonra</h3><ul><li>Yeni perler indirebilir, masadaki perlere taş <b>işleyebilirsin</b> (taşı seç, yeşil yanan pere dokun).</li><li>Taşı sürükleyip masadaki pere bırakarak da işleyebilirsin.</li><li><b>İşlek taş cezası:</b> masadaki bir pere işlenebilen taşı atarsan 101 ceza yazılır. Istakanda turuncu çerçeveli taşlar işlenebilir taşlardır.</li><li>Taşlarını sürükleyerek ıstakada yer değiştirebilirsin. Atmak için taşı seçip sağ alttaki yığına sürükle ya da dokun.</li><li>İlk elde kura çekilir: en büyük taşı çeken başlar.</li></ul><h3>🧮 Ceza</h3><ul><li>Elini bitiren −101 alır.</li><li>Açmayan oyuncu 202 ceza yer.</li><li>Açanlar elinde kalan taşların toplamını yazar (okey 25 sayılır).</li><li>Okey atarak bitirirsen bütün cezalar 2 kat. Çiftle açanın cezası 2 kat.</li><li>El sayısı bitince en az cezası olan kazanır.</li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('101 Okey', '🀄 101 Okey masası kurduk, gel!'); };
$('copyBtn').onclick = K.copy;
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', hands: +t }); };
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
