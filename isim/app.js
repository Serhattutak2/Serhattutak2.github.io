(function(){
'use strict';
var E = window.IsimEngine, C = E.CATS;
var ui = { tab: 'chat', built: null, subT: null, lastSent: '' };
var K = RoomKit({ game: 'isim', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); }, emojis: ['👍', '😂', '🤔', '😱', '🔥', '👏', '🙈', '📝'] });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function hex(st, i){ return E.colorOf(st.players[i].color).hex; }
var EX = { 'İsim': 'Ali', 'Şehir': 'Adana', 'Hayvan': 'Aslan', 'Bitki': 'Ayva', 'Eşya': 'Ayna', 'Ülke': 'Almanya' };

function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('resModal').classList.add('hidden'); ui.built = null; return; }
  if (mi === -1 && st.phase !== 'over' && !ui.askedJoin){ ui.askedJoin = true; var n = K.myName || prompt('Oyun sürüyor. Katılmak için adını yaz:'); if (n){ K.myName = n; store('fetih_name', n); K.act({ type: 'join', name: n }); return; } }
  show('game');
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · Tur ' + st.round + '/' + st.settings.rounds;
  renderStrip(st, mi); renderMain(st, mi, prev); renderLog(st);
  if (prev && prev.phase !== st.phase){ K.sfx(st.phase === 'write' ? 'turn' : 'pop'); }
  if (prev && st.stopBy != null && prev.stopBy == null && st.stopBy !== mi){ toast('✋ ' + st.players[st.stopBy].name + ' BİTTİ dedi! 5 saniye!'); try { navigator.vibrate && navigator.vibrate([50, 30, 50]); } catch(e){} }
  if (st.phase === 'over') showFinal(st, mi, prev); else $('resModal').classList.add('hidden');
}
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son odaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid;
  $('lobbyCode').textContent = K.room.code; $('joinBox').classList.toggle('hidden', mi !== -1);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  $('countLbl').textContent = 'Oyuncular (' + st.players.length + '/12)';
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){ ul.appendChild(el('li', null, [ el('span', { class: 'dot', style: 'background:' + hex(st, i) }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }), host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ])); });
  segOn('roundSeg', 'data-r', st.settings.rounds, host); segOn('timeSeg', 'data-t', st.settings.time, host); segOn('hardSeg', 'data-v', st.settings.hard ? 1 : 0, host);
  $('startBtn').classList.toggle('hidden', !host); $('startBtn').disabled = st.players.length < 2;
  $('startBtn').textContent = st.players.length < 2 ? 'En az 2 kişi gerekli' : 'Harfi Çek 🔤';
  $('waitNote').textContent = host ? 'Bu oyunda bot yok; arkadaşlarını linkle çağır.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderStrip(st, mi){
  var s = $('strip'); s.innerHTML = '';
  E.present(st).sort(function(a, b){ return st.players[b].score - st.players[a].score; }).forEach(function(i){
    var p = st.players[i], done = st.phase === 'write' ? !!(st.ans && st.ans[i]) : st.phase === 'review' ? !!(st.ready && st.ready[i]) : false;
    s.appendChild(el('div', { class: 'chip' + (done ? ' done' : '') }, [ el('span', { class: 'dot', style: 'background:' + hex(st, i) }), p.name + (i === mi ? ' (sen)' : ''), el('b', { text: p.score }) ]));
  });
}
function collect(){ return C.map(function(c, k){ var e = $('f' + k); return e ? e.value : ''; }); }
function submit(force){
  var st = K.room && K.room.state; if (!st || st.phase !== 'write' || K.myIdx(st) < 0) return;
  var a = collect(), key = JSON.stringify(a); if (!force && key === ui.lastSent) return; ui.lastSent = key;
  K.act({ type: 'submit', a: a });
}
function renderMain(st, mi, prev){
  var M = $('main');
  if (st.phase === 'write'){
    var key = 'w' + st.round;
    if (ui.built !== key){
      ui.built = key; ui.lastSent = ''; M.innerHTML = '';
      var pp = el('div', { class: 'paper' });
      pp.appendChild(el('div', { class: 'letter' }, [ el('div', { class: 'L', text: st.letter }), el('div', null, [ el('div', { class: 'muted', style: 'font-size:12px;font-weight:700', text: 'HARF' }), el('div', { class: 'T', id: 'tmr' }) ]) ]));
      var saved = mi >= 0 ? E.answersOf(st, mi) : [];
      C.forEach(function(c, k){
        var inp = el('input', { id: 'f' + k, maxlength: 30, placeholder: st.letter + '…', autocomplete: 'off', autocapitalize: 'words' });
        inp.value = saved[k] || '';
        inp.oninput = function(){ var v = this.value.trim(); this.classList.toggle('good', v.length >= 2 && v.toLocaleLowerCase('tr')[0] === st.letter.toLocaleLowerCase('tr')); this.classList.toggle('bad', v.length > 0 && v.toLocaleLowerCase('tr')[0] !== st.letter.toLocaleLowerCase('tr')); clearTimeout(ui.subT); ui.subT = setTimeout(submit, 900); };
        inp.onkeydown = function(e){ if (e.key === 'Enter'){ var n = $('f' + (k + 1)); if (n) n.focus(); else this.blur(); } };
        pp.appendChild(el('div', { class: 'fld' }, [ el('label', { for: 'f' + k, text: c }), inp ]));
      });
      if (mi >= 0) pp.appendChild(el('button', { class: 'stopbtn', id: 'stopBtn', text: '✋ BİTTİ!', onclick: function(){ var a = collect(); if (a.filter(function(x){ return x.trim().length >= 2; }).length < C.length) return toast('Önce bütün kutuları doldur'); submit(true); setTimeout(function(){ K.act({ type: 'stop' }); }, 250); } }));
      else pp.appendChild(el('p', { class: 'muted', text: '👀 İzliyorsun' }));
      M.appendChild(pp);
    }
    var sb = $('stopBtn'); if (sb){ sb.disabled = st.stopBy != null; if (st.stopBy != null) sb.textContent = '⏳ ' + st.players[st.stopBy].name + ' bitirdi!'; }
    tick(); return;
  }
  if (st.phase === 'review' || st.phase === 'scores'){
    var key2 = st.phase + st.round + JSON.stringify(st.rej) + JSON.stringify(st.ready);
    if (ui.built === key2) { tick(); return; } ui.built = key2;
    M.innerHTML = '';
    var pp2 = el('div', { class: 'paper' });
    pp2.appendChild(el('div', { class: 'letter' }, [ el('div', { class: 'L', text: st.letter }), el('div', null, [ el('div', { style: 'font-weight:900', text: st.phase === 'review' ? 'Cevapları kontrol et' : 'Tur sonucu' }), el('div', { class: 'muted', style: 'font-size:12px', text: st.phase === 'review' ? 'Uydurma ya da yanlış cevaba ❌ bas. Çoğunluk ❌ derse geçersiz olur.' : 'Sonraki tur birazdan…' }), el('div', { class: 'T', id: 'tmr', style: 'font-size:18px' }) ]) ]));
    var tb = el('table', { class: 'rtable' });
    C.forEach(function(c, ci){
      tb.appendChild(el('tr', null, [ el('th', { colspan: 2, text: c }) ]));
      E.present(st).forEach(function(i){
        var w = (st.rev[i] || [])[ci] || '', ok = E.valid(st, ci, i), votes = (st.rej[ci + ':' + i] || []);
        var pts = st.pts && st.pts[i] ? st.pts[i][ci] : null;
        var row = el('div', { class: 'ans' }, [ el('span', { class: 'w' + (ok ? '' : ' x'), text: w || '—' }) ]);
        if (pts != null) row.appendChild(el('span', { class: 'p' + (pts ? '' : ' z'), text: '+' + pts }));
        if (st.phase === 'review' && w && mi >= 0 && i !== mi && E.startsOk(st, w)) row.appendChild(el('button', { class: votes.indexOf(mi) !== -1 ? 'on' : '', text: '❌ ' + (votes.length || ''), onclick: function(){ K.act({ type: 'vote', c: ci, i: i }); } }));
        else if (votes.length) row.appendChild(el('span', { class: 'muted', style: 'font-size:12px', text: '❌ ' + votes.length }));
        tb.appendChild(el('tr', null, [ el('td', { style: 'width:34%' }, [ el('span', { class: 'dot', style: 'display:inline-block;margin-right:6px;background:' + hex(st, i) }), st.players[i].name ]), el('td', null, [ row ]) ]));
      });
    });
    pp2.appendChild(tb);
    if (st.phase === 'review' && mi >= 0) pp2.appendChild(el('button', { class: 'primary', style: 'width:100%;margin-top:12px', disabled: st.ready[mi] ? 'disabled' : null, text: st.ready[mi] ? '⏳ Diğerleri bekleniyor…' : '✅ Kontrol ettim, puanla', onclick: function(){ K.act({ type: 'ready' }); } }));
    if (st.phase === 'scores'){
      var sc = el('div', { style: 'margin-top:10px;font-weight:800' }); E.present(st).sort(function(a, b){ return st.players[b].last - st.players[a].last; }).forEach(function(i){ sc.appendChild(el('div', { text: st.players[i].name + ': +' + (st.players[i].last || 0) + ' (toplam ' + st.players[i].score + ')' })); }); pp2.appendChild(sc);
    }
    M.appendChild(pp2); tick(); return;
  }
  if (st.phase === 'over'){ if (ui.built !== 'over'){ ui.built = 'over'; M.innerHTML = ''; } }
}
function tick(){
  var t = $('tmr'); if (!t || !K.room) return; var st = K.room.state; if (!st.deadline) { t.textContent = ''; return; }
  var left = Math.max(0, Math.ceil((st.deadline - Date.now()) / 1000)); t.textContent = '⏱ ' + left + ' sn'; t.classList.toggle('low', left <= 10);
  if (st.phase === 'write' && st.deadline - Date.now() < 1600 && !ui.finalSent){ ui.finalSent = st.round; submit(true); }
  if (st.phase === 'write' && ui.finalSent && ui.finalSent !== st.round) ui.finalSent = null;
}
setInterval(tick, 300);
function renderLog(st){ var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k; var box = $('log'); box.innerHTML = ''; st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); }); }
function showFinal(st, mi, prev){
  if (ui.finalShown === K.room.code + st.log.length) return; ui.finalShown = K.room.code + st.log.length;
  try { if (window.Acct && mi >= 0) Acct.gameOver('isim', K.room.code + ':' + st.log[st.log.length - 1].t, (st.winners || []).indexOf(mi) !== -1); } catch(e){}
  var b = $('resInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '🏆 Oyun bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { class: 'big', text: '🏆 ' + (st.winners || []).map(function(i){ return st.players[i].name; }).join(' & ') }));
  var tb = el('table', { class: 'score' }); st.players.map(function(p, i){ return i; }).sort(function(a, c){ return st.players[c].score - st.players[a].score; }).forEach(function(i, r){ tb.appendChild(el('tr', null, [ el('td', { text: (r < 3 ? ['🥇', '🥈', '🥉'][r] : (r + 1) + '.') + ' ' + st.players[i].name }), el('td', { text: st.players[i].score }) ])); });
  b.appendChild(tb);
  var orow = el('div', { class: 'row', style: 'justify-content:center;margin-top:12px' }); K.overButtons(orow); b.appendChild(orow);
  $('resModal').classList.remove('hidden'); if (prev) K.sfx('good');
}
// Süreler: kurucu (yoksa herhangi biri) ilerletir
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state; if (!st.deadline || st.phase === 'lobby' || st.phase === 'over') return;
  var host = st.hostId === K.pid, mi = K.myIdx(st), late = Date.now() - st.deadline;
  if (late > (host ? 700 : 5000 + Math.max(0, mi) * 700)) K.act({ type: 'timeout' });
}, 400);

