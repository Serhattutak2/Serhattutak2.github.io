(function(){
'use strict';
var E = window.Okey101Engine, BOT = window.Okey101Bot;
var SLOTS = 33;
var ui = { tab: 'chat', sel: [], slots: null, slotKey: null, stage: [], stageType: null };
var K = RoomKit({ game: 'okey101', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  sounds: { play: [[300, 0, .05, 'square'], [200, .03, .06, 'square']], open: [[520, 0, .08], [700, .08, .1]], win: [[660, 0, .1], [880, .1, .1], [1100, .2, .25]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function tile(st, id, cls){
  if (id == null) return el('div', { class: 'tile back' + (cls ? ' ' + cls : '') });
  if (id >= 104) return el('div', { class: 'tile fake' + (cls ? ' ' + cls : ''), title: 'Sahte okey' }, [ '✿' ]);
  return el('div', { class: 'tile c' + E.col(id) + (E.isJoker(st, id) ? ' jk' : '') + (cls ? ' ' + cls : ''), title: E.tname(st, id) }, [ String(E.num(id)), el('i') ]);
}
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1150); }
function staged(){ var s = {}; ui.stage.forEach(function(m){ m.forEach(function(id){ s[id] = 1; }); }); return s; }

// ---------- Istaka ----------
function loadSlots(st, h){
  var key = 'o101_rack_' + K.room.code + '_' + st.hk;
  if (ui.slotKey !== key){
    ui.slotKey = key; ui.sel = []; ui.stage = []; ui.stageType = null;
    try { ui.slots = JSON.parse(store(key) || 'null'); } catch(e){ ui.slots = null; }
    if (!ui.slots || ui.slots.length !== SLOTS){ ui.slots = new Array(SLOTS).fill(null); arrange('seri', st, h); }
  }
  ui.slots = ui.slots.map(function(x){ return x != null && h.indexOf(x) !== -1 ? x : null; });
  h.forEach(function(id){ if (ui.slots.indexOf(id) !== -1) return; var k = ui.slots.lastIndexOf(null); if (k === -1) k = ui.slots.indexOf(null); ui.slots[k] = id; ui.fresh = id; });
  ui.sel = ui.sel.filter(function(id){ return h.indexOf(id) !== -1; });
  ui.stage = ui.stage.filter(function(m){ return m.every(function(id){ return h.indexOf(id) !== -1; }); });
  store(key, JSON.stringify(ui.slots));
}
function arrange(mode, st, h){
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
  var slots = new Array(SLOTS).fill(null), pos = 0, W = 11;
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

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  var ok = E.okeyOf(st.ind);
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.handNo + '/' + st.settings.hands + '. el · Okey: ' + E.TC[ok.c] + ' ' + ok.n;
  renderScore(st, mi); renderTable(st, mi); renderMe(st, mi); renderLog(st);
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t)){
    if (st.last.kind === 'ac'){ K.sfx('open'); if (st.last.i !== mi && (!prev.opened || !prev.opened[st.last.i])) fx('AÇTI!'); }
    else K.sfx('play');
  }
  if (prev && (prev.turn !== st.turn || prev.phase !== st.phase) && st.turn === mi && st.phase === 'play'){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(25); } catch(e){} }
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
  segOn('targetSeg', 'data-t', st.settings.hands, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n !== 4;
  $('startBtn').textContent = n < 4 ? (4 - n) + ' kişi eksik · bot ekleyebilirsin' : 'Oyunu Başlat 🀄';
  $('waitNote').textContent = host ? 'Elini 101 ya da 5 çiftle açan perlerini indirir. En az cezayla bitiren kazanır.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderScore(st, mi){
  var box = $('score'); box.innerHTML = '';
  st.players.forEach(function(p, i){
    box.appendChild(el('div', { class: 'tm0' + (st.turn === i && st.phase === 'play' ? ' cur' : '') }, [ el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: p.av + ' ' + p.name + (i === mi ? ' (sen)' : '') }), el('small', { text: (st.n[i] || 0) + ' taş' + (st.opened && st.opened[i] ? (st.opened[i] === 2 ? ' · çift' : ' · açtı') : '') }) ]), el('b', { title: 'Ceza puanı', text: st.score[i] }) ]));
  });
}
function renderTable(st, mi){
  var O = $('opps'); O.innerHTML = ''; var me = mi >= 0 ? mi : 0;
  [1, 2, 3].forEach(function(k){
    var i = (me + k) % 4, p = st.players[i], d = st.disc[i], top = d[d.length - 1];
    O.appendChild(el('div', { class: 'opp' + (st.turn === i && st.phase === 'play' ? ' cur' : '') }, [ el('span', { class: 'nm', text: p.av + ' ' + p.name + (st.turn === i ? ' ⏳' : '') }),
      el('span', { class: 'meta' }, [ (st.n[i] || 0) + ' taş ', el('span', { class: 'chipo' + (st.opened[i] ? ' on' : ''), text: st.opened[i] ? (st.opened[i] === 2 ? 'çift' : 'açtı') : 'kapalı' }) ]),
      el('div', { class: 'dz' }, [ top != null ? tile(st, top) : el('span', { class: 'meta', text: '—' }) ]) ]));
  });
  var C = $('center'); C.innerHTML = '';
  var my = mi >= 0 && st.phase === 'play' && st.turn === mi, L = st.disc[(me + 3) % 4], lt = L[L.length - 1];
  var canLeft = my && st.step === 'draw' && lt != null;
  C.appendChild(el('div', { class: 'spot' + (canLeft ? ' can' : '') }, [ el('div', { class: 'box', onclick: function(){ if (!canLeft) return; if (!st.opened[mi] && !confirm('Soldan aldığın taşla bu el açmak zorundasın. Alınsın mı?')) return; K.act({ type: 'drawLeft' }); } }, [ lt != null ? tile(st, lt, 'big') : el('span', { text: '—' }) ]), el('span', { text: '⬅ Soldan al' }) ]));
  C.appendChild(el('div', { class: 'pilebox' + (my && st.step === 'draw' ? ' can' : '') }, [ el('div', { class: 'stackt', onclick: function(){ if (my && st.step === 'draw') K.act({ type: 'drawCenter' }); } }, st.cn ? [ tile(st, null), tile(st, null) ] : [ el('span', { class: 'meta', text: 'bitti' }) ]), el('span', { class: 'meta', style: 'font-size:11px;color:var(--muted);font-weight:700', text: 'Ortadan çek (' + (st.cn || 0) + ')' }) ]));
  C.appendChild(el('div', { class: 'gost' }, [ tile(st, st.ind, 'big'), el('span', { text: 'Gösterge' }) ]));
  var md = st.disc[me], mt = md[md.length - 1], canDisc = my && st.step === 'discard' && ui.sel.length === 1;
  C.appendChild(el('div', { class: 'spot' + (canDisc ? ' can' : '') }, [ el('div', { class: 'box', onclick: function(){ if (canDisc) doDiscard(); } }, [ mt != null ? tile(st, mt, 'big') : el('span', { text: '—' }) ]), el('span', { text: 'Buraya at ➡' }) ]));
  // masadaki perler
  var T = $('tbl'); T.innerHTML = '';
  if (st.table.length){
    var byOwner = {}; st.table.forEach(function(m, k){ (byOwner[m.owner] = byOwner[m.owner] || []).push(k); });
    Object.keys(byOwner).forEach(function(o){
      T.appendChild(el('div', { class: 'own', text: st.players[o].av + ' ' + st.players[o].name + (st.openVal[o] ? ' · ' + st.openVal[o] : '') }));
      var row = el('div', { class: 'row2' });
      byOwner[o].forEach(function(k){
        var m = st.table[k], can = my && st.step === 'discard' && st.opened[mi] && ui.sel.length && E.canAddTo(st, m, ui.sel);
        row.appendChild(el('div', { class: 'mld' + (can ? ' can' : ''), onclick: function(){ if (can){ K.act({ type: 'addTo', m: k, ids: ui.sel.slice() }); ui.sel = []; } else if (ui.sel.length && my) toast('Seçtiğin taş bu pere işlenmez'); } }, m.ids.map(function(id){ return tile(st, id); })));
      });
      T.appendChild(row);
    });
  }
  var s = $('status'); s.className = 'status' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🧮 El bitti' : my ? (st.step === 'draw' ? 'Sıra sende: ortadan çek ya da soldakini al' : (st.tookLeft != null ? 'Soldan aldın: bu el açmalısın' : st.opened[mi] ? 'Per indir, masaya işle ya da taş at' : 'Perlerini seçip "Per ekle", 101 olunca "Aç". Ya da bir taş at')) : st.players[st.turn].name + (st.step === 'draw' ? ' taş çekiyor…' : ' oynuyor…');
}
function doDiscard(){ var st = K.room.state; if (ui.sel.length !== 1) return toast('Atmak için tek taş seç'); K.act({ type: 'discard', id: ui.sel[0] }); ui.sel = []; }
function stageInfo(st){
  var total = 0, ok = true; ui.stage.forEach(function(m){ var r = E.meld(st, m); if (!r.ok) ok = false; else total += r.value; });
  return { total: total, ok: ok };
}
function renderMe(st, mi){
  var A = $('acts'), R = $('rack'), SB = $('stagebar'); A.innerHTML = ''; R.innerHTML = ''; SB.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); SB.classList.add('hidden'); return; }
  var h = E.hand(st, mi), my = st.phase === 'play' && st.turn === mi, disc = my && st.step === 'discard';
  loadSlots(st, h);
  var stg = staged();
  // aşamalı açılış çubuğu
  SB.classList.toggle('hidden', !(disc && !st.opened[mi] && ui.stage.length));
  if (disc && !st.opened[mi] && ui.stage.length){
    var inf = stageInfo(st), pairs = ui.stageType === 'pair';
    ui.stage.forEach(function(m, k){ SB.appendChild(el('div', { class: 'mld stage', title: 'Kaldırmak için dokun', onclick: function(){ ui.stage.splice(k, 1); if (!ui.stage.length) ui.stageType = null; renderMe(K.room.state, mi); } }, m.map(function(id){ return tile(st, id); }))); });
    SB.appendChild(el('span', { class: 'tot', text: pairs ? ui.stage.length + '/' + E.PAIR_MIN + ' çift' : inf.total + '/' + E.OPEN_MIN }));
    var canOpen = pairs ? ui.stage.length >= E.PAIR_MIN : inf.total >= E.OPEN_MIN;
    SB.appendChild(el('button', { class: 'small primary', text: pairs ? '👯 Çiftle aç' : '📂 Aç', disabled: canOpen ? null : 'disabled', onclick: function(){ K.act(pairs ? { type: 'openPairs', pairs: ui.stage.slice() } : { type: 'open', melds: ui.stage.slice() }); ui.stage = []; ui.stageType = null; } }));
    SB.appendChild(el('button', { class: 'small ghost', text: 'Temizle', onclick: function(){ ui.stage = []; ui.stageType = null; renderMe(K.room.state, mi); } }));
  }
  A.appendChild(el('button', { class: 'small', text: '🔢 Diz', onclick: function(){ arrange('seri', st, E.hand(st, mi)); renderMe(K.room.state, mi); } }));
  A.appendChild(el('button', { class: 'small', text: '👯 Çift', onclick: function(){ arrange('cift', st, E.hand(st, mi)); renderMe(K.room.state, mi); } }));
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
  A.appendChild(el('span', { class: 'grow' }));
  if (st.phase === 'play'){ A.appendChild(el('span', { class: 'tm', id: 'tm' })); tick(); }
  if (disc) A.appendChild(el('button', { class: 'small primary', text: '⬇ At', disabled: ui.sel.length === 1 && st.tookLeft == null ? null : 'disabled', onclick: doDiscard }));
  ui.slots.forEach(function(id, k){
    var slot = el('div', { class: 'slot', 'data-k': k });
    if (id != null){
      var t = tile(st, id, (ui.sel.indexOf(id) !== -1 ? 'sel' : '') + (stg[id] ? ' stg' : '') + (ui.fresh === id ? ' new' : ''));
      t.setAttribute('data-id', id);
      slot.appendChild(t);
    }
    R.appendChild(slot);
  });
  ui.fresh = null;
}
// dokun = seç, sürükle = taşı
(function(){
  var drag = null;
  document.addEventListener('pointerdown', function(e){
    var t = e.target.closest && e.target.closest('#rack .tile'); if (!t) return;
    drag = { id: +t.getAttribute('data-id'), x: e.clientX, y: e.clientY, el: t, moved: false, ghost: null };
  });
  document.addEventListener('pointermove', function(e){
    if (!drag) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8){ drag.moved = true; drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('ghost'); document.body.appendChild(drag.ghost); drag.el.style.opacity = '.3'; }
    if (drag.moved){ var r = drag.el.getBoundingClientRect(); drag.ghost.style.left = (e.clientX - r.width / 2) + 'px'; drag.ghost.style.top = (e.clientY - r.height / 2) + 'px'; e.preventDefault(); }
  }, { passive: false });
  document.addEventListener('pointerup', function(e){
    if (!drag) return; var d = drag; drag = null;
    var st = K.room && K.room.state, mi = K.myIdx(); if (!st || mi < 0) return;
    if (!d.moved){
      if (staged()[d.id]) return toast('Bu taş açılış perinde');
      var i = ui.sel.indexOf(d.id); if (i === -1) ui.sel.push(d.id); else ui.sel.splice(i, 1);
      renderMe(st, mi); renderTable(st, mi); return;
    }
    if (d.ghost) d.ghost.remove(); d.el.style.opacity = '';
    var under = document.elementFromPoint(e.clientX, e.clientY), slot = under && under.closest && under.closest('#rack .slot');
    if (slot){ var k = +slot.getAttribute('data-k'), from = ui.slots.indexOf(d.id); if (from !== -1 && k !== from){ var other = ui.slots[k]; ui.slots[k] = d.id; ui.slots[from] = other; store(ui.slotKey, JSON.stringify(ui.slots)); } }
    renderMe(st, mi);
  });
})();
function tick(){ var t = $('tm'); if (!t || !K.room) return; var st = K.room.state; var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)); t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 10); }
setInterval(tick, 500);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function renderResult(st, mi, prev){
  var key = st.phase + st.handNo; if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('okey101', K.room.code + ':' + st.log[st.log.length - 1].t, mi === st.winner); } catch(e){}
  var r = st.handRes || { pen: [] }, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🧮 ' + st.handNo + '. el bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  if (st.phase === 'over') b.appendChild(el('div', { class: 'big', text: '🏆 ' + st.players[st.winner].name + ' kazandı!' }));
  b.appendChild(el('p', { style: 'text-align:center;font-weight:800', text: r.w != null ? '🎉 ' + st.players[r.w].name + ' eli bitirdi' + (r.joker ? ' (okeyle, cezalar 2 kat)' : '') : '🀫 Ortada taş bitti' }));
  var tb = el('table', { class: 'rt' });
  tb.appendChild(el('tr', null, [ el('td', { text: '' }), el('td', { text: 'Bu el' }), el('td', { text: 'Toplam' }) ]));
  st.players.forEach(function(p, i){ tb.appendChild(el('tr', null, [ el('td', { text: p.av + ' ' + p.name }), el('td', { text: (r.pen[i] > 0 ? '+' : '') + r.pen[i] }), el('td', { style: 'font-weight:900;color:#ffd166', text: st.score[i] }) ])); });
  b.appendChild(tb);
  b.appendChild(el('p', { class: 'muted', style: 'font-size:12.5px', text: 'Bitiren −101 alır. Açmayan 202 ceza yer, açan elinde kalan taşların toplamını yazar (okey 25). Az puan iyidir.' }));
  var bar = el('div', { class: 'row', style: 'justify-content:center;margin-top:12px' });
  if (st.phase === 'handover') bar.appendChild(el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextHand' }); } }));
  else K.overButtons(bar, '101 Okey');
  b.appendChild(bar);
  setTimeout(function(){ $('resModal').classList.remove('hidden'); }, prev && prev.phase === 'play' ? 1300 : 0);
}

