/* Ahbap Masası hesap sistemi: Google ile giriş, profil, seviye, rozet, istatistik.
   Giriş yapmayanların istatistikleri bu cihazda saklanır. */
(function(){
'use strict';
var URL0 = 'https://szxvlrcqgaiufsrutuko.supabase.co', KEY = 'sb_publishable_V1wsbCaTjIr2XtCxSYAmPQ_Qz6oILUq';
var FN = URL0 + '/functions/v1/ahbap-auth';
var NAMES = { fetih: 'Cihan Fatihi', emlak: 'Şehirlerin Kralı', vampir: 'Vampir Köylü', renk: 'Renk Kartı', ciz: 'Çiz Bil', tavla: 'Tavla', pisti: 'Pişti', isim: 'İsim Şehir', zar: 'Yalancı Zar', okey: 'Okey', batak: 'Batak', tabu: 'Tabu', casus: 'Kim Casus?', okey101: '101 Okey', king: 'King', sifre: 'Şifre Ekibi', bilgi: 'Bilgi Yarışması', sessiz: 'Sessiz Sinema' };
var ICONS = { fetih: '⚔', emlak: '🏙', vampir: '🧛', renk: '🃏', ciz: '🎨', tavla: '🎲', pisti: '🂡', isim: '📝', zar: '🎲', okey: '🀄', batak: '♠', tabu: '🗣', casus: '🕵️', okey101: '🀄', king: '👑', sifre: '🕵️', bilgi: '🧠', sessiz: '🎭' };
function store(k, v){ try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch(e){ return null; } }
function jget(k, d){ try { return JSON.parse(store(k)) || d; } catch(e){ return d; } }
function el(t, a, k){ var e = document.createElement(t); if (a) for (var x in a){ var v = a[x]; if (v == null) continue; if (x === 'text') e.textContent = v; else if (x === 'class') e.className = v; else if (x.slice(0, 2) === 'on') e[x] = v; else e.setAttribute(x, v); } (k || []).forEach(function(c){ if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
function call(body){
  return fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + KEY }, body: JSON.stringify(body) })
    .then(function(r){ return r.json().then(function(j){ if (!r.ok) throw new Error(j.error || 'hata'); return j; }); });
}
var A = window.Acct = {
  token: store('ahbap_token'), user: jget('ahbap_user', null), stats: jget('ahbap_stats', []), statsCache: {},
  get sb(){ if (!this._sb && window.supabase) this._sb = window.supabase.createClient(URL0, KEY); return this._sb; },
  NAMES: NAMES
};
// ---- Seviye ve rozetler ----
function level(xp){ var l = Math.floor(Math.sqrt((xp || 0) / 40)) + 1, a = 40 * Math.pow(l - 1, 2), b = 40 * Math.pow(l, 2); return { l: l, p: (xp - a) / (b - a), next: b - xp }; }
var TITLES = ['Çaylak', 'Masa Misafiri', 'Ahbap', 'Usta Oyuncu', 'Masa Kurdu', 'Efsane', 'Masa Sultanı'];
function title(l){ return TITLES[Math.min(TITLES.length - 1, Math.floor((l - 1) / 3))]; }
function totals(list){ var t = { played: 0, wins: 0, games: 0 }; list.forEach(function(s){ t.played += s.played; t.wins += s.wins; if (s.played) t.games++; }); return t; }
function badges(list){
  var by = {}; list.forEach(function(s){ by[s.game] = s; }); var t = totals(list);
  var w = function(g){ return by[g] ? by[g].wins : 0; };
  return [
    ['🥇', 'İlk Zafer', t.wins >= 1], ['🔥', '10 Galibiyet', t.wins >= 10], ['👑', '50 Galibiyet', t.wins >= 50],
    ['🎲', '25 Oyun', t.played >= 25], ['🗺', 'Gezgin (5 farklı oyun)', t.games >= 5], ['🌍', 'Hepsini Dene', t.games >= 9],
    ['⚔', 'Cihan Fatihi', w('fetih') >= 1], ['🏙', 'Emlak Kralı', w('emlak') >= 1], ['🧛', 'Köyün Kurtarıcısı', w('vampir') >= 3],
    ['🃏', 'Son Kart Ustası', w('renk') >= 5], ['🎨', 'Ressam', w('ciz') >= 3], ['🎯', 'Tavla Ustası', w('tavla') >= 5]
  ].map(function(b){ return { i: b[0], n: b[1], on: !!b[2] }; });
}
function localStats(){ return jget('ahbap_local', {}); }
function mergedStats(){
  if (A.token && A.user) return A.stats;
  var L = localStats(); return Object.keys(L).map(function(g){ return { game: g, played: L[g].played, wins: L[g].wins }; });
}
function refreshCache(){ A.statsCache = {}; mergedStats().forEach(function(s){ A.statsCache[s.game] = s; }); }
function setSession(j){
  if (j.token){ A.token = j.token; store('ahbap_token', j.token); }
  if (j.user){ A.user = j.user; store('ahbap_user', JSON.stringify(j.user)); }
  if (j.stats){ A.stats = j.stats; store('ahbap_stats', JSON.stringify(j.stats)); }
  refreshCache(); A.onChange && A.onChange();
}
A.logout = function(){ var t = A.token; A.token = null; A.user = null; A.stats = []; store('ahbap_token', null); store('ahbap_user', null); store('ahbap_stats', null); refreshCache(); A.onChange && A.onChange(); if (t) call({ action: 'logout', token: t }).catch(function(){}); };
A.refresh = function(){ if (!A.token) return Promise.resolve(); return call({ action: 'me', token: A.token }).then(setSession).catch(function(e){ if (/oturum/.test(e.message)) A.logout(); }); };
A.xp = function(){ if (A.user) return A.user.xp || 0; var L = localStats(), x = 0; Object.keys(L).forEach(function(g){ x += L[g].played * 10 + L[g].wins * 30; }); return x; };

// ---- Oyun sonu kaydı (oyunlar çağırır) ----
A.gameOver = function(game, key, won){
  var done = jget('ahbap_done', []); var k = game + ':' + key;
  if (done.indexOf(k) !== -1) return; done.push(k); store('ahbap_done', JSON.stringify(done.slice(-200)));
  var L = localStats(); L[game] = L[game] || { played: 0, wins: 0 }; L[game].played++; if (won) L[game].wins++; store('ahbap_local', JSON.stringify(L));
  var gain = won ? 40 : 10;
  if (A.token) call({ action: 'record', token: A.token, game: game, key: key, won: !!won }).then(setSession).catch(function(){});
  else refreshCache();
  A.flash((won ? '🏆 Kazandın! ' : '🎲 Oyun bitti. ') + '+' + gain + ' XP' + (A.token ? '' : ' · Giriş yaparsan kaydedilir'));
};
A.flash = function(msg){
  var t = el('div', { style: 'position:fixed;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9999;background:linear-gradient(90deg,#f1c86b,#ff8a5c);color:#2a1d05;font:800 14px Inter,system-ui,sans-serif;padding:10px 16px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.4);transition:opacity .4s', text: msg });
  document.body.appendChild(t); setTimeout(function(){ t.style.opacity = '0'; }, 3500); setTimeout(function(){ t.remove(); }, 4000);
};

// ---- Google girişi ----
var gisLoaded = null, cfg = null;
function loadGis(){
  if (gisLoaded) return gisLoaded;
  gisLoaded = call({ action: 'config' }).then(function(c){
    cfg = c; if (!c.google) throw new Error('Google girişi henüz açılmadı');
    return new Promise(function(res, rej){ var s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = res; s.onerror = function(){ rej(new Error('Google yüklenemedi')); }; document.head.appendChild(s); });
  }).then(function(){
    google.accounts.id.initialize({ client_id: cfg.google, callback: function(r){ call({ action: 'google', credential: r.credential }).then(function(j){ setSession(j); A.flash('👋 Hoş geldin ' + j.user.name + '!'); A.openProfile(); }).catch(function(e){ alert('Giriş yapılamadı: ' + e.message); }); }, ux_mode: 'popup' });
  });
  gisLoaded.catch(function(){ gisLoaded = null; });
  return gisLoaded;
}

// ---- Profil penceresi ----
function modal(){
  var m = document.getElementById('pm');
  if (!m){ m = el('div', { class: 'modal hidden', id: 'pm' }, [ el('div', { class: 'inner', id: 'pmi' }) ]); document.body.appendChild(m); }
  if (!m._b){ m._b = 1; m.addEventListener('click', function(e){ if (e.target === m) m.classList.add('hidden'); }); }
  return m;
}
A.openProfile = function(){
  var m = modal(), box = document.getElementById('pmi'); box.innerHTML = '';
  var list = mergedStats(), t = totals(list), xp = A.xp(), lv = level(xp), u = A.user;
  box.appendChild(el('div', { class: 'hd' }, [ el('b', { text: u ? '👤 Profilim' : '👤 Misafir oyuncu' }), el('button', { class: 'btn', text: 'Kapat', onclick: function(){ m.classList.add('hidden'); } }) ]));
  var av = u && u.picture ? el('img', { class: 'av', src: u.picture, referrerpolicy: 'no-referrer', alt: '' }) : el('div', { class: 'av', text: u ? u.name[0].toUpperCase() : '🙂' });
  box.appendChild(el('div', { class: 'pfh' }, [ av, el('div', { style: 'flex:1;min-width:0' }, [
    el('div', { style: 'font-size:20px;font-weight:900', text: u ? u.name : (store('fetih_name') || 'Misafir') }),
    el('div', { style: 'color:#f1c86b;font-weight:800;font-size:13px', text: 'Seviye ' + lv.l + ' · ' + title(lv.l) + ' · ' + xp + ' XP' }),
    el('div', { class: 'lvl' }, [ el('i', { style: 'width:' + Math.round(lv.p * 100) + '%' }) ]),
    el('div', { style: 'color:#a19cae;font-size:12px;margin-top:4px', text: 'Sonraki seviyeye ' + lv.next + ' XP' }) ]) ]));
  box.appendChild(el('div', { class: 'sgrid' }, [ el('div', null, [ el('b', { text: t.played }), el('small', { text: 'Oyun' }) ]), el('div', null, [ el('b', { text: t.wins }), el('small', { text: 'Galibiyet' }) ]), el('div', null, [ el('b', { text: t.played ? Math.round(100 * t.wins / t.played) + '%' : '—' }), el('small', { text: 'Kazanma' }) ]) ]));
  box.appendChild(el('b', { text: '🏅 Rozetler' }));
  box.appendChild(el('div', { class: 'badges' }, badges(list).map(function(b){ return el('span', { class: b.on ? '' : 'off', text: b.i + ' ' + b.n }); })));
  if (list.length){
    var tb = el('table', { class: 'gstats' }); tb.appendChild(el('tr', null, [ el('td', { text: 'Oyun' }), el('td', { text: 'Oynadı' }), el('td', { text: 'Kazandı' }) ]));
    list.slice().sort(function(a, b){ return b.played - a.played; }).forEach(function(s){ tb.appendChild(el('tr', null, [ el('td', { text: (ICONS[s.game] || '🎮') + ' ' + (NAMES[s.game] || s.game) }), el('td', { text: s.played }), el('td', { text: s.wins }) ])); });
    box.appendChild(el('div', { style: 'margin-top:14px' }, [ el('b', { text: '📊 Oyunlarım' }), tb ]));
  }
  var si = el('div', { class: 'signin' });
  if (u){
    si.appendChild(el('button', { class: 'btn', text: '✏️ Adımı değiştir', onclick: function(){ var n = prompt('Yeni adın:', u.name); if (n && n.trim()) call({ action: 'rename', token: A.token, name: n.trim() }).then(function(j){ setSession(j); A.openProfile(); }).catch(function(e){ alert(e.message); }); } }));
    si.appendChild(el('button', { class: 'btn', text: '🚪 Çıkış yap', onclick: function(){ A.logout(); A.openProfile(); } }));
  } else {
    si.appendChild(el('div', { style: 'color:#a19cae;font-size:13px;line-height:1.4;margin-top:6px', text: 'Google ile giriş yaparsan kazandığın oyunlar, seviyen ve rozetlerin kaydedilir; telefonu değiştirsen de kaybolmaz. Giriş yapmadan da oynamaya devam edebilirsin.' }));
    var gb = el('div', { id: 'gbtn', style: 'display:flex;justify-content:center;min-height:44px' });
    si.appendChild(gb);
    loadGis().then(function(){ gb.innerHTML = ''; google.accounts.id.renderButton(gb, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'tr', width: 280 }); })
      .catch(function(e){ gb.innerHTML = ''; gb.appendChild(el('button', { class: 'g', disabled: 'disabled', style: 'opacity:.6', text: 'Google ile giriş · ' + (/fetch/i.test(e.message) ? 'bağlantı kurulamadı' : e.message) })); });
  }
  box.appendChild(si);
  m.classList.remove('hidden');
};

// ---- Ana sayfa bağlantısı ----
A.initHub = function(){
  var acct = document.getElementById('acct');
  function head(){
    acct.innerHTML = ''; var u = A.user, lv = level(A.xp());
    var b = el('button', { class: 'me', onclick: A.openProfile }, [ u && u.picture ? el('img', { src: u.picture, referrerpolicy: 'no-referrer', alt: '' }) : el('span', { class: 'ini', text: u ? u.name[0].toUpperCase() : '🙂' }), el('span', { text: u ? u.name + ' · Sv ' + lv.l : 'Giriş yap' }) ]);
    acct.appendChild(b);
    if (window.renderGames) window.renderGames();
  }
  function board(){
    var bx = document.getElementById('board'); if (!bx) return;
    call({ action: 'board' }).then(function(j){
      bx.innerHTML = ''; if (!j.board || !j.board.length) return;
      bx.appendChild(el('h3', { text: '🏆 Masanın efsaneleri' }));
      var tb = el('table', { class: 'lb' });
      j.board.forEach(function(r, i){ tb.appendChild(el('tr', null, [ el('td', null, [ (i < 3 ? ['🥇', '🥈', '🥉'][i] : (i + 1) + '.') + ' ', r.picture ? el('img', { src: r.picture, referrerpolicy: 'no-referrer', alt: '' }) : el('span', { class: 'ini', text: r.name[0] }), r.name ]), el('td', { text: 'Sv ' + level(r.xp).l + ' · ' + r.xp + ' XP' }) ])); });
      bx.appendChild(tb);
    }).catch(function(){});
  }
  A.onChange = function(){ head(); };
  refreshCache(); head(); board(); A.refresh();
};
refreshCache();
})();
