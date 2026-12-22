(function(){
'use strict';
var E = window.BilgiEngine;
var ui = { tab: 'chat' };
var K = RoomKit({ game: 'bilgi', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👏', '😂', '🤯', '😱', '🔥', '🧠', '😭', '👑'],
  sounds: { ok: [[660, 0, .08], [990, .08, .14]], bad: [[220, 0, .25, 'sawtooth']], tick: [[880, 0, .03, 'square']], go: [[523, 0, .1], [784, .1, .15]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function flash(kind){ var f = el('div', { class: 'flash ' + kind }); document.body.appendChild(f); setTimeout(function(){ f.remove(); }, 520); }
var SH = ['▲', '◆', '●', '■'];
K.startExtra = function(){ return { qc: qCursor() }; };
function qCursor(){ try { var c = JSON.parse(localStorage.getItem('bilgi_qcur') || 'null'); if (c && typeof c.s === 'number') return c; } catch(e){} var n = { s: Math.floor(Math.random() * 2147483647), p: 0 }; try { localStorage.setItem('bilgi_qcur', JSON.stringify(n)); } catch(e){} return n; }
function saveCursor(st){ try { if (st && st.hostId === K.pid && typeof st.qSeed === 'number'){ var c = qCursor(); if (c.s === st.qSeed && st.qPos > c.p){ c.p = st.qPos; localStorage.setItem('bilgi_qcur', JSON.stringify(c)); } } } catch(e){} }

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); return; }
  show('game'); saveCursor(st);
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · Soru ' + st.qn + '/' + st.settings.rounds;
  renderScore(st, mi); renderMain(st, mi); renderLog(st);
  if (prev && prev.phase !== 'q' && st.phase === 'q') K.sfx('go');
  if (prev && prev.phase === 'q' && st.phase === 'show' && mi >= 0 && st.res[mi]){ if (st.res[mi].ok){ K.sfx('ok'); flash('ok'); } else { K.sfx('bad'); flash('bad'); } }
  if (st.phase === 'over' && (!prev || prev.phase !== 'over')) try { if (window.Acct && mi >= 0) Acct.gameOver('bilgi', K.room.code + ':' + st.log[st.log.length - 1].t, st.winners.indexOf(mi) !== -1); } catch(e){}
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son odaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 12);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  $('countLbl').textContent = 'Yarışmacılar (' + n + '/12)';
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  $('addBotBtn').classList.toggle('hidden', !host || n >= 12);
  segOn('targetSeg', 'data-t', st.settings.rounds, host); segOn('timeSeg', 'data-s', st.settings.botLevel || 'orta', host);
  var cb = $('catBox'); cb.innerHTML = ''; var C = E.cats();
  Object.keys(C).forEach(function(c){ var on = st.settings.cats.indexOf(c) !== -1; cb.appendChild(el('button', { class: on ? 'on' : '', disabled: host ? null : 'disabled', text: c + ' · ' + C[c], onclick: function(){ var cs = st.settings.cats.slice(), k = cs.indexOf(c); if (k === -1) cs.push(c); else cs.splice(k, 1); K.act({ type: 'settings', cats: cs }); } })); });
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n < 2;
  $('startBtn').textContent = n < 2 ? 'En az 2 kişi (bot ekleyebilirsin)' : 'Yarışmayı Başlat 🧠';
  $('waitNote').textContent = host ? E.bank().length + ' soruluk havuz. Sorular sen bitirene kadar tekrar etmez.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function rank(st){ return st.players.map(function(p, i){ return i; }).filter(function(i){ return !st.players[i].gone; }).sort(function(a, b){ return st.players[b].score - st.players[a].score; }); }
function renderScore(st, mi){
  var box = $('score'); box.innerHTML = '';
  rank(st).forEach(function(i, k){ var p = st.players[i]; box.appendChild(el('div', { class: 'tm0' + (i === mi ? ' cur' : ''), style: 'flex:none;min-width:0' }, [ el('div', { class: 'nm', text: (p.score > 0 ? (k === 0 ? '🥇 ' : k === 1 ? '🥈 ' : k === 2 ? '🥉 ' : '') : '') + p.av + ' ' + p.name }), el('b', { text: p.score }) ])); });
}
function renderMain(st, mi){
  var M = $('main'), host = st.hostId === K.pid;
  var key = [st.phase, st.qn, mi >= 0 && st.ans && st.ans[mi] ? st.ans[mi].ch : '', st.ans ? Object.keys(st.ans).filter(function(k){ return !st.players[k].bot || Date.now() - st.at >= st.ans[k].ms; }).length : 0].join('|');
  if (ui.key === key) return; ui.key = key;
  M.innerHTML = '';
  if (st.phase === 'over'){
    var r = rank(st);
    M.appendChild(el('div', { class: 'big', style: 'font-size:26px;font-family:Georgia,serif;font-weight:900;color:var(--gold);text-align:center;margin-top:6px', text: '🏆 ' + st.winners.map(function(i){ return st.players[i].name; }).join(', ') + ' kazandı!' }));
    var pod = el('div', { class: 'podium' });
    [1, 0, 2].forEach(function(k){ var i = r[k]; if (i == null) return; var p = st.players[i]; pod.appendChild(el('div', { style: 'height:' + [110, 80, 60][k] + 'px' }, [ el('div', { style: 'font-size:26px', text: ['🥇', '🥈', '🥉'][k] }), el('div', { style: 'font-size:12.5px;padding:0 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap', text: p.name }), el('div', { style: 'color:var(--gold)', text: p.score }) ])); });
    M.appendChild(pod);
    M.appendChild(lb(st, mi, 12));
    var bar = el('div', { class: 'row', style: 'justify-content:center' }); K.overButtons(bar, 'Bilgi Yarışması'); M.appendChild(bar);
    return;
  }
  var q = E.bank()[st.qi] || { q: '?', o: ['?', '?', '?', '?'], c: '' };
  M.appendChild(el('div', { class: 'row', style: 'justify-content:center' }, [ el('span', { class: 'qnum', text: 'Soru ' + st.qn + '/' + st.settings.rounds }), el('span', { class: 'qcat', text: q.c }) ]));
  if (st.phase === 'q'){ M.appendChild(el('div', { class: 'tbar' }, [ el('i', { id: 'tbar' }) ])); tick(); }
  M.appendChild(el('div', { class: 'qtxt', text: q.q }));
  var mine = mi >= 0 && st.ans[mi] ? st.ans[mi].ch : null, A = el('div', { class: 'ans' });
  st.ord.forEach(function(oi, k){
    var cls = 'a' + k;
    if (st.phase === 'q' && mine != null) cls += k === mine ? ' mine' : ' dim';
    if (st.phase === 'show') cls += oi === 0 ? ' right' : ' dim' + (k === mine ? ' mine' : '');
    A.appendChild(el('button', { class: cls, disabled: st.phase !== 'q' || mine != null || mi < 0 ? 'disabled' : null, onclick: function(){ K.act({ type: 'answer', ch: k }); try { navigator.vibrate && navigator.vibrate(15); } catch(e){} } }, [ el('b', { text: SH[k] }), q.o[oi] ]));
  });
  M.appendChild(A);
  if (st.phase === 'q'){
    var answered = Object.keys(st.ans).filter(function(k){ return !st.players[k].bot || Date.now() - st.at >= st.ans[k].ms; }).length, total = st.players.filter(function(p){ return !p.gone; }).length;
    M.appendChild(el('div', { class: 'muted', style: 'font-size:13px', text: (mine != null ? '✅ Cevabın alındı · ' : '') + answered + '/' + total + ' kişi cevapladı' }));
  } else {
    var me = mi >= 0 ? st.res[mi] : null;
    if (me) M.appendChild(el('div', { class: 'gain', style: 'color:' + (me.ok ? 'var(--ok)' : 'var(--danger)'), text: me.ok ? '+' + me.pts + (st.players[mi].streak >= 3 ? ' 🔥' + st.players[mi].streak : '') : (me.ch == null ? '⏱ Süre doldu' : '✗ Yanlış') }));
    M.appendChild(lb(st, mi, 5));
  }
}
function lb(st, mi, n){
  var box = el('div', { class: 'lb' });
  rank(st).slice(0, n).forEach(function(i, k){ var p = st.players[i], r = st.res && st.res[i]; box.appendChild(el('div', { class: i === mi ? 'me' : '' }, [ el('b', { text: (k + 1) + '.' }), el('span', { text: p.av + ' ' + p.name }), r && r.pts && st.phase === 'show' ? el('small', { style: 'color:var(--ok)', text: '+' + r.pts }) : null, el('b', { style: 'color:var(--gold)', text: p.score }) ])); });
  return box;
}
function tick(){
  var t = $('tbar'); if (!t || !K.room) return; var st = K.room.state; if (st.phase !== 'q') return;
  var left = Math.max(0, st.deadline - Date.now()); t.style.transform = 'scaleX(' + (left / E.Q_MS) + ')';
}
setInterval(tick, 100);
setInterval(function(){ if (K.room && K.room.state.phase === 'q') renderMain(K.room.state, K.myIdx()); }, 1000);
setInterval(function(){
  if (!K.room || K.busy()) return; var st = K.room.state, host = st.hostId === K.pid, slack = host ? 150 : 4000;
  if (st.phase === 'q' && Date.now() > st.deadline + slack) K.act({ type: 'timeout' });
  else if (st.phase === 'show' && Date.now() > st.showUntil + slack) K.act({ type: 'timeout' });
}, 250);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }

function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){ K.openMenu({ title: 'Bilgi Yarışması', share: '🧠 Bilgi yarışması kurduk, gel!', guide: openGuide, noBots: true }); };
['menu', 'guide'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Bilgi Yarışması' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Herkes aynı soruyu görür ve 15 saniye içinde cevaplar.</p><ul><li>Doğru cevap 500–1000 puan: ne kadar hızlıysan o kadar çok.</li><li>Üst üste 3 doğru ve sonrası her soruda +100 seri bonusu 🔥</li><li>Yanlış ya da süresi dolan cevap 0 puan.</li></ul><p>Kurucu kategori seçebilir. Sorular, havuz bitene kadar oyunlar arasında tekrar etmez.</p>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Bilgi Yarışması', '🧠 Bilgi yarışması kurduk, gel!'); };
$('copyBtn').onclick = K.copy;
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', rounds: +t }); };
$('timeSeg').onclick = function(e){ var t = e.target.getAttribute('data-s'); if (t) K.act({ type: 'settings', botLevel: t }); };
$('startBtn').onclick = function(){ K.act({ type: 'start', qc: qCursor() }); };
$('leaveBtn').onclick = function(){ if (K.myIdx() >= 0) K.act({ type: 'leaveLobby' }); setTimeout(function(){ K.leave(); renderHome(); show('home'); }, 300); };
$('joinRoomBtn').onclick = function(){ var n = $('joinName').value.trim(); if (!n) return toast('Adını yaz'); K.myName = n; store('fetih_name', n); K.act({ type: 'join', name: n }); };
$('createBtn').onclick = function(){ K.createRoom($('nameIn').value); };
$('joinBtn').onclick = function(){ var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); K.goRoom(c); };
$('resumeBtn').onclick = function(){ K.goRoom(K.lastCode()); };
K.initUI(); renderHome();
var q = new URLSearchParams(location.search).get('oda');
if (q) K.goRoom(q); else show('home');
})();
