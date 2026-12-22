(function(){
'use strict';
var E = window.RenkEngine, BOT = window.RenkBot;
var K = RoomKit({ game: 'renk', E: E, render: render, colorHex: function(k){ return E.colorOf(k).hex; },
  chatVisible: function(){ return ui.tab === 'chat' && !$('game').classList.contains('hidden') && (sideDocked() || $('side').classList.contains('open')); },
  onHome: function(){ renderHome(); show('home'); },
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤡', '😭', '👑'],
  sounds: { play: [[330, 0, .06, 'triangle'], [660, .04, .08, 'triangle']], draw: [[520, 0, .05], [380, .05, .06]], son: [[880, 0, .1, 'square'], [1100, .12, .14, 'square']] } });
var $ = K.$, el = K.el, store = K.store, toast = K.toast;
var ui = { tab: 'chat', pending: null, handKey: '' };

function show(id){ ['home', 'lobby', 'game'].forEach(function(s){ $(s).classList.toggle('hidden', s !== id); }); document.body.classList.toggle('locked', id === 'game'); }
function sideDocked(){ return getComputedStyle($('side')).position === 'static'; }
function hex(st, i){ return E.colorOf(st.players[i].color).hex; }

// ---------- Kart çizimi ----------
function sym(c){ var v = E.cVal(c); return c === 'W' ? '★' : c === 'W4' ? '+4' : v === 'S' ? '⊘' : v === 'R' ? '⇄' : v === 'D' ? '+2' : v; }
function cardEl(c, cls){
  if (!c) return el('div', { class: 'card back' + (cls ? ' ' + cls : '') }, [ el('div', { class: 'in' }, [ el('div', { class: 'oval' }, [ el('b', { text: 'RENK' }) ]) ]), el('div', { class: 'gloss' }) ]);
  var wild = E.isWild(c), s = sym(c);
  return el('div', { class: 'card ' + (wild ? 'wild' : 'c-' + E.cColor(c)) + (cls ? ' ' + cls : ''), title: E.cardName(c) }, [
    el('div', { class: 'in' }, [ el('span', { class: 'cn tl', text: s }), el('div', { class: 'oval' }, [ el('b', { text: s }) ]), el('span', { class: 'cn br', text: s }) ]), el('div', { class: 'gloss' }) ]);
}
['r7', 'yR', 'gD', 'W4'].forEach(function(c){ $('homeFan').appendChild(cardEl(c)); });

// ---------- Ekranlar ----------
function render(prev){
  var st = K.room.state, mi = K.myIdx(st);
  if (st.phase === 'lobby'){ show('lobby'); renderLobby(st, mi); $('roundModal').classList.add('hidden'); return; }
  show('game');
  renderTop(st); renderOpps(st, mi); renderTable(st, mi, prev); renderMe(st, mi, prev); renderLog(st);
  if (st.phase === 'roundover' || st.phase === 'over') renderRound(st, mi, prev); else $('roundModal').classList.add('hidden');
  if (prev && prev.phase === 'play' && st.phase === 'play'){
    if (st.turn === mi && prev.turn !== mi){ K.sfx('turn'); try { navigator.vibrate && navigator.vibrate(30); } catch(e){} }
    if (st.lastPlay && (!prev.lastPlay || prev.lastPlay.t !== st.lastPlay.t)){ K.sfx('play'); var v = E.cVal(st.lastPlay.c); if (v === 'D' || st.lastPlay.c === 'W4') fx(st.lastPlay.c === 'W4' ? '+4' : '+2'); else if (v === 'S') fx('⊘'); else if (v === 'R') fx('⇄'); }
    var l = st.log[st.log.length - 1], pl = prev.log[prev.log.length - 1];
    if (l && (!pl || l.t !== pl.t)){ if (l.m.indexOf('SON KART') !== -1 && l.m.indexOf('yakaladı') === -1){ K.sfx('son'); fx('SON!'); } if (l.m.indexOf('yakaladı') !== -1){ K.sfx('bad'); fx('🚨'); } }
  }
}
function fx(t){ var f = $('fx'); f.innerHTML = ''; f.appendChild(el('b', { text: t })); clearTimeout(fx._t); fx._t = setTimeout(function(){ f.innerHTML = ''; }, 950); }
function renderHome(){ $('nameIn').value = K.myName; var last = K.lastCode(); $('resumeBox').classList.toggle('hidden', !last); if (last) $('resumeBtn').textContent = '↩ Son masaya dön (' + last + ')'; }
function segOn(box, attr, val, en){ Array.prototype.forEach.call($(box).querySelectorAll('button'), function(b){ b.classList.toggle('on', String(b.getAttribute(attr)) === String(val)); b.disabled = !en; }); }
function renderLobby(st, mi){
  var host = st.hostId === K.pid;
  $('lobbyCode').textContent = K.room.code;
  $('joinBox').classList.toggle('hidden', mi !== -1);
  if (mi === -1 && !$('joinName').value) $('joinName').value = K.myName;
  $('countLbl').textContent = 'Oyuncular (' + st.players.length + '/8)';
  var ul = $('lobbyPlayers'); ul.innerHTML = '';
  st.players.forEach(function(p, i){
    ul.appendChild(el('li', null, [ el('span', { class: 'av', style: 'border-color:' + hex(st, i), text: p.av }), el('span', { class: 'nm', text: p.name + (p.id === st.hostId ? ' 👑' : '') + (i === mi ? ' (sen)' : '') }),
      host && p.id !== st.hostId ? el('button', { class: 'small ghost', text: '✕', onclick: function(){ K.act({ type: 'removePlayer', i: i }); } }) : null ]));
  });
  $('addBotBtn').classList.toggle('hidden', !host || st.players.length >= 8);
  segOn('targetSeg', 'data-t', st.settings.target, host);
  segOn('stackSeg', 'data-v', st.settings.stack ? 1 : 0, host);
  segOn('dpSeg', 'data-v', st.settings.drawPlay ? 1 : 0, host);
  $('startBtn').classList.toggle('hidden', !host);
  $('startBtn').disabled = st.players.length < 2;
  $('startBtn').textContent = st.players.length < 2 ? 'En az 2 kişi gerekli' : 'Oyunu Başlat 🃏';
  $('waitNote').textContent = host ? 'Linki paylaş ya da bot ekle. 2-8 kişi oynanır.' : mi === -1 ? '' : 'Kurucunun başlatması bekleniyor…';
}
function renderTop(st){
  var tgt = st.settings.target ? ' · ' + st.settings.target + ' puana' : '';
  $('topTxt').textContent = 'Oda ' + K.room.code + ' · ' + st.round + '. el' + tgt;
}
function renderOpps(st, mi){
  var box = $('opps'), pos = box.scrollLeft; box.innerHTML = '';
  // Sırayı benden başlat
  var order = st.players.map(function(p, i){ return i; });
  if (mi >= 0) order = order.slice(mi).concat(order.slice(0, mi));
  order.forEach(function(i){
    var p = st.players[i], n = st.n ? st.n[i] || 0 : 0;
    var minis = el('span'); for (var k = 0; k < Math.min(n, 7); k++) minis.appendChild(el('span', { class: 'mini' }));
    var s = el('div', { class: 'seat' + (i === st.turn && st.phase === 'play' ? ' cur' : '') + (i === mi ? ' me' : '') }, [
      el('span', { class: 'av', style: 'border-color:' + hex(st, i), text: p.av }),
      el('div', null, [ el('div', { class: 'nm', text: p.name + (i === mi ? ' (sen)' : '') }), el('div', { class: 'ct' }, [ minis, el('span', { style: 'margin-left:8px', text: n + ' kart' }) ]), el('div', { class: 'sc', text: '⭐ ' + (p.score || 0) }) ]) ]);
    if (n === 1 && st.son && st.son[i]) s.appendChild(el('span', { class: 'sonb', text: 'SON!' }));
    if (st.phase === 'play' && mi >= 0 && i !== mi && n === 1 && !(st.son && st.son[i])) s.appendChild(el('button', { class: 'catch', text: '🚨 Yakala!', onclick: function(){ K.act({ type: 'catch', i: i }); } }));
    box.appendChild(s);
  });
  box.scrollLeft = pos;
  var tk = st.round + ':' + st.turn;
  if (box._tk !== tk){ box._tk = tk; var c = box.querySelector('.cur'); if (c) requestAnimationFrame(function(){ try { box.scrollTo({ left: Math.max(0, c.offsetLeft - (box.clientWidth - c.offsetWidth) / 2), behavior: 'smooth' }); } catch(e){} }); }
}
function renderTable(st, mi, prev){
  var dp = $('drawPile'); dp.innerHTML = '';
  dp.appendChild(cardEl(null)); dp.appendChild(cardEl(null)); dp.appendChild(cardEl(null));
  dp.appendChild(el('div', { class: 'cnt', text: (st.deck ? st.deck.length : 0) + ' kart' }));
  var myTurn = st.phase === 'play' && st.turn === mi;
  dp.classList.toggle('can', myTurn && st.drawn == null);
  dp.onclick = function(){ if (myTurn && st.drawn == null) K.act({ type: 'draw' }).then(function(ok){ if (ok) K.sfx('draw'); }); };
  var ds = $('discard'), top = st.pile[st.pile.length - 1], key = st.pile.length + ':' + top;
  if (ds._k !== key){
    ds._k = key; ds.innerHTML = '';
    var col = E.CC[st.color] ? E.CC[st.color].hex : '#fff';
    ds.appendChild(el('div', { class: 'glow', style: 'background:' + col }));
    var under = st.pile.slice(-3, -1);
    under.forEach(function(c, k){ var e = cardEl(c); e.style.transform = 'rotate(' + ((k ? 9 : -11)) + 'deg)'; ds.appendChild(e); });
    var t = cardEl(top, prev ? 'slam' : ''); t.style.transform = 'rotate(' + ((st.pile.length * 37) % 14 - 7) + 'deg)'; ds.appendChild(t);
  } else { var g = ds.querySelector('.glow'); if (g && E.CC[st.color]) g.style.background = E.CC[st.color].hex; }
  var old = ds.querySelector('.pend'); if (old) old.remove();
  if (st.pend) ds.appendChild(el('span', { class: 'pend', text: '+' + st.pend }));
  $('ring').classList.toggle('ccw', st.dir < 0);
  var s = $('status'); s.innerHTML = '';
  s.className = 'status' + (myTurn ? ' mine' : '');
  if (st.phase !== 'play'){ s.textContent = st.phase === 'over' ? '🏁 Oyun bitti' : '🏆 El bitti'; return; }
  var cname = E.CC[st.color] ? E.CC[st.color].name : '';
  var colTxt = [ el('span', { class: 'colorpip', style: 'background:' + (E.CC[st.color] || {}).hex }), cname ];
  if (myTurn){
    if (st.pend) s.appendChild(document.createTextNode('🔥 +' + st.pend + ' geliyor! Sen de at ya da çek'));
    else if (st.drawn != null) s.appendChild(document.createTextNode('Çektiğin kartı oynayabilir ya da pas geçebilirsin'));
    else { s.appendChild(document.createTextNode('Sıra sende! Renk: ')); colTxt.forEach(function(x){ s.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); }); }
  } else {
    s.appendChild(document.createTextNode(st.players[st.turn].name + ' oynuyor… Renk: ')); colTxt.forEach(function(x){ s.appendChild(typeof x === 'string' ? document.createTextNode(x) : x); });
  }
}
function renderMe(st, mi, prev){
  var A = $('acts'), H = $('hand'); A.innerHTML = '';
  if (mi < 0){ H.innerHTML = ''; A.appendChild(el('span', { class: 'muted', text: '👀 İzleyicisin' })); return; }
  var h = E.hand(st, mi), myTurn = st.phase === 'play' && st.turn === mi;
  if (myTurn){
    if (st.drawn != null) A.appendChild(el('button', { text: '⏭ Pas', onclick: function(){ K.act({ type: 'pass' }); } }));
    else A.appendChild(el('button', { text: st.pend ? '📥 ' + st.pend + ' kart çek' : '📥 Kart çek', onclick: function(){ K.act({ type: 'draw' }).then(function(ok){ if (ok) K.sfx('draw'); }); } }));
  }
  if (st.phase === 'play' && h.length <= 2 && !st.son[mi]) A.appendChild(el('button', { class: 'son', text: '🔔 SON KART!', onclick: function(){ K.act({ type: 'son' }); } }));
  A.appendChild(el('span', { class: 'grow' }));
  A.appendChild(el('span', { class: 'muted', style: 'font-size:12px', text: h.length + ' kart' }));
  if (st.phase === 'play') A.appendChild(el('span', { class: 'tm', id: 'turnTm' }));
  tickTimer();
  // Eli yeniden çiz (sadece değiştiyse)
  var key = JSON.stringify([h, myTurn, st.drawn, st.pend, st.color, st.pile.length]);
  if (key === ui.handKey) return; ui.handKey = key;
  var prevH = prev && prev.h && prev.h[mi] != null ? E.hand(prev, mi) : [];
  var pos = H.scrollLeft; H.innerHTML = '';
  var order = h.map(function(c, k){ return k; });
  var rank = { r: 0, y: 1, g: 2, b: 3 };
  order.sort(function(a, b){ var ca = h[a], cb = h[b]; var ra = E.isWild(ca) ? 9 : rank[E.cColor(ca)], rb = E.isWild(cb) ? 9 : rank[E.cColor(cb)]; return ra - rb || (ca < cb ? -1 : ca > cb ? 1 : a - b); });
  var w = (H.clientWidth || 360) - 12, cw = Math.min(84, Math.max(58, w * .17)), ov = h.length > 1 ? Math.min(-6, Math.max(-cw * .62, (w - 28 - cw) / (h.length - 1) - cw)) : 0;
  H.style.setProperty('--ov', ov + 'px');
  var newCount = h.length - prevH.length;
  order.forEach(function(k, pos2){
    var c = h[k], ok = myTurn && E.canPlay(st, c) && (st.drawn == null || (c === st.drawn && k === h.length - 1));
    var e = cardEl(c, (ok ? 'ok' : myTurn ? 'dim' : '') + (newCount > 0 && k >= h.length - newCount && prev ? ' new' : ''));
    if (ok) e.onclick = function(){ playIdx(k, c); };
    H.appendChild(e);
  });
  H.scrollLeft = pos;
}
function playIdx(k, c){
  if (E.isWild(c)){ ui.pending = k; openPicker(); return; }
  K.act({ type: 'play', i: k });
}
function openPicker(){
  var b = $('pickBox'); b.innerHTML = '';
  ['r', 'y', 'g', 'b'].forEach(function(col){ b.appendChild(el('button', { style: 'background:' + E.CC[col].hex, text: E.CC[col].name, onclick: function(){ $('picker').classList.add('hidden'); K.act({ type: 'play', i: ui.pending, col: col }); } })); });
  $('picker').classList.remove('hidden');
}
$('pickClose').onclick = function(){ $('picker').classList.add('hidden'); };
function tickTimer(){
  var t = $('turnTm'); if (!t || !K.room) return; var st = K.room.state; if (st.phase !== 'play') return;
  var left = Math.max(0, Math.ceil((st.turnAt + E.TURN_MS - Date.now()) / 1000));
  t.textContent = '⏱ ' + left; t.classList.toggle('low', left <= 8);
}
setInterval(tickTimer, 500);
function renderLog(st){
  var k = st.log.length + ':' + (st.log.length ? st.log[st.log.length - 1].t : 0); if (k === renderLog.k) return; renderLog.k = k;
  var box = $('log'); box.innerHTML = '';
  st.log.slice(-60).reverse().forEach(function(l){ box.appendChild(el('div', { text: l.m })); });
}
function renderRound(st, mi, prev){
  var key = st.phase + st.round; if (ui.roundShown === key && !$('roundModal').classList.contains('hidden')) return;
  if (ui.roundShown === key && ui.roundClosed === key) return;
  ui.roundShown = key;
  if (st.phase === 'over') try { if (window.Acct && mi >= 0) Acct.gameOver('renk', K.room.code + ':' + (st.log && st.log.length ? st.log[st.log.length - 1].t : 0), st.winner === mi); } catch(e){}
  var box = $('roundInner'); box.innerHTML = '';
  var rw = st.roundWin || { i: st.winner, pts: 0, hands: {} };
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: st.phase === 'over' ? '🏁 Oyun bitti' : '🏆 ' + st.round + '. el bitti' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ ui.roundClosed = key; $('roundModal').classList.add('hidden'); } }) ]));
  var wName = st.players[st.phase === 'over' ? st.winner : rw.i].name;
  box.appendChild(el('div', { class: 'win', text: (st.phase === 'over' ? '👑 ' + wName + ' kazandı!' : '🏆 ' + wName + ' elini bitirdi! +' + rw.pts) }));
  var tb = el('table', { class: 'score' });
  st.players.map(function(p, i){ return i; }).sort(function(a, b){ return (st.players[b].score || 0) - (st.players[a].score || 0); }).forEach(function(i){
    var p = st.players[i], mh = el('div', { class: 'minihand' });
    (rw.hands[i] || []).forEach(function(c){ mh.appendChild(cardEl(c)); });
    tb.appendChild(el('tr', null, [ el('td', null, [ el('b', { text: p.av + ' ' + p.name + (i === mi ? ' (sen)' : '') }), mh ]), el('td', { text: (p.score || 0) + ' puan' }) ]));
  });
  box.appendChild(tb);
  var row = el('div', { class: 'row', style: 'justify-content:center;margin-top:14px' });
  if (st.phase === 'roundover') row.appendChild(st.hostId === K.pid ? el('button', { class: 'primary', text: '▶ Sonraki el', onclick: function(){ K.act({ type: 'nextRound' }); } }) : el('span', { class: 'muted', text: 'Kurucu sonraki eli başlatacak…' }));
  else row.appendChild(st.hostId === K.pid ? el('button', { class: 'primary', text: '🔁 Yeni oyun', onclick: function(){ K.act({ type: 'again' }); } }) : el('a', { class: 'back', href: '../', text: '← Ahbap Masası' }));
  box.appendChild(row);
  setTimeout(function(){ if (K.room && K.room.state.phase !== 'play' && K.room.state.phase !== 'lobby') $('roundModal').classList.remove('hidden'); }, prev && prev.phase === 'play' ? 1200 : 0);
  if (prev && prev.phase === 'play'){ K.sfx(rw.i === mi ? 'good' : 'bad'); }
}

