# Saltbreak — Yayınlama ve Yasal Gelir Rehberi

Bu proje **tamamen çevrimdışı (sıfır harici font/görsel/ses isteği)** ve **göreli dosya yollarıyla (`./assets/...`)** çalışacak şekilde hazırlandı. `src/game/portal.ts` adaptörü **YouTube Playables**, **CrazyGames**, **Poki**, **GameDistribution** ve **GameMonetize** üzerinde çalıştığında ilgili SDK event'lerini ve reklam kancalarını otomatik olarak bağlar; diğer sitelerde (`itch.io`, `Newgrounds`, kendi siten) reklamsız ve temiz şekilde `localStorage` ile çalışır.

## Hazır Dosyalar
- **`saltbreak-html5.zip`**: Doğrudan HTML5 oyun sitelerine yüklenecek derlenmiş oyun paketi (`dist/` içeriği).
- **`promo/cover-16x9.jpg`**: Mağaza / portal yatay kapak görseli (16:9).
- **`promo/icon-1x1.jpg`**: Portal küçük resim / kare oyun ikonu (1:1).
- **`saltbreak-publish-kit.zip`**: Oyun paketi + kapak görselleri + bu rehberin bir arada bulunduğu tam gönderim seti.

## Otomatik Reklam ve Gelir Kancaları (`src/game/portal.ts`)
- **Ödüllü Reklam (`Watch Ad · Revive (3 HP)`):** Yalnızca ödüllü reklam destekleyen portallarda (CrazyGames, Poki, GameDistribution), oyun bittiğinde ve oyun başına en fazla **1 kez** görünür. Oyuncu izlerse 3 can + 2.6 sn kalkan ve temizlenmiş güvenli alanla devam eder.
- **Ara Reklam (Midgame / Interstitial):** Yeniden başlatma sırasında yalnızca en az **90 saniye** geçtiyse ve oyuncu en az **2. dalgaya** ulaştıysa ya da **35+ saniye** oynadıysa çalışır. Reklam süresince ses otomatik kapatılır ve oyun duraklatılır.
- **Bağımsız Siteler (`itch.io`, `Newgrounds`, YouTube):** Fake reklam veya rahatsız edici popup göstermez.

---

## Yasal Para Kazanma Platformları

### 1) CrazyGames (En Hızlı Başlangıç — Reklam Geliri Paylaşımı)
1. Geliştirici panelinde (`developer.crazygames.com`) hesap aç.
2. `saltbreak-html5.zip` dosyasını yükle, `promo/cover-16x9.jpg` ve `promo/icon-1x1.jpg` görsellerini ekle.
3. SDK olarak **CrazyGames HTML5 v3** `<script>` etiketini `index.html` `<head>` bölümüne ekleyip `npm run build` ile paketi yenile (`gameplayStart`, `gameplayStop`, `happytime`, `requestAd('midgame'|'rewarded')` ve bulut kayıt zaten bağlıdır).

### 2) Poki (Yüksek Trafik — Küratörlü Onay)
1. `developers.poki.com` üzerinden oyunu test için gönder.
2. Onay alırsan Poki'nin verdiği `<script>` etiketini `index.html` `<head>` bölümüne ekle ve `npm run build` çalıştır (`gameLoadingFinished`, `gameplayStart`, `gameplayStop`, `commercialBreak`, `rewardedBreak` hazırdır).

### 3) GameDistribution / GameMonetize (Çoklu Site Reklam Ağı)
1. Geliştirici hesabı oluşturup oyunu yükle.
2. Panelin verdiği `gdsdk` (GameDistribution) veya `sdk` (GameMonetize) script etiketini `index.html` `<head>` bölümüne ekleyip yeniden build al. Oyun tüm ağdaki sitelere dağılıp reklam geliri üretir.

### 4) itch.io (Doğrudan Satış / Bağış)
1. `itch.io` üzerinde yeni HTML5 projesi oluştur.
2. `saltbreak-html5.zip` yükle ve **"This file will be played in the browser"** kutusunu işaretle.
3. Fiyatı **"Paid"** veya **"$0 or donate"** yapıp `promo/cover-16x9.jpg` kapak görselini yükle.
4. Önerilen boyut: `1280 × 720`, Fullscreen + Mobile friendly açık.

### 5) YouTube Playables (Partner Onayı)
1. Partner onayı sonrası YouTube'un verdiği `ytgame.js` etiketini `index.html` `<head>` bölümüne ekle ve `npm run build` çalıştır (`firstFrameReady`, `gameReady`, `onPause`, `onResume`, `isAudioEnabled`, `sendScore`, `loadData`/`saveData` hazırdır).

### 6) HTML5 Kaynak Kodu / Lisans Satışı (CodeCanyon vb.)
- Oyunun kaynak kodunu, `saltbreak-html5.zip` ve `promo/` görselleriyle birlikte tek seferlik veya lisanslı olarak satabilirsin.

---

## Mağaza Başlık ve Açıklama Metni (Kopyala-Yapıştır)

**Title:** Saltbreak  
**Short Description (EN):**  
Sunlit arcade naval action! Dodge incoming fire, chain combos, unlock Captain's Blessings, and battle fierce bosses across Pirate Cove, Bayou Swamp, and Antarctic Drift.

**Full Description (EN):**  
Take command of your wooden sloop in **Saltbreak**, a fast-paced HTML5 harbor arena shooter. Sail across three distinct worlds—**Pirate Cove**, **Bayou Swamp**, and **Antarctic Drift**—each packed with unique enemies, venomous sea serpents, artillery mortars, and multi-phase bosses.

- Crisp arcade controls (`WASD`/Arrows, `Space` Dash, Click/`F` Fire, `E` Harbor Broadside Blast, `R` Reroll during Blessing draft)
- Mobile touch joystick & action buttons included + optional Auto-Fire accessibility toggle
- Interactive tactical Sea Props in every world (Powder Kegs, Venom Pods, Frost Crystals with freeze & shatter bonus)
- Golden Loot Skiff treasure events on waves 4, 8, 14, 18, ...
- 10 Captain's Blessings roguelite upgrades with 1 free reroll per draft & live build chips
- Captain's Log with 12 unlockable medals, lifetime stats, Top 5 voyages ledger, and medal-exclusive Shipyard cosmetics
- Live EN / TR language toggle & Shipyard locked-item preview
- Accessible Pause controls: separate SFX/Music volume sliders, Screen Shake intensity toggle, Auto-Fire & active build overview
- 100% offline-friendly procedural audio (with dynamic boss war-drums) and canvas visuals

**Kısa Açıklama (TR):**  
Güneşli denizlerde hızlı tempolu tekne savaşı! Ateşlerden sıyrıl, kombo yap, Captain's Blessings yükseltmeleriyle güçlen ve Pirate Cove, Bayou Swamp ile Antarctic Drift'in zorlu bosslarına meydan oku.

---

## GitHub Güncellemesi Notu
Bu çalışma alanı şu an bir Git deposuna (`.git`) bağlı olmadığı için GitHub otomatik güncellenemedi. AI Studio içindeki **GitHub** düğmesinden deponu bağlayıp son hali tek tıkla gönderebilirsin.

## İlerleyiş ve Dünya Kilitleri
- Tüm oyuncular **Pirate Cove · Dalga 1** ile başlar. **Bayou Swamp** Dalga 10 boss'unu geçince (Dalga 11), **Antarctic Drift** ise Dalga 20 boss'unu geçince (Dalga 21) açılır; 5., 15. ve 25. gibi ara dalgalarda mini-bosslar, her 10. dalgada ise ana dünya bossları çıkar.
