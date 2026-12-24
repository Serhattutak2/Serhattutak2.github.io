(function(){
'use strict';
var E = window.KizmaEngine, ui = {};
var TRACK = [[0,4],[1,4],[2,4],[3,4],[4,4],[4,3],[4,2],[4,1],[4,0],[5,0],[6,0],[6,1],[6,2],[6,3],[6,4],[7,4],[8,4],[9,4],[10,4],[10,5],[10,6],[9,6],[8,6],[7,6],[6,6],[6,7],[6,8],[6,9],[6,10],[5,10],[4,10],[4,9],[4,8],[4,7],[4,6],[3,6],[2,6],[1,6],[0,6],[0,5]];
var GOAL = [[[1,5],[2,5],[3,5],[4,5]], [[5,1],[5,2],[5,3],[5,4]], [[9,5],[8,5],[7,5],[6,5]], [[5,9],[5,8],[5,7],[5,6]]];
var YARD = [[[0,0],[1,0],[0,1],[1,1]], [[9,0],[10,0],[9,1],[10,1]], [[9,9],[10,9],[9,10],[10,10]], [[0,9],[1,9],[0,10],[1,10]]];
var ROT = [-90, 180, 90, 0];
var G = AhbapGame({ game: 'kizma', E: E, BOT: window.KizmaBot, title: 'Kızma Birader', share: '🎲 Kızma Birader oynuyoruz, gel!',
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😤', '🎲'],
  phrases: ['Hadi, zar at 😴', 'Kızma birader! 😏', 'Bir 6 ver Allahım 🙏', 'Eve dön! 🏠', 'Vay be! 😱', 'İntikam alacağım 😤'],
  topText: function(st){ return st.phase === 'over' ? 'Oyun bitti' : (st.dice ? 'Zar: ' + st.dice : 'Zar bekleniyor'); },
  player: function(st, i){ if (!st.pos) return {}; var P = st.pos[i], home = P.filter(function(r){ return r >= 40; }).length, out = P.filter(function(r){ return r >= 0 && r < 40; }).length; return { sub: out + ' yolda · ' + home + ' evde', sc: '🏠 ' + home }; },
  botWait: 800, botGap: 650,
  guide: '<p>2 ila 4 kişi. Herkesin 4 piyonu var; hepsini ilk eve sokan kazanır.</p><h3>🎲 Zar</h3><p>Sırası gelen zar atar. Bahçedeki piyonu çıkarmak için <b>6</b> gerekir. 6 atınca bir daha atarsın. Hiç piyonun yolda değilse 6 için 3 hakkın var.</p><h3>♟ Hareket</h3><p>Zar sayısı kadar saat yönünde ilerle. Kendi piyonunun üstüne konamazsın. Ev kapısına gelince tam sayıyla eve girersin.</p><h3>💢 Kızma!</h3><p>Rakip piyonun durduğu kareye gelirsen onu bahçesine geri yollarsın.</p>',
  render: render
});
var $ = G.$, el = G.el, K = G.K;
function cellPct(xy){ return { l: (xy[0] + .5) / 11 * 100, t: (xy[1] + .5) / 11 * 100 }; }
function posXY(st, p, k, rel){ var s = st.seat[p]; if (rel === -1) return YARD[s][k]; if (rel >= 40) return GOAL[s][rel - 40]; return TRACK[(rel + s * 10) % 40]; }
function render(st, mi, prev){
  var S = $('stage'); S.innerHTML = '';
  var mySeat = mi >= 0 ? st.seat[mi] : 0, rot = ROT[mySeat];
  var wrap = el('div', { class: 'kwrap' }), bd = el('div', { class: 'kboard', style: 'transform:rotate(' + rot + 'deg)' });
  var seatOwner = {}; st.seat.forEach(function(s, p){ seatOwner[s] = p; });
  var COLS = ['#e8443a', '#2f7fe0', '#2fb15b', '#f2c21b'];
  function sq(xy, cls, col){ var c = cellPct(xy); return el('div', { class: 'kc ' + (cls || ''), style: 'left:' + c.l + '%;top:' + c.t + '%' + (col ? ';--c:' + col : '') }); }
  TRACK.forEach(function(xy, i){ var st0 = i % 10 === 0 ? COLS[i / 10] : null; bd.appendChild(sq(xy, st0 ? 'start' : '', st0)); });
  [0, 1, 2, 3].forEach(function(s){ GOAL[s].forEach(function(xy){ bd.appendChild(sq(xy, 'goal', COLS[s])); }); YARD[s].forEach(function(xy){ bd.appendChild(sq(xy, 'yard', COLS[s])); }); });
  // ok işaretleri
  bd.appendChild(el('div', { class: 'kcenter' }));
  var my = G.mine(st), M = my && st.stage === 'move' ? E.moves(st, mi, st.dice) : [], canK = {}; M.forEach(function(m){ canK[m.k] = m; });
  st.pos.forEach(function(P, p){
    var col = COLS[st.seat[p]];
    P.forEach(function(rel, k){
      var c = cellPct(posXY(st, p, k, rel)), can = p === mi && canK[k];
      var pw = el('div', { class: 'pawn' + (can ? ' can' : '') + (st.turn === p && st.phase === 'play' ? ' turn' : ''), style: 'left:' + c.l + '%;top:' + c.t + '%;--c:' + col + ';transform:translate(-50%,-62%) rotate(' + (-rot) + 'deg)', 'data-p': p, 'data-k': k });
      if (can) (function(k){ pw.onclick = function(){ K.act({ type: 'move', k: k }); }; })(k);
      bd.appendChild(pw);
    });
  });
  // hedef gölgesi
  M.forEach(function(m){ var c = cellPct(posXY(st, mi, m.k, m.to)); bd.appendChild(el('div', { class: 'ghostdot', style: 'left:' + c.l + '%;top:' + c.t + '%' })); });
  wrap.appendChild(bd);
  // zar
  var die = el('div', { class: 'kdie' + (my && st.stage === 'roll' ? ' can' : '') + (prev && st.rollId !== prev.rollId ? ' rolling' : ''), title: 'Zar at' });
  var face = st.dice || 0, P6 = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[face] || [];
  for (var q = 0; q < 9; q++) die.appendChild(el('i', { class: P6.indexOf(q) !== -1 ? 'on' : '' }));
  if (!face) die.appendChild(el('b', { text: '🎲' }));
  die.onclick = function(){ var s2 = K.room.state; if (G.mine(s2) && s2.stage === 'roll'){ K.act({ type: 'roll' }); } };
  wrap.appendChild(die);
  S.appendChild(wrap);
  if (prev && st.rollId !== prev.rollId) rollSound();
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t)) hop(st, prev);
  var A = $('acts'); A.innerHTML = '';
  if (my && st.stage === 'roll') A.appendChild(el('button', { class: 'primary', text: '🎲 Zar at', onclick: function(){ K.act({ type: 'roll' }); } }));
  var s = $('status'); s.className = 'st' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🏁 Oyun bitti' : my ? (st.stage === 'roll' ? (st.tries ? '6 lazım! ' + (3 - st.tries) + ' hakkın kaldı.' : 'Sıra sende: zar at!') : st.dice + ' geldi: parlayan piyonuna dokun.') : st.players[st.turn].name + (st.stage === 'roll' ? ' zar atıyor…' : ' ' + st.dice + ' attı, düşünüyor…');
}
function rollSound(){ for (var i = 0; i < 6; i++) setTimeout(function(){ G.tick(2200 + Math.random() * 1200, .03); }, i * 70); }
function hop(st, prev){
  var L = st.last, pw = $('stage').querySelector('.pawn[data-p="' + L.p + '"][data-k="' + L.k + '"]'); if (!pw) return;
  var path = [];
  if (L.from === -1) path = [posXY(st, L.p, L.k, -1), posXY(st, L.p, L.k, 0)];
  else for (var r = L.from; r <= L.to; r++) path.push(posXY(st, L.p, L.k, r));
  var base = pw.style.transform, i = 0;
  if (L.cap){ var cp = $('stage').querySelector('.pawn[data-p="' + L.cap.p + '"][data-k="' + L.cap.k + '"]'); if (cp){ var dest = cp.style.left + '|' + cp.style.top, c0 = cellPct(posXY(st, L.cap.p, L.cap.k, prev.pos[L.cap.p][L.cap.k])); cp.style.transition = 'none'; cp.style.left = c0.l + '%'; cp.style.top = c0.t + '%'; setTimeout(function(){ cp.style.transition = 'left .5s, top .5s'; cp.style.left = dest.split('|')[0]; cp.style.top = dest.split('|')[1]; G.fx('💢 Kızma!', 1100); K.sfx('bad'); }, path.length * 130 + 80); } }
  pw.style.transition = 'none';
  (function step(){
    if (i >= path.length){ pw.style.transition = ''; G.tick(900, .05); return; }
    var c = cellPct(path[i++]); pw.style.left = c.l + '%'; pw.style.top = c.t + '%';
    pw.style.transition = 'left .12s ease-out, top .12s ease-out'; G.tick(1500, .025);
    setTimeout(step, 130);
  })();
}
})();
