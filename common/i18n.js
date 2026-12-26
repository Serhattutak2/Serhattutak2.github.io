/* Ahbap Masası çoklu dil. Kaynak dil Türkçe; ekrandaki metinler sözlükten çevrilir.
   Dil: localStorage 'ahbap_lang' ya da telefonun dili. Eksik çeviride İngilizceye, o da yoksa Türkçeye düşer. */
(function(){
'use strict';
var LANGS = [
  { k: 'tr', n: 'Türkçe', f: '🇹🇷' }, { k: 'en', n: 'English', f: '🇬🇧' }, { k: 'de', n: 'Deutsch', f: '🇩🇪' },
  { k: 'fr', n: 'Français', f: '🇫🇷' }, { k: 'es', n: 'Español', f: '🇪🇸' }, { k: 'it', n: 'Italiano', f: '🇮🇹' },
  { k: 'pt', n: 'Português', f: '🇧🇷' }, { k: 'ja', n: '日本語', f: '🇯🇵' }, { k: 'ko', n: '한국어', f: '🇰🇷' },
  { k: 'zh', n: '简体中文', f: '🇨🇳' }, { k: 'zt', n: '繁體中文', f: '🇹🇼' }, { k: 'ar', n: 'العربية', f: '🇸🇦' }
];
function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch(e){ return null; } }
function detect(){
  var s = store('ahbap_lang'); if (s && LANGS.some(function(l){ return l.k === s; })) return s;
  var nav = ((navigator.languages && navigator.languages[0]) || navigator.language || 'tr').toLowerCase();
  if (/^zh/.test(nav)) return /(tw|hk|mo|hant)/.test(nav) ? 'zt' : 'zh';
  var base = nav.slice(0, 2);
  return LANGS.some(function(l){ return l.k === base; }) ? base : (base === 'tr' ? 'tr' : 'en');
}
var lang = detect();
var base = (function(){ var s = document.currentScript && document.currentScript.src; return s ? s.replace(/common\/i18n\.js.*$/, '') : '../'; })();
var I = window.AhbapI18n = { lang: lang, LANGS: LANGS, ready: false, map: null, cache: new Map() };
document.documentElement.lang = lang === 'zt' ? 'zh-Hant' : lang === 'zh' ? 'zh-Hans' : lang;
if (lang === 'ar'){ // Arapça: oyun tahtaları soldan sağa kalsın, metinler kendi yönünde aksın
  try { var st = document.createElement('style'); st.textContent = 'body,p,div,span,button,li,label,h1,h2,h3,h4,td,th,a,b,small,input,textarea{unicode-bidi:plaintext}input,textarea{text-align:start}'; (document.head || document.documentElement).appendChild(st); } catch(e){}
}

I.set = function(k){ store('ahbap_lang', k); location.reload(); };
I.exact = function(s){ if (lang === 'tr' || !I.map || typeof s !== 'string') return s; var v = I.map.get(s.trim()); return v == null ? s : v; };
I.t = function(s){ // tek metin çevirisi (bulunamazsa olduğu gibi)
  if (lang === 'tr' || !I.map || typeof s !== 'string' || !s) return s;
  if (I.cache.has(s)) return I.cache.get(s);
  var out = s, ex = I.map.get(s.trim());
  if (ex != null){ var m = s.match(/^(\s*)[\s\S]*?(\s*)$/); out = m[1] + ex + m[2]; }
  else if (I.re && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s)){
    out = s.replace(I.re, function(all){ var v = I.map.get(all); return v == null ? all : v; });
  }
  if (I.cache.size > 5000) I.cache.clear();
  I.cache.set(s, out); return out;
};
function build(keys, tr, en, rx){
  var map = new Map(), list = [], ok = null;
  if (rx){ ok = new Set(rx); }
  keys.forEach(function(k, i){ var v = (tr && tr[i]) || (en && en[i]); if (v == null || v === k) return; map.set(k.trim(), v); if ((ok ? ok.has(i) : k.trim().length >= 3) && !/</.test(k)) list.push(k.trim()); });
  I.map = map;
  list.sort(function(a, b){ return b.length - a.length; });
  var L = /[\p{L}\p{N}]/u;
  var esc = list.map(function(k){ var e = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return (L.test(k[0]) ? '(?<![\\p{L}\\p{N}])' : '') + e + (L.test(k[k.length - 1]) ? '(?![\\p{L}\\p{N}])' : ''); });
  try { I.re = esc.length ? new RegExp('(' + esc.join('|') + ')', 'gu') : null; } catch(e){ I.re = null; }
}
// ---- DOM çevirisi ----
var SKIP = 'SCRIPT,STYLE,TEXTAREA,INPUT,CODE'.split(','), SKIPSEL = '.nm-raw,[data-noi18n]', EXACTSEL = '.chatlist,#chatList,#chatLog,.chatlog,.bubbles,.msgs,#msgs,.cmsg,.bubble';
var done = new WeakMap();
function skipEl(e){ for (var x = e; x && x.nodeType === 1; x = x.parentNode){ if (SKIP.indexOf(x.tagName) !== -1) return true; if (x.matches && x.matches(SKIPSEL)) return true; } return false; }
function trText(n){
  var v = n.nodeValue; if (!v || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(v) || done.get(n) === v) return;
  if (n.parentNode && skipEl(n.parentNode)) return;
  var ex = n.parentNode && n.parentNode.closest && n.parentNode.closest(EXACTSEL);
  if (ex && n.parentNode.closest('.sys')) ex = null;
  var t = ex ? I.exact(v) : I.t(v); if (t !== v){ n.nodeValue = t; } done.set(n, n.nodeValue);
}
function trAttrs(e){ ['placeholder', 'title', 'aria-label'].forEach(function(a){ var v = e.getAttribute && e.getAttribute(a); if (v){ var t = I.t(v); if (t !== v) e.setAttribute(a, t); } }); }
function walk(root){
  if (!root) return;
  if (root.nodeType === 3){ trText(root); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1){ if (skipEl(root)) return; trAttrs(root); }
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null), n;
  while ((n = w.nextNode())){ if (n.nodeType === 3) trText(n); else if (n.hasAttribute && (n.hasAttribute('placeholder') || n.hasAttribute('title'))) trAttrs(n); }
}
function start(){
  if (I.started) return; I.started = true; I.ready = true;
  if (document.title) document.title = I.t(document.title);
  walk(document.body);
  var pend = [], sch = false;
  new MutationObserver(function(ms){
    ms.forEach(function(m){ if (m.type === 'characterData') pend.push(m.target); else m.addedNodes.forEach(function(n){ pend.push(n); }); });
    if (!sch){ sch = true; (window.queueMicrotask || setTimeout)(function(){ sch = false; var p = pend; pend = []; p.forEach(walk); }); }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
  // alert / confirm / prompt da çevrilsin
  var P0 = window.prompt;
  window.prompt = function(m, d){ return P0.call(window, I.t(String(m)), d); };
  document.documentElement.classList.remove('i18n-wait');
}
function load(src){ return new Promise(function(res){ var s = document.createElement('script'); s.src = base + src; s.onload = res; s.onerror = res; document.head.appendChild(s); }); }
if (lang !== 'tr'){
  document.documentElement.classList.add('i18n-wait');
  var st = document.createElement('style'); st.textContent = 'html.i18n-wait body{opacity:0}'; document.head.appendChild(st);
  setTimeout(function(){ document.documentElement.classList.remove('i18n-wait'); }, 1500);
  var V = '?v=5';
  Promise.all([load('i18n/keys.js' + V), lang !== 'en' ? load('i18n/en.js' + V) : null, load('i18n/' + lang + '.js' + V)]).then(function(){
    var D = window.AHBAP_I18N || {};
    if (window.AHBAP_KEYS) build(window.AHBAP_KEYS, D[lang], D.en, window.AHBAP_RX);
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  });
}

// ---- Tarayıcının "bu sayfa diyor ki" pencereleri yerine oyun içi pencere ----
(function(){
  var lastT = null, pass = null;
  document.addEventListener('click', function(e){ if (!e.target.closest || !e.target.closest('.ahb-dlg')) lastT = e.target; }, true);
  function box(msg, ask, onYes){
    var old = document.querySelector('.ahb-dlg'); if (old) old.remove();
    var ov = document.createElement('div'); ov.className = 'ahb-dlg';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9800;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:18px;font-family:Inter,system-ui,sans-serif';
    var b = document.createElement('div');
    b.style.cssText = 'background:#1e1a2e;color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:18px;padding:18px;max-width:380px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.6);animation:ahbin .18s ease-out';
    var p = document.createElement('div'); p.style.cssText = 'font-size:15.5px;line-height:1.45;white-space:pre-line;font-weight:600;margin-bottom:16px'; p.textContent = msg; b.appendChild(p);
    var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end';
    function btn(t, primary, fn){ var x = document.createElement('button'); x.textContent = I.t(t); x.style.cssText = 'flex:1;padding:11px 14px;border-radius:12px;font:800 15px Inter,system-ui,sans-serif;cursor:pointer;border:1px solid ' + (primary ? '#ffd166' : 'rgba(255,255,255,.2)') + ';background:' + (primary ? 'linear-gradient(180deg,#ffe39a,#f4b73a)' : 'rgba(255,255,255,.08)') + ';color:' + (primary ? '#3a2306' : '#fff'); x.onclick = function(){ ov.remove(); fn && fn(); }; row.appendChild(x); return x; }
    if (ask) btn('Vazgeç', false);
    var ok = btn(ask ? 'Evet' : 'Tamam', true, onYes);
    b.appendChild(row); ov.appendChild(b);
    ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); });
    if (!document.getElementById('ahbdlgcss')){ var st = document.createElement('style'); st.id = 'ahbdlgcss'; st.textContent = '@keyframes ahbin{from{transform:scale(.92);opacity:0}}'; document.head.appendChild(st); }
    (document.body || document.documentElement).appendChild(ov); try { ok.focus(); } catch(e){}
  }
  window.confirm = function(m){
    m = String(m);
    if (pass === m){ pass = null; return true; }
    var t = lastT, bt = t && t.closest ? t.closest('button,[onclick],a') : null, label = bt ? bt.textContent : null;
    box(I.t(m), true, function(){
      var x = t && document.contains(t) ? t : null;
      if (!x && label){ var all = document.querySelectorAll('button'); for (var i = 0; i < all.length; i++) if (all[i].textContent === label){ x = all[i]; break; } }
      if (!x) return;
      pass = m; x.click(); setTimeout(function(){ pass = null; }, 0);
    });
    return false;
  };
  window.alert = function(m){ box(I.t(String(m)), false); };
})();
// ---- Dil seçici ----
I.picker = function(){
  var ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:9500;display:flex;align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,sans-serif';
  var box = document.createElement('div');
  box.style.cssText = 'background:#17132b;border:1px solid #3d3366;border-radius:18px;padding:14px;max-width:420px;width:100%;color:#fff;max-height:86vh;overflow:auto';
  box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:17px">🌐 Dil / Language</b></div>';
  var g = document.createElement('div'); g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px';
  LANGS.forEach(function(l){ var b = document.createElement('button'); b.setAttribute('data-noi18n', ''); b.textContent = l.f + '  ' + l.n; b.style.cssText = 'padding:11px;border-radius:12px;border:1px solid ' + (l.k === lang ? '#ffd166' : '#3d3366') + ';background:' + (l.k === lang ? 'rgba(255,209,102,.18)' : '#221c40') + ';color:#fff;font:700 15px inherit;text-align:left;cursor:pointer'; b.onclick = function(){ I.set(l.k); }; g.appendChild(b); });
  box.appendChild(g);
  var x = document.createElement('button'); x.textContent = '✕'; x.style.cssText = 'margin-top:12px;width:100%;padding:10px;border-radius:12px;border:1px solid #3d3366;background:#221c40;color:#fff;font:700 14px inherit';
  x.onclick = function(){ ov.remove(); }; box.appendChild(x);
  ov.appendChild(box); ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
};
I.current = function(){ for (var i = 0; i < LANGS.length; i++) if (LANGS[i].k === lang) return LANGS[i]; return LANGS[0]; };
})();
