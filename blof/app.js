(function(){
'use strict';
var E = window.BlofEngine, ui = { sel: [] };
AhbapCards.backTheme = 'wine';
function C(c, cls){ return AhbapCards.card(c ? c.split('#')[0] : null, cls); }
var G = AhbapGame({ game: 'blof', E: E, BOT: window.BlofBot, title: 'Blöf', share: '🃏 Blöf oynuyoruz, yalancıyı yakala!',
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤥', '🕵️', '👑'],
  phrases: ['Hadi, sıra sende 😴', 'Kesin yalan 🤥', 'Ben hep dürüstüm 😇', 'Yakalarım seni 🕵️', 'Vay be! 😱', 'Helal olsun 👏'],
  topText: function(st){ return st.phase === 'over' ? 'Oyun bitti' : 'Sıradaki kart: ' + E.rname(st.rank); },
  player: function(st, i){ return { sub: (st.n ? st.n[i] : 0) + ' kart' + (st.pendWin === i ? ' · son kartlar!' : ''), sc: '🂠 ' + (st.n ? st.n[i] : 0) }; },
  botWait: 1500, botGap: 500,
  guide: '<p>3 ila 8 kişi. Bütün kartlar dağıtılır; elini ilk bitiren kazanır.</p><h3>🂠 Kart atmak</h3><p>Sırası gelen, <b>sıradaki kart</b> (As, 2, 3 … Papaz, sonra yine As) hangisiyse o kartlardan 1-4 tane attığını söyleyerek kartlarını <b>kapalı</b> atar. İstersen yalan söyleyip başka kart atabilirsin!</p><h3>🫵 Yalan!</h3><p>Sıradaki oyuncu kart atmadan önce <b>YALAN!</b> diyebilir. Atılan kartlar açılır: yalan çıktıysa yalancı, doğruysa "yalan" diyen ortadaki bütün kartları alır.</p><h3>🏆 Kazanan</h3><p>Son kartlarını atan oyuncuya kimse yalan demezse ya da dürüst çıkarsa oyunu kazanır.</p>',
  render: render
});
var $ = G.$, el = G.el, K = G.K;
function render(st, mi, prev){
  var S = $('stage'); S.innerHTML = '';
  var n = st.players.length, me = mi >= 0 ? mi : 0, land = innerWidth > innerHeight;
  var tb = el('div', { class: 'btable' }, [ el('div', { class: 'bfelt' }) ]);
  // rakipler
  for (var k = 1; k < n; k++){
    var i = (me + k) % n, p = st.players[i], t = k / n, th = Math.PI / 2 + Math.PI * 2 * t;
    var x = 50 + (land ? 44 : 41) * Math.cos(th), y = 46 + (land ? 40 : 38) * Math.sin(th);
    var fan = el('div', { class: 'bfan' }), cn = Math.min(st.n[i], 9), sp = Math.min(60, cn * 7);
    for (var q = 0; q < cn; q++){ var b = C(null); b.style.transform = 'translateX(-50%) rotate(' + (cn > 1 ? -sp / 2 + sp * q / (cn - 1) : 0) + 'deg)'; fan.appendChild(b); }
    var seat = el('div', { class: 'bseat' + (st.turn === i && st.phase === 'play' ? ' cur' : '') + (st.pendWin === i ? ' last' : ''), style: 'left:' + x + '%;top:' + y + '%', 'data-i': i }, [ fan, el('div', { class: 'bav', text: p.av }, [ el('span', { class: 'bcnt', text: st.n[i] }) ]), el('div', { class: 'bname', text: p.name.replace(/^Bot /, '') + (p.bot ? ' 🤖' : '') }) ]);
    tb.appendChild(seat);
  }
  // orta: deste, sıradaki kart, son söz
  var mid = el('div', { class: 'bmid' });
  var pile = el('div', { class: 'bpile' }); var pn = Math.min(st.pileN, 14);
  for (var z = 0; z < pn; z++){ var bc = C(null); bc.style.transform = 'translate(-50%,-50%) rotate(' + ((z * 47) % 40 - 20) + 'deg) translate(' + ((z * 13) % 9 - 4) + 'px,' + ((z * 7) % 7 - 3) + 'px)'; pile.appendChild(bc); }
  pile.appendChild(el('span', { class: 'pcnt', text: st.pileN ? st.pileN + ' kart' : 'Masa boş' }));
  mid.appendChild(pile);
  mid.appendChild(el('div', { class: 'need' }, [ el('small', { text: 'Sıradaki' }), el('b', { text: E.rname(st.rank) }) ]));
  if (st.claim) mid.appendChild(el('div', { class: 'claim' }, [ st.players[st.claim.i].av + ' ' + st.players[st.claim.i].name.replace(/^Bot /, '') + ': ', el('b', { text: st.claim.n + ' tane ' + E.rname(st.claim.r) }) ]));
  tb.appendChild(mid);
  // açılan kartlar
  var rv = st.reveal;
  if (rv && Date.now() - rv.t < 4200){
    var R = el('div', { class: 'reveal ' + (rv.honest ? 'ok' : 'lie') });
    var rr = el('div', { class: 'rcards' }); rv.cards.forEach(function(c, j){ var e = C(c, E.rk(c) === rv.r ? 'good' : 'bad'); e.style.animationDelay = (j * 120) + 'ms'; rr.appendChild(e); });
    R.appendChild(rr); R.appendChild(el('div', { class: 'stamp', text: rv.honest ? 'DOĞRU!' : 'YALAN!' }));
    R.appendChild(el('div', { class: 'rtxt', text: st.players[rv.taker].name + ' ' + rv.n + ' kartı aldı' }));
    tb.appendChild(R);
    clearTimeout(ui.rvT); ui.rvT = setTimeout(function(){ G.render(); }, 4300 - (Date.now() - rv.t));
  }
  // elim
  if (mi >= 0){
    var h = E.getHid(st, mi) || [], my = G.mine(st);
    ui.sel = ui.sel.filter(function(c){ return h.indexOf(c) !== -1; }); if (!my) ui.sel = [];
    var SW = S.clientWidth || innerWidth, SH = S.clientHeight || innerHeight, hand = el('div', { class: 'bhand' }), w = Math.min(SW - 20, 900), cw = Math.min(70, SH * .2, Math.max(36, w / 7)), step = h.length > 1 ? Math.min(cw * .7, (w - cw) / (h.length - 1)) : 0;
    hand.style.width = (cw + step * (h.length - 1)) + 'px'; hand.style.setProperty('--cw', cw + 'px');
    h.forEach(function(c, j){
      var on = ui.sel.indexOf(c) !== -1, match = E.rk(c) === st.rank;
      var e = C(c, (on ? 'on ' : '') + (my && match ? 'match' : ''));
      e.style.left = (j * step) + 'px'; e.style.zIndex = j + 1;
      e.onclick = function(){ if (!G.mine(K.room.state)) return; var ix = ui.sel.indexOf(c); if (ix !== -1) ui.sel.splice(ix, 1); else if (ui.sel.length < 4) ui.sel.push(c); else G.toast('En fazla 4 kart', true); G.tick(2600, .02); G.render(); };
      hand.appendChild(e);
    });
    tb.appendChild(hand);
  }
  S.appendChild(tb);
  if (prev && st.reveal && (!prev.reveal || prev.reveal.t !== st.reveal.t)){ G.fx(st.reveal.honest ? '😇' : '🤥', 1200); K.sfx(st.reveal.honest ? 'good' : 'bad'); }
  if (prev && st.claim && (!prev.claim || prev.claim.t !== st.claim.t)) AhbapCards.sound('deal');
  var A = $('acts'), s = $('status'), my2 = G.mine(st); A.innerHTML = '';
  s.className = 'st' + (my2 ? ' mine' : '');
  if (st.phase !== 'play'){ s.textContent = '🏁 Oyun bitti'; return; }
  if (!my2){ s.textContent = st.players[st.turn].name + ' düşünüyor…'; return; }
  s.textContent = ui.sel.length ? ui.sel.length + ' kart seçtin. "' + ui.sel.length + ' tane ' + E.rname(st.rank) + '" diyeceksin.' : 'Sıra sende: 1-4 kart seç (' + E.rname(st.rank) + ' olmalı… ya da blöf yap!)';
  if (st.claim && st.claim.i !== mi) A.appendChild(el('button', { class: 'danger', text: '🫵 YALAN!', onclick: function(){ K.act({ type: 'call' }); } }));
  A.appendChild(el('button', { class: 'primary', disabled: ui.sel.length ? null : 'disabled', text: '🂠 ' + (ui.sel.length || '') + ' ' + E.rname(st.rank) + ' at', onclick: function(){ var c = ui.sel.slice(); ui.sel = []; K.act({ type: 'play', cards: c }); } }));
}
})();
