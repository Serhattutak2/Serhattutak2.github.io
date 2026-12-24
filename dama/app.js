(function(){
'use strict';
var E = window.DamaEngine, ui = { sel: null };
var G = AhbapGame({ game: 'dama', E: E, BOT: window.DamaBot, title: 'Türk Daması', share: '⚪⚫ Türk Daması oynuyoruz, gel!',
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😏', '👑'],
  phrases: ['Hadi, sıra sende 😴', 'Alma zorunlu, unutma 😏', 'Dama oluyorum 👑', 'Vay be! 😱', 'Helal olsun 👏', 'Çay söyleyin ☕'],
  settings: [{ key: 'level', label: 'Bot seviyesi', opts: [['kolay', 'Kolay'], ['orta', 'Orta'], ['zor', 'Zor']] }],
  topText: function(st){ return st.phase === 'over' ? 'Oyun bitti' : (st.moveNo || 0) + '. hamle'; },
  player: function(st, i){ var n = E.count(st.board || [], i), k = 0; (st.board || []).forEach(function(v){ if (E.own(v, i) && Math.abs(v) === 2) k++; }); return { sub: (i ? 'Siyah' : 'Beyaz') + ' · ' + n + ' taş' + (k ? ' · ' + k + ' dama' : ''), sc: n }; },
  winnerText: function(st){ return st.winner === -1 ? '🤝 Berabere!' : '🏆 ' + st.players[st.winner].name + ' kazandı!'; },
  guide: '<p>8x8 tahtada her oyuncunun 16 taşı var. Beyaz başlar.</p><h3>➡️ Taşlar</h3><p>Taş bir kare <b>ileri ya da yana</b> gider; geri ve çapraz gitmez.</p><h3>⚔️ Taş almak</h3><p>Rakip taşın üstünden atlayıp arkasındaki boş kareye geçerek alırsın. <b>Almak zorunludur</b> ve birden çok yol varsa <b>en çok taş alan yolu</b> seçmelisin. Arka arkaya alabiliyorsan almaya devam edersin.</p><h3>👑 Dama</h3><p>Son sıraya ulaşan taş dama olur. Dama düz çizgide istediği kadar gider, uzaktaki taşı da atlayıp alabilir; alırken geri dönüş yapamaz.</p><h3>🏆 Kazanan</h3><p>Rakibinin taşı kalmazsa ya da oynayacak hamlesi kalmazsa kazanırsın. 60 hamle boyunca taş alınmazsa berabere biter.</p>',
  render: render,
  init: function(){ window.addEventListener('resize', function(){ G.render(); }); }
});
var $ = G.$, el = G.el, K = G.K;
function vi(i, flip){ return flip ? 63 - i : i; }
function render(st, mi, prev){
  var S = $('stage'), flip = mi === 1;
  var my = G.mine(st), L = my ? E.legal(st, mi) : [], mustCap = L.length && L[0].cap.length;
  if (prev && prev.turn !== st.turn) ui.sel = null;
  var srcs = {}; L.forEach(function(m){ srcs[m.path[0]] = 1; });
  if (ui.sel != null && !srcs[ui.sel]) ui.sel = null;
  var dsts = {}; L.forEach(function(m){ if (m.path[0] === ui.sel) dsts[m.path[m.path.length - 1]] = m; });
  var lastSet = {}; if (st.last) st.last.path.forEach(function(x){ lastSet[x] = 1; });
  var wrap = el('div', { class: 'dwrap' }), bd = el('div', { class: 'dboard' });
  for (var v = 0; v < 64; v++){
    var i = vi(v, flip), r = i >> 3, c = i & 7, p = st.board[i];
    var cell = el('div', { class: 'sq ' + ((r + c) % 2 ? 'dk' : 'lt') + (lastSet[i] ? ' last' : '') + (dsts[i] ? ' dst' : '') + (ui.sel === i ? ' sel' : ''), 'data-i': i });
    if (p){
      var pc = el('div', { class: 'pc ' + (p > 0 ? 'w' : 'b') + (Math.abs(p) === 2 ? ' k' : '') + (srcs[i] ? ' can' : '') + (mustCap && srcs[i] ? ' must' : '') });
      cell.appendChild(pc);
    }
    if (dsts[i]) cell.appendChild(el('i', { class: 'dot' }));
    (function(i){ cell.onclick = function(){ tap(i); }; })(i);
    bd.appendChild(cell);
  }
  var files = el('div', { class: 'lbls' });
  wrap.appendChild(bd); S.innerHTML = ''; S.appendChild(wrap);
  // hamle animasyonu
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t)) animate(st, prev, flip);
  var s = $('status'); s.className = 'st' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🏁 Oyun bitti' : my ? (mustCap ? '⚔️ Almak zorunlu! Parlayan taşı seç.' : ui.sel != null ? 'Gideceği kareye dokun.' : 'Sıra sende: oynayacağın taşa dokun.') : st.players[st.turn].name + ' düşünüyor…';
  $('acts').innerHTML = '';
}
function tap(i){
  var st = K.room.state, mi = K.myIdx(st); if (!G.mine(st)) return;
  var L = E.legal(st, mi);
  if (ui.sel != null){ var m = L.filter(function(x){ return x.path[0] === ui.sel && x.path[x.path.length - 1] === i; })[0]; if (m){ ui.sel = null; K.act({ type: 'move', path: m.path }); return; } }
  ui.sel = L.some(function(x){ return x.path[0] === i; }) ? i : null;
  if (ui.sel != null) G.tick(2400, .02);
  G.render();
}
function cellEl(i){ return $('stage').querySelector('.sq[data-i="' + i + '"]'); }
function animate(st, prev, flip){
  var path = st.last.path, to = path[path.length - 1], tc = cellEl(to), pc = tc && tc.querySelector('.pc'); if (!pc) return;
  var rs = path.map(function(x){ var c = cellEl(x).getBoundingClientRect(); return c; }), end = rs[rs.length - 1];
  // alınan taşlar hayalet olarak kaybolsun
  st.last.cap.forEach(function(x){ var c = cellEl(x), pv = prev.board[x]; if (!c || !pv) return; var g = el('div', { class: 'pc ghost ' + (pv > 0 ? 'w' : 'b') + (Math.abs(pv) === 2 ? ' k' : '') }); c.appendChild(g); setTimeout(function(){ g.remove(); }, 260 * path.length + 400); });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var k = 0, seg = 240;
  pc.style.zIndex = 5;
  function step(){
    if (k >= rs.length - 1){ pc.style.transform = ''; pc.style.transition = ''; G.tick(1300, .05); if (st.last.crowned) G.fx('👑'); return; }
    var a = rs[k], dx = a.left - end.left, dy = a.top - end.top, b = rs[k + 1], dx2 = b.left - end.left, dy2 = b.top - end.top;
    pc.style.transition = 'none'; pc.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    void pc.offsetWidth; pc.style.transition = 'transform ' + seg + 'ms cubic-bezier(.3,.7,.3,1)'; pc.style.transform = 'translate(' + dx2 + 'px,' + dy2 + 'px) scale(1.08)';
    if (k > 0) G.tick(1300, .04);
    k++; setTimeout(step, seg);
  }
  step();
}
})();
