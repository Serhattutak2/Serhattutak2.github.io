(function(){
'use strict';
var E = window.SifreEngine;
var ui = { tab: 'chat', pick: -1, n: 1 };
var K = RoomKit({ game: 'sifre', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👏', '😂', '🤦', '😱', '🔥', '🤔', '💣', '👑'],
  sounds: { ok: [[660, 0, .08], [990, .08, .12]], bad: [[220, 0, .25, 'sawtooth']], boom: [[90, 0, .5, 'sawtooth'], [60, .2, .5, 'square']], clue: [[520, 0, .08, 'triangle']] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function flash(kind){ var f = el('div', { class: 'flash ' + kind }); document.body.appendChild(f); setTimeout(function(){ f.remove(); }, 520); }
var TC = ['var(--t0)', 'var(--t1)'], TE = ['🔴', '🔵'];
var cin = el('input', { id: 'clueIn', maxlength: '24', placeholder: 'Tek kelimelik ipucu…', autocomplete: 'off', autocapitalize: 'off' });

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); return; }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · Skor ' + st.score[0] + '–' + st.score[1];
  renderScore(st); renderMain(st, mi); renderLog(st);
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t)){
    var k = st.last.kind;
    if (k === 3){ K.sfx('boom'); flash('bad'); try { navigator.vibrate && navigator.vibrate([200, 80, 200]); } catch(e){} }
    else if (k === prev.tt){ K.sfx('ok'); flash('ok'); } else { K.sfx('bad'); }
  }
  if (prev && st.clue && (!prev.clue || prev.clue.at !== st.clue.at)) K.sfx('clue');
  if (st.phase === 'over' && (!prev || prev.phase !== 'over')) try { if (window.Acct && mi >= 0) Acct.gameOver('sifre', K.room.code + ':' + st.log[st.log.length - 1].t, st.players[mi].team === st.winner); } catch(e){}
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son odaya dön (' + last + ')'; }
function renderLobby(st, mi){
  var host = st.hostId === K.pid, spy = st.spy || [null, null];
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  var T = $('teams'); T.innerHTML = '';
  [0, 1].forEach(function(t){
    var col = el('div', { class: 'tcol t' + t }, [ el('h4', { text: TE[t] + ' ' + E.TEAMS[t] + ' Takım' }) ]);
    st.players.forEach(function(p, i){
      if (p.team !== t) return;
      var can = host || i === mi, isSpy = spy[t] === i;
      col.appendChild(el('div', { class: 'pl', style: can ? 'cursor:pointer' : '', onclick: can ? function(){ K.act({ type: 'team', i: i }); } : null }, [
        el('span', { text: (isSpy ? '🕵️ ' : '') + p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }),
        can && !isSpy ? el('button', { class: 'small ghost spyb', title: 'Şifreci yap', text: '🕵️', onclick: function(e){ e.stopPropagation(); K.act({ type: 'spy', i: i }); } }) : null,
        host && p.id !== st.hostId ? el('button', { class: 'small ghost spyb', text: '✕', onclick: function(e){ e.stopPropagation(); K.act({ type: 'removePlayer', i: i }); } }) : null ]));
    });
    T.appendChild(col);
  });
  $('shuffleBtn').classList.toggle('hidden', !host);
  var a = E.members(st, 0).length, b = E.members(st, 1).length, ok = a >= 2 && b >= 2;
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = !ok;
  $('startBtn').textContent = ok ? 'Oyunu Başlat 🕵️' : 'Her takımda en az 2 kişi olmalı';
  $('waitNote').textContent = host ? 'Şifreci seçmezsen rastgele seçilir. Şifreciler renkleri görür, diğerleri görmez.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderScore(st){
  var box = $('score'); box.innerHTML = '';
  [0, 1].forEach(function(t){
    var spy = st.players[st.spy[t]];
    box.appendChild(el('div', { class: 'tm0 t' + t + (st.tt === t && st.phase !== 'over' ? ' cur' : '') }, [ el('div', { style: 'min-width:0' }, [ el('div', { class: 'nm', text: TE[t] + ' ' + E.TEAMS[t] + ' · ' + st.score[t] + ' galibiyet' }), el('small', { text: '🕵️ ' + (spy ? spy.name : '?') }) ]), el('b', { title: 'Kalan kelime', text: E.left(st, t) }) ]));
  });
}
function renderMain(st, mi){
  var M = $('main'), host = st.hostId === K.pid, me = mi >= 0 ? st.players[mi] : null;
  var isSpy = mi >= 0 && (st.spy[0] === mi || st.spy[1] === mi), myTurn = me && me.team === st.tt;
  var key = [st.phase, st.tt, st.rev.join(''), st.clue ? st.clue.at : '', isSpy, ui.pick, ui.n, st.guessesLeft, st.score.join()].join('|');
  if (ui.key === key) return; ui.key = key;
  var hadFocus = document.activeElement === cin;
  M.innerHTML = '';
  var kmap = E.keyOf(st) || [];
  // durum
  var head = el('div', { class: 'cluebar' });
  if (st.phase === 'over') head.appendChild(el('div', { class: 'big', style: 'font-size:24px;font-family:Georgia,serif;font-weight:900;color:var(--gold);text-align:center', text: '🏆 ' + TE[st.winner] + ' ' + E.TEAMS[st.winner] + ' takım kazandı!' }));
  if ((st.phase === 'clue' || st.phase === 'guess') && st.deadline) head.appendChild(el('span', { id: 'sfTm', style: 'margin-right:8px;font-weight:900' }));
  if (st.phase === 'over'){} else if (st.phase === 'clue') head.appendChild(el('span', { style: 'color:' + TC[st.tt], text: TE[st.tt] + ' ' + E.TEAMS[st.tt] + ' şifreci ipucu düşünüyor…' }));
  else { head.appendChild(el('span', { class: 'cw', style: 'border-color:' + TC[st.tt], text: st.clue.w })); head.appendChild(el('span', { class: 'cn', text: st.clue.n })); head.appendChild(el('span', { class: 'muted', style: 'font-size:13px', text: 'kalan tahmin: ' + (st.guessesLeft > 20 ? '∞' : st.guessesLeft) })); }
  M.appendChild(head);
  if (st.phase === 'over' && st.res) M.appendChild(el('div', { class: 'muted', text: st.res }));
  // şifreci ipucu formu
  if (st.phase === 'clue' && mi === st.spy[st.tt]){
    var f = el('div', { class: 'cform' });
    f.appendChild(cin);
    var ns = el('div', { class: 'nseg' });
    for (var n = 0; n <= 9; n++) (function(n){ ns.appendChild(el('button', { class: ui.n === n ? 'on' : '', text: n, onclick: function(){ ui.n = n; ui.key = null; renderMain(K.room.state, mi); } })); })(n);
    f.appendChild(ns);
    f.appendChild(el('button', { class: 'primary', text: '📨 İpucu ver', onclick: function(){ var w = cin.value.trim(); if (!w) return toast('İpucu yaz'); if (/\s/.test(w)) return toast('İpucu tek kelime olmalı'); K.act({ type: 'clue', w: w, n: ui.n }); cin.value = ''; } }));
    M.appendChild(f);
    if (hadFocus) setTimeout(function(){ cin.focus(); }, 0);
    M.appendChild(el('div', { class: 'muted', style: 'font-size:12px;text-align:center', text: 'Sayı: bu ipucunun kaç kelimeye ait olduğu. Takımın sayı+1 tahmin yapabilir.' }));
  }
  // tahta
  var B = el('div', { class: 'board' }), canGuess = st.phase === 'guess' && myTurn && !isSpy;
  st.words.forEach(function(w, i){
    var rev = st.rev[i], cls = 'wc' + (rev ? ' rv r' + kmap[i] : (isSpy || st.phase === 'over') ? ' k' + kmap[i] : '') + (ui.pick === i ? ' pick' : '') + (canGuess && !rev ? ' can' : '');
    B.appendChild(el('div', { class: cls, onclick: function(){
      if (!canGuess || rev) return;
      if (ui.pick === i){ ui.pick = -1; K.act({ type: 'guess', c: i }); } else { ui.pick = i; ui.key = null; renderMain(K.room.state, mi); }
    } }, [ (rev && kmap[i] === 3 ? '💣 ' : '') + w ]));
  });
  M.appendChild(B);
  if (canGuess) M.appendChild(el('div', { class: 'row', style: 'justify-content:center' }, [ el('span', { class: 'muted', style: 'font-size:12.5px', text: 'Kelimeye dokun, emin olunca tekrar dokun.' }), el('button', { class: 'small', text: '✋ Pas geç', onclick: function(){ K.act({ type: 'endTurn' }); } }) ]));
  else if (st.phase === 'guess' && !myTurn && me) M.appendChild(el('div', { class: 'muted', style: 'font-size:13px', text: 'Rakip takım tahmin ediyor…' }));
  else if (st.phase === 'guess' && isSpy && myTurn) M.appendChild(el('div', { class: 'muted', style: 'font-size:13px', text: 'Takımın tahmin ediyor. Sessiz kal 🤐' }));
  if (st.phase === 'over'){
    var bar = el('div', { class: 'row', style: 'justify-content:center' });
    if (host) bar.appendChild(el('button', { class: 'primary', text: '▶ Yeni tur (şifreciler değişir)', onclick: function(){ K.act({ type: 'next' }); } }));
    K.overButtons(bar, 'Şifre Ekibi');
    M.appendChild(bar);
  }
}
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
cin.addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); var w = cin.value.trim(); if (w && !/\s/.test(w)){ K.act({ type: 'clue', w: w, n: ui.n }); cin.value = ''; } } });

