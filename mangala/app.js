(function(){
'use strict';
var E = window.MangalaEngine, ui = { anim: null };
var G = AhbapGame({ game: 'mangala', E: E, BOT: window.MangalaBot, title: 'Mangala', share: '🪨 Mangala oynuyoruz, gel!',
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '🤔', '👑'],
  phrases: ['Hadi, sıra sende 😴', 'Çift yaptım 😏', 'Hazineye bak 💰', 'Vay be! 😱', 'Helal olsun 👏', 'Çay söyleyin ☕'],
  settings: [{ key: 'level', label: 'Bot seviyesi', opts: [['kolay', 'Kolay'], ['orta', 'Orta'], ['zor', 'Zor']] }],
  topText: function(st){ return st.phase === 'over' ? 'Oyun bitti' : (st.moveNo || 0) + '. hamle'; },
  player: function(st, i){ var b = st.board || [], n = 0; E.pits(i).forEach(function(k){ n += b[k] || 0; }); return { sub: 'Kuyularda ' + n + ' taş', sc: '💰 ' + (b[E.store(i)] || 0) }; },
  winnerText: function(st){ return st.winner === -1 ? '🤝 Berabere!' : '🏆 ' + st.players[st.winner].name + ' kazandı! ' + Math.max(st.board[6], st.board[13]) + ' - ' + Math.min(st.board[6], st.board[13]); },
  botWait: 1400,
  guide: '<p>İki oyuncu, her birinin 6 kuyusu ve sağında bir hazinesi var. Her kuyuda 4 taş ile başlanır.</p><h3>🪨 Hamle</h3><p>Kendi kuyularından birini seç. İçindeki taşları alırsın; ilkini <b>aynı kuyuya</b> bırakıp kalanları saat yönünün tersine birer birer dağıtırsın. Kendi hazinene de taş bırakırsın, rakibin hazinesine bırakmazsın. Kuyuda tek taş varsa yandaki kuyuya geçer.</p><h3>💰 Son taş hazineye düşerse</h3><p>Bir hamle daha oynarsın.</p><h3>✌️ Çift kuralı</h3><p>Son taş rakibin kuyusuna düşer ve oradaki taş sayısı <b>çift</b> olursa, o kuyudaki bütün taşları alırsın.</p><h3>🕳 Boş kuyu kuralı</h3><p>Son taş kendi <b>boş</b> kuyuna düşerse ve karşısındaki rakip kuyuda taş varsa, ikisini birden hazinene alırsın.</p><h3>🏁 Bitiş</h3><p>Kuyularındaki taşları ilk bitiren, rakibinin kuyularında kalan bütün taşları da alır. Hazinesinde çok taş olan kazanır.</p>',
  render: render
});
var $ = G.$, el = G.el, K = G.K;
function hash(n){ var x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }
var STONE = ['#e74c3c', '#3498db', '#2ecc71', '#f1c40f', '#9b59b6', '#e67e22', '#1abc9c', '#ecf0f1'];
function stones(box, n, seed, big){
  box.innerHTML = ''; var max = Math.min(n, big ? 40 : 18);
  for (var k = 0; k < max; k++){
    var a = hash(seed * 31 + k) * Math.PI * 2, rr = Math.sqrt(hash(seed * 17 + k * 3)) * (big ? 34 : 30);
    var s = el('i', { class: 'stone', style: 'left:' + (50 + Math.cos(a) * rr * (big ? .55 : 1)) + '%;top:' + (50 + Math.sin(a) * rr * (big ? 1.4 : 1)) + '%;--c:' + STONE[(seed * 7 + k) % STONE.length] });
    box.appendChild(s);
  }
}
function layout(flip){
  // alt sıra: kendi kuyularım soldan sağa; üst sıra rakibinki sağdan sola.
  var me = flip ? 1 : 0, o = 1 - me;
  return { bottom: E.pits(me), top: E.pits(o).slice().reverse(), right: E.store(me), left: E.store(o) };
}
function render(st, mi, prev){
  var flip = mi === 1, Lo = layout(flip), my = G.mine(st), legal = my ? E.legal(st.board, mi) : [];
  var animating = prev && st.last && (!prev.last || prev.last.t !== st.last.t);
  var bd = animating ? st.last.before.slice() : st.board;
  var S = $('stage'); S.innerHTML = '';
  var wrap = el('div', { class: 'mwrap' }), board = el('div', { class: 'mboard' });
  function pitEl(i){
    var p = el('div', { class: 'pit' + (legal.indexOf(i) !== -1 ? ' can' : '') + (st.last && st.last.pit === i && !animating ? ' lastp' : ''), 'data-i': i }, [ el('div', { class: 'hole' }), el('b', { class: 'cnt', text: bd[i] }) ]);
    stones(p.firstChild, bd[i], i + 1);
    (function(i){ p.onclick = function(){ if (legal.indexOf(i) !== -1){ K.act({ type: 'sow', pit: i }); } }; })(i);
    return p;
  }
  function storeEl(i, who){ var s = el('div', { class: 'store', 'data-i': i }, [ el('div', { class: 'hole' }), el('b', { class: 'cnt', text: bd[i] }), el('small', { text: st.players[who].name.replace(/^Bot /, '') }) ]); stones(s.firstChild, bd[i], i + 1, true); return s; }
  board.appendChild(storeEl(Lo.left, flip ? 0 : 1));
  var mid = el('div', { class: 'rows' }), top = el('div', { class: 'row6' }), bot = el('div', { class: 'row6' });
  Lo.top.forEach(function(i){ top.appendChild(pitEl(i)); }); Lo.bottom.forEach(function(i){ bot.appendChild(pitEl(i)); });
  mid.appendChild(top); mid.appendChild(el('div', { class: 'groove' })); mid.appendChild(bot);
  board.appendChild(mid); board.appendChild(storeEl(Lo.right, flip ? 1 : 0));
  wrap.appendChild(board); S.appendChild(wrap);
  if (animating) playSow(st, mi);
  var s = $('status'); s.className = 'st' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🏁 Oyun bitti' : my ? (st.last && st.last.extra && st.last.p === mi ? '💰 Hazineye düştü, bir daha oyna!' : 'Sıra sende: alt sıradaki bir kuyuna dokun.') : st.players[st.turn].name + ' düşünüyor…';
  $('acts').innerHTML = '';
}
function setCount(i, n){ var c = $('stage').querySelector('[data-i="' + i + '"]'); if (!c) return; c.querySelector('.cnt').textContent = n; stones(c.querySelector('.hole'), n, i + 1, c.classList.contains('store')); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
function playSow(st, mi){
  var L = st.last, bd = L.before.slice(), k = 0, myT = L.t; clearTimeout(ui.anim);
  bd[L.pit] = 0; setCount(L.pit, 0);
  var gap = Math.max(90, Math.min(200, 1600 / L.seq.length));
  function step(){
    if (!K.room || !K.room.state.last || K.room.state.last.t !== myT) return;
    if (k < L.seq.length){ var i = L.seq[k++]; bd[i]++; setCount(i, bd[i]); G.tick(1200 + (k % 3) * 300, .035); ui.anim = setTimeout(step, gap); return; }
    // yakalama ve bitiş
    if (L.cap){ L.cap.from.forEach(function(i){ var c = $('stage').querySelector('[data-i="' + i + '"]'); if (c) c.classList.add('capt'); }); G.fx(L.cap.kind === 'cift' ? '✌️ +' + L.cap.n : '🕳 +' + L.cap.n, 1100); K.sfx('good'); }
    else if (L.extra) G.fx('💰', 900);
    ui.anim = setTimeout(function(){ if (K.room && K.room.state.last && K.room.state.last.t === myT){ var cur = K.room.state.board; for (var j = 0; j < 14; j++) setCount(j, cur[j]); } }, L.cap ? 650 : 120);
  }
  ui.anim = setTimeout(step, 120);
}
})();
