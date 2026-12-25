(function(){
'use strict';
var E = window.TabuEngine;
var ui = { tab: 'chat' };
var K = RoomKit({ game: 'tabu', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👏', '😂', '🤦', '😱', '🔥', '⛔', '🤐', '👑'],
  sounds: { ok: [[660, 0, .08], [990, .08, .12]], bad: [[200, 0, .3, 'sawtooth']], pass: [[440, 0, .08, 'triangle']], end: [[880, 0, .15], [660, .15, .15], [440, .3, .3]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function flash(kind){ var f = el('div', { class: 'flash ' + kind }); document.body.appendChild(f); setTimeout(function(){ f.remove(); }, 520); }
var gin = el('input', { id: 'guessIn', maxlength: '30', placeholder: 'Tahminini yaz…', autocomplete: 'off', autocapitalize: 'off' });
var gform = el('form', { class: 'gform' }, [ gin, el('button', { class: 'primary', type: 'submit', text: '➤' }) ]);
gform.onsubmit = function(e){ e.preventDefault(); var v = gin.value.trim(); if (!v) return; gin.value = ''; K.act({ type: 'guess', g: v }); };

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.settings.target + ' puana';
  renderScore(st); renderMain(st, mi, prev); renderLog(st);
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t)){
    if (st.last.type === 'correct'){ K.sfx('ok'); flash('ok'); }
    else if (st.last.type === 'tabu'){ K.sfx('bad'); flash('bad'); try { navigator.vibrate && navigator.vibrate(120); } catch(e){} }
    else K.sfx('pass');
  }
  if (prev && prev.phase === 'turn' && st.phase !== 'turn') K.sfx('end');
  if (prev && prev.phase !== 'ready' && st.phase === 'ready' && st.narr === mi){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate([30, 40, 30]); } catch(e){} }
  if (st.phase === 'over' && (!prev || prev.phase !== 'over')) try { if (window.Acct && mi >= 0) Acct.gameOver('tabu', K.room.code + ':' + st.log[st.log.length - 1].t, st.players[mi].team === st.winner); } catch(e){}
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son odaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var T = $('teams'); T.innerHTML = '';
  [0, 1].forEach(function(t){
    var col = el('div', { class: 'tcol t' + t }, [ el('h4', { text: (t ? '🔵 ' : '🔴 ') + E.TEAMS[t] }) ]);
    st.players.forEach(function(p, i){
      if (p.team !== t) return;
      var can = host || i === mi;
      col.appendChild(el('div', { class: 'pl', style: can ? 'cursor:pointer' : '', onclick: can ? function(){ K.act({ type: 'team', i: i }); } : null }, [ el('span', { text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), can ? el('b', { text: '⇄' }) : null,
        host && p.id !== st.hostId ? el('button', { class: 'small ghost', style: 'padding:2px 6px', text: '✕', onclick: function(e){ e.stopPropagation(); K.act({ type: 'removePlayer', i: i }); } }) : null ]));
    });
    T.appendChild(col);
  });
  $('shuffleBtn').classList.toggle('hidden', !host);
  segOn('targetSeg', 'data-t', st.settings.target, host); segOn('timeSeg', 'data-s', st.settings.time, host);
  var a = E.members(st, 0).length, b = E.members(st, 1).length, ok = a >= 2 && b >= 2;
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = !ok;
  $('startBtn').textContent = ok ? 'Oyunu Başlat 🗣' : 'Her takımda en az 2 kişi olmalı';
  $('waitNote').textContent = host ? 'Linki paylaş, herkes gelince takımları ayarla. En az 4 kişi.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderScore(st){
  var box = $('score'); box.innerHTML = '';
  [0, 1].forEach(function(t){
    box.appendChild(el('div', { class: 'tm0 t' + t + (st.tt === t && st.phase !== 'over' ? ' cur' : '') }, [ el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: (t ? '🔵 ' : '🔴 ') + E.TEAMS[t] }), el('small', { text: E.members(st, t).map(function(i){ return st.players[i].name; }).join(', ') }) ]), el('b', { text: st.score[t] }) ]));
  });
}
function resBox(r, st){
  var b = el('div', { class: 'res' }, [ el('b', { text: 'Son tur: ' + E.TEAMS[r.tt] + ' ' + (r.pts >= 0 ? '+' : '') + r.pts + ' (' + st.players[r.narr].name + ' anlattı)' }) ]);
  var ch = el('div', { class: 'chips' });
  r.ok.forEach(function(w){ ch.appendChild(el('span', { text: '✅ ' + w })); });
  r.tabu.forEach(function(w){ ch.appendChild(el('span', { class: 't', text: '⛔ ' + w })); });
  r.pass.forEach(function(w){ ch.appendChild(el('span', { class: 'p', text: '⏭ ' + w })); });
  if (!ch.children.length) ch.appendChild(el('span', { class: 'p', text: 'Hiç kelime bilinmedi' }));
  b.appendChild(ch); return b;
}
function renderMain(st, mi, prev){
  var M = $('main'), host = st.hostId === K.pid, me = mi >= 0 ? st.players[mi] : null;
  var role = mi < 0 ? 'izle' : st.narr === mi ? 'anlat' : me.team === st.tt ? 'tahmin' : 'gozcu';
  var c = E.card(st), key = [st.phase, st.narr, st.tt, st.ck, role, st.cur ? st.cur.pts + ':' + st.cur.passes : '', (st.guesses || []).length, st.score.join()].join('|');
  if (ui.mainKey === key) return; ui.mainKey = key;
  var hadFocus = document.activeElement === gin;
  M.innerHTML = '';
  if (st.phase === 'over'){
    M.appendChild(el('div', { class: 'big', style: 'font-size:28px;font-family:Georgia,serif;font-weight:900;color:var(--gold);text-align:center;margin-top:10px', text: '🏆 ' + E.TEAMS[st.winner] + ' kazandı!' }));
    M.appendChild(el('div', { class: 'pts', text: st.score[0] + ' – ' + st.score[1] }));
    if (st.turnRes) M.appendChild(resBox(st.turnRes, st));
    var bar = el('div', { class: 'row', style: 'justify-content:center' }); K.overButtons(bar, 'Tabu'); M.appendChild(bar);
    return;
  }
  var nar = st.players[st.narr] || { name: '?' }, tcol = st.tt ? 'var(--t1)' : 'var(--t0)';
  if (st.phase === 'ready'){
    M.appendChild(el('div', { class: 'listen', style: 'margin-top:14px' }, [ el('div', { class: 'muted', text: 'Sıradaki anlatıcı' }), el('div', { class: 'who', style: 'color:' + tcol, text: '🗣 ' + nar.name }), el('div', { class: 'muted', text: E.TEAMS[st.tt] + ' anlatacak' }) ]));
    if (role === 'anlat') M.appendChild(el('button', { class: 'primary bigbtn', text: '▶ Hazırım, başla!', onclick: function(){ K.act({ type: 'go' }); } }));
    else if (host) M.appendChild(el('button', { class: 'bigbtn', text: '▶ ' + nar.name + ' yerine başlat', onclick: function(){ K.act({ type: 'go' }); } }));
    else M.appendChild(el('div', { class: 'muted', text: nar.name + ' başlatınca kartlar gelecek…' }));
    M.appendChild(el('div', { class: 'muted', style: 'font-size:12.5px;text-align:center;max-width:340px', text: role === 'anlat' ? 'Yasak kelimeleri ve kelimenin kendisini söyleme! Doğru bilinince ✅, yasak kaçarsa ⛔ bas.' : role === 'gozcu' ? 'Rakip takım anlatırken kartı sen de göreceksin. Yasak kelime söylerse TABU\'ya bas!' : 'Anlatılanı dinle, sesli söyle ya da yazarak tahmin et.' }));
    if (st.turnRes) M.appendChild(resBox(st.turnRes, st));
    return;
  }
  // tur
  M.appendChild(el('div', { class: 'clock', id: 'clock' })); tick();
  M.appendChild(el('div', { class: 'pts', text: E.TEAMS[st.tt] + ' bu tur: ' + (st.cur.pts >= 0 ? '+' : '') + st.cur.pts + ' · anlatan ' + nar.name }));
  if ((role === 'anlat' || role === 'gozcu' || role === 'izle') && c){
    M.appendChild(el('div', { class: 'tcard' }, [ el('div', { class: 'w', text: c[0] }), el('ul', null, c.slice(1).map(function(w){ return el('li', { text: w }); })), el('div', { class: 'ft', text: 'YASAK KELİMELER' }) ]));
  }
  if (role === 'anlat'){
    M.appendChild(el('div', { class: 'btns' }, [
      el('button', { class: 'bad', text: '⛔ Tabu', onclick: function(){ K.act({ type: 'tabu' }); } }),
      el('button', { text: '⏭ Pas (' + (E.PASS_MAX - st.cur.passes) + ')', disabled: st.cur.passes >= E.PASS_MAX ? 'disabled' : null, onclick: function(){ K.act({ type: 'pass' }); } }),
      el('button', { class: 'okb', text: '✅ Doğru', onclick: function(){ K.act({ type: 'correct' }); } }) ]));
  } else if (role === 'gozcu'){
    M.appendChild(el('button', { class: 'bad bigbtn', text: '⛔ TABU!', onclick: function(){ K.act({ type: 'tabu' }); } }));
    M.appendChild(el('div', { class: 'muted', style: 'font-size:12.5px', text: 'Rakip anlatıyor. Yasak kelime ya da kelimenin kendisi söylenirse bas.' }));
  } else if (role === 'tahmin'){
    M.appendChild(el('div', { class: 'listen' }, [ el('div', { class: 'who', style: 'color:' + tcol, text: '👂 ' + nar.name + ' anlatıyor' }), el('div', { class: 'muted', text: 'Sesli söyle ya da yaz. Doğru yazarsan otomatik sayılır.' }) ]));
    M.appendChild(gform); if (hadFocus) setTimeout(function(){ gin.focus(); }, 0);
  }
  var gs = st.guesses || [];
  if (gs.length){ var gl = el('div', { class: 'gl' }); gs.slice().reverse().forEach(function(g){ gl.appendChild(el('div', { class: g.ok ? 'ok' : '', text: (st.players[g.i] ? st.players[g.i].name : '?') + ': ' + g.g })); }); M.appendChild(gl); }
}
function tick(){
  var t = $('clock'); if (!t || !K.room) return; var st = K.room.state; if (st.phase !== 'turn') return;
  var left = Math.max(0, Math.ceil((st.deadline - Date.now()) / 1000)); t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 10);
  if (left <= 5 && left > 0 && left !== tick.last){ tick.last = left; K.sfx('pass'); }
}
setInterval(tick, 300);
setInterval(function(){
  if (!K.room || K.busy()) return; var st = K.room.state;
  if ((st.phase === 'turn' || st.phase === 'ready') && st.deadline && Date.now() > st.deadline + (st.narr === K.myIdx(st) || st.hostId === K.pid ? 200 : 4000)) K.act({ type: 'timeout' });
}, 500);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }

