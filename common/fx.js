/* Ahbap Masası — ortak görsel efektler: lobi masası sahnesi, kazanma konfetisi */
(function(){
'use strict';
var RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
var css = ''
 + '.ltable{position:relative;width:100%;max-width:400px;aspect-ratio:2/1.2;margin:2px auto 10px}'
 + '.ltable .ltfelt{position:absolute;left:15%;right:15%;top:22%;bottom:22%;border-radius:999px;background:radial-gradient(ellipse at 50% 40%,#2f7a52,#174a31 70%,#0e3020);box-shadow:0 0 0 7px #6b3c1a,0 0 0 9px #3a1d08,0 12px 26px rgba(0,0,0,.55),inset 0 0 26px rgba(0,0,0,.45)}'
 + '.ltable .ltfelt:after{content:"";position:absolute;inset:9px;border-radius:999px;border:1.5px dashed rgba(255,230,160,.22)}'
 + '.ltable .lbrand{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-family:Georgia,serif;font-weight:900;font-size:13px;letter-spacing:.2em;color:rgba(255,235,180,.55);white-space:nowrap;text-align:center;line-height:1.3}'
 + '.ltable .lbrand b{display:block;font-size:22px;letter-spacing:.06em;color:#ffd98a}'
 + '.ltable .ls{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;width:74px}'
 + '.ltable .ls .a{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;font-size:22px;background:radial-gradient(circle at 35% 28%,#fffaf0,#ead3a8 70%,#c9a46c);box-shadow:0 0 0 2.5px #6b4120,0 4px 10px rgba(0,0,0,.5);position:relative}'
 + '.ltable .ls .n{font-size:11px;font-weight:800;max-width:74px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;background:rgba(0,0,0,.5);border-radius:8px;padding:1px 6px;color:#fff}'
 + '.ltable .ls .k{position:absolute;top:-12px;left:50%;transform:translateX(-50%);font-size:14px}'
 + '.ltable .ls.lsme .a{box-shadow:0 0 0 3px #ffd166,0 0 14px rgba(255,209,102,.7)}'
 + '.ltable .ls.lsempty .a{background:rgba(255,255,255,.06);box-shadow:none;border:2px dashed rgba(255,255,255,.28);font-size:16px;color:rgba(255,255,255,.45)}'
 + '.ltable .ls.new .a{animation:lsit .6s cubic-bezier(.2,1.5,.4,1)}'
 + '@keyframes lsit{0%{transform:translateY(-26px) scale(.3);opacity:0}100%{transform:none;opacity:1}}'
 + '.fxconf{position:fixed;inset:0;pointer-events:none;z-index:60}'
 + '.modal .inner.cele{animation:celein .55s cubic-bezier(.2,1.4,.4,1)}'
 + '@keyframes celein{0%{transform:scale(.6) translateY(30px);opacity:0}100%{transform:none;opacity:1}}'
 + '.modal .inner.cele tr,.modal .inner.cele .row1,.modal .inner.cele li{animation:celerow .45s ease both}'
 + '@keyframes celerow{0%{transform:translateX(-18px);opacity:0}100%{transform:none;opacity:1}}'
 + '.cele-trophy{display:block;text-align:center;font-size:58px;line-height:1;margin:-4px 0 2px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5));animation:troph 1.4s cubic-bezier(.2,1.5,.4,1) both}'
 + '@keyframes troph{0%{transform:scale(0) rotate(-30deg)}60%{transform:scale(1.2) rotate(8deg)}100%{transform:none}}'
 + '.cele-trophy:after{content:"";display:block;width:90px;height:6px;margin:4px auto 0;border-radius:50%;background:radial-gradient(rgba(255,209,102,.6),transparent 70%)}';
var s = document.createElement('style'); s.textContent = css; (document.head || document.documentElement).appendChild(s);

// ---------- Lobi masası ----------
var seen = {};
function lobbyTable(ul){
  var lis = Array.prototype.filter.call(ul.children, function(li){ return li.querySelector('.nm'); });
  var host = ul.parentNode, T = host.querySelector('.ltable');
  if (!lis.length){ if (T) T.remove(); return; }
  if (!T){ T = document.createElement('div'); T.className = 'ltable'; host.insertBefore(T, ul); }
  var title = (document.querySelector('#lobby .ttl') || {}).textContent || '';
  var seats = lis.map(function(li){
    var nm = li.querySelector('.nm').textContent, av = '';
    Array.prototype.some.call(li.children, function(c){ if (c.classList.contains('nm') || c.tagName === 'BUTTON') return false; var t = (c.textContent || '').trim(); if (t && t.length <= 4){ av = t; return true; } return false; });
    var crown = nm.indexOf('👑') !== -1, me = /\((sen|you|du|vous|tú|tu)\)/i.test(nm) || nm.indexOf('(sen)') !== -1;
    nm = nm.replace(/👑|\(sen\)|🤖/g, '').replace(/\s*·.*$/, '').trim();
    return { av: av || nm.charAt(0).toUpperCase(), nm: nm, crown: crown, me: me };
  });
  var cl = (document.getElementById('countLbl') || {}).textContent || '', mm = cl.match(/\d+\s*\/\s*(\d+)/), total;
  if (mm && +mm[1] <= 8) total = Math.max(+mm[1], seats.length);
  else if (mm) total = Math.min(+mm[1], Math.max(seats.length + 1, 4));
  else total = Math.max(4, seats.length);
  var key = JSON.stringify(seats) + total; if (T._k === key) return; T._k = key;
  T.innerHTML = '<div class="ltfelt"><div class="lbrand">' + (title ? '<b></b>' : '') + seats.length + ' / ' + total + '</div></div>';
  if (title) T.querySelector('.lbrand b').textContent = title.replace(/MASASI|TABLE/gi, '').trim() || title;
  for (var i = 0; i < total; i++){
    var th = Math.PI / 2 + 2 * Math.PI * i / total, x = 50 + 41 * Math.cos(th), y = 50 + 38 * Math.sin(th);
    var p = seats[i], d = document.createElement('div');
    d.className = 'ls' + (p ? (p.me ? ' lsme' : '') : ' lsempty'); d.style.left = x + '%'; d.style.top = y + '%';
    var a = document.createElement('div'); a.className = 'a'; a.textContent = p ? p.av : '+'; d.appendChild(a);
    if (p){
      if (p.crown){ var k = document.createElement('span'); k.className = 'k'; k.textContent = '👑'; a.appendChild(k); }
      var n = document.createElement('div'); n.className = 'n'; n.textContent = p.nm; d.appendChild(n);
      if (!seen[p.nm]){ seen[p.nm] = 1; if (!RM) d.classList.add('new'); }
    }
    T.appendChild(d);
  }
}
function watchLobby(){
  var ul = document.getElementById('lobbyPlayers'); if (!ul) return;
  var t = null; new MutationObserver(function(){ clearTimeout(t); t = setTimeout(function(){ lobbyTable(ul); }, 30); }).observe(ul, { childList: true, subtree: true, characterData: true });
  lobbyTable(ul);
}

// ---------- Konfeti ----------
function confetti(ms){
  if (RM) return;
  var c = document.createElement('canvas'); c.className = 'fxconf'; document.body.appendChild(c);
  var W = c.width = innerWidth * (devicePixelRatio > 1 ? 2 : 1), H = c.height = innerHeight * (devicePixelRatio > 1 ? 2 : 1), x = c.getContext('2d'), sc = W / innerWidth;
  var cols = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#f78c6b', '#c77dff', '#ffffff'], P = [];
  for (var i = 0; i < 170; i++){ var side = i % 2; P.push({ x: side ? W * .05 : W * .95, y: H * .65, vx: (side ? 1 : -1) * (4 + Math.random() * 9) * sc, vy: -(9 + Math.random() * 13) * sc, r: Math.random() * 6.3, vr: (Math.random() - .5) * .35, w: (6 + Math.random() * 6) * sc, h: (3 + Math.random() * 4) * sc, c: cols[i % cols.length], d: Math.random() * 300 }); }
  var t0 = performance.now();
  (function f(now){
    var t = now - t0; x.clearRect(0, 0, W, H);
    P.forEach(function(p){ if (t < p.d) return; p.vy += .32 * sc; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, Math.min(1, (ms - t) / 600)); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2))); x.restore(); });
    if (t < ms) requestAnimationFrame(f); else c.remove();
  })(t0);
}
function fanfare(){
  if (window.__ahbapMuted) return;
  try { var A = fanfare.a || (fanfare.a = new (window.AudioContext || window.webkitAudioContext)()), t = A.currentTime;
    [[523, 0], [659, .12], [784, .24], [1047, .38]].forEach(function(n){ var o = A.createOscillator(), g = A.createGain(); o.type = 'triangle'; o.frequency.value = n[0]; g.gain.setValueAtTime(0, t + n[1]); g.gain.linearRampToValueAtTime(.16, t + n[1] + .02); g.gain.exponentialRampToValueAtTime(.001, t + n[1] + (n[1] > .3 ? .7 : .2)); o.connect(g); g.connect(A.destination); o.start(t + n[1]); o.stop(t + n[1] + .8); });
  } catch(e){}
}
var WIN = /kazandı|kazandın|şampiyon|🏆|👑|wins|won|winner/i;
function check(m){
  if (m.classList.contains('hidden') || getComputedStyle(m).display === 'none') { m._cele = null; return; }
  var inner = m.querySelector('.inner') || m, txt = inner.textContent || '';
  if (!WIN.test(txt)) return;
  var key = txt.slice(0, 120); if (m._cele === key) return; m._cele = key;
  inner.classList.remove('cele'); void inner.offsetWidth; inner.classList.add('cele');
  Array.prototype.forEach.call(inner.querySelectorAll('tr,.row1,li'), function(r, i){ r.style.animationDelay = (150 + i * 90) + 'ms'; });
  var big = /oyun bitti|game over|kazandı!|wins!|won!/i.test(txt);
  if (big && !inner.querySelector('.cele-trophy')){ var tr = document.createElement('span'); tr.className = 'cele-trophy'; tr.textContent = '🏆'; var hd = inner.querySelector('.hd'); if (hd && hd.nextSibling) inner.insertBefore(tr, hd.nextSibling); else inner.insertBefore(tr, inner.firstChild); }
  confetti(big ? 3200 : 1800); if (big) fanfare();
  m._cele = (inner.textContent || '').slice(0, 120);
}
function watchModals(){
  Array.prototype.forEach.call(document.querySelectorAll('.modal,#resModal,#roundModal,#res,#over'), function(m){
    if (m.id === 'menu' || m.id === 'guide' || m.id === 'picker') return;
    var t = null; new MutationObserver(function(){ clearTimeout(t); t = setTimeout(function(){ check(m); }, 60); }).observe(m, { attributes: true, attributeFilter: ['class', 'style'], childList: true, subtree: true });
  });
}
// ---------- Bağlantı şeridi ----------
var netBar = null, netT = null, wasOff = false;
function netShow(off){
  if (!netBar){ netBar = document.createElement('div'); netBar.className = 'netbar'; document.body.appendChild(netBar); }
  clearTimeout(netT);
  if (off){ netT = setTimeout(function(){ wasOff = true; netBar.textContent = '📶 Bağlantı koptu, yeniden bağlanıyor… Hamlelerin kaybolmaz.'; netBar.className = 'netbar on off'; }, 1500); }
  else if (wasOff){ wasOff = false; netBar.textContent = '✅ Tekrar bağlandın'; netBar.className = 'netbar on ok'; netT = setTimeout(function(){ netBar.className = 'netbar'; }, 1800); }
  else netBar.className = 'netbar';
}
function watchNet(){
  var d = document.getElementById('netDot');
  if (d) new MutationObserver(function(){ netShow(/danger/.test(d.style.background)); }).observe(d, { attributes: true, attributeFilter: ['style'] });
  window.addEventListener('offline', function(){ netShow(true); });
  window.addEventListener('online', function(){ if (!d || !/danger/.test(d.style.background)) netShow(false); });
}
var css2 = '.netbar{position:fixed;left:50%;top:calc(env(safe-area-inset-top) + 8px);transform:translate(-50%,-160%);z-index:70;padding:8px 16px;border-radius:999px;font:800 13px/1.3 system-ui,sans-serif;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.45);transition:transform .3s;pointer-events:none;max-width:92vw;text-align:center}.netbar.on{transform:translate(-50%,0)}.netbar.off{background:#c0392b}.netbar.ok{background:#27ae60}';
var s2 = document.createElement('style'); s2.textContent = css2; (document.head || document.documentElement).appendChild(s2);
function init(){ watchLobby(); watchModals(); watchNet(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
// ---------- Avatarın üstünde emoji ----------
var SEATS = '.pcd,.ct-seat,.ct-meplate,.pseat,.bseat,.rk-seat,.seat,.pcard,.pz,.pl .card,.player,.plate,.meplate,.ls';
function floatAt(name, e){
  if (RM || !name) return;
  var best = null, area = 1e12;
  Array.prototype.forEach.call(document.querySelectorAll(SEATS), function(n){
    if (!n.offsetParent && getComputedStyle(n).position !== 'fixed') return;
    var t = n.textContent || ''; if (t.indexOf(name) === -1 && t.indexOf(name.replace(/^Bot /, '')) === -1) return;
    var r = n.getBoundingClientRect(); if (!r.width || r.width * r.height > area) return; area = r.width * r.height; best = r;
  });
  var x = best ? best.left + best.width / 2 : innerWidth / 2, y = best ? best.top + best.height * .55 : innerHeight * .3;
  var d = document.createElement('div'); d.className = 'fxemo'; d.textContent = e; d.style.left = x + 'px'; d.style.top = y + 'px';
  document.body.appendChild(d); setTimeout(function(){ d.remove(); }, 1900);
}
var s3 = document.createElement('style'); s3.textContent = '.fxemo{position:fixed;z-index:65;font-size:46px;line-height:1;transform:translate(-50%,-50%);pointer-events:none;filter:drop-shadow(0 4px 6px rgba(0,0,0,.5));animation:fxemo 1.9s cubic-bezier(.2,.9,.3,1) forwards}@keyframes fxemo{0%{transform:translate(-50%,-20%) scale(.2);opacity:0}15%{transform:translate(-50%,-70%) scale(1.25);opacity:1}30%{transform:translate(-50%,-80%) scale(1)}80%{opacity:1}100%{transform:translate(-50%,-190%) scale(.9);opacity:0}}body.nudged{animation:nudge .5s ease-in-out 2}@keyframes nudge{20%{transform:translateX(-8px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(5px)}}.tallybox{width:100%;background:rgba(0,0,0,.28);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:8px 12px;margin-bottom:6px;font-size:13.5px}.tallybox>b{display:block;margin-bottom:4px;color:#ffd166}.tallybox .tl{display:flex;justify-content:space-between;padding:3px 0;border-top:1px dashed rgba(255,255,255,.12)}.tallybox .tl.top{font-weight:900}button.big2{flex:1;min-width:150px;padding:13px 14px;font-size:15px}.emojibar .nudge{border-left:1px solid rgba(255,255,255,.2)!important;margin-left:2px}';
(document.head || document.documentElement).appendChild(s3);
window.AhbapFX = { confetti: confetti, fanfare: fanfare, floatAt: floatAt };
})();
