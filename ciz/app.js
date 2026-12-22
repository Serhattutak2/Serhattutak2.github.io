(function(){
'use strict';
var E = window.CizEngine;
var ui = { strokes: [], turn: null, color: '#2b2340', size: 6, erase: false, lastOk: 0 };
var K = RoomKit({ game: 'ciz', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return true; }, onHome: function(){ renderHome(); show('home'); }, onSend: onSend,
  emojis: ['👍', '😂', '🤔', '😱', '🔥', '👏', '🙈', '🎨'] });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;

function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function hex(st, i){ return E.colorOf(st.players[i].color).hex; }
function amDrawer(st){ var mi = K.myIdx(st); return mi >= 0 && st.drawer === mi; }

// ---------- Çizim ----------
var cv = $('cv'), cx = cv.getContext('2d'), dirty = true;
var PAL = ['#2b2340', '#ffffff', '#9aa3ad', '#e5383b', '#ff8a3d', '#f4c430', '#36b36a', '#1fa3a3', '#3d7be0', '#8a5be0', '#e66aa8', '#8b5a3c'];
var SIZES = [3, 6, 12, 24];
function redraw(){
  dirty = false;
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, 1000, 750);
  ui.strokes.forEach(function(s){
    var p = s.p; if (!p || p.length < 2) return;
    cx.strokeStyle = s.c; cx.lineWidth = s.w; cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.beginPath(); cx.moveTo(p[0], p[1]);
    if (p.length === 2) cx.lineTo(p[0] + .1, p[1] + .1);
    for (var i = 2; i < p.length; i += 2) cx.lineTo(p[i], p[i + 1]);
    cx.stroke();
  });
}
(function loop(){ if (dirty) redraw(); requestAnimationFrame(loop); })();
function findStroke(id){ for (var i = ui.strokes.length - 1; i >= 0; i--) if (ui.strokes[i].id === id) return ui.strokes[i]; return null; }
function resetTurn(t){ if (ui.turn !== t){ ui.turn = t; ui.strokes = []; dirty = true; } }
// Uzaktan gelen çizim parçaları
K.on('s', function(d){ if (!d || d.t !== ui.turn) return; var s = findStroke(d.id); if (!s){ s = { id: d.id, c: d.c, w: d.w, p: [] }; ui.strokes.push(s); } s.p = s.p.concat(d.p); dirty = true; });
K.on('u', function(d){ if (!d || d.t !== ui.turn) return; ui.strokes = ui.strokes.filter(function(s){ return s.id !== d.id; }); dirty = true; });
K.on('x', function(d){ if (!d || d.t !== ui.turn) return; ui.strokes = []; dirty = true; });
K.on('q', function(d){ var st = K.room && K.room.state; if (st && d && d.t === ui.turn && amDrawer(st)) K.send('all', { t: ui.turn, s: ui.strokes }); });
K.on('all', function(d){ if (!d || d.t !== ui.turn || amDrawer(K.room.state)) return; if ((d.s || []).length >= ui.strokes.length){ ui.strokes = d.s; dirty = true; } });

