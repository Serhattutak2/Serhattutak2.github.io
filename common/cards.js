/* Ahbap Masası — gerçekçi iskambil kartları (SVG). Kodlar: "10H", "QS", "AD" ... */
(function(){
'use strict';
var W = 250, H = 350;
var SUITP = {
  H: 'M50 92C22 68 2 48 2 28 2 13 13 3 27 3c10 0 18 6 23 15C55 9 63 3 73 3c14 0 25 10 25 25 0 20-20 40-48 64z',
  D: 'M50 2 91 50 50 98 9 50z',
  S: 'M50 3c11 19 48 38 48 60 0 15-11 24-24 24-9 0-16-5-20-11 1 10 6 17 16 22H30c10-5 15-12 16-22-4 6-11 11-20 11C13 87 2 78 2 63 2 41 39 22 50 3z',
  C: 'M50 4a21 21 0 0 1 17 33 21 21 0 1 1-14 34c1 10 6 18 17 25H30c11-7 16-15 17-25a21 21 0 1 1-14-34A21 21 0 0 1 50 4z'
};
var RED = '#c8102e', BLK = '#161616';
function col(s){ return s === 'H' || s === 'D' ? RED : BLK; }
function pip(s, x, y, size, flip){
  var sc = size / 100;
  return '<path d="' + SUITP[s] + '" fill="' + col(s) + '" transform="translate(' + (x - size / 2) + ' ' + (y - size / 2) + ')' + (flip ? ' rotate(180 ' + size / 2 + ' ' + size / 2 + ')' : '') + ' scale(' + sc + ')"/>';
}
var LAY = { // [sütun, satır 0..1]
  2: [[1, 0], [1, 1]], 3: [[1, 0], [1, .5], [1, 1]], 4: [[0, 0], [2, 0], [0, 1], [2, 1]],
  5: [[0, 0], [2, 0], [1, .5], [0, 1], [2, 1]], 6: [[0, 0], [2, 0], [0, .5], [2, .5], [0, 1], [2, 1]],
  7: [[0, 0], [2, 0], [1, .25], [0, .5], [2, .5], [0, 1], [2, 1]], 8: [[0, 0], [2, 0], [1, .25], [0, .5], [2, .5], [1, .75], [0, 1], [2, 1]],
  9: [[0, 0], [2, 0], [0, 1 / 3], [2, 1 / 3], [1, .5], [0, 2 / 3], [2, 2 / 3], [0, 1], [2, 1]],
  10: [[0, 0], [2, 0], [1, 1 / 6], [0, 1 / 3], [2, 1 / 3], [0, 2 / 3], [2, 2 / 3], [1, 5 / 6], [0, 1], [2, 1]]
};
function corner(r, s){
  var c = col(s), t = '<text x="0" y="0" font-family="Georgia,\'Times New Roman\',serif" font-weight="700" font-size="' + (r === '10' ? 40 : 46) + '" text-anchor="middle" fill="' + c + '" letter-spacing="' + (r === '10' ? -3 : 0) + '">' + r + '</text>';
  var one = '<g transform="translate(30 50)">' + t + pip(s, 0, 30, 30) + '</g>';
  return one + '<g transform="rotate(180 125 175)">' + one + '</g>';
}
// ---- Saray kartları: özgün, çift başlı (aynalı) çizim ----
var PAL = {
  K: { robe: '#c8102e', robe2: '#1d3f8f', trim: '#f2c230', hair: '#d9c9a6' },
  Q: { robe: '#1d3f8f', robe2: '#c8102e', trim: '#f2c230', hair: '#5a3a1e' },
  J: { robe: '#2f7d4f', robe2: '#c8102e', trim: '#f2c230', hair: '#8a5a2b' }
};
function figure(r, s){
  var p = PAL[r], o = '#1b1b1b', sk = '#f7d9b5';
  var g = '';
  // gövde / pelerin
  g += '<path d="M62 175 C66 140 84 128 104 124 L146 124 C166 128 184 140 188 175 Z" fill="' + p.robe + '" stroke="' + o + '" stroke-width="2.2"/>';
  g += '<path d="M104 124 L125 175 L146 124 Z" fill="' + p.robe2 + '" stroke="' + o + '" stroke-width="2"/>';
  for (var i = 0; i < 5; i++) g += '<path d="M' + (72 + i * 6) + ' 175 L' + (88 + i * 4) + ' ' + (140 + i * 2) + '" stroke="' + p.trim + '" stroke-width="3" opacity=".9"/>';
  for (var j = 0; j < 5; j++) g += '<path d="M' + (178 - j * 6) + ' 175 L' + (162 - j * 4) + ' ' + (140 + j * 2) + '" stroke="' + p.trim + '" stroke-width="3" opacity=".9"/>';
  g += '<path d="M98 126 Q125 142 152 126 L150 120 Q125 134 100 120 Z" fill="#fff" stroke="' + o + '" stroke-width="1.8"/>';
  for (var k = 0; k < 6; k++) g += '<circle cx="' + (104 + k * 8.4) + '" cy="' + (126 + Math.sin(k / 5 * Math.PI) * 6) + '" r="1.8" fill="' + o + '"/>';
  // boyun ve yüz
  g += '<rect x="117" y="108" width="16" height="16" fill="' + sk + '" stroke="' + o + '" stroke-width="1.6"/>';
  g += '<ellipse cx="125" cy="92" rx="21" ry="25" fill="' + sk + '" stroke="' + o + '" stroke-width="2"/>';
  // saç
  if (r === 'Q') g += '<path d="M103 92 C100 64 150 62 147 92 C150 110 146 122 152 126 C140 120 145 100 141 84 C132 76 118 76 109 84 C105 100 110 120 98 126 C104 120 100 110 103 92Z" fill="' + p.hair + '" stroke="' + o + '" stroke-width="1.6"/>';
  else g += '<path d="M104 88 C104 70 146 70 146 88 C140 80 110 80 104 88Z" fill="' + p.hair + '" stroke="' + o + '" stroke-width="1.6"/>';
  // gözler, kaşlar, ağız
  g += '<ellipse cx="117" cy="92" rx="2.4" ry="2" fill="' + o + '"/><ellipse cx="133" cy="92" rx="2.4" ry="2" fill="' + o + '"/>';
  g += '<path d="M112 86 Q117 83 121 86 M129 86 Q133 83 138 86" stroke="' + o + '" stroke-width="1.6" fill="none"/>';
  g += '<path d="M125 94 L123 101 L127 101" stroke="' + o + '" stroke-width="1.4" fill="none"/>';
  if (r === 'K'){ // sakal ve bıyık
    g += '<path d="M106 100 C108 118 116 126 125 127 C134 126 142 118 144 100 C138 108 132 110 125 110 C118 110 112 108 106 100Z" fill="' + p.hair + '" stroke="' + o + '" stroke-width="1.6"/>';
    g += '<path d="M115 104 Q125 99 135 104 Q125 107 115 104Z" fill="' + p.hair + '" stroke="' + o + '" stroke-width="1.3"/>';
  } else g += '<path d="M119 106 Q125 109 131 106" stroke="#a3322d" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="113" cy="99" r="3.4" fill="#f2a3a0" opacity=".55"/><circle cx="137" cy="99" r="3.4" fill="#f2a3a0" opacity=".55"/>';
  // taç / şapka
  if (r === 'K') g += '<path d="M101 74 L101 52 L112 62 L125 46 L138 62 L149 52 L149 74 Z" fill="' + p.trim + '" stroke="' + o + '" stroke-width="2"/><rect x="100" y="70" width="50" height="8" fill="' + p.robe + '" stroke="' + o + '" stroke-width="1.6"/><circle cx="125" cy="56" r="3.2" fill="' + p.robe2 + '"/>';
  else if (r === 'Q') g += '<path d="M104 72 L106 56 L115 64 L125 52 L135 64 L144 56 L146 72 Z" fill="' + p.trim + '" stroke="' + o + '" stroke-width="2"/><circle cx="125" cy="60" r="3" fill="' + p.robe + '"/><circle cx="110" cy="66" r="2" fill="#fff"/><circle cx="140" cy="66" r="2" fill="#fff"/>';
  else g += '<path d="M98 76 C100 58 150 58 152 76 Z" fill="' + p.robe2 + '" stroke="' + o + '" stroke-width="2"/><rect x="97" y="72" width="56" height="7" rx="3" fill="' + p.trim + '" stroke="' + o + '" stroke-width="1.6"/><path d="M148 66 C162 50 172 46 178 42 C170 54 162 62 150 70Z" fill="#fff" stroke="' + o + '" stroke-width="1.5"/>';
  // eşya: kral kılıç, kız çiçek, vale mızrak
  if (r === 'K') g += '<path d="M76 172 L76 108" stroke="#cfd6dc" stroke-width="5"/><path d="M76 172 L76 108" stroke="' + o + '" stroke-width="1" fill="none"/><rect x="66" y="112" width="20" height="5" fill="' + p.trim + '" stroke="' + o + '" stroke-width="1.4"/><circle cx="76" cy="106" r="4" fill="' + p.trim + '" stroke="' + o + '" stroke-width="1.3"/>';
  else if (r === 'Q') g += '<path d="M168 172 C168 150 170 138 172 128" stroke="#2f7d4f" stroke-width="3" fill="none"/><circle cx="172" cy="124" r="7" fill="' + p.robe2 + '" stroke="' + o + '" stroke-width="1.5"/><circle cx="172" cy="124" r="2.6" fill="' + p.trim + '"/><path d="M168 146 C160 142 158 136 160 132 C166 136 168 140 168 146Z" fill="#2f7d4f"/>';
  else g += '<path d="M176 174 L176 84" stroke="#8a5a2b" stroke-width="4"/><path d="M176 70 L183 86 L176 92 L169 86Z" fill="#cfd6dc" stroke="' + o + '" stroke-width="1.5"/>';
  // köşede küçük takım işareti
  g += pip(s, 70, 70, 22);
  return g;
}
function courtSVG(r, s){
  var fr = '<rect x="46" y="40" width="158" height="270" rx="6" fill="#fffaf0" stroke="' + col(s) + '" stroke-width="2.2"/>';
  var half = '<g transform="translate(125 175) scale(1.08) translate(-125 -170)">' + figure(r, s) + '</g>';
  return fr + half
    + '<g transform="rotate(180 125 175)">' + half + '</g>'
    + '<line x1="48" y1="175" x2="202" y2="175" stroke="' + col(s) + '" stroke-width="1.4" opacity=".6"/>';
}
function aceSVG(s){
  if (s === 'S') return '<circle cx="125" cy="175" r="72" fill="none" stroke="#161616" stroke-width="2" opacity=".25"/><circle cx="125" cy="175" r="64" fill="none" stroke="#161616" stroke-width="1" stroke-dasharray="3 4" opacity=".35"/>' + pip(s, 125, 172, 112);
  return pip(s, 125, 175, 96);
}
var CACHE = {};
function faceSVG(c){
  if (CACHE[c]) return CACHE[c];
  var r = c.slice(0, -1), s = c.slice(-1), inner = '';
  if (r === 'A') inner = aceSVG(s);
  else if (r === 'J' || r === 'Q' || r === 'K') inner = courtSVG(r, s);
  else {
    var n = +r, xs = [78, 125, 172];
    (LAY[n] || []).forEach(function(p){ var y = 70 + p[1] * 210; inner += pip(s, xs[p[0]], y, n >= 9 ? 44 : 48, p[1] > .5); });
  }
  var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet">'
    + '<defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f4efe2"/></linearGradient></defs>'
    + '<rect x="1.5" y="1.5" width="247" height="347" rx="20" fill="url(#pg)" stroke="#cfc6b2" stroke-width="2"/>'
    + inner + corner(r, s) + '</svg>';
  return CACHE[c] = svg;
}
function backSVG(theme){
  var key = 'back:' + (theme || 'red'); if (CACHE[key]) return CACHE[key];
  var t = { red: ['#9e1b22', '#c8333a', '#f3d28a'], blue: ['#173a7a', '#2a5bb0', '#f3d28a'], green: ['#145a3a', '#23865a', '#f3d28a'], wine: ['#5c1022', '#8c1d36', '#f3d28a'] }[theme || 'red'];
  var svg = '<svg viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg">'
    + '<defs><pattern id="bp' + theme + '" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="22" height="22" fill="' + t[0] + '"/><path d="M0 11H22M11 0V22" stroke="' + t[1] + '" stroke-width="4"/><circle cx="11" cy="11" r="3" fill="' + t[2] + '" opacity=".55"/></pattern></defs>'
    + '<rect x="1.5" y="1.5" width="247" height="347" rx="20" fill="#fff" stroke="#cfc6b2" stroke-width="2"/>'
    + '<rect x="16" y="16" width="218" height="318" rx="12" fill="url(#bp' + theme + ')"/>'
    + '<rect x="24" y="24" width="202" height="302" rx="9" fill="none" stroke="' + t[2] + '" stroke-width="2.5" opacity=".8"/>'
    + '<g transform="translate(125 175)"><circle r="40" fill="' + t[0] + '" stroke="' + t[2] + '" stroke-width="3"/>'
    + '<path d="M0 -26 L22 0 L0 26 L-22 0Z" fill="' + t[2] + '" opacity=".9"/><circle r="7" fill="' + t[0] + '"/></g></svg>';
  return CACHE[key] = svg;
}
var NAMES = { S: 'Maça', H: 'Kupa', D: 'Karo', C: 'Sinek' }, RN = { J: 'Vale', Q: 'Kız', K: 'Papaz', A: 'As' };
function make(c, cls, theme){
  var d = document.createElement('div');
  d.className = 'pc svgc' + (c ? (c.slice(-1) === 'H' || c.slice(-1) === 'D' ? ' r' : '') : ' back') + (cls ? ' ' + cls : '');
  d.innerHTML = c ? faceSVG(c) : backSVG(theme || AhbapCards.backTheme);
  if (c) d.title = NAMES[c.slice(-1)] + ' ' + (RN[c.slice(0, -1)] || c.slice(0, -1));
  return d;
}
var css = '.pc.svgc{background:none!important;border:0!important;padding:0;box-shadow:0 2px 0 rgba(0,0,0,.12),0 6px 14px rgba(0,0,0,.38);border-radius:calc(var(--cw)*.08);overflow:visible}'
  + '.pc.svgc>svg{display:block;width:100%;height:100%}.pc.svgc:after{display:none!important}.pc.svgc .tl,.pc.svgc .br,.pc.svgc .mid{display:none}';
var st = document.createElement('style'); st.textContent = css; (document.head || document.documentElement).appendChild(st);
// kart sesi
var AC = null;
function sound(kind, delay){
  try {
    if (window.__ahbapMuted) return;
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    var t = AC.currentTime + (delay || 0), sr = AC.sampleRate, len = kind === 'deal' ? .05 : .08;
    var b = AC.createBuffer(1, Math.floor(sr * len), sr), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, kind === 'deal' ? 3 : 4);
    var src = AC.createBufferSource(); src.buffer = b;
    var f = AC.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = kind === 'deal' ? 2600 : 1600;
    var g = AC.createGain(); g.gain.value = kind === 'deal' ? .35 : .55;
    src.connect(f); f.connect(g); g.connect(AC.destination); src.start(t);
  } catch(e){}
}
window.AhbapCards = { card: make, face: faceSVG, back: backSVG, backTheme: 'red', sound: sound,
  shuffle: function(){ for (var i = 0; i < 10; i++) sound('deal', i * .05 + Math.random() * .02); } };
})();
