/* Renk Kartı — özgün kart çizimleri (SVG) */
(function(){
'use strict';
var COL = { r: ['#ff5a4e', '#d4231c', '#8e110c'], y: ['#ffd84a', '#f2b705', '#9c6b00'], g: ['#4fd27a', '#1f9a48', '#0b5a26'], b: ['#4aa3ff', '#1666d1', '#0a3a82'] };
var cache = {};
function grad(id, c){ return '<radialGradient id="' + id + '" cx="30%" cy="22%" r="95%"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".55" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></radialGradient>'; }
function defs(){
  return '<defs>' + grad('rkr', COL.r) + grad('rky', COL.y) + grad('rkg', COL.g) + grad('rkb', COL.b)
    + '<radialGradient id="rkk" cx="30%" cy="20%" r="100%"><stop offset="0" stop-color="#3a3550"/><stop offset=".6" stop-color="#16131f"/><stop offset="1" stop-color="#050408"/></radialGradient>'
    + '<linearGradient id="rkgl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>';
}
var OV = 'transform="rotate(28 125 175)"';
function oval(fill, extra){ return '<ellipse cx="125" cy="175" rx="84" ry="132" ' + OV + ' fill="' + fill + '"' + (extra || '') + '/>'; }
function txt(t, x, y, size, fill, stroke, rot){
  return '<text x="' + x + '" y="' + y + '" font-family="Arial Black,Arial,Helvetica,sans-serif" font-weight="900" font-size="' + size + '" text-anchor="middle" dominant-baseline="central" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (size / 14).toFixed(1) + '" paint-order="stroke" stroke-linejoin="round"' + (rot ? ' transform="rotate(180 ' + x + ' ' + y + ')"' : '') + '>' + t + '</text>';
}
// simgeler (merkez 0,0, yaklaşık 100 birim)
function skip(fill, sw){ return '<circle r="40" fill="none" stroke="' + fill + '" stroke-width="' + sw + '"/><line x1="-28" y1="28" x2="28" y2="-28" stroke="' + fill + '" stroke-width="' + sw + '" stroke-linecap="round"/>'; }
function rev(fill){ return '<g fill="' + fill + '"><path d="M-30 6 L-30 -18 Q-30 -34 -14 -34 L14 -34 L14 -50 L42 -26 L14 -2 L14 -18 L-14 -18 L-14 6 Z"/><path d="M30 -6 L30 18 Q30 34 14 34 L-14 34 L-14 50 L-42 26 L-14 2 L-14 18 L14 18 L14 -6 Z"/></g>'; }
function mini(x, y, r, fill){ return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><rect x="-22" y="-32" width="44" height="64" rx="7" fill="#fff"/><rect x="-18" y="-28" width="36" height="56" rx="5" fill="' + fill + '"/></g>'; }
function sym(c, col, inOval){
  var v = c.slice(1), f = 'url(#rk' + col + ')';
  if (/^\d$/.test(v)) return txt(v, 125, 178, 150, f, '#1a1a1a');
  var g = '<g transform="translate(125 175)">';
  if (v === 'S') return g + '<g stroke-opacity="1">' + skip('#1a1a1a', 26) + skip(COL[col][1], 16) + '</g></g>';
  if (v === 'R') return g + '<g transform="rotate(-28) scale(1.25)">' + '<g transform="translate(3 4)">' + rev('rgba(0,0,0,.35)') + '</g>' + rev(COL[col][1]) + '</g></g>';
  if (v === 'D') return g + '<g transform="scale(1.7)">' + mini(-14, 8, -12, '#1a1a1a') + mini(-12, 10, -12, COL[col][1]) + mini(14, -8, 10, '#1a1a1a') + mini(16, -6, 10, COL[col][1]) + '</g></g>';
  return '';
}
function corner(c){ var v = c.slice(1); return /^\d$/.test(v) ? v : v === 'D' ? '+2' : v === 'S' ? '\u2298' : '\u21c4'; }
function cornerSvg(t, x, y, rot){
  if (t === '\u2298') return '<g transform="translate(' + x + ' ' + y + ') scale(.42)' + (rot ? ' rotate(180)' : '') + '">' + skip('#1a1a1a', 26) + skip('#fff', 15) + '</g>';
  if (t === '\u21c4') return '<g transform="translate(' + x + ' ' + y + ') scale(.5)' + (rot ? ' rotate(180)' : '') + '"><g transform="rotate(-28)">' + rev('#fff') + '</g></g>';
  return txt(t, x, y, t.length > 1 ? 34 : 44, '#fff', '#1a1a1a', rot);
}
function frame(fill){ return '<rect x="2" y="2" width="246" height="346" rx="24" fill="#fff"/><rect x="14" y="14" width="222" height="322" rx="16" fill="' + fill + '"/>'; }
function gloss(){ return '<path d="M14 30 Q14 14 30 14 L170 14 Q90 120 14 210 Z" fill="url(#rkgl)"/>'; }
function wildOval(){
  var cx = 125, cy = 175, rx = 84, ry = 132, cols = ['r', 'b', 'y', 'g'], s = '<g ' + OV + '>';
  for (var q = 0; q < 4; q++){
    var a0 = q * Math.PI / 2, a1 = a0 + Math.PI / 2;
    s += '<path d="M' + cx + ' ' + cy + ' L' + (cx + rx * Math.cos(a0)).toFixed(1) + ' ' + (cy + ry * Math.sin(a0)).toFixed(1) + ' A' + rx + ' ' + ry + ' 0 0 1 ' + (cx + rx * Math.cos(a1)).toFixed(1) + ' ' + (cy + ry * Math.sin(a1)).toFixed(1) + ' Z" fill="url(#rk' + cols[q] + ')"/>';
  }
  return s + '<ellipse cx="125" cy="175" rx="84" ry="132" fill="none" stroke="#fff" stroke-width="6"/></g>';
}
function svg(c){
  var s = '<svg viewBox="0 0 250 350" xmlns="http://www.w3.org/2000/svg">';
  if (!c){
    s += frame('url(#rkk)') + oval('#d4231c', ' stroke="#ffd84a" stroke-width="5"')
      + '<g transform="rotate(-28 125 175)">' + txt('RENK', 125, 175, 62, '#ffd84a', '#1a1a1a') + '</g>' + gloss();
    return s + '</svg>';
  }
  if (c === 'W' || c === 'W4'){
    s += frame('url(#rkk)') + wildOval();
    if (c === 'W4') s += '<g transform="translate(125 178) scale(1.35)">' + mini(-30, 8, -18, COL.b[1]) + mini(-10, -4, -6, COL.y[1]) + mini(10, -4, 6, COL.r[1]) + mini(30, 8, 18, COL.g[1]) + '</g>';
    var ct = c === 'W4' ? '+4' : '\u2605';
    s += cornerSvg(ct, 44, 50) + cornerSvg(ct, 206, 300, true) + gloss();
    return s + '</svg>';
  }
  var col = c[0], t = corner(c);
  s += frame('url(#rk' + col + ')') + oval('#fff') + sym(c, col) + cornerSvg(t, 44, 50) + cornerSvg(t, 206, 300, true) + gloss();
  return s + '</svg>';
}
function card(c, cls){
  var d = document.createElement('div');
  d.className = 'pc rkc' + (cls ? ' ' + cls : '') + (c ? '' : ' back');
  d.innerHTML = cache[c || '_'] || (cache[c || '_'] = svg(c));
  if (c) d.setAttribute('data-c', c);
  return d;
}
var css = '.pc.rkc{background:none!important;border:0!important;padding:0;border-radius:calc(var(--cw,80px)*.1);box-shadow:0 2px 0 rgba(0,0,0,.18),0 8px 16px rgba(0,0,0,.45)}.pc.rkc>svg{display:block;width:100%;height:100%}';
var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
function addDefs(){ if (document.getElementById('rkdefs')) return; var d = document.createElement('div'); d.id = 'rkdefs'; d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none'; d.innerHTML = '<svg width="0" height="0" xmlns="http://www.w3.org/2000/svg">' + defs() + '</svg>'; document.body.insertBefore(d, document.body.firstChild); }
if (document.body) addDefs(); else document.addEventListener('DOMContentLoaded', addDefs);
window.RenkCards = { card: card, svg: svg, COL: COL };
})();