var cur = null, pending = [], sendT = null;
function pt(e){ var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 750)]; }
function flushPts(){ if (!cur || !pending.length) return; K.send('s', { t: ui.turn, id: cur.id, c: cur.c, w: cur.w, p: pending }); pending = []; }
cv.addEventListener('pointerdown', function(e){
  var st = K.room && K.room.state; if (!st || st.phase !== 'draw' || !amDrawer(st)) return;
  e.preventDefault(); cv.setPointerCapture(e.pointerId);
  var p = pt(e);
  cur = { id: Math.random().toString(36).slice(2, 9), c: ui.erase ? '#ffffff' : ui.color, w: ui.erase ? Math.max(18, ui.size * 2) : ui.size, p: p };
  ui.strokes.push(cur); pending = p.slice(); dirty = true;
  clearInterval(sendT); sendT = setInterval(flushPts, 70);
});
cv.addEventListener('pointermove', function(e){
  if (!cur) return; e.preventDefault();
  var list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  list.forEach(function(ev){ var p = pt(ev), L = cur.p.length; if (Math.abs(p[0] - cur.p[L - 2]) + Math.abs(p[1] - cur.p[L - 1]) < 3) return; cur.p.push(p[0], p[1]); pending.push(p[0], p[1]); });
  dirty = true;
});
function endStroke(){ if (!cur) return; flushPts(); clearInterval(sendT); cur = null; }
cv.addEventListener('pointerup', endStroke); cv.addEventListener('pointercancel', endStroke);
function buildTools(){
  var T = $('tools'); T.innerHTML = '';
  PAL.forEach(function(c){ var b = el('button', { class: 'sw' + (!ui.erase && ui.color === c ? ' on' : ''), style: 'background:' + c + (c === '#ffffff' ? ';box-shadow:0 0 0 2px #2b2340' : ''), title: 'Renk', onclick: function(){ ui.color = c; ui.erase = false; buildTools(); } }); T.appendChild(b); });
  SIZES.forEach(function(s){ var w = Math.max(4, s * .8); T.appendChild(el('button', { class: 'small sz' + (ui.size === s ? ' on' : ''), title: 'Kalınlık', onclick: function(){ ui.size = s; buildTools(); } }, [ el('i', { style: 'width:' + w + 'px;height:' + w + 'px' }) ])); });
  T.appendChild(el('button', { class: 'small' + (ui.erase ? ' on' : ''), text: '🧽 Silgi', onclick: function(){ ui.erase = !ui.erase; buildTools(); } }));
  T.appendChild(el('button', { class: 'small', text: '↩ Geri al', onclick: function(){ var s = ui.strokes.pop(); if (s){ dirty = true; K.send('u', { t: ui.turn, id: s.id }); } } }));
  T.appendChild(el('button', { class: 'small', text: '🗑 Temizle', onclick: function(){ if (!ui.strokes.length) return; ui.strokes = []; dirty = true; K.send('x', { t: ui.turn }); } }));
  T.appendChild(el('button', { class: 'small', text: '⏭ Pas', onclick: function(){ if (confirm('Bu kelimeyi geçmek istiyor musun? Kimse puan alamaz.')) K.act({ type: 'skip' }); } }));
}

