(function(){
'use strict';
var E = window.PokerEngine, ui = { raise: false, amt: 0 };
AhbapCards.backTheme = 'blue';
var G = AhbapGame({ game: 'poker', E: E, BOT: window.PokerBot, title: 'Texas Poker', share: '🃏 Poker masası kurduk (sadece fiş, para yok), gel!',
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '😎', '💰'],
  phrases: ['Hadi, sıra sende 😴', 'Blöf yapıyorsun 😏', 'All-in geliyor 💥', 'Elim çok iyi 😎', 'Vay be! 😱', 'Helal olsun 👏'],
  settings: [{ key: 'chips', label: 'Başlangıç fişi', opts: [[500, '500'], [1000, '1.000'], [2000, '2.000']] }],
  topText: function(st){ return st.phase === 'over' ? 'Oyun bitti' : (st.hand || 0) + '. el · körler ' + (st.blind / 2) + '/' + st.blind; },
  player: function(st, i){ var p = st.players[i]; return { sub: p.out ? '☠️ elendi' : st.fold && st.fold[i] ? 'çekildi' : st.allin && st.allin[i] ? 'ALL-IN' : (st.bet && st.bet[i] ? 'bahis ' + st.bet[i] : ''), sc: p.out ? '' : '🪙 ' + p.chips, out: p.out || (st.fold && st.fold[i]) }; },
  botWait: 1000, botGap: 400,
  timerOn: function(st){ return st.phase === 'play'; },
  guide: '<p>Klasik Texas Hold\'em. <b>Sadece oyun fişiyle oynanır, gerçek para yoktur.</b></p><h3>🂠 El</h3><p>Herkese 2 kapalı kart gelir. Ortaya sırayla 3 (flop), 1 (turn) ve 1 (river) açık kart açılır. Kendi 2 kartın ve ortadaki 5 karttan en iyi 5\'li eli yapan kazanır.</p><h3>💬 Hamleler</h3><p><b>Çekil</b>: eli bırakırsın. <b>Bekle</b>: bahis yoksa sırayı geçersin. <b>Gör</b>: bahsi karşılarsın. <b>Yükselt</b>: bahsi artırırsın. <b>All-in</b>: bütün fişlerini sürersin.</p><h3>🏆 Eller (güçlüden zayıfa)</h3><p>Floş royal, sıralı renk, kare, full, renk, kent, üçlü, iki çift, bir çift, yüksek kart.</p><h3>📈 Körler</h3><p>Her 6 elde bir körler ikiye katlanır. Fişi biten masadan kalkar; bütün fişleri toplayan kazanır.</p>',
  render: render
});
var $ = G.$, el = G.el, K = G.K;
function chipStack(n){ var s = el('div', { class: 'chips' }); var k = Math.min(6, Math.max(1, Math.ceil(Math.log2(n / 10 + 1)))); for (var i = 0; i < k; i++) s.appendChild(el('i', { style: 'bottom:' + (i * 3) + 'px;--h:' + ((n * 7 + i * 53) % 360) })); s.appendChild(el('b', { text: n })); return s; }
function pot(st){ var p = 0; st.players.forEach(function(q, i){ p += st.tot[i] || 0; }); return p; }
function render(st, mi, prev){
  var S = $('stage'); S.innerHTML = '';
  var n = st.players.length, me = mi >= 0 ? mi : 0, land = innerWidth > innerHeight;
  var tb = el('div', { class: 'ptable' }), felt = el('div', { class: 'felt' }, [ el('div', { class: 'brand', text: 'AHBAP POKER' }) ]);
  tb.appendChild(felt);
  // ortadaki kartlar ve pot
  var mid = el('div', { class: 'pmid' }), row = el('div', { class: 'board' });
  for (var b = 0; b < 5; b++){ var c = st.board[b]; row.appendChild(c ? AhbapCards.card(c, prev && prev.board && !prev.board[b] ? 'flip' : '') : el('div', { class: 'slot' })); }
  mid.appendChild(row); mid.appendChild(el('div', { class: 'pot' }, [ '💰 Pot ', el('b', { text: pot(st) }) ]));
  tb.appendChild(mid);
  // koltuklar
  var winSet = {}; (st.win || []).forEach(function(w){ winSet[w.i] = w; });
  for (var k = 0; k < n; k++){
    var i = (me + k) % n, p = st.players[i];
    var t = k / n, th = Math.PI / 2 + Math.PI * 2 * t, x = 50 + (land ? 44 : 40) * Math.cos(th), y = 50 + (land ? 40 : 43) * Math.sin(th);
    var cur = st.phase === 'play' && st.turn === i;
    var seat = el('div', { class: 'pseat' + (cur ? ' cur' : '') + (p.out ? ' out' : '') + (st.fold[i] ? ' fold' : '') + (winSet[i] ? ' win' : '') + (i === mi ? ' me' : ''), style: 'left:' + x + '%;top:' + y + '%', 'data-i': i });
    var cards = el('div', { class: 'hole' });
    if (!p.out && !st.fold[i] && i !== mi){ var sh = st.show && st.show.hands[i]; [0, 1].forEach(function(q){ cards.appendChild(AhbapCards.card(sh ? sh[q] : null, sh ? 'flip' : '')); }); }
    seat.appendChild(cards);
    seat.appendChild(el('div', { class: 'pav', text: p.av }, i === st.dealer ? [ el('span', { class: 'dbtn', text: 'D' }) ] : null));
    var pn = el('div', { class: 'pname' }, [ el('b', { text: p.name.replace(/^Bot /, '') + (p.bot ? ' 🤖' : '') }), el('small', { text: p.out ? '☠️ elendi' : '🪙 ' + p.chips }) ]);
    seat.appendChild(pn);
    var tag = st.allin[i] && !st.fold[i] ? 'ALL-IN' : st.fold[i] && !p.out ? 'Çekildi' : winSet[i] ? '+' + winSet[i].n : (st.lastAct && st.lastAct.i === i && Date.now() - st.lastAct.t < 4000 ? { check: 'Bekle', call: 'Gör', raise: 'Yükselt', fold: 'Çekil', auto: '⏱' }[st.lastAct.type] : '');
    if (tag) pn.appendChild(el('span', { class: 'ptag' + (winSet[i] ? ' w' : ''), text: tag }));
    if (st.show && st.show.names[i]) seat.appendChild(el('span', { class: 'hn', text: st.show.names[i] }));
    // bahis fişi masaya doğru
    if (st.bet[i] > 0){ var bx = 50 + (x - 50) * .58, by = 50 + (y - 50) * .55; tb.appendChild(el('div', { class: 'bet', style: 'left:' + bx + '%;top:' + by + '%' }, [ chipStack(st.bet[i]) ])); }
    tb.appendChild(seat);
  }
  // benim kartlarım
  if (mi >= 0 && !st.players[mi].out){
    var mine = E.getHid(st, mi) || [], mh = el('div', { class: 'myhole' + (st.fold[mi] ? ' fold' : '') });
    mine.forEach(function(c){ mh.appendChild(AhbapCards.card(c, prev && prev.hand !== st.hand ? 'deal' : '')); });
    if (mine.length === 2){ var bs = E.best(mine.concat(st.board)); mh.appendChild(el('span', { class: 'myhn', text: st.board.length ? E.hname(bs) : (E.cmp([1], [0]) && mine[0].slice(0, -1) === mine[1].slice(0, -1) ? 'Cep çifti!' : '') })); }
    tb.appendChild(mh);
  }
  S.appendChild(tb);
  if (prev && prev.hand !== st.hand){ AhbapCards.shuffle(); }
  if (prev && st.board.length > (prev.board || []).length) AhbapCards.sound('deal');
  if (prev && st.lastAct && (!prev.lastAct || prev.lastAct.t !== st.lastAct.t) && (st.lastAct.type === 'call' || st.lastAct.type === 'raise')) chipSound();
  if (prev && prev.phase === 'play' && st.phase !== 'play' && st.win && st.win.some(function(w){ return w.i === mi; })) G.fx('💰 +' + st.win.filter(function(w){ return w.i === mi; })[0].n, 1400);
  renderActs(st, mi);
}
function chipSound(){ for (var i = 0; i < 4; i++) setTimeout(function(){ G.tick(3200 + Math.random() * 800, .03); }, i * 45); }
function renderActs(st, mi){
  var A = $('acts'), s = $('status'), my = G.mine(st); A.innerHTML = '';
  s.className = 'st' + (my ? ' mine' : '');
  if (st.phase === 'show'){ s.textContent = '🏆 ' + (st.win || []).map(function(w){ return st.players[w.i].name + ' +' + w.n + ' (' + w.why + ')'; }).join(', '); ui.raise = false; return; }
  if (st.phase !== 'play'){ s.textContent = '🏁 Oyun bitti'; return; }
  if (!my){ ui.raise = false; s.textContent = st.players[st.turn].name + ' düşünüyor…'; return; }
  var p = st.players[mi], toCall = Math.max(0, st.cur - st.bet[mi]), maxTo = st.bet[mi] + p.chips, minTo = Math.min(maxTo, st.cur + Math.max(st.minRaise, st.blind));
  s.textContent = toCall ? 'Sıra sende: ' + toCall + ' görmen lazım.' : 'Sıra sende.';
  if (ui.raise){
    if (ui.amt < minTo || ui.amt > maxTo) ui.amt = minTo;
    var rng = el('input', { type: 'range', min: minTo, max: maxTo, step: Math.max(1, st.blind / 2), value: ui.amt, class: 'rng' });
    var lbl = el('b', { class: 'amt', text: ui.amt });
    rng.oninput = function(){ ui.amt = +rng.value; lbl.textContent = ui.amt === maxTo ? 'ALL-IN ' + ui.amt : ui.amt; };
    var pt = pot(st);
    A.appendChild(el('button', { class: 'small', text: '½ Pot', onclick: function(){ ui.amt = Math.max(minTo, Math.min(maxTo, st.cur + Math.round(pt / 2))); renderActs(K.room.state, mi); } }));
    A.appendChild(el('button', { class: 'small', text: 'Pot', onclick: function(){ ui.amt = Math.max(minTo, Math.min(maxTo, st.cur + pt)); renderActs(K.room.state, mi); } }));
    A.appendChild(rng); A.appendChild(lbl);
    A.appendChild(el('button', { class: 'primary', text: '✔', onclick: function(){ ui.raise = false; K.act({ type: 'raise', to: ui.amt }); } }));
    A.appendChild(el('button', { class: 'small ghost', text: '✕', onclick: function(){ ui.raise = false; renderActs(K.room.state, mi); } }));
    return;
  }
  A.appendChild(el('button', { class: 'danger', text: 'Çekil', onclick: function(){ K.act({ type: 'fold' }); } }));
  if (toCall) A.appendChild(el('button', { text: toCall >= p.chips ? 'Gör (all-in)' : 'Gör ' + toCall, onclick: function(){ K.act({ type: 'call' }); } }));
  else A.appendChild(el('button', { text: 'Bekle', onclick: function(){ K.act({ type: 'check' }); } }));
  if (maxTo > st.cur) A.appendChild(el('button', { class: 'primary', text: maxTo <= minTo ? 'All-in ' + maxTo : 'Yükselt', onclick: function(){ if (maxTo <= minTo) K.act({ type: 'raise', to: maxTo }); else { ui.raise = true; ui.amt = minTo; renderActs(K.room.state, mi); } } }));
}
})();
