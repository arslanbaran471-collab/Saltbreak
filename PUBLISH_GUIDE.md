# Saltbreak — HTML5 Oyun Portalları Yayınlama Rehberi

Bu proje **tamamen çevrimdışı (sıfır harici font/görsel/ses isteği)** ve **göreli dosya yollarıyla (`./assets/...`)** çalışacak şekilde hazırlandı. Ayrıca `src/game/portal.ts` adaptörü sayesinde **YouTube Playables**, **CrazyGames** ve **Poki** üzerinde çalıştığında ilgili SDK event'lerini otomatik olarak bağlar; diğer sitelerde ise `localStorage` ile sorunsuz çalışır.

## 1) Hazır Paket Oluşturma (itch.io, Newgrounds, vb.)

```bash
npm run build
```

Oluşan `dist/` klasörünün **içindeki** dosyaları (`index.html` ve `assets/`) sıkıştır:
- **Hazır dosya:** `saltbreak-html5.zip` (proje kök dizininde de oluşturuldu!)

### itch.io / Newgrounds
1. Yeni bir HTML5 projesi oluştur.
2. `saltbreak-html5.zip` dosyasını yükle ve **"This file will be played in the browser"** seçeneğini işaretle.
3. Önerilen görünüm boyutu: `1280 × 720` (veya *Fullscreen button* + *Mobile friendly* açık).

## 2) YouTube Playables (YT Oyunları)
- Proje dış internet bağlantısı yapmadığı için YouTube Playables kurallarına uyumludur.
- `firstFrameReady`, `gameReady`, `onPause`, `onResume`, `isAudioEnabled`, `onAudioEnabledChange`, `sendScore`, `loadData` ve `saveData` çağrıları zaten `src/game/portal.ts` içinde hazırdır.
- YouTube Playables partner hesabından onay aldıktan sonra kendi `index.html` `<head>` kısmına YouTube'un verdiği resmi `ytgame.js` script etiketini ekleyip `npm run build` ile yeniden zip oluşturman yeterlidir.

## 3) CrazyGames / Poki
- Geliştirici portalına oyunu gönderip onay aldıktan sonra ilgili portalın kendi SDK `<script>` etiketini `index.html` `<head>` bölümüne ekle ve `npm run build` çalıştır.
- `gameplayStart`, `gameplayStop`, `happytime` (boss zaferi), `gameLoadingFinished` ve bulut kayıt (`CrazyGames.SDK.data`) çağrıları otomatik devreye girer.