// ---------- Ekranlar ----------
function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('overModal').classList.add('hidden'); return; }
  if (mi === -1 && st.phase !== 'over' && !ui.askedJoin){ ui.askedJoin = true; var n = K.myName || prompt('Oyun sürüyor. Katılmak için adını yaz:'); if (n){ K.myName = n; store('fetih_name', n); K.act({ type: 'join', name: n }); return; } }
  show('game');
  if (st.turnId){ var was = ui.turn; resetTurn(st.turnId); if (was !== st.turnId && st.phase === 'draw' && !amDrawer(st)) K.send('q', { t: st.turnId }); }
  if (prev && prev.phase !== 'draw' && st.phase === 'draw' && !amDrawer(st)) setTimeout(function(){ if (!ui.strokes.length) K.send('q', { t: st.turnId }); }, 1500);
  renderTop(st, mi); renderStrip(st, mi); renderOver(st, mi, prev); renderTools(st, mi); renderInput(st, mi);
  if (prev){
    var l = st.log[st.log.length - 1], pl = prev.log[prev.log.length - 1];
    if (l && (!pl || l.t !== pl.t) && l.m.indexOf('✅') === 0){ K.addMsg({ id: 'ok' + l.t, name: '', color: 'yesil', body: l.m, created_at: l.t, ok: 1 }, true); K.sfx('good'); }
    if (prev.phase !== st.phase && st.phase === 'choose' && amDrawer(st)){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(60); } catch(e){} }
  }
  if (st.phase === 'over') showFinal(st, mi, prev); else $('overModal').classList.add('hidden');
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son odaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid;
  $('lobbyCode').textContent = K.room.code;
  $('joinBox').classList.toggle('hidden', mi !== -1);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  $('countLbl').textContent = 'Oyuncular (' + st.players.length + '/12)';
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { class: 'av', style: 'border-color:' + hex(st, i), text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }),
    host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  segOn('roundSeg', 'data-r', st.settings.rounds, host); segOn('timeSeg', 'data-t', st.settings.time, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = st.players.length < 2;
  $('startBtn').textContent = st.players.length < 2 ? 'En az 2 kişi gerekli' : 'Oyunu Başlat 🎨';
  $('waitNote').textContent = host ? 'Linki paylaş. 3-8 kişi en eğlencelisi. (Bu oyunda bot yok, çizmek insan işi 😄)' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function hintMask(st){
  var w = E.word(st); if (!w) return st.mask || '';
  var total = st.settings.time * 1000, el2 = Date.now() - st.startAt, show = el2 > total * .45 ? 1 : 0;
  if (el2 > total * .72 && w.length > 4) show = 2;
  var seed = 0; for (var i = 0; i < st.turnId.length; i++) seed = (seed * 31 + st.turnId.charCodeAt(i)) >>> 0;
  var idx = []; for (i = 0; i < w.length; i++) if (w[i] !== ' ') idx.push(i);
  var open = []; for (i = 0; i < show && idx.length; i++){ var k = seed % idx.length; open.push(idx.splice(k, 1)[0]); seed = (seed * 7 + 13) >>> 0; }
  return w.split('').map(function(ch, j){ return ch === ' ' ? '  ' : open.indexOf(j) !== -1 ? ch.toLocaleUpperCase('tr') : '_'; }).join(' ');
}
function renderTop(st, mi){
  $('rnd').textContent = st.phase === 'over' ? 'Bitti' : 'Tur ' + st.round + '/' + st.settings.rounds;
  var w = $('word'); w.className = 'word'; w.innerHTML = '';
  if (st.phase === 'draw'){
    if (amDrawer(st) || (mi >= 0 && st.got[mi])){ w.classList.add('mine'); w.appendChild(document.createTextNode(E.word(st).toLocaleUpperCase('tr'))); w.appendChild(el('small', { text: amDrawer(st) ? 'Bunu çiz!' : 'Bildin! 🎉' })); }
    else { w.appendChild(document.createTextNode(hintMask(st))); w.appendChild(el('small', { text: E.word(st).length + ' harf' })); }
  } else if (st.phase === 'choose') w.appendChild(document.createTextNode(amDrawer(st) ? 'Kelime seç!' : '…'));
  else if (st.phase === 'reveal' && st.last) { w.classList.add('mine'); w.textContent = st.last.w.toLocaleUpperCase('tr'); }
  tick();
}
function tick(){
  var t = $('tmr'); if (!K.room) return; var st = K.room.state;
  if (!st.deadline || st.phase === 'over' || st.phase === 'lobby'){ t.textContent = ''; return; }
  var left = Math.max(0, Math.ceil((st.deadline - Date.now()) / 1000));
  t.textContent = left; t.classList.toggle('low', st.phase === 'draw' && left <= 10);
  if (st.phase === 'draw' && !amDrawer(st)){ var m = hintMask(st); var w = $('word'); if (w.firstChild && w.firstChild.nodeType === 3 && !w.classList.contains('mine') && w.firstChild.textContent !== m) w.firstChild.textContent = m; }
}
setInterval(tick, 500);
function renderStrip(st, mi){
  var s = $('strip'), pos = s.scrollLeft; s.innerHTML = '';
  st.players.map(function(p, i){ return i; }).sort(function(a, b){ return st.players[b].score - st.players[a].score; }).forEach(function(i){
    var p = st.players[i];
    var cls = 'pchip' + (i === st.drawer && st.phase !== 'over' ? ' draw' : '') + (st.got && st.got[i] ? ' got' : '') + (p.gone ? ' gone' : '') + (i === mi ? ' me' : '');
    s.appendChild(el('div', { class: cls }, [ el('span', { class: 'av', style: 'border-color:' + hex(st, i), text: i === st.drawer && st.phase !== 'over' ? '✏️' : p.av }), el('span', { text: p.name }), el('b', { text: p.score }), st.got && st.got[i] ? el('span', { text: '✅' }) : null ]));
  });
  s.scrollLeft = pos;
}
function renderOver(st, mi, prev){
  var o = $('over'); o.innerHTML = '';
  if (st.phase === 'choose'){
    o.classList.remove('hidden');
    if (amDrawer(st)){
      o.appendChild(el('h2', { text: '✏️ Sıra sende! Bir kelime seç:' }));
      var ch = el('div', { class: 'choices' });
      E.choices(st).forEach(function(w, i){ ch.appendChild(el('button', { class: 'primary', text: w, onclick: function(){ K.act({ type: 'choose', i: i }); } })); });
      o.appendChild(ch); o.appendChild(el('div', { class: 'muted', text: 'Seçmezsen ilk kelime otomatik seçilir.' }));
    } else {
      o.appendChild(el('div', { class: 'big', text: '🤔' }));
      o.appendChild(el('h2', { text: st.players[st.drawer].name + ' kelime seçiyor…' }));
      o.appendChild(el('div', { class: 'muted', text: 'Çizmeye başlayınca tahmin etmeye hazır ol!' }));
    }
  } else if (st.phase === 'reveal' && st.last){
    o.classList.remove('hidden');
    o.appendChild(el('div', { class: 'muted', text: st.last.why === 'all' ? 'Herkes bildi! 🎉' : st.last.why === 'skip' ? 'Kelime geçildi' : st.last.why === 'left' ? 'Çizen ayrıldı' : 'Süre doldu ⏱' }));
    o.appendChild(el('div', null, [ 'Kelime: ', el('span', { class: 'big', text: st.last.w }) ]));
    var ul = el('ul');
    Object.keys(st.last.got).sort(function(a, b){ return st.last.got[a].n - st.last.got[b].n; }).forEach(function(k){ ul.appendChild(el('li', { text: '✅ ' + st.players[k].name + ' +' + st.last.got[k].pts })); });
    if (st.last.drawPts) ul.appendChild(el('li', { text: '✏️ ' + st.players[st.last.drawer].name + ' (çizen) +' + st.last.drawPts }));
    if (!ul.children.length) ul.appendChild(el('li', { class: 'muted', text: 'Kimse bilemedi 😅' }));
    o.appendChild(ul);
    if (prev && prev.phase === 'draw') K.sfx(mi >= 0 && st.last.got[mi] ? 'good' : 'pop');
  } else o.classList.add('hidden');
}
function renderTools(st, mi){
  var show2 = st.phase === 'draw' && amDrawer(st);
  $('tools').classList.toggle('hidden', !show2);
  if (show2 && !$('tools').children.length) buildTools();
  if (!show2) $('tools').innerHTML = '';
  cv.style.cursor = show2 ? 'crosshair' : 'default';
}
function renderInput(st, mi){
  var inp = $('chatIn');
  inp.placeholder = mi < 0 ? 'İzleyicisin' : st.phase === 'draw' && amDrawer(st) ? 'Sohbet (kelimeyi yazma!)' : st.phase === 'draw' && !st.got[mi] ? 'Tahminini yaz…' : 'Mesaj yaz…';
}
function onSend(text){
  text = String(text || '').trim(); if (!text || !K.room) return;
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'draw' && mi >= 0){
    var w = E.word(st), n = E.norm(text), nw = E.norm(w);
    if (!amDrawer(st) && !st.got[mi]){
      if (n === nw){ K.act({ type: 'guess', g: text }); return; }
      if (nw.length > 3 && E.lev(n, nw) === 1) toast('🔥 Çok yaklaştın!', true);
    } else if (n.indexOf(nw) !== -1){ toast('🤫 Kelimeyi yazamazsın!'); return; }
  }
  K.sendChat(text);
}
function showFinal(st, mi, prev){
  if (ui.finalShown === K.room.code + st.log.length) return; ui.finalShown = K.room.code + st.log.length;
  try { if (window.Acct && mi >= 0) Acct.gameOver('ciz', K.room.code + ':' + (st.log && st.log.length ? st.log[st.log.length - 1].t : 0), (st.winners || []).indexOf(mi) !== -1); } catch(e){}
  var b = $('overInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '🏆 Oyun bitti!' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('overModal').classList.add('hidden'); } }) ]));
  var ord = st.players.map(function(p, i){ return i; }).sort(function(a, c){ return st.players[c].score - st.players[a].score; });
  var pod = el('div', { class: 'podium' }), H = [110, 80, 60], M = ['🥇', '🥈', '🥉'], C = ['#ffd166', '#dfe6ee', '#e8a87c'];
  [1, 0, 2].forEach(function(k){ var i = ord[k]; if (i == null) return; pod.appendChild(el('div', null, [ el('div', { text: st.players[i].av + ' ' + st.players[i].name }), el('div', { class: 'bar', style: 'height:' + H[k] + 'px;background:' + C[k], text: M[k] }), el('div', { text: st.players[i].score + ' puan' }) ])); });
  b.appendChild(pod);
  var tb = el('table', { class: 'score' }); ord.forEach(function(i, r){ tb.appendChild(el('tr', null, [ el('td', { text: (r + 1) + '. ' + st.players[i].name + (i === mi ? ' (sen)' : '') }), el('td', { text: st.players[i].score }) ])); });
  b.appendChild(tb);
  var row = el('div', { class: 'row', style: 'justify-content:center;margin-top:14px' });
  row.appendChild(st.hostId === K.pid ? el('button', { class: 'primary', text: '🔁 Yeni oyun', onclick: function(){ K.act({ type: 'again' }); } }) : el('a', { class: 'back', href: '../', text: '← Ahbap Masası' }));
  b.appendChild(row);
  $('overModal').classList.remove('hidden');
  if (prev) K.sfx('good');
}

// Süre dolunca: kurucu (o yoksa herhangi biri) ilerletir
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state; if (!st.deadline || st.phase === 'lobby' || st.phase === 'over') return;
  var host = st.hostId === K.pid, mi = K.myIdx(st), late = Date.now() - st.deadline;
  if (late > (host ? 300 : amDrawer(st) ? 1500 : 4000 + Math.max(0, mi) * 800)) K.act({ type: 'timeout' });
}, 500);

