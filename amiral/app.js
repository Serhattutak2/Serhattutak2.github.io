(function(){
'use strict';
var E = window.AmiralEngine, N = E.N, ui = { fleet: null, fleetKey: '' };
var G = AhbapGame({ game: 'amiral', E: E, BOT: window.AmiralBot, title: 'Amiral Battı', share: '⚓ Amiral Battı oynuyoruz, gel!',
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '💣', '🌊'],
  phrases: ['Hadi, ateş et 😴', 'Iska! 🌊', 'Tam isabet 💥', 'Gemim battı 😭', 'Helal olsun 👏', 'Neredesin amiral? 🔭'],
  topText: function(st){ return st.phase === 'place' ? 'Gemileri yerleştir' : st.phase === 'over' ? 'Oyun bitti' : 'Savaş'; },
  timerOn: function(st){ return st.phase === 'play' || st.phase === 'place'; },
  player: function(st, i){ if (!st.sunk) return {}; var left = E.FLEET.length - st.sunk[1 - i].length, hits = (st.shots[i] || []).filter(function(s){ return s.r !== 'miss'; }).length; return { sub: st.phase === 'place' ? (st.ready[i] ? '✅ hazır' : '⏳ yerleştiriyor') : left + ' gemisi yüzüyor · ' + hits + ' isabet', sc: '🚢 ' + left, cur: st.phase === 'play' && st.turn === i }; },
  botWho: function(st){ if (st.phase === 'play') return st.turn; if (st.phase === 'place'){ for (var i = 0; i < st.players.length; i++) if (st.players[i].bot && !st.ready[i]) return i; } return -1; },
  botWait: 1100,
  guide: '<p>İki amiral, iki gizli filo. Rakibin gemilerini senden önce batır!</p><h3>🚢 Filon</h3><p>Amiral Gemisi (5), Kruvazör (4), Muhrip (3), Denizaltı (3), Hücumbot (2). Gemiler birbirine değemez. <b>Karıştır</b> ile yeni dizilim seç, beğenince <b>Hazırım</b> de.</p><h3>💣 Ateş</h3><p>Rakip denizinde bir kareye dokunarak ateş et. 💦 ıska olursa sıra rakibe geçer, 💥 isabet edersen <b>bir daha atarsın</b>. Bir geminin bütün kareleri vurulunca 🔥 batar ve yeri görünür.</p><h3>🏆 Kazanan</h3><p>Rakibin bütün gemilerini ilk batıran kazanır.</p>',
  render: render
});
var $ = G.$, el = G.el, K = G.K;
function grid(cls, label){ var g = el('div', { class: 'sea ' + cls }, [ el('div', { class: 'cap', text: label }) ]); var gi = el('div', { class: 'grid' }); g.appendChild(gi); return { box: g, grid: gi }; }
function shipEl(s, cls){ var w = s.d ? 1 : s.l, h = s.d ? s.l : 1; return el('div', { class: 'ship ' + (s.d ? 'v ' : 'h ') + (cls || ''), style: 'left:' + (s.c * 10) + '%;top:' + (s.r * 10) + '%;width:' + (w * 10) + '%;height:' + (h * 10) + '%' }, [ el('i', { class: 'deck' }) ]); }
function mark(x, r, fresh){ return el('div', { class: 'mk ' + r + (fresh ? ' fresh' : ''), style: 'left:' + ((x % N) * 10) + '%;top:' + (Math.floor(x / N) * 10) + '%' }); }
function render(st, mi, prev){
  var S = $('stage'); S.innerHTML = '';
  var me = mi < 0 ? 0 : mi, o = 1 - me, A = $('acts'); A.innerHTML = '';
  var fresh = prev && st.last && (!prev.last || prev.last.t !== st.last.t) ? st.last : null;
  var wrap = el('div', { class: 'seas' + (st.phase === 'place' ? ' placing' : '') });
  if (st.phase === 'place' && mi >= 0){
    var key = st.hk + ':' + mi; if (ui.fleetKey !== key){ ui.fleetKey = key; ui.fleet = E.getHid(st, mi); }
    var M = grid('mine big', '⚓ Filon'); cells(M.grid);
    (ui.fleet || []).forEach(function(s){ M.grid.appendChild(shipEl(s)); });
    wrap.appendChild(M.box);
    if (!st.ready[mi]){
      A.appendChild(el('button', { text: '🔀 Karıştır', onclick: function(){ ui.fleet = E.randomFleet(); G.tick(900, .08); G.render(); } }));
      A.appendChild(el('button', { class: 'primary', text: '✅ Hazırım', onclick: function(){ K.act({ type: 'place', fleet: ui.fleet }); } }));
    }
  } else {
    var T = grid('target', '🎯 ' + st.players[o].name + ' denizi'), M2 = grid('mine', '⚓ Senin filon');
    var my = G.mine(st), shot = {};
    st.shots[me].forEach(function(s){ shot[s.x] = 1; });
    for (var x = 0; x < N * N; x++){ var c = el('div', { class: 'c' + (my && !shot[x] ? ' can' : ''), 'data-x': x }); (function(x){ c.onclick = function(){ if (G.mine(K.room.state) && !shot[x]){ G.tick(500, .12); K.act({ type: 'shoot', x: x }); } }; })(x); T.grid.appendChild(c); }
    st.sunk[me].forEach(function(k){ T.grid.appendChild(shipEl(k.s, 'sunk')); });
    st.shots[me].forEach(function(s){ T.grid.appendChild(mark(s.x, s.r, fresh && fresh.p === me && fresh.x === s.x)); });
    cells(M2.grid);
    (mi >= 0 ? E.getHid(st, mi) || [] : []).forEach(function(s, i){ var sunk = st.sunk[o].some(function(k){ return k.i === i; }); M2.grid.appendChild(shipEl(s, sunk ? 'sunk' : '')); });
    st.shots[o].forEach(function(s){ M2.grid.appendChild(mark(s.x, s.r, fresh && fresh.p === o && fresh.x === s.x)); });
    wrap.appendChild(T.box); wrap.appendChild(M2.box);
  }
  S.appendChild(wrap);
  if (fresh){ if (fresh.r === 'miss') G.tick(400, .25); else { G.tick(160, .35); if (fresh.r === 'sunk') G.fx('🔥 ' + fresh.ship + ' battı!', 1500); } }
  var s = $('status'), my2 = G.mine(st); s.className = 'st' + (my2 || (st.phase === 'place' && mi >= 0 && !st.ready[mi]) ? ' mine' : '');
  s.textContent = st.phase === 'place' ? (mi >= 0 && !st.ready[mi] ? 'Filonu dizdin mi? Karıştır ya da Hazırım de.' : 'Rakibin hazırlanıyor…') : st.phase !== 'play' ? '🏁 Oyun bitti' : my2 ? (st.last && st.last.p === mi && st.last.r !== 'miss' ? '💥 İsabet! Bir daha ateş et.' : '🎯 Sıra sende: rakip denizinde bir kareye ateş et.') : st.players[st.turn].name + ' nişan alıyor…';
}
function cells(g){ for (var x = 0; x < N * N; x++) g.appendChild(el('div', { class: 'c' })); }
})();