// ---------- Botlar ve süre ----------
var botAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state, host = st.hostId === K.pid, idle = Date.now() - K.lastChangeAt > 10000;
  if (st.phase === 'handover'){ if (host && Date.now() - st.log[st.log.length - 1].t > 15000) K.act({ type: 'nextHand' }); return; }
  if (st.phase !== 'play' || (!host && !idle)) return;
  if (Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 5000)){ K.act({ type: 'timeout' }); return; }
  if (Date.now() < botAt) return;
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
  b.appendChild(el('div', { html: '<p>Başlayan 22, diğerleri 21 taş alır. Gösterge ve okey normal okeydeki gibidir (★ okey, ✿ sahte okey).</p><h3>📂 Eli açmak</h3><ul><li>Perlerinin (seri ve grup) sayı toplamı <b>101 ya da üstü</b> olunca elini açarsın.</li><li>Ya da en az <b>5 çiftle</b> açabilirsin.</li><li>Taşlara dokunarak seç, "Per ekle" ile açılışa ekle, 101 olunca "Aç". "🪄 Bul" en iyi perleri senin için seçer.</li><li>Soldan taş alırsan o el açmak zorundasın.</li></ul><h3>➕ Açtıktan sonra</h3><ul><li>Yeni perler indirebilir, masadaki perlere taş <b>işleyebilirsin</b> (taşı seç, yeşil yanan pere dokun).</li><li>Taşlarını sürükleyerek ıstakada yer değiştirebilirsin.</li></ul><h3>🧮 Ceza</h3><ul><li>Elini bitiren −101 alır.</li><li>Açmayan oyuncu 202 ceza yer.</li><li>Açanlar elinde kalan taşların toplamını yazar (okey 25 sayılır).</li><li>Okey atarak bitirirsen bütün cezalar 2 kat. Çiftle açanın cezası 2 kat.</li><li>El sayısı bitince en az cezası olan kazanır.</li></ul>' }));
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
