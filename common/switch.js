/* Ahbap Masası — aynı odada başka oyuna geçiş.
   AhbapSwitch.open({ code, version, state, pid, current }) → kurucu bir oyun seçer, oda o oyunun lobisine çevrilir,
   herkes aynı oda koduyla yeni oyuna yönlenir (botlar taşınmaz). */
(function(){
'use strict';
var SUPA_URL = 'https://szxvlrcqgaiufsrutuko.supabase.co', SUPA_KEY = 'sb_publishable_V1wsbCaTjIr2XtCxSYAmPQ_Qz6oILUq';
var GAMES = [
  { id: 'kizma', name: 'Kızma Birader', min: 2, max: 4, eng: 'KizmaEngine', pre: ['../common/gamebase.js'], bots: true },
  { id: 'dama', name: 'Türk Daması', min: 2, max: 2, eng: 'DamaEngine', pre: ['../common/gamebase.js'], bots: true },
  { id: 'satranc', name: 'Satranç', min: 2, max: 2, eng: 'SatrancEngine', pre: ['../common/gamebase.js'], bots: true },
  { id: 'mangala', name: 'Mangala', min: 2, max: 2, eng: 'MangalaEngine', pre: ['../common/gamebase.js'], bots: true },
  { id: 'amiral', name: 'Amiral Battı', min: 2, max: 2, eng: 'AmiralEngine', pre: ['../common/gamebase.js'], bots: true },
  { id: 'poker', name: 'Texas Poker', min: 2, max: 8, eng: 'PokerEngine', pre: ['../common/gamebase.js'], bots: true },
  { id: 'blof', name: 'Blöf', min: 3, max: 8, eng: 'BlofEngine', pre: ['../common/gamebase.js'], bots: true },
  { id: 'okey', name: 'Okey', min: 4, max: 4, eng: 'OkeyEngine', bots: true },
  { id: 'okey101', name: '101 Okey', min: 4, max: 4, eng: 'Okey101Engine', bots: true },
  { id: 'king', name: 'King', min: 4, max: 4, eng: 'KingEngine', bots: true },
  { id: 'sifre', name: 'Şifre Ekibi', min: 4, max: 16, eng: 'SifreEngine', pre: ['words.js'] },
  { id: 'bilgi', name: 'Bilgi Yarışması', min: 2, max: 12, eng: 'BilgiEngine', bots: true },
  { id: 'sessiz', name: 'Sessiz Sinema', min: 4, max: 16, eng: 'SessizEngine', pre: ['cards.js'] },
  { id: 'batak', name: 'Batak', min: 4, max: 4, eng: 'BatakEngine', bots: true },
  { id: 'tabu', name: 'Tabu', min: 4, max: 16, eng: 'TabuEngine' },
  { id: 'casus', name: 'Kim Casus?', min: 3, max: 12, eng: 'CasusEngine' },
  { id: 'vampir', name: 'Vampir Köylü', min: 5, max: 12, eng: 'VampirEngine', bots: true },
  { id: 'fetih', name: 'Cihan Fatihi', min: 2, max: 6, eng: 'FetihEngine', pre: ['map.js'], bots: true },
  { id: 'emlak', name: 'Şehirlerin Kralı', min: 2, max: 6, eng: 'EmlakEngine', bots: true },
  { id: 'renk', name: 'Renk Kartı', min: 2, max: 8, eng: 'RenkEngine', bots: true },
  { id: 'ciz', name: 'Çiz Bil', min: 2, max: 12, eng: 'CizEngine' },
  { id: 'pisti', name: 'Pişti', min: 2, max: 4, eng: 'PistiEngine', bots: true },
  { id: 'tavla', name: 'Tavla', min: 2, max: 2, eng: 'TavlaEngine', bots: true },
  { id: 'isim', name: 'İsim Şehir', min: 2, max: 12, eng: 'IsimEngine' },
  { id: 'zar', name: 'Yalancı Zar', min: 2, max: 6, eng: 'ZarEngine', bots: true }
];
function loadScript(src){ return new Promise(function(res, rej){ var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function(){ rej(new Error('Yüklenemedi: ' + src)); }; document.head.appendChild(s); }); }
async function engineFor(g){
  if (window[g.eng]) return window[g.eng];
  for (var i = 0; i < (g.pre || []).length; i++) await loadScript('../' + g.id + '/' + g.pre[i]);
  await loadScript('../' + g.id + '/engine.js?sw=1');
  if (!window[g.eng]) throw new Error('Oyun yüklenemedi');
  return window[g.eng];
}
function h(tag, css, text){ var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
function note(msg){ var t = h('div', 'position:fixed;left:50%;bottom:30px;transform:translateX(-50%);background:#1b1530;color:#fff;border:1px solid #5b4c8a;padding:10px 14px;border-radius:12px;z-index:9001;font:700 14px Inter,system-ui,sans-serif;max-width:90vw;text-align:center', msg); document.body.appendChild(t); setTimeout(function(){ t.remove(); }, 3000); }
async function switchTo(o, g){
  var st = o.state, humans = st.players.filter(function(p){ return !p.bot && !/^bot-/.test(p.id); });
  var host = humans.filter(function(p){ return p.id === st.hostId; })[0] || humans[0];
  if (!host) throw new Error('Kurucu bulunamadı');
  var E = await engineFor(g), ns = E.newRoom(host.id, host.name), skipped = [];
  humans.forEach(function(p){ if (p.id === host.id) return; try { ns = E.apply(ns, p.id, { type: 'join', name: p.name }); } catch(e){ skipped.push(p.name); } });
  if (!ns.game && g.id !== 'fetih') ns.game = g.id;
  ns.from = o.current; ns.switchedAt = Date.now();
  try { ns.tally = o.state.phase === 'over' && window.__ahbapAddTally ? window.__ahbapAddTally(o.state.tally, o.state) : (o.state.tally || undefined); } catch(e){}
  var sb = window.supabase.createClient(SUPA_URL, SUPA_KEY);
  var r = await sb.rpc('fetih_save', { p_code: o.code, p_version: o.version, p_state: ns });
  if (r.error) throw r.error;
  if (!r.data) throw new Error('Oda o sırada değişti, bir daha dene');
  try { var ch = sb.channel('fetih-room-' + o.code, { config: { broadcast: { self: false, ack: false } } }); ch.subscribe(function(s){ if (s === 'SUBSCRIBED') ch.send({ type: 'broadcast', event: 'state', payload: { version: r.data, state: ns } }); }); } catch(e){}
  if (skipped.length) note('Yer kalmadığı için girmeyenler: ' + skipped.join(', '));
  setTimeout(function(){ location.href = '../' + g.id + '/?oda=' + o.code; }, skipped.length ? 1500 : 350);
}
function open(o){
  var humans = o.state.players.filter(function(p){ return !p.bot && !/^bot-/.test(p.id); }).length;
  var ov = h('div', 'position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:9000;display:flex;align-items:center;justify-content:center;padding:14px;font-family:Inter,system-ui,sans-serif');
  var box = h('div', 'background:#15112a;border:1px solid #3d3366;border-radius:20px;max-width:520px;width:100%;max-height:88vh;max-height:88dvh;overflow:auto;padding:16px;color:#f3f0ff');
  var hd = h('div', 'display:flex;align-items:center;justify-content:space-between;margin-bottom:6px');
  hd.appendChild(h('b', 'font-size:18px', '🎲 Başka oyuna geç'));
  var x = h('button', 'font:800 13px Inter,system-ui;padding:7px 11px;border-radius:10px;background:#2a2350;color:#fff;border:1px solid #3d3366;cursor:pointer', 'Kapat'); x.onclick = function(){ ov.remove(); }; hd.appendChild(x);
  box.appendChild(hd);
  box.appendChild(h('p', 'margin:0 0 12px;color:#b8afd9;font-size:13px;line-height:1.4', 'Aynı oda kodu kalır, masadaki ' + humans + ' kişi yeni oyunun lobisine geçer. Botlar taşınmaz, lobide yeniden ekleyebilirsin.'));
  var grid = h('div', 'display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px');
  GAMES.forEach(function(g){
    if (g.id === o.current) return;
    var fits = humans <= g.max, enough = humans >= g.min || g.bots;
    var c = h('button', 'text-align:left;padding:0;border-radius:14px;overflow:hidden;background:#211b40;border:1px solid #3d3366;color:#fff;cursor:pointer;font:inherit;opacity:' + (fits ? 1 : .4));
    var im = h('img', 'display:block;width:100%;aspect-ratio:16/9;object-fit:cover;background:#0c0a18'); im.src = '../covers/' + g.id + '.webp'; im.alt = ''; im.loading = 'lazy';
    c.appendChild(im);
    var t = h('div', 'padding:7px 9px'); t.appendChild(h('div', 'font-weight:800;font-size:14px', g.name));
    t.appendChild(h('div', 'font-size:11.5px;color:#b8afd9', !fits ? 'en fazla ' + g.max + ' kişi' : !enough ? 'en az ' + g.min + ' kişi' : g.min === g.max ? g.min + ' kişi' + (g.bots && humans < g.min ? ' · bot eklenir' : '') : g.min + '–' + g.max + ' kişi'));
    c.appendChild(t);
    c.disabled = !fits || !enough;
    c.onclick = async function(){
      if (c.disabled) return; c.disabled = true; t.lastChild.textContent = 'Geçiliyor…';
      try { await switchTo(o, g); } catch(e){ note(e.message || 'Geçilemedi'); c.disabled = false; t.lastChild.textContent = 'Tekrar dene'; }
    };
    grid.appendChild(c);
  });
  box.appendChild(grid); ov.appendChild(box);
  ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); });
  document.body.appendChild(ov);
}
window.AhbapSwitch = { open: open, GAMES: GAMES };
})();