function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){ K.openMenu({ title: 'Şifre Ekibi', share: '🕵️ Şifre Ekibi oynuyoruz, gel!', guide: openGuide, noBots: true }); };
['menu', 'guide'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Şifre Ekibi nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Masada 25 kelime var. Başlayan takımın 9, diğerinin 8 kelimesi var. 7 kelime nötr, 1 kelime <b>bomba 💣</b>.</p><h3>🕵️ Şifreci</h3><p>Her takımda bir şifreci renkleri görür. Sırası gelince <b>tek kelimelik ipucu ve bir sayı</b> verir. Örnek: "DENİZ 2" → denizle ilgili 2 kelime.</p><h3>👆 Takım</h3><ul><li>Takım arkadaşları ipucuna göre kelimelere dokunur (emin olmak için iki kez).</li><li>Kendi renginiz çıkarsa devam edersiniz (en fazla sayı+1 tahmin).</li><li>Nötr ya da rakip renk çıkarsa sıra geçer.</li><li>Bomba çıkarsa takımınız kaybeder!</li></ul><p>Bütün kelimelerini ilk bulan takım kazanır.</p>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('Şifre Ekibi', '🕵️ Şifre Ekibi oynuyoruz, gel!'); };
$('copyBtn').onclick = K.copy;
$('shuffleBtn').onclick = function(){ K.act({ type: 'shuffleTeams' }); };
$('startBtn').onclick = function(){ K.act({ type: 'start' }); };
$('leaveBtn').onclick = function(){ if (K.myIdx() >= 0) K.act({ type: 'leaveLobby' }); setTimeout(function(){ K.leave(); renderHome(); show('home'); }, 300); };
$('joinRoomBtn').onclick = function(){ var n = $('joinName').value.trim(); if (!n) return toast('Adını yaz'); K.myName = n; store('fetih_name', n); K.act({ type: 'join', name: n }); };
$('createBtn').onclick = function(){ K.createRoom($('nameIn').value); };
$('joinBtn').onclick = function(){ var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); K.goRoom(c); };
$('resumeBtn').onclick = function(){ K.goRoom(K.lastCode()); };
// süre: kimse bir şey yapmasa da oyun ilerler
setInterval(function(){
  if (!K.room || K.busy()) return; var st = K.room.state; if (!st.deadline || (st.phase !== 'clue' && st.phase !== 'guess')) return;
  var host = st.hostId === K.pid, late = Date.now() - st.deadline;
  var t = document.getElementById('sfTm'); if (t){ var l = Math.max(0, Math.ceil(-late / 1000)); t.textContent = '⏱ ' + l; t.style.color = l <= 15 ? '#ff6b6b' : ''; }
  if (late > (host ? 300 : 5000)) K.act({ type: 'timeout' });
}, 500);
K.initUI(); renderHome();
var q = new URLSearchParams(location.search).get('oda');
if (q) K.goRoom(q); else show('home');
})();