// ---------- Otomatik akış (süre, botlar) ----------
var nextBotAt = 0;
setInterval(function(){
  if (!K.room || K.busy()) return;
  var st = K.room.state; if (st.phase === 'lobby' || st.phase === 'over') return;
  var mi = K.myIdx(st), host = st.hostId === K.pid, idle = Date.now() - K.lastChangeAt > 9000 + (mi >= 0 ? mi * 1500 : 20000);
  if (!host && !idle) return;
  if (st.phase === 'roundover'){ if (Date.now() - st.log[st.log.length - 1].t > 16000) K.act({ type: 'nextRound' }); return; }
  if (Date.now() - st.turnAt > E.TURN_MS + (host ? 300 : 4000)){ K.act({ type: 'timeout' }); return; }
  if (Date.now() < nextBotAt) return;
  for (var i = 0; i < st.players.length; i++){ var p = st.players[i]; if (p.bot){ var c = BOT.catcher(st, i); if (c && Math.random() < .35){ K.act(c, p.id); nextBotAt = Date.now() + 800; return; } } }
  var cur = st.players[st.turn];
  if (cur.bot){ var a = BOT.decide(st, st.turn); if (a){ K.act(a, cur.id); nextBotAt = Date.now() + 700 + Math.random() * 900; } }
}, 400);

