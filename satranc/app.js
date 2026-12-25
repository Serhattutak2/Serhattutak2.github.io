(function(){
'use strict';
var E = window.SatrancEngine, ui = { sel: null, promo: null };
var worker = null, wid = 0, wcb = {};
try { worker = new Worker('worker.js?v=3'); worker.onmessage = function(e){ var cb = wcb[e.data.id]; delete wcb[e.data.id]; if (cb) cb(e.data.a); }; worker.onerror = function(){ worker = null; }; } catch(e){ worker = null; }
function think(st, i){
  return new Promise(function(res){
    if (worker){ var id = ++wid, done = false; wcb[id] = function(a){ done = true; res(a); };
      setTimeout(function(){ if (!done){ delete wcb[id]; res(window.SatrancBot.decide(st, i)); } }, 6000); worker.postMessage({ id: id, st: st, i: i }); }
    else setTimeout(function(){ res(window.SatrancBot.decide(st, i)); }, 30);
  });
}
var VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 };
var G = AhbapGame({ game: 'satranc', E: E, BOT: window.SatrancBot, title: 'Satranç', share: '♟ Satranç oynuyoruz, gel!',
  emojis: ['👍', '😂', '😡', '😱', '🔥', '🤝', '🤔', '👑'],
  phrases: ['Hadi, sıra sende 😴', 'Şah! ♔', 'Güzel hamle 👏', 'Eyvah vezir gitti 😱', 'Berabere mi? 🤝', 'Çay söyleyin ☕'],
  settings: [{ key: 'level', label: 'Bot seviyesi', opts: [['kolay', 'Kolay'], ['orta', 'Orta'], ['zor', 'Zor']] }, { key: 'sure', label: 'Hamle süresi', opts: [[30, '30 sn'], [60, '1 dk'], [120, '2 dk']] }],
  topText: function(st){ return st.phase === 'over' ? 'Oyun bitti' : Math.ceil(((st.moves || []).length + 1) / 2) + '. hamle'; },
  player: function(st, i){ if (!st.capt) return { sub: i ? 'Siyah' : 'Beyaz' }; var mine = st.capt[i ? 'b' : 'w'], v = 0; mine.split('').forEach(function(c){ v += VAL[c.toLowerCase()] || 0; }); var ov = 0; st.capt[i ? 'w' : 'b'].split('').forEach(function(c){ ov += VAL[c.toLowerCase()] || 0; }); return { sub: (i ? 'Siyah' : 'Beyaz') + (mine ? ' · aldı: ' + mine.length : ''), sc: v > ov ? '+' + (v - ov) : '' }; },
  winnerText: function(st){ return st.winner === -1 ? '🤝 Berabere (' + ({ pat: 'pat', 'taş': 'yetersiz taş', '50': '50 hamle', tekrar: 'üç tekrar' }[st.why] || '') + ')' : '🏆 ' + st.players[st.winner].name + ' kazandı!' + (st.why === 'mat' ? ' Şah mat!' : st.why === 'terk' ? ' (terk)' : ''); },
  botAsync: think, botWait: 600,
  guide: '<p>Klasik satranç. Beyaz başlar; amaç rakibin şahını mat etmek.</p><h3>♟ Oynamak</h3><p>Taşına dokun, gidebileceği kareler noktayla gösterilir. Hedefe dokun. Piyon son sıraya ulaşınca hangi taşa dönüşeceğini seçersin.</p><h3>📜 Kurallar</h3><p>Rok, geçerken alma ve terfi geçerlidir. Şah tehdit altındayken kurtaran hamle yapmalısın. Hamlesi kalmayan ama şahı tehditte olmayan oyuncu <b>pat</b> olur: berabere. 50 hamle kuralı, üç kez tekrar ve yetersiz taş da beraberliktir.</p><h3>⏱ Süre</h3><p>Her hamle için süre vardır; dolarsa yerine rastgele bir hamle oynanır. Kaybedeceğini düşünürsen 🏳 ile terk edebilirsin.</p>',
  timerOn: function(st){ return st.phase === 'play'; },
  render: render
});
var $ = G.$, el = G.el, K = G.K;
// süre ayarı motorda turnMs ile; ortak arayüz TURN_MS kullanıyor, oyuna göre güncelle
var baseTM = E.TURN_MS;
function cellEl(i){ return $('stage').querySelector('.cq[data-i="' + i + '"]'); }
function render(st, mi, prev){
  E.TURN_MS = st.turnMs || baseTM;
  var flip = mi === 1, S = $('stage');
  var my = G.mine(st), L = my ? E.legal(st.pos) : [];
  if (prev && prev.turn !== st.turn) ui.sel = null;
  var dst = {}; L.forEach(function(m){ if (m.f === ui.sel) dst[m.t] = m; });
  var chk = st.phase === 'play' && E.inCheck(st.pos), kq = chk ? st.pos.b.indexOf(st.pos.s === 'w' ? 'K' : 'k') : -1;
  var wrap = el('div', { class: 'cwrap' }), bd = el('div', { class: 'cboard' });
  for (var v = 0; v < 64; v++){
    var i = flip ? 63 - v : v, r = i >> 3, c = i & 7, p = st.pos.b[i];
    var sq = el('div', { class: 'cq ' + ((r + c) % 2 ? 'dk' : 'lt') + (st.last && (st.last.f === i || st.last.t === i) ? ' last' : '') + (ui.sel === i ? ' sel' : '') + (i === kq ? ' chk' : ''), 'data-i': i });
    if (p !== '.') sq.appendChild(el('div', { class: 'cp', html: ChessPieces.svg(p) }));
    if (dst[i]) sq.appendChild(el('i', { class: p !== '.' || dst[i].ep ? 'ring' : 'dot' }));
    if ((flip ? v % 8 === 7 : v % 8 === 0)) sq.appendChild(el('span', { class: 'rk', text: 8 - r }));
    if ((flip ? v < 8 : v >= 56)) sq.appendChild(el('span', { class: 'fl', text: 'abcdefgh'[c] }));
    (function(i){ sq.onclick = function(){ tap(i); }; })(i);
    bd.appendChild(sq);
  }
  wrap.appendChild(bd); S.innerHTML = ''; S.appendChild(wrap);
  if (prev && st.last && (!prev.last || prev.last.t !== st.last.t)) animate(st);
  var A = $('acts'); A.innerHTML = '';
  if (mi >= 0 && st.phase === 'play') A.appendChild(el('button', { class: 'small', text: '🏳 Terk et', onclick: function(){ if (confirm('Oyunu terk etmek istediğine emin misin?')) K.act({ type: 'resign' }); } }));
  var s = $('status'); s.className = 'st' + (my ? ' mine' : '');
  s.textContent = st.phase !== 'play' ? '🏁 Oyun bitti' : my ? (chk ? '⚠️ Şah! Şahını kurtar.' : ui.sel != null ? 'Gideceği kareye dokun.' : 'Sıra sende' + (st.last ? ' · son hamle ' + st.last.s : '') + '.') : st.players[st.turn].name + ' düşünüyor…' + (st.last ? ' (son: ' + st.last.s + ')' : '');
}
function tap(i){
  var st = K.room.state, mi = K.myIdx(st); if (!G.mine(st)) return;
  var L = E.legal(st.pos);
  if (ui.sel != null){
    var ms = L.filter(function(m){ return m.f === ui.sel && m.t === i; });
    if (ms.length){ var f = ui.sel; ui.sel = null; if (ms[0].p) promo(f, i); else K.act({ type: 'move', f: f, t: i, p: null }); return; }
  }
  ui.sel = L.some(function(m){ return m.f === i; }) ? i : null;
  if (ui.sel != null) G.tick(2400, .02);
  G.render();
}
function promo(f, t){
  var b = $('resInner'), w = K.room.state.pos.s === 'w'; b.innerHTML = '';
  b.appendChild(el('div', { class: 'hd' }, [ el('b', { text: '👑 Piyon neye dönüşsün?' }), el('button', { class: 'small', text: 'Vazgeç', onclick: function(){ $('resModal').classList.add('hidden'); } }) ]));
  var row = el('div', { class: 'promo' });
  ['q', 'r', 'b', 'n'].forEach(function(x){ row.appendChild(el('button', { html: ChessPieces.svg(w ? x.toUpperCase() : x), onclick: function(){ $('resModal').classList.add('hidden'); K.act({ type: 'move', f: f, t: t, p: x }); } })); });
  b.appendChild(row); $('resModal').classList.remove('hidden');
}
function animate(st){
  var L = st.last, from = cellEl(L.f), to = cellEl(L.t); if (!from || !to) return;
  var pc = to.querySelector('.cp'); if (!pc) return;
  var a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches){
    pc.style.transition = 'none'; pc.style.transform = 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px)'; pc.style.zIndex = 5;
    void pc.offsetWidth; pc.style.transition = 'transform .28s cubic-bezier(.3,.7,.3,1)'; pc.style.transform = '';
  }
  setTimeout(function(){ G.tick(L.cap ? 700 : 1300, L.cap ? .08 : .045); if (/#/.test(L.s)) G.fx('Şah Mat!'); else if (/\+/.test(L.s)) G.fx('Şah!', 900); }, 280);
}
})();
