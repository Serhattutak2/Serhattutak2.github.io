# Ahbap Masası — iOS uygulaması

Arkadaşlarla online masa oyunları kataloğu (Cihan Fatihi, Şehirlerin Kralı, Vampir Köylü, Renk Kartı, Çiz Bil).

- Oyunların kendisi `fetih` dalındaki sitedir (https://fetih-oyun.onrender.com). Bu dal sadece iPhone sarmalayıcısını içerir.
- `mobile/` — Capacitor 8 iOS projesi (paket: `com.serhattutak.ahbapmasasi`)
- `tools/bundle.sh` — siteyi uygulamaya paketler (supabase yerel kopya, uygulama köprüsü `native.js`)
- `tools/make_icons.py` — simge ve açılış ekranı
- `store/metadata.json` — App Store metinleri (taslak)
- `.github/workflows/ios.yml` — her push'ta imzasız kontrol derlemesi. **App Store/TestFlight'a otomatik yükleme YOK**; sadece commit mesajında `[testflight]` olursa ve bu depoya ASC anahtarları eklenmişse yükler.