function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){ K.openMenu({ title: 'Tabu', share: '🗣 Tabu oynuyoruz, gel!', guide: openGuide, noBots: true }); };
['menu', 'guide'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Tabu nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>İki takım sırayla oynar. Her turda takımdan biri <b>anlatıcı</b> olur.</p><h3>🗣 Anlatıcı</h3><ul><li>Ekrandaki kelimeyi takımına anlatır.</li><li>Kelimenin kendisini ve altındaki 5 <b>yasak kelimeyi</b> söyleyemez, el kol hareketi ve ses taklidi yapamaz.</li><li>Bilinince ✅, yasak kaçarsa ⛔ basar. 3 pas hakkı vardır.</li></ul><h3>👂 Takım arkadaşları</h3><p>Sesli tahmin eder ya da yazar. Doğru yazılan tahmin otomatik sayılır.</p><h3>👀 Rakip takım</h3><p>Kartı onlar da görür. Yasak kelime söylenirse <b>TABU!</b> butonuna basar.</p><h3>🧮 Puan</h3><p>Doğru +1, tabu −1, pas 0. Turlar eşitlendiğinde hedef puanı geçen takım kazanır.</p><p>💡 Uzaktaysanız 🎙 sesli odaya girin.</p>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Tabu', '🗣 Tabu oynuyoruz, gel!'); };
$('copyBtn').onclick = K.copy;
$('shuffleBtn').onclick = function(){ K.act({ type: 'shuffleTeams' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', target: +t }); };
$('timeSeg').onclick = function(e){ var t = e.target.getAttribute('data-s'); if (t) K.act({ type: 'settings', time: +t }); };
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