// ---------- Sohbet sekmeleri, menü ----------
function setTab(t){ ui.tab = t; $('tabChat').classList.toggle('on', t === 'chat'); $('tabLog').classList.toggle('on', t === 'log'); $('chatList').classList.toggle('hidden', t !== 'chat'); $('chatForm').classList.toggle('hidden', t !== 'chat'); $('log').classList.toggle('hidden', t !== 'log'); if (t === 'chat'){ K.setUnread(0); K.renderChat(); } }
$('tabChat').onclick = function(){ setTab('chat'); };
$('tabLog').onclick = function(){ setTab('log'); };
$('chatBtn').onclick = function(){ setTab('chat'); $('side').classList.add('open'); };
$('sideClose').onclick = function(){ $('side').classList.remove('open'); };
$('menuBtn').onclick = function(){
  var st = K.room.state, mi = K.myIdx(st), host = st.hostId === K.pid, box = $('menuInner'); box.innerHTML = '';
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '☰ Menü' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('menu').classList.add('hidden'); } }) ]));
  var l = el('div', { class: 'stack' });
  l.appendChild(el('button', { style: 'width:100%', text: '📖 Kurallar', onclick: function(){ $('menu').classList.add('hidden'); openGuide(); } }));
  l.appendChild(el('button', { style: 'width:100%', text: K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı', onclick: function(){ K.soundOn(!K.soundOn()); this.textContent = K.soundOn() ? '🔊 Ses açık' : '🔇 Ses kapalı'; } }));
  l.appendChild(el('button', { style: 'width:100%', text: '🔗 Oda linkini paylaş', onclick: function(){ K.share('Renk Kartı', '🃏 RENK KARTI oynuyoruz, masaya gel!'); } }));
  if (host && st.phase !== 'over'){ var rr = el('div', { class: 'row' }); st.players.forEach(function(p, i){ if (i !== mi && !p.bot) rr.appendChild(el('button', { class: 'small', text: '⛔ ' + p.name, onclick: function(){ if (confirm(p.name + ' atılsın mı? Yerine bot oynar.')){ K.act({ type: 'kick', i: i }); $('menu').classList.add('hidden'); } } })); }); if (rr.children.length){ l.appendChild(el('div', { class: 'lbl', text: 'Oyundan at' })); l.appendChild(rr); } }
  if (mi >= 0 && st.phase === 'play') l.appendChild(el('button', { style: 'width:100%', text: '🚪 Masadan kalk (yerine bot oynar)', onclick: function(){ if (confirm('Masadan kalkmak istediğine emin misin?')){ K.act({ type: 'quit' }); $('menu').classList.add('hidden'); } } }));
  l.appendChild(el('a', { class: 'back', href: '../', style: 'display:block;text-align:center;margin-top:12px', text: '← Ahbap Masası' }));
  box.appendChild(l); $('menu').classList.remove('hidden');
};
['menu', 'guide', 'picker', 'roundModal'].forEach(function(id){ var m = $(id); m.addEventListener('click', function(e){ if (e.target === m){ m.classList.add('hidden'); if (id === 'roundModal') ui.roundClosed = ui.roundShown; } }); });
function openGuide(){
  var b = $('guideInner'); b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '📖 Renk Kartı nasıl oynanır?' }), el('button', { class: 'small', text: 'Kapat', onclick: function(){ $('guide').classList.add('hidden'); } }) ]));
  b.appendChild(el('div', { html: '<p>Herkese 7 kart dağıtılır. Sıra sana gelince ortadaki karta <b>rengi ya da sayısı/simgesi tutan</b> bir kart at. Elindeki kartları <b>ilk bitiren</b> eli kazanır.</p>' +
    '<h3>🃏 Özel kartlar</h3><ul><li><b>⊘ Pas:</b> sıradaki oyuncu oynayamaz.</li><li><b>⇄ Yön değiştir:</b> oyun ters yöne döner (2 kişide pas gibi).</li><li><b>+2:</b> sıradaki 2 kart çeker ve oynayamaz.</li><li><b>★ Joker:</b> her zaman atılır, rengi sen seçersin.</li><li><b>+4 Joker:</b> rengi seçersin, sıradaki 4 kart çeker.</li></ul>' +
    '<h3>📥 Kart çekmek</h3><p>Atacak kartın yoksa desteden 1 kart çek. Çektiğin kart uyuyorsa hemen oynayabilirsin, uymuyorsa sıra geçer.</p>' +
    '<h3>➕ Yığma (ayarlardan)</h3><p>Açıksa sana +2 gelince sen de +2 (ya da +4) atıp cezayı büyütüp sonrakine aktarabilirsin. Atamazsan toplamı çekersin.</p>' +
    '<h3>🔔 SON KART!</h3><p>Elinde 1-2 kart kalınca <b>SON KART!</b> düğmesine bas. Basmadan 1 karta inersen biri <b>🚨 Yakala</b>ya basarsa 2 kart ceza çekersin.</p>' +
    '<h3>⭐ Puan</h3><p>Eli bitiren, rakiplerin elinde kalan kartların puanını alır: sayılar kendi değeri, özel kartlar 20, jokerler 50. Puanlı modda hedefe ilk ulaşan oyunu kazanır.</p>' +
    '<h3>⏱ Süre</h3><p>Her hamle için 30 saniyen var. Süre dolarsa otomatik kart çekilir.</p>' }));
  $('guide').classList.remove('hidden');
}
document.addEventListener('click', function(e){ var t = e.target.closest && e.target.closest('[data-guide]'); if (t) openGuide(); });

