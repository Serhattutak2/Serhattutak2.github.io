/* Ahbap Masası — uygulama içi küçük köprü (sadece iPhone uygulamasında yüklenir) */
(function(){
  window.AHBAP_WEB = 'https://fetih-oyun.onrender.com';
  var C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  var P = C.Plugins || {};
  document.documentElement.classList.add('native-app');
  // iPhone'da titreşim: Haptics ile
  try { navigator.vibrate = function(ms){ try { P.Haptics && P.Haptics.impact({ style: (Array.isArray(ms) ? 60 : ms) > 50 ? 'HEAVY' : 'MEDIUM' }); } catch(e){} return true; }; } catch(e){}
  try { P.StatusBar && P.StatusBar.setStyle({ style: 'DARK' }); } catch(e){}
  // Dış bağlantılar (WhatsApp paylaşımı vb.) sistemde açılsın
  document.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var h = a.getAttribute('href') || '';
    if (/^https?:/i.test(h) && h.indexOf(window.AHBAP_WEB) !== 0){ e.preventDefault(); window.open(h, '_blank'); }
  }, true);
})();
