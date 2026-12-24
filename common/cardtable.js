/* Ahbap Masası — kart masası yardımcıları: koltuk, el yelpazesi, uçan kart, balon, sürükle-bırak */
(function(){
'use strict';
function $(id){ return document.getElementById(id); }
function el(tag, attrs, kids){
  var e = document.createElement(tag);
  if (attrs) for (var k in attrs){ var v = attrs[k]; if (v == null) continue; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e[k] = v; else e.setAttribute(k, v); }
  (kids || []).forEach(function(c){ if (c == null) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
var CT = {};
function mk(c, cls){ return (CT.make || AhbapCards.card)(c, cls); }
// oyuncunun ekrandaki yeri: 0 ben (alt), 1 sağ, 2 karşı, 3 sol. 2 kişilikte rakip karşıda.
CT.pos = function(n, me, i){ var k = (i - (me >= 0 ? me : 0) + n) % n; if (n === 2) return k ? 2 : 0; if (n === 3) return [0, 1, 3][k]; return k; };
CT.avatar = function(av, badge, team){
  return el('div', { class: 'ct-avw' }, [ el('div', { class: 'ring' }), el('div', { class: 'face', text: av }), badge != null && badge !== '' ? el('div', { class: 'badge', text: badge }) : null, team ? el('div', { class: 'team', style: 'background:' + team.c, text: team.t }) : null ]);
};
// koltuk: o = { k, av, name, sub, chip, chipCls, cur, n (kart sayısı), badge, team, bot }
CT.seat = function(box, o){
  box.className = 'ct-seat k' + o.k + (o.cur ? ' cur' : '');
  box.innerHTML = '';
  box.appendChild(CT.avatar(o.av, o.badge, o.team));
  var pl = el('div', { class: 'ct-plate' }, [ el('b', { text: o.name + (o.bot ? ' 🤖' : '') }), o.sub ? el('small', { text: o.sub }) : null ]);
  if (o.chip) pl.appendChild(el('span', { class: 'ct-chip' + (o.chipCls ? ' ' + o.chipCls : ''), text: o.chip }));
  box.appendChild(pl);
  if (o.n){
    var f = el('div', { class: 'ct-fan' }), n = Math.min(o.n, 13), spread = Math.min(70, n * 7);
    for (var i = 0; i < n; i++){ var c = mk(null); var a = n > 1 ? -spread / 2 + spread * i / (n - 1) : 0; c.style.transform = 'translateX(-50%) rotate(' + a + 'deg)'; f.appendChild(c); }
    box.appendChild(f);
  }
};
// elimdeki kartlar yelpaze şeklinde. o = { cards, legal(c)->bool|null, onPlay(c, rect), dropTarget: element }
CT.hand = function(H, o){
  H.innerHTML = '';
  var cards = o.cards, n = cards.length; if (!n){ H.style.width = '0px'; return; }
  var probe = mk(null); probe.style.visibility = 'hidden'; H.appendChild(probe); var cw = probe.offsetWidth || 80; probe.remove();
  var avail = Math.min(window.innerWidth - 24, 1100), step = Math.min(cw * .78, (avail - cw) / Math.max(1, n - 1));
  var width = cw + step * (n - 1); H.style.width = width + 'px';
  var arc = Math.min(22, n * 1.8);
  cards.forEach(function(c, k){
    var ok = o.legal ? o.legal(c) : null;
    var e = mk(c, ok === true ? 'ok' : ok === false ? 'no' : '');
    var t = n > 1 ? k / (n - 1) - .5 : 0, ang = t * arc, lift = (ok === true ? 14 : 0) - (Math.abs(t) * Math.abs(t) * arc * 1.1);
    e.style.left = (k * step) + 'px';
    e.style.transform = 'translateY(' + (-lift) + 'px) rotate(' + ang + 'deg)';
    e.style.zIndex = k + 1;
    if (ok === true) attachPlay(e, c, o);
    H.appendChild(e);
  });
};
function attachPlay(e, c, o){
  var d = null;
  e.addEventListener('pointerdown', function(ev){ if (ev.button > 0) return; d = { x: ev.clientX, y: ev.clientY, moved: false }; e.setPointerCapture && e.setPointerCapture(ev.pointerId); });
  e.addEventListener('pointermove', function(ev){
    if (!d) return;
    if (!d.moved && Math.abs(ev.clientX - d.x) + Math.abs(ev.clientY - d.y) > 10){
      d.moved = true; var r = e.getBoundingClientRect();
      d.g = e.cloneNode(true); d.g.classList.add('dragging'); d.g.style.left = r.left + 'px'; d.g.style.top = r.top + 'px'; d.g.style.width = r.width + 'px'; d.g.style.height = r.height + 'px'; d.g.style.transform = '';
      d.w = r.width; d.h = r.height; document.body.appendChild(d.g); e.classList.add('ghost'); AhbapCards.sound('deal');
    }
    if (d.moved){ d.g.style.left = (ev.clientX - d.w / 2) + 'px'; d.g.style.top = (ev.clientY - d.h / 2) + 'px'; }
  });
  function up(ev){
    if (!d) return; var dd = d; d = null;
    if (!dd.moved){ o.onPlay(c, e.getBoundingClientRect()); return; }
    var r = dd.g.getBoundingClientRect(); dd.g.remove(); e.classList.remove('ghost');
    var handTop = e.parentNode ? e.parentNode.getBoundingClientRect().top : innerHeight;
    if (ev.type !== 'pointercancel' && ev.clientY < handTop - 20) o.onPlay(c, r);
  }
  e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
}
CT.fly = function(node, from, to, opt, done){
  opt = opt || {};
  if (!from || !to || !from.width || matchMedia('(prefers-reduced-motion: reduce)').matches){ done && done(); return; }
  var L = $('ctfly'); if (!L){ L = el('div', { class: 'ct-fly', id: 'ctfly' }); document.body.appendChild(L); }
  node.style.left = from.left + 'px'; node.style.top = from.top + 'px'; node.style.width = from.width + 'px'; node.style.height = from.height + 'px';
  node.style.transform = 'rotate(' + (opt.r0 || 0) + 'deg)'; L.appendChild(node);
  var sx = to.width / from.width, dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2);
  if (opt.ms) node.style.transitionDuration = opt.ms + 'ms';
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ node.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sx + ') rotate(' + (opt.r1 || 0) + 'deg)'; if (opt.fade) node.style.opacity = '0'; }); });
  setTimeout(function(){ node.remove(); done && done(); }, (opt.ms || 380) + 30);
};
CT.rect = function(node){ return node ? node.getBoundingClientRect() : null; };
// dağıtım animasyonu: ortadan koltuklara kart sırtları uçar
CT.deal = function(fromEl, targets, per){
  var from = CT.rect(fromEl); if (!from) return;
  var w = Math.min(70, from.width * .4), base = { left: from.left + from.width / 2 - w / 2, top: from.top + from.height / 2 - w * .7, width: w, height: w * 1.4 };
  var k = 0;
  for (var r = 0; r < (per || 3); r++) targets.forEach(function(t){
    var to = CT.rect(t); if (!to) return;
    var tr = { left: to.left + to.width / 2 - w / 2, top: to.top + to.height / 2 - w * .7, width: w, height: w * 1.4 };
    (function(delay){ setTimeout(function(){ CT.fly(mk(null), base, tr, { ms: 300, r1: Math.random() * 30 - 15, fade: true }); AhbapCards.sound('deal'); }, delay); })(k++ * 55);
  });
};
// konuşma balonu: koltuğun yanında
CT.bubble = function(host, k, txt, emoji){
  if (!host) return;
  var r = (host.querySelector('.ct-avw') || host).getBoundingClientRect();
  var b = el('div', { class: 'ct-sb' + (txt ? '' : ' e'), text: txt || emoji }); document.body.appendChild(b);
  var w = b.offsetWidth, h = b.offsetHeight, x, y;
  if (k === 2){ x = r.left + r.width / 2 - w / 2; y = r.bottom + 8; } else if (k === 3){ x = r.right + 8; y = r.top; } else if (k === 1){ x = r.left - w - 8; y = r.top; } else { x = r.left; y = r.top - h - 8; }
  b.style.left = Math.max(6, Math.min(innerWidth - w - 6, x)) + 'px'; b.style.top = Math.max(6, y) + 'px';
  setTimeout(function(){ b.style.transition = 'opacity .3s'; b.style.opacity = '0'; setTimeout(function(){ b.remove(); }, 320); }, txt ? 3600 : 2200);
};
CT.ring = function(turnAt, ms){
  var cur = document.querySelector('.ct-seat.cur .ct-avw, .ct-meplate.cur .ct-avw'); if (!cur) return;
  var p = Math.max(0, Math.min(1, (turnAt + ms - Date.now()) / ms));
  cur.style.setProperty('--p', p.toFixed(3)); cur.style.setProperty('--rc', p < .25 ? '#ff6b6b' : p < .5 ? '#ffb347' : '#ffcf5a');
};
CT.phrases = function(btn, box, list, send){
  btn.onclick = function(){
    if (!box.classList.contains('hidden')){ box.classList.add('hidden'); return; }
    box.innerHTML = ''; list.forEach(function(t){ box.appendChild(el('button', { class: 'small', text: t, onclick: function(){ box.classList.add('hidden'); send(t); } })); });
    box.classList.remove('hidden');
  };
  document.addEventListener('click', function(e){ if (!box.classList.contains('hidden') && !e.target.closest('#' + box.id + ',#' + btn.id)) box.classList.add('hidden'); });
};
CT.rotateHint = function(){
  try { if (localStorage.getItem('ahbap_rot_ok')) return; } catch(e){}
  var r = el('div', { class: 'ct-rotate' }, [ '📱↻ Telefonunu yan çevir, masa büyüsün', el('button', { class: 'small', text: '✕', onclick: function(){ r.remove(); try { localStorage.setItem('ahbap_rot_ok', '1'); } catch(e){} } }) ]);
  document.body.appendChild(r); setTimeout(function(){ r.remove(); }, 9000);
};
window.CardTable = CT;
})();