// ---------- Menü, rehber, lobi ----------
$('menuBtn').onclick = function(){
  var st = K.room.state, mi = K.myIdx(st), host = st.hostId === K.pid, box = $('menuInner'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '☰ Menü' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('menu').classList.add('hidden'); } }) ]));
  var l = el('div', { class: 'stack' });
  l.appendChild(el('button', { style: 'width:100%', text: '📖 Kurallar', onclick: function(){ $('menu').classList.add('hidden'); openGuide(); } }));
  l.appendChild(el('button', { style: 'width:100%', text: K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı', onclick: function(){ K.soundOn(!K.soundOn()); this.textContent = K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı'; } }));
  l.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: function(){ K.share('Çiz Bil', '🎨 ÇİZ BİL oynuyoruz, gel!'); } }));
  if (host && st.phase !== 'over'){ var rr = el('div', { class: 'row' }); st.players.forEach(function(p, i){ if (i !== mi && !p.gone) rr.appendChild(el('button', { class: 'small', text: '⛔ ' + p.name, onclick: function(){ if (confirm(p.name + ' atılsın mı?')){ K.act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); }); if (rr.children.length){ l.appendChild(el('div', { class: 'lbl', text: 'Oyundan at' })); l.appendChild(rr); } }
  if (mi >= 0 && st.phase !== 'over') l.appendChild(el('button', { style: 'width:100%', text: '🚪 Oyundan ayrıl', onclick: function(){ if (confirm('Oyundan ayrılmak istiyor musun?')){ K.act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
  l.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:10px', text: '← Ahbap Masası' }));
  box.appendChild(l); $('menu').classList.remove('hidden');
};
['menu', 'guide', 'overModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Çiz Bil nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Sırayla herkes çizer. Çizen kişi 3 kelimeden birini seçer ve süre bitmeden çizer. Diğerleri aşağıdaki kutuya tahminlerini yazar.</p>' +
    '<h3>⭐ Puanlar</h3><ul><li>Ne kadar <b>erken</b> bilirsen o kadar çok puan.</li><li>İlk bilen daha fazla alır.</li><li>Çizen, bilen her kişi için puan kazanır.</li></ul>' +
    '<h3>💡 İpuçları</h3><ul><li>Süre ilerledikçe kelimenin harfleri açılır.</li><li>Yaklaşırsan "Çok yaklaştın!" uyarısı çıkar.</li><li>Çizen ve bilenler kelimeyi sohbete yazamaz.</li><li>Harf ya da sayı çizmek yok, dürüst oyna! 😄</li></ul>' +
    '<h3>🎨 Çizim araçları</h3><p>Renkler, kalem kalınlığı, silgi, geri al ve temizle düğmeleri çizerken altta görünür. Telefonda parmağınla çizebilirsin.</p>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Çiz Bil', '🎨 ÇİZ BİL oynuyoruz, gel!'); };
$('copyBtn').onclick = K.copy;
$('startBtn').onclick = function(){ K.act({ type: 'start' }); };
$('roundSeg').onclick = function(e){ var r = e.target.getAttribute('data-r'); if (r) K.act({ type: 'settings', rounds: +r }); };
$('timeSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', time: +t }); };
$('leaveBtn').onclick = function(){ if (K.myIdx() >= 0) K.act({ type: 'leaveLobby' }); setTimeout(function(){ K.leave(); renderHome(); show('home'); }, 300); };
$('joinRoomBtn').onclick = function(){ var n = $('joinName').value.trim(); if (!n) return toast('Adını yaz'); K.myName = n; store('fetih_name', n); K.act({ type: 'join', name: n }); };
$('createBtn').onclick = function(){ K.createRoom($('nameIn').value); };
$('joinBtn').onclick = function(){ var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); K.goRoom(c); };
$('resumeBtn').onclick = function(){ K.goRoom(K.lastCode()); };
K.initUI();
renderHome();
var q = new URLSearchParams(location.search).get('oda');
if (q) K.goRoom(q); else show('home');
})();
