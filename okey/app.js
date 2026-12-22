(function(){
'use strict';
var E = window.OkeyEngine, BOT = window.OkeyBot;
var ui = { tab: 'chat', sel: null, slots: null, slotKey: null };
var K = RoomKit({ game: 'okey', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😭', '👑'],
  sounds: { play: [[300, 0, .05, 'square'], [200, .03, .06, 'square']], win: [[660, 0, .1], [880, .1, .1], [1100, .2, .25]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function tile(st, id, cls){
  if (id == null) return el('div', { class: 'tile back' + (cls ? ' ' + cls : '') });
  if (id >= 104) return el('div', { class: 'tile fake' + (cls ? ' ' + cls : ''), title: 'Sahte okey' }, [ '✿' ]);
  var jk = E.isJoker(st, id);
  return el('div', { class: 'tile c' + E.col(id) + (jk ? ' jk' : '') + (cls ? ' ' + cls : ''), title: E.tname(st, id) }, [ String(E.num(id)), el('i') ]);
}
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1150); }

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
    var last = -1; ui.slots.forEach(function(x, k){ if (x != null) last = k; });
    var k = ui.slots.indexOf(null, last + 1); if (k === -1) k = ui.slots.indexOf(null);
    ui.slots[k] = id; ui.fresh = id;
  });
  store(key, JSON.stringify(ui.slots));
}
function arrange(mode, st, h){
  var v = function(id){ return E.isJoker(st, id) ? { c: 9, n: 99 } : E.val(st, id); };
  var out = [], groups = [];
  if (mode === 'cift'){
    var by = {}; h.forEach(function(id){ var w = v(id), k = w.c + ':' + w.n; (by[k] = by[k] || []).push(id); });
    var ks = Object.keys(by).sort(function(a, b){ return by[b].length - by[a].length; });
    ks.forEach(function(k){ groups.push(by[k]); });
  } else {
    var jk = h.filter(function(id){ return E.isJoker(st, id); }), rest = h.filter(function(id){ return !E.isJoker(st, id); });
    // önce aynı sayılı grupları (3+ farklı renk) ayır
    var byN = {}; rest.forEach(function(id){ var w = v(id); (byN[w.n] = byN[w.n] || {}); if (!byN[w.n][w.c]) byN[w.n][w.c] = id; });
    var used = {};
    rest.slice().sort(function(a, b){ var x = v(a), y = v(b); return x.c - y.c || x.n - y.n; }).forEach(function(){});
    // seri adayları: aynı renk ardışık 3+
    var byC = [[], [], [], []]; rest.forEach(function(id){ byC[v(id).c].push(id); });
    byC.forEach(function(arr){
      arr.sort(function(a, b){ return v(a).n - v(b).n; });
      var run = [];
      arr.forEach(function(id){
        if (run.length && v(id).n === v(run[run.length - 1]).n) return; // tekrar eden aynı taş sonra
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
  // satırlara yerleştir: her grup arasında bir boşluk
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

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); return; }
  show('game');
  var ok = E.okeyOf(st.ind);
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.handNo + '. el · Okey: ' + E.TC[ok.c] + ' ' + ok.n;
  renderScore(st, mi); renderTable(st, mi); renderMe(st, mi); renderLog(st);
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t)){
    if (st.last.kind === 'bitir'){ fx('OKEY!'); K.sfx('win'); try { navigator.vibrate && navigator.vibrate([40, 40, 80]); } catch(e){} }
    else K.sfx('play');
  }
  if (prev && st.gost && !prev.gost) fx('GÖSTERGE!');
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
  segOn('targetSeg', 'data-t', st.settings.start, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n !== 4;
  $('startBtn').textContent = n < 4 ? (4 - n) + ' kişi eksik · bot ekleyebilirsin' : 'Oyunu Başlat 🀄';
  $('waitNote').textContent = host ? 'Herkes ' + st.settings.start + ' puanla başlar. Eli bitiren olunca diğerleri 2 puan kaybeder.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderScore(st, mi){
  var box = $('score'); box.innerHTML = '';
  st.players.forEach(function(p, i){
    box.appendChild(el('div', { class: 'tm0' + (st.turn === i && st.phase === 'play' ? ' cur' : '') }, [ el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: p.av + ' ' + p.name + (i === mi ? ' (sen)' : '') }), el('small', { text: (st.n[i] || 0) + ' taş' }) ]), el('b', { text: st.score[i] }) ]));
  });
}
function renderTable(st, mi){
  var O = $('opps'); O.innerHTML = ''; var me = mi >= 0 ? mi : 0;
  [1, 2, 3].forEach(function(k){
    var i = (me + k) % 4, p = st.players[i], d = st.disc[i], top = d[d.length - 1];
    var dz = el('div', { class: 'dz' }, [ top != null ? tile(st, top) : el('span', { class: 'meta', text: 'atılan yok' }) ]);
    O.appendChild(el('div', { class: 'opp' + (st.turn === i && st.phase === 'play' ? ' cur' : '') }, [ el('span', { class: 'nm', text: p.av + ' ' + p.name + (st.turn === i ? ' ⏳' : '') }), el('span', { class: 'meta', text: (st.n[i] || 0) + ' taş · attığı:' }), dz ]));
  });
  var C = $('center'); C.innerHTML = '';
  var my = mi >= 0 && st.phase === 'play' && st.turn === mi, L = st.disc[(me + 3) % 4], lt = L[L.length - 1];
  var leftSpot = el('div', { class: 'spot' + (my && st.step === 'draw' && lt != null ? ' can' : '') }, [ el('div', { class: 'box', onclick: function(){ if (my && st.step === 'draw' && lt != null) K.act({ type: 'drawLeft' }); } }, [ lt != null ? tile(st, lt, 'big') : el('span', { text: '—' }) ]), el('span', { text: '⬅ Soldan al' }) ]);
  var pb = el('div', { class: 'pilebox' + (my && st.step === 'draw' ? ' can' : '') }, [ el('div', { class: 'stackt', onclick: function(){ if (my && st.step === 'draw') K.act({ type: 'drawCenter' }); } }, st.cn ? [ tile(st, null), tile(st, null) ] : [ el('span', { class: 'meta', text: 'bitti' }) ]), el('span', { class: 'meta', style: 'font-size:11px;color:var(--muted);font-weight:700', text: 'Ortadan çek (' + (st.cn || 0) + ')' }) ]);
  var g = el('div', { class: 'gost' }, [ tile(st, st.ind, 'big'), el('span', { text: 'Gösterge' }) ]);
  var md = st.disc[me], mt = md[md.length - 1];
  var rightSpot = el('div', { class: 'spot' + (my && st.step === 'discard' && ui.sel != null ? ' can' : '') }, [ el('div', { class: 'box', onclick: function(){ if (my && st.step === 'discard' && ui.sel != null) doDiscard(st, mi); } }, [ mt != null ? tile(st, mt, 'big') : el('span', { text: '—' }) ]), el('span', { text: 'Buraya at ➡' }) ]);
  C.appendChild(leftSpot); C.appendChild(pb); C.appendChild(g); C.appendChild(rightSpot);
  var s = $('status'); s.className = 'status' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🧮 El bitti' : my ? (st.step === 'draw' ? 'Sıra sende: ortadan çek ya da soldakini al' : 'Atacağın taşı seç, sonra "At"a bas') : st.players[st.turn].name + (st.step === 'draw' ? ' taş çekiyor…' : ' taş atıyor…');
}
function finishers(st, h){ if (h.length !== 15) return []; return h.filter(function(id){ return E.canFinishWith(st, h, id); }); }
function doDiscard(st, mi){
  var h = E.hand(st, mi), id = ui.sel; if (id == null) return;
  var fin = E.canFinishWith(st, h, id);
  if (fin){ K.act({ type: 'finish', id: id }); ui.sel = null; return; }
  K.act({ type: 'discard', id: id }); ui.sel = null;
}
function renderMe(st, mi){
  var A = $('acts'), R = $('rack'); A.innerHTML = ''; R.innerHTML = '';
  if (mi < 0){ A.appendChild(el('span', { class: 'muted', text: '👀 İzliyorsun' })); $('fbar').classList.add('hidden'); return; }
  var h = E.hand(st, mi), my = st.phase === 'play' && st.turn === mi;
  loadSlots(st, h);
  if (ui.sel != null && h.indexOf(ui.sel) === -1) ui.sel = null;
  var fins = my && st.step === 'discard' ? finishers(st, h) : [];
  $('fbar').classList.toggle('hidden', !fins.length);
  if (fins.length) $('fbar').textContent = '🎉 Elin bitiyor! Yeşil çerçeveli taşı seç ve "Bitir"e bas';
  A.appendChild(el('button', { class: 'small', text: '🔢 Seri diz', onclick: function(){ arrange('seri', st, E.hand(st, mi)); renderMe(K.room.state, mi); } }));
  A.appendChild(el('button', { class: 'small', text: '👯 Çift diz', onclick: function(){ arrange('cift', st, E.hand(st, mi)); renderMe(K.room.state, mi); } }));
  if (st.phase === 'play' && !st.acted[mi] && !st.gost && h.some(function(x){ return x < 104 && E.col(x) === E.col(st.ind) && E.num(x) === E.num(st.ind); }))
    A.appendChild(el('button', { class: 'small primary', text: '👁 Gösterge göster', onclick: function(){ K.act({ type: 'gosterge' }); } }));
  A.appendChild(el('span', { class: 'grow' }));
  if (st.phase === 'play'){ A.appendChild(el('span', { class: 'tm', id: 'tm' })); tick(); }
  if (my && st.step === 'discard'){
    var canFin = ui.sel != null && fins.indexOf(ui.sel) !== -1;
    A.appendChild(el('button', { class: 'small primary', text: canFin ? '🎉 Bitir' : '⬇ At', disabled: ui.sel == null ? 'disabled' : null, onclick: function(){ doDiscard(K.room.state, mi); } }));
  }
  ui.slots.forEach(function(id, k){
    var slot = el('div', { class: 'slot' + (ui.sel != null && id == null ? ' tgt' : '') });
    slot.onclick = function(){
      if (id == null){ if (ui.sel != null){ var from = ui.slots.indexOf(ui.sel); ui.slots[from] = null; ui.slots[k] = ui.sel; ui.sel = null; store(ui.slotKey, JSON.stringify(ui.slots)); renderMe(K.room.state, mi); renderTable(K.room.state, mi); } return; }
      if (ui.sel === id) ui.sel = null;
      else if (ui.sel != null && !(my && st.step === 'discard' && false)){ var a = ui.slots.indexOf(ui.sel); ui.slots[a] = id; ui.slots[k] = ui.sel; ui.sel = null; store(ui.slotKey, JSON.stringify(ui.slots)); }
      else ui.sel = id;
      renderMe(K.room.state, mi); renderTable(K.room.state, mi);
    };
    if (id != null){
      var t = tile(st, id, (ui.sel === id ? 'sel' : '') + (fins.indexOf(id) !== -1 ? ' fin' : '') + (ui.fresh === id ? ' new' : ''));
      t.ondblclick = function(e){ e.preventDefault(); if (my && st.step === 'discard'){ ui.sel = id; doDiscard(K.room.state, mi); } };
      slot.appendChild(t);
    }
    R.appendChild(slot);
  });
  ui.fresh = null;
}
function tick(){ var t = $('tm'); if (!t || !K.room) return; var st = K.room.state; var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000)); t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8); }
setInterval(tick, 500);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function renderResult(st, mi, prev){
  var key = st.phase + st.handNo + (st.gost ? 'g' : ''); if (ui.resShown === key) return; ui.resShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('okey', K.room.code + ':' + st.log[st.log.length - 1].t, mi === st.winner); } catch(e){}
  var r = st.handRes || {}, b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏆 Oyun bitti' : '🧮 ' + st.handNo + '. el bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  if (st.phase === 'over') b.appendChild(el('div', { class: 'big', text: '🏆 ' + st.players[st.winner].name + ' kazandı!' }));
  if (r.w != null && r.type !== 'gosterge'){
    b.appendChild(el('p', { style: 'text-align:center;font-weight:800', text: '🎉 ' + st.players[r.w].name + (r.type === 'cift' ? ' çiftten' : '') + (r.joker ? ' okey atarak' : '') + ' bitirdi · diğerleri −' + r.loss }));
    var wh = E.hand(st, r.w), row = el('div', { style: 'display:flex;flex-wrap:wrap;gap:3px;justify-content:center;margin:8px 0;--tw:24px' });
    wh.slice().sort(function(a, b){ var x = E.val(st, a), y = E.val(st, b); return (E.isJoker(st, a) - E.isJoker(st, b)) || x.c - y.c || x.n - y.n; }).forEach(function(id){ row.appendChild(tile(st, id)); });
    b.appendChild(row);
  } else if (r.type === 'gosterge') b.appendChild(el('p', { style: 'text-align:center', text: '👁 Gösterge ile puan bitti.' }));
  else b.appendChild(el('p', { style: 'text-align:center', text: '🀫 Ortada taş kalmadı, kimse kaybetmedi.' }));
  var tb = el('table', { class: 'rt' });
  st.players.forEach(function(p, i){ tb.appendChild(el('tr', null, [ el('td', { text: p.av + ' ' + p.name }), el('td', { style: 'font-weight:900;color:#ffd166', text: st.score[i] }) ])); });
  b.appendChild(tb);
  var bar = el('div', { class: 'row', style: 'justify-content:center;margin-top:12px' });
  if (st.phase === 'handover') bar.appendChild(el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextHand' }); } }));
  else K.overButtons(bar, 'Okey');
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
  b.appendChild(el('div', { html: '<p>4 renk (kırmızı, sarı, mavi, siyah), 1–13 arası sayılar, her taştan 2 tane ve 2 sahte okey (✿). Başlayan 15, diğerleri 14 taş alır.</p><h3>🃏 Okey taşı</h3><p>Ortadaki <b>gösterge</b> taşının bir üstü okeydir (gösterge Sarı 7 ise okey Sarı 8). Okey her taşın yerine geçer (★ ile işaretli). Sahte okey ise okey taşının kendisi gibi sayılır.</p><h3>🔄 Sıra</h3><ul><li>Ortadan bir taş çek ya da solundaki oyuncunun attığı taşı al.</li><li>Sonra bir taş at (taşa dokun → "At").</li><li>Taşları ıstakada dokunup başka yere dokunarak taşıyabilirsin; "Seri diz" ve "Çift diz" otomatik dizer.</li></ul><h3>🎉 Eli bitirmek</h3><ul><li>14 taşın tamamı <b>seri</b> (aynı renk ardışık 3+, 12-13-1 olur) ve <b>grup</b> (aynı sayı, farklı renk 3–4) olursa 15. taşı atarak bitirirsin.</li><li>Ya da 7 <b>çift</b> ile bitirebilirsin.</li><li>Elin bitebildiğinde yeşil uyarı çıkar.</li></ul><h3>🧮 Puan</h3><ul><li>Herkes başlangıç puanıyla başlar. Eli bitiren olunca diğerleri <b>2</b> puan kaybeder.</li><li>Çiftten ya da okey atarak bitirme: <b>4</b>, ikisi birden: <b>8</b>.</li><li>Elinde göstergenin aynısı varsa ilk hamlenden önce gösterirsen diğerleri 1 kaybeder.</li><li>Biri 0\'a düşünce oyun biter, puanı en yüksek olan kazanır.</li></ul>' }));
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