// ---------- Lobi ----------
$('shareBtn').onclick = function(){ K.share('Renk Kartı', '🃏 RENK KARTI oynuyoruz, masaya gel!'); };
$('copyBtn').onclick = K.copy;
$('addBotBtn').onclick = function(){ K.act({ type: 'addBot' }); };
$('startBtn').onclick = function(){ K.act({ type: 'start' }); };
$('targetSeg').onclick = function(e){ var t = e.target.getAttribute('data-t'); if (t != null) K.act({ type: 'settings', target: +t }); };
$('stackSeg').onclick = function(e){ var v = e.target.getAttribute('data-v'); if (v != null) K.act({ type: 'settings', stack: v === '1' }); };
$('dpSeg').onclick = function(e){ var v = e.target.getAttribute('data-v'); if (v != null) K.act({ type: 'settings', drawPlay: v === '1' }); };
$('leaveBtn').onclick = function(){ if (K.myIdx() >= 0) K.act({ type: 'leaveLobby' }); setTimeout(function(){ K.leave(); renderHome(); show('home'); }, 300); };
$('joinRoomBtn').onclick = function(){ var n = $('joinName').value.trim(); if (!n) return toast('Adını yaz'); K.myName = n; store('fetih_name', n); K.act({ type: 'join', name: n }); };
$('createBtn').onclick = function(){ K.createRoom($('nameIn').value); };
$('joinBtn').onclick = function(){ var c = $('codeIn').value.trim(); if (c.length < 4) return toast('Oda kodunu yaz'); K.goRoom(c); };
$('resumeBtn').onclick = function(){ K.goRoom(K.lastCode()); };
K.initUI();
renderHome();
var q = new URLSearchParams(location.search).get('oda');
if (q) K.goRoom(q); else show('home');
window.addEventListener('resize', function(){ ui.handKey = ''; if (K.room && K.room.state.phase !== 'lobby') renderMe(K.room.state, K.myIdx()); });
})();