function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); }; $('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); }; $('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){
  var st = K.room.state, mi = K.myIdx(st), host = st.hostId === K.pid, box = $('menuInner'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '☰ Menü' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('menu').classList.add('hidden'); } }) ]));
  var l = el('div', { class: 'stack' });
  l.appendChild(el('button', { style: 'width:100%', text: '📖 Kurallar', onclick: function(){ $('menu').classList.add('hidden'); openGuide(); } }));
  l.appendChild(el('button', { style: 'width:100%', text: K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı', onclick: function(){ K.soundOn(!K.soundOn()); this.textContent = K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı'; } }));
  l.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: function(){ K.share('İsim Şehir', '📝 İsim Şehir oynuyoruz, gel!'); } }));
  if (st.hostId === K.pid) l.appendChild(el('button', { style: 'width:100%', text: '🎲 Bu odada başka oyuna geç', onclick: function(){ $('menu').classList.add('hidden'); K.switchGame(); } }));
  if (host && st.phase !== 'over') st.players.forEach(function(p, i){ if (i !== mi && !p.gone) l.appendChild(el('button', { style: 'width:100%', text: '⛔ ' + p.name + ' oyundan at', onclick: function(){ if (confirm(p.name + ' atılsın mı?')){ K.act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); });
  if (mi >= 0 && st.phase !== 'over') l.appendChild(el('button', { style: 'width:100%', text: '🚪 Oyundan ayrıl', onclick: function(){ if (confirm('Emin misin?')){ K.act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
  l.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:10px', text: '← Ahbap Masası' }));
  box.appendChild(l); $('menu').classList.remove('hidden');
};
['menu', 'guide', 'resModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 İsim Şehir nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Her turda bir harf çıkar. Herkes aynı anda o harfle başlayan bir <b>isim, şehir, hayvan, bitki, eşya ve ülke</b> yazar. Örnek A harfi: Ali, Adana, Aslan, Ayva, Ayna, Almanya.</p><h3>✋ BİTTİ!</h3><p>Bütün kutuları dolduran "BİTTİ!" diyebilir; diğerlerine 5 saniye kalır.</p><h3>✅ Kontrol</h3><p>Cevaplar açılınca uydurma ya da yanlış olanlara ❌ bas. Oyuncuların çoğu ❌ derse cevap sayılmaz.</p><h3>⭐ Puanlar</h3><ul><li>O kategoride geçerli tek cevap sendeyse: <b>20</b></li><li>Senin cevabını kimse yazmadıysa: <b>10</b></li><li>Başkası da aynısını yazdıysa: <b>5</b></li></ul>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });
$('shareBtn').onclick = function(){ K.share('İsim Şehir', '📝 İsim Şehir oynuyoruz, gel!'); };
$('copyBtn').onclick = K.copy;
$('roundSeg').onclick = function(e){ var r = e.target.getAttribute('data-r'); if (r) K.act({ type: 'settings', rounds: +r }); };
$('timeSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t) K.act({ type: 'settings', time: +t }); };
$('hardSeg').onclick = function(e){ var v = e.target.getAttribute('data-v'); if (v != null) K.act({ type: 'settings', hard: v === '1' }); };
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
