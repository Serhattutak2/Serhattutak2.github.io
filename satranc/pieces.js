/* Satranç taşları — özgün SVG çizimleri */
(function(){
var BASE = '<path d="M11 39h23v-3.2c0-1.2-1-2.2-2.2-2.2H13.2c-1.2 0-2.2 1-2.2 2.2z"/><path d="M13.5 33.6h18l-1.2-3H14.7z"/>';
var P = {
  p: BASE + '<path d="M16.5 30.6c1.6-4.6 3.2-7.6 3.6-11.2h4.8c.4 3.6 2 6.6 3.6 11.2z"/><path d="M18 19.6h9l-1.4-2.4h-6.2z"/><circle cx="22.5" cy="12.8" r="5"/>',
  r: BASE + '<path d="M15.2 30.6l1.4-14.4h11.8l1.4 14.4z"/><path d="M14 16.4h17v-2.2H14z"/><path d="M14 14.4V8.2h3.6v2.6h2.6V8.2h4.6v2.6h2.6V8.2H31v6.2z"/>',
  b: BASE + '<path d="M16 30.6c1.8-3.8 2.8-6.6 3-9.6h7c.2 3 1.2 5.8 3 9.6z"/><path d="M17.6 21.2h9.8l-.8-2h-8.2z"/><path d="M22.5 7.6c-4.4 3-6.6 6.4-6 9.4.3 1.4 1.6 2.4 3 2.4h6c1.4 0 2.7-1 3-2.4.6-3-1.6-6.4-6-9.4z"/><circle cx="22.5" cy="6" r="2.2"/><path class="cut" d="M21 12.6l4.6-3" />',
  n: BASE + '<path d="M14.6 30.6c.4-4.4 2.4-7.4 5.4-9.8-2.4.6-4.6 1.6-6.4 3.2-1.4 1.2-3.4.6-3.6-1.2-.2-1.4.4-2.6 1.4-3.6 2.4-2.6 4.6-5.2 5.8-8.8l.2-2.8 2.2 1.8 1.8-2.6 1.4 2.8c5.4.8 9.4 5.4 9.6 12.6.1 2.8-.4 5.6-1 8.4z"/><circle class="eye" cx="18.8" cy="14.2" r="1.2"/><path class="cut" d="M12.4 22.2l2.2-.6"/>',
  q: BASE + '<path d="M15.4 30.6l-2.6-15.2 4.8 7 1.6-9.6 3.3 9 3.3-9 1.6 9.6 4.8-7-2.6 15.2z"/><circle cx="12.8" cy="14" r="2.1"/><circle cx="17.6" cy="11.6" r="2.1"/><circle cx="22.5" cy="10.6" r="2.1"/><circle cx="27.4" cy="11.6" r="2.1"/><circle cx="32.2" cy="14" r="2.1"/>',
  k: BASE + '<path d="M15.6 30.6c-1.2-4-3.8-7.2-3.8-10.6 0-3 2.4-5 5.4-5 2.2 0 4.2 1.2 5.3 3.2 1.1-2 3.1-3.2 5.3-3.2 3 0 5.4 2 5.4 5 0 3.4-2.6 6.6-3.8 10.6z"/><path d="M21.3 4h2.4v3h3v2.4h-3V15h-2.4V9.4h-3V7h3z"/>'
};
var cache = {};
function svg(code){
  if (cache[code]) return cache[code];
  var w = code !== code.toLowerCase(), t = code.toLowerCase(), id = w ? 'pw' : 'pb';
  var fill = 'url(#' + id + ')', stroke = w ? '#3a2a14' : '#e9e2cf';
  cache[code] = '<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg"><g fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round">' + P[t].replace('class="cut"', 'fill="none"').replace('class="eye"', 'fill="' + stroke + '" stroke="none"') + '</g></svg>';
  return cache[code];
}
function defs(){ if (document.getElementById('cpdefs')) return; var d = document.createElement('div'); d.id = 'cpdefs'; d.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  d.innerHTML = '<svg width="0" height="0"><defs><linearGradient id="pw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".6" stop-color="#efe3c6"/><stop offset="1" stop-color="#c9b48a"/></linearGradient><linearGradient id="pb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5a5a66"/><stop offset=".5" stop-color="#26262e"/><stop offset="1" stop-color="#0b0b0f"/></linearGradient></defs></svg>';
  document.body.insertBefore(d, document.body.firstChild); }
if (document.body) defs(); else document.addEventListener('DOMContentLoaded', defs);
window.ChessPieces = { svg: svg };
})();
