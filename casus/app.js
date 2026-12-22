(function(){
'use strict';
var E = window.CasusEngine;
var ui = { tab: 'chat', open: false, crossed: {} };
var K = RoomKit({ game: 'casus', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['🤔', '😂', '🤨', '😱', '🕵️', '☝️', '🤐', '👑'],
  sounds: { alarm: [[440, 0, .2, 'square'], [330, .22, .25, 'square']], good: [[523, 0, .12], [659, .1, .12], [784, .2, .2]] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 1150); }
function P(){ return E.places(); }

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.round + '/' + st.settings.rounds + '. tur';
  if (prev && prev.round !== st.round){ ui.open = false; ui.crossed = {}; }
  renderScore(st, mi); renderMain(st, mi); renderLog(st);
  if (prev && prev.phase !== 'vote' && st.phase === 'vote'){ K.sfx('alarm'); try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch(e){} }
  if (prev && prev.phase !== 'final' && st.phase === 'final'){ K.sfx('alarm'); fx('SÜRE BİTTİ'); }
  if (prev && (prev.phase === 'play' || prev.phase === 'vote' || prev.phase === 'final') && (st.phase === 'reveal' || st.phase === 'over')){ K.sfx('good'); fx(st.res.spyWins ? '🕵️' : '🎉'); }
  if (st.phase === 'over' && (!prev || prev.phase !== 'over')) try { if (window.Acct && mi >= 0) Acct.gameOver('casus', K.room.code + ':' + st.log[st.log.length - 1].t, (st.winners || []).indexOf(mi) !== -1); } catch(e){}
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son odaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, n = st.players.length;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1 || n >= 12);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  $('countLbl').textContent = 'Oyuncular (' + n + '/12)';
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  segOn('targetSeg', 'data-t', st.settings.rounds, host); segOn('timeSeg', 'data-s', st.settings.min, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = n < 3;
  $('startBtn').textContent = n < 3 ? 'En az 3 kişi gerekli' : 'Oyunu Başlat 🕵️';
  $('waitNote').textContent = host ? 'En keyiflisi 4–8 kişi. Sesli oda ya da yan yana oynayın.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderScore(st, mi){
  var box = $('score'); box.innerHTML = '';
  st.players.forEach(function(p, i){ if (p.gone) return; box.appendChild(el('div', { class: 'tm0' + (i === mi ? ' cur' : ''), style: 'flex:none;min-width:0' }, [ el('div', { class: 'nm', text: p.av + ' ' + p.name }), el('b', { text: p.score }) ])); });
}
function idCard(st, mi){
  var s = E.secret(st, mi);
  if (!ui.open) return el('div', { class: 'idc hid', onclick: function(){ ui.open = true; ui.key = null; if (!K.room.state.seen || !K.room.state.seen[mi]) K.act({ type: 'seen' }); renderMain(K.room.state, mi); } }, [ el('div', { class: 'em', text: '🔒' }), el('div', { class: 'pl', text: 'Kartına bak' }), el('small', { text: 'Dokun ve gizlice oku. Kimse ekranını görmesin!' }) ]);
  var hide = function(){ ui.open = false; ui.key = null; renderMain(K.room.state, mi); };
  if (s.spy) return el('div', { class: 'idc spy', onclick: hide }, [ el('div', { class: 'em', text: '🕵️' }), el('div', { class: 'pl', text: 'SEN CASUSSUN!' }), el('div', { class: 'rl', text: 'Mekanı bilmiyorsun. Belli etme, soruların cevaplarından mekanı çöz.' }), el('small', { text: 'Gizlemek için dokun' }) ]);
  var pl = P()[s.p];
  return el('div', { class: 'idc', onclick: hide }, [ el('div', { class: 'em', text: pl[1] }), el('div', { class: 'pl', text: pl[0] }), el('div', { class: 'rl', text: 'Rolün: ' + s.r }), el('small', { text: 'Gizlemek için dokun' }) ]);
}
function placeList(st, mi, pick){
  var g = el('div', { class: 'places' });
  P().forEach(function(pl, k){
    g.appendChild(el('button', { class: ui.crossed[k] ? 'x' : '', text: pl[1] + ' ' + pl[0], onclick: function(){
      if (pick){ if (confirm(pl[0] + ' mi? Yanlışsa casus kaybeder.')) { $('sheet') && $('sheet').remove(); K.act({ type: 'guess', p: k }); } return; }
      ui.crossed[k] = !ui.crossed[k]; this.classList.toggle('x');
    } }));
  });
  return g;
}
function openGuess(st, mi){
  var sh = el('div', { class: 'sheet', id: 'sheet' }), inner = el('div', { class: 'in' });
  inner.appendChild(el('div', { class: 'row', style: 'justify-content:space-between;margin-bottom:8px' }, [ el('b', { text: '🎯 Mekan neresi?' }), el('button', { class: 'small', text: 'Vazgeç', onclick: function(){ sh.remove(); } }) ]));
  inner.appendChild(el('p', { class: 'muted', style: 'font-size:13px;margin:0 0 8px', text: 'Doğru bilirsen 4 puanla turu kazanırsın. Yanlışsa casus yakalanmış sayılır.' }));
  inner.appendChild(placeList(st, mi, true)); sh.appendChild(inner);
  sh.addEventListener('click', function(e){ if (e.target === sh) sh.remove(); });
  document.body.appendChild(sh);
}
function renderMain(st, mi){
  var M = $('main'), host = st.hostId === K.pid, s = mi >= 0 ? E.secret(st, mi) : null;
  var key = [st.phase, st.round, ui.open, JSON.stringify(st.vote), JSON.stringify(st.fv), JSON.stringify(st.accUsed), st.players.map(function(p){ return p.score + (p.gone ? 'g' : ''); }).join()].join('|');
  if (ui.key === key) return; ui.key = key;
  var keepScroll = M.scrollTop; M.innerHTML = '';
  if (st.phase === 'reveal' || st.phase === 'over'){
    var r = st.res, pl = P()[r.p];
    var how = r.how === 'guess' ? 'Casus mekanı doğru tahmin etti!' : r.how === 'wrong' ? 'Casus mekanı yanlış tahmin etti.' : r.how === 'final' ? 'Süre bitti, son oylama yapıldı.' : r.how === 'left' ? 'Bir oyuncu ayrıldı.' : r.spyWins ? 'Masum biri suçlandı!' : 'Oylamayla casus yakalandı!';
    M.appendChild(el('div', { class: 'reveal' }, [ el('div', { class: 'big2', text: r.spyWins ? '🕵️ Casus kazandı' : '🎉 Casus yakalandı' }), el('p', { style: 'margin:6px 0', text: how }),
      el('p', { style: 'font-size:17px;margin:6px 0', html: '' }, [ 'Casus: ', el('b', { text: st.players[r.spy].av + ' ' + st.players[r.spy].name }) ]),
      el('p', { style: 'font-size:17px;margin:6px 0' }, [ 'Mekan: ', el('b', { text: pl[1] + ' ' + pl[0] }) ]),
      el('p', { class: 'muted', style: 'font-size:13px', text: 'Puan: ' + Object.keys(r.pts).map(function(i){ return st.players[i].name + ' +' + r.pts[i]; }).join(', ') }) ]));
    if (st.phase === 'over'){
      M.appendChild(el('div', { class: 'big2', style: 'font-size:22px;font-weight:900;color:var(--gold);font-family:Georgia,serif;text-align:center', text: '🏆 ' + st.winners.map(function(i){ return st.players[i].name; }).join(', ') + ' kazandı!' }));
      var bar = el('div', { class: 'row', style: 'justify-content:center' }); K.overButtons(bar, 'Kim Casus?'); M.appendChild(bar);
    } else if (host) M.appendChild(el('button', { class: 'primary bigbtn', text: '▶ Sonraki tur', onclick: function(){ K.act({ type: 'next' }); } }));
    else M.appendChild(el('div', { class: 'muted', text: 'Kurucu sonraki turu başlatacak…' }));
    return;
  }
  if (mi < 0){ M.appendChild(el('div', { class: 'muted', text: '👀 İzliyorsun. Tur bitince katılabilirsin.' })); }
  if (st.phase === 'play'){
    M.appendChild(el('div', { class: 'clock', id: 'clock' })); tick();
    if (mi >= 0) M.appendChild(idCard(st, mi));
    M.appendChild(el('div', { class: 'muted', style: 'font-size:13px;text-align:center;max-width:360px', text: '❓ İlk soruyu ' + st.players[st.first].name + ' soruyor. Soru sorulan cevap verir ve sıradaki soruyu o sorar.' }));
    if (s && s.spy) M.appendChild(el('button', { class: 'bad bigbtn', text: '🎯 Mekanı tahmin et', onclick: function(){ openGuess(st, mi); } }));
  }
  if (st.phase === 'vote'){
    var v = st.vote, voters = E.active(st).filter(function(j){ return j !== v.t; }), done = voters.filter(function(j){ return v.y[j] != null; }).length;
    var box = el('div', { class: 'vbox' }, [ el('div', { class: 'muted', text: '☝️ ' + st.players[v.by].name + ' suçluyor' }), el('div', { class: 'q', text: st.players[v.t].av + ' ' + st.players[v.t].name + ' casus mu?' }), el('div', { class: 'muted', style: 'font-size:12.5px;margin-bottom:10px', text: 'Herkes "Evet" derse oylama geçer. Tek "Hayır" yeter, oyun devam eder. (' + done + '/' + voters.length + ' oy)' }) ]);
    if (mi >= 0 && mi !== v.t && v.y[mi] == null) box.appendChild(el('div', { class: 'btn2' }, [ el('button', { class: 'okb', text: '👍 Evet, casus', onclick: function(){ K.act({ type: 'vote', yes: true }); } }), el('button', { class: 'bad', text: '👎 Hayır', onclick: function(){ K.act({ type: 'vote', yes: false }); } }) ]));
    else box.appendChild(el('div', { style: 'font-weight:800', text: mi === v.t ? '😬 Seni suçluyorlar! Kendini savun.' : '✅ Oyunu verdin, diğerleri bekleniyor…' }));
    M.appendChild(box);
    if (mi >= 0) M.appendChild(idCard(st, mi));
  }
  if (st.phase === 'final'){
    M.appendChild(el('div', { class: 'clock', id: 'clock' })); tick();
    M.appendChild(el('div', { class: 'vbox' }, [ el('div', { class: 'q', text: '⏰ Süre bitti! Casus kim?' }), el('div', { class: 'muted', style: 'font-size:12.5px', text: 'Herkes bir kişiye oy verir. En çok oyu casus alırsa yakalanır, yoksa casus kazanır. (' + Object.keys(st.fv).length + '/' + E.active(st).length + ' oy)' }) ]));
  }
  // oyuncular
  var plist = el('div', { class: 'plist2' });
  st.players.forEach(function(p, i){
    if (p.gone) return;
    var btn = null;
    if (mi >= 0 && i !== mi){
      if (st.phase === 'play' && !st.accUsed[mi]) btn = el('button', { class: 'small bad', text: '☝️ Suçla', onclick: function(){ if (confirm(p.name + ' casus diye suçlansın mı? Turda tek suçlama hakkın var.')) K.act({ type: 'accuse', t: i }); } });
      if (st.phase === 'final') btn = el('button', { class: 'small' + (st.fv[mi] === i ? ' primary' : ''), text: st.fv[mi] === i ? '✔ Oyum' : 'Oy ver', onclick: function(){ K.act({ type: 'final', t: i }); } });
    }
    plist.appendChild(el('div', { class: 'pp' + (i === mi ? ' me' : '') }, [ el('span', { text: p.av + ' ' + p.name + (i === mi ? ' (sen)' : '') + (st.phase === 'play' && st.accUsed[i] ? ' ☝️' : '') + (st.phase === 'final' && st.fv[i] != null ? ' ✔' : '') }), btn ]));
  });
  M.appendChild(plist);
  if (st.phase === 'play' && mi >= 0 && st.accUsed[mi]) M.appendChild(el('div', { class: 'muted', style: 'font-size:12px', text: 'Bu turdaki suçlama hakkını kullandın.' }));
  var det = el('details', { class: 'box2' }, [ el('summary', { text: '🗺 Olası mekanlar (' + P().length + ') · dokunup ele' }), placeList(st, mi, false) ]);
  if (ui.det) det.open = true; det.addEventListener('toggle', function(){ ui.det = det.open; });
  M.appendChild(det);
  M.scrollTop = keepScroll;
}
function tick(){
  var t = $('clock'); if (!t || !K.room) return; var st = K.room.state; if (!st.deadline) return;
  var left = Math.max(0, Math.ceil((st.deadline - Date.now()) / 1000)), m = Math.floor(left / 60), s = left % 60;
  t.textContent = '⏱ ' + m + ':' + (s < 10 ? '0' : '') + s; t.classList.toggle('low', left <= 30);
}
setInterval(tick, 500);
setInterval(function(){
  if (!K.room || K.busy()) return; var st = K.room.state, host = st.hostId === K.pid, slack = host ? 300 : 5000;
  if ((st.phase === 'play' || st.phase === 'final') && st.deadline && Date.now() > st.deadline + slack) K.act({ type: 'timeout' });
  else if (st.phase === 'vote' && Date.now() > st.vote.until + slack) K.act({ type: 'timeout' });
}, 700);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }

function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){ K.openMenu({ title: 'Kim Casus?', share: '🕵️ Kim Casus? oynuyoruz, gel!', guide: openGuide, noBots: true }); };
['menu', 'guide'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Kim Casus? nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Her turda herkes aynı <b>mekandadır</b> (hamam, düğün salonu, uzay istasyonu…) ve bir rolü vardır. Tek kişi hariç: <b>casus</b> mekanı bilmez.</p><h3>❓ Sorular</h3><p>Sırayla birbirinize mekanla ilgili sorular sorun: "Buraya ne giyip gelirsin?", "Burada en çok ne duyarsın?" Cevap veren sıradaki soruyu sorar. Çok açık verirseniz casus mekanı anlar, çok kapalı verirseniz siz şüpheli olursunuz.</p><h3>☝️ Suçlama</h3><p>Herkesin turda bir suçlama hakkı var. Suçlanan dışında herkes "Evet" derse oylama geçer ve kart açılır.</p><h3>🎯 Casus</h3><p>Casus istediği an mekanı tahmin edebilir. Doğruysa kazanır.</p><h3>⏰ Süre bitince</h3><p>Herkes casus sandığı kişiye oy verir.</p><h3>🧮 Puan</h3><ul><li>Casus kazanırsa: 2 puan (mekanı bilirse 4).</li><li>Casus yakalanırsa: herkese 1, doğru suçlayana 2.</li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Kim Casus?', '🕵️ Kim Casus? oynuyoruz, gel!'); };
$('copyBtn').onclick = K.copy;
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', rounds: +t }); };
$('timeSeg').onclick = function(e){ var t = e.target.getAttribute('data-s'); if (t) K.act({ type: 'settings', min: +t }); };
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
