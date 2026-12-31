export type Locale = 'en' | 'tr';

export interface Translations {
  play: string;
  shipyard: string;
  log: string;
  chooseWorld: string;
  allWorldsUnlocked: string;
  unlockSwampHint: string;
  unlockArcticHint: string;
  best: string;
  wave: string;
  worldDescCove: string;
  worldDescSwamp: string;
  worldDescArctic: string;
  hintTouchDrag: string;
  hintTouchDash: string;
  hintMove: string;
  hintDash: string;
  hintFire: string;
  hintBlast: string;
  hintPause: string;
  dash: string;
  blast: string;
  blastReady: string;
  slowed: string;
  chilled: string;
  left: string;
  coveClear: string;
  bayouClear: string;
  glacierClear: string;
  upgrade: string;
  upgrades: string;
  paused: string;
  audioLevels: string;
  muted: string;
  muteAll: string;
  soundEffects: string;
  backgroundMusic: string;
  comfort: string;
  shakeOn: string;
  shakeOff: string;
  screenShake: string;
  autoFire: string;
  autoFireOn: string;
  autoFireOff: string;
  language: string;
  activeUpgrades: string;
  resume: string;
  restart: string;
  titleScreen: string;
  hullLost: string;
  newBestScore: string;
  score: string;
  maxCombo: string;
  dodges: string;
  cleared: string;
  beacons: string;
  rescues: string;
  rescuePickup: string;
  rescueDock: string;
  rescueExpired: string;
  watchAdRevive: string;
  loadingAd: string;
  playAgain: string;
  pleaseWait: string;
  newMedals: string;
  topRuns: string;
  nextGoal: string;
  captainsBlessing: string;
  waveCleared: string;
  chooseUpgradeHint: string;
  reroll: string;
  rerollsLeft: string;
  phase2: string;
  unlocked: string;
  done: string;
  previewLocked: string;
  captainsLog: string;
  medals: string;
  records: string;
  noRecordsYet: string;
  lifetimeStats: string;
  totalRuns: string;
  totalSunk: string;
  totalDodges: string;
  bestGrade: string;
  kegsPopped: string;
  skiffsSunk: string;
  medalUnlocked: string;
  hull: string;
  sail: string;
  pennant: string;
  trim: string;
  wake: string;
  allTimeRank: string;
  bossWavePrefix: string;
  miniBossPrefix: string;
  secondWind: string;
  rankLabel: string;
}

const EN: Translations = {
  play: 'Play',
  shipyard: 'Shipyard',
  log: 'Log',
  chooseWorld: 'Choose world',
  allWorldsUnlocked: 'All 3 worlds unlocked',
  unlockSwampHint: 'Beat Wave 10 boss to unlock Bayou Swamp',
  unlockArcticHint: 'Beat Wave 20 boss to unlock Antarctic Drift',
  best: 'Best',
  wave: 'Wave',
  worldDescCove:
    'Sail your sloop past pirate raiders and twin-flintlock brigs, shatter powder kegs, and conquer Captain Ironbeard.',
  worldDescSwamp:
    'Dodge venomous vipers and bayou gators, burst toxic spore pods, silence Voodoo Skiffs, and face King Snapjaw.',
  worldDescArctic:
    'Brave the Antarctic Drift, shatter frost crystals against Apex Orcas and Walruses, and topple King Nanook.',
  hintTouchDrag: 'Drag to Sail & Auto-Fire',
  hintTouchDash: 'Tap Dash to Splash',
  hintMove: 'WASD / Arrows Move',
  hintDash: 'Space Dash',
  hintFire: 'Click / F Fire',
  hintBlast: 'E Blast',
  hintPause: 'P Pause',
  dash: 'Dash',
  blast: 'Blast',
  blastReady: 'Blast [E]',
  slowed: 'Slowed',
  chilled: 'Chilled',
  left: 'Left',
  coveClear: 'Cove Clear',
  bayouClear: 'Bayou Clear',
  glacierClear: 'Glacier Clear',
  upgrade: 'Upgrade',
  upgrades: 'Upgrades',
  paused: 'Paused',
  audioLevels: 'Audio Levels',
  muted: 'Muted',
  muteAll: 'Mute All',
  soundEffects: 'Sound Effects',
  backgroundMusic: 'Background Music',
  comfort: 'Comfort',
  shakeOn: 'Shake On',
  shakeOff: 'Shake Off',
  screenShake: 'Screen Shake',
  autoFire: 'Auto-Fire',
  autoFireOn: 'Auto On',
  autoFireOff: 'Auto Off',
  language: 'Language',
  activeUpgrades: 'Active Blessings',
  resume: 'Resume',
  restart: 'Restart',
  titleScreen: 'Title Screen',
  hullLost: 'Hull Lost',
  newBestScore: 'New Best Score',
  score: 'Score',
  maxCombo: 'Max Combo',
  dodges: 'Dodges',
  cleared: 'Cleared',
  beacons: 'Beacons',
  rescues: 'Rescued',
  rescuePickup: 'SOS · Pick up',
  rescueDock: 'Reach port',
  rescueExpired: 'Signal lost',
  watchAdRevive: 'Watch Ad · Revive (3 HP)',
  loadingAd: 'Loading Ad...',
  playAgain: 'Play Again',
  pleaseWait: 'Please Wait...',
  newMedals: 'Medals Unlocked',
  topRuns: 'Top Voyages',
  nextGoal: 'Next Unlock',
  captainsBlessing: "Captain's Blessing",
  waveCleared: 'Cleared',
  chooseUpgradeHint: 'Choose one upgrade for your sloop (keys 1–3)',
  reroll: 'Reroll',
  rerollsLeft: 'left',
  phase2: 'Phase 2',
  unlocked: 'unlocked',
  done: 'Done',
  previewLocked: 'Previewing locked item',
  captainsLog: "Captain's Log",
  medals: 'Medals',
  records: 'Records',
  noRecordsYet: 'Finish a voyage to record your first log entry.',
  lifetimeStats: 'Lifetime Stats',
  totalRuns: 'Voyages',
  totalSunk: 'Enemies Sunk',
  totalDodges: 'Perfect Dodges',
  bestGrade: 'Best Grade',
  kegsPopped: 'Sea Props Triggered',
  skiffsSunk: 'Loot Skiffs Sunk',
  medalUnlocked: 'Medal Earned!',
  hull: 'Hull',
  sail: 'Sail',
  pennant: 'Pennant',
  trim: 'Trim',
  wake: 'Wake',
  allTimeRank: 'All-Time',
  bossWavePrefix: 'BOSS',
  miniBossPrefix: 'MINI-BOSS',
  secondWind: 'Second Wind!',
  rankLabel: 'Lv',
};

const TR: Translations = {
  play: 'Oyna',
  shipyard: 'Tersane',
  log: 'Defter',
  chooseWorld: 'Dünya seç',
  allWorldsUnlocked: '3 dünyanın tamamı açık',
  unlockSwampHint: "Bataklık için 10. dalgadaki kaptanı yen",
  unlockArcticHint: "Buz Denizi için 20. dalgadaki timsahı yen",
  best: 'Rekor',
  wave: 'Dalga',
  worldDescCove:
    'Teknenle korsan akıncılarını ve ikiz toplu brikleri aş, barut fıçılarını patlat ve Kaptan Ironbeard’i alt et.',
  worldDescSwamp:
    'Zehirli engereklerden ve bataklık timsahlarından kaç, spor keselerini patlat ve Kral Snapjaw ile yüzleş.',
  worldDescArctic:
    'Antarctic Drift’e açıl, buz kristallerini kırıp orkaları dondur ve Kral Nanook’u devir.',
  hintTouchDrag: 'Sürükle ve otomatik ateş et',
  hintTouchDash: 'Hızlanmak için Atıl’a dokun',
  hintMove: 'WASD veya yön tuşlarıyla hareket et',
  hintDash: 'Boşluk ile atıl',
  hintFire: 'Tıkla veya F ile ateş et',
  hintBlast: 'E ile yaylım ateşi',
  hintPause: 'P ile duraklat',
  dash: 'Atıl',
  blast: 'Yaylım',
  blastReady: 'Yaylım [E]',
  slowed: 'Yavaşladı',
  chilled: 'Üşüdü',
  left: 'Kaldı',
  coveClear: 'Koy Temiz',
  bayouClear: 'Bataklık Temiz',
  glacierClear: 'Buzul Temiz',
  upgrade: 'Yükseltme',
  upgrades: 'Yükseltme',
  paused: 'Duraklatıldı',
  audioLevels: 'Ses Düzeyleri',
  muted: 'Sessiz',
  muteAll: 'Tümünü Sustur',
  soundEffects: 'Ses Efektleri',
  backgroundMusic: 'Arka Plan Müziği',
  comfort: 'Konfor',
  shakeOn: 'Sarsıntı Açık',
  shakeOff: 'Sarsıntı Kapalı',
  screenShake: 'Ekran Sarsıntısı',
  autoFire: 'Otomatik Ateş',
  autoFireOn: 'Oto Açık',
  autoFireOff: 'Oto Kapalı',
  language: 'Dil',
  activeUpgrades: 'Etkin güçler',
  resume: 'Devam Et',
  restart: 'Yeniden Başla',
  titleScreen: 'Ana Menü',
  hullLost: 'Gemi Battı',
  newBestScore: 'Yeni rekor!',
  score: 'Skor',
  maxCombo: 'Maks Kombo',
  dodges: 'Sıyrılma',
  cleared: 'Batırılan',
  beacons: 'Fener',
  rescues: 'Kurtarılan',
  rescuePickup: 'SOS · Tekneye al',
  rescueDock: 'Limana götür',
  rescueExpired: 'Sinyal kesildi',
  watchAdRevive: 'Reklam İzle · Diril (3 Can)',
  loadingAd: 'Reklam Yükleniyor...',
  playAgain: 'Tekrar Oyna',
  pleaseWait: 'Bekleyin...',
  newMedals: 'Kazanılan Madalyalar',
  topRuns: 'En İyi Seferler',
  nextGoal: 'Sonraki Hedef',
  captainsBlessing: 'Kaptan Nimeti',
  waveCleared: 'Tamamlandı',
  chooseUpgradeHint: 'Teknen için bir yükseltme seç (tuşlar 1–3)',
  reroll: 'Yenile',
  rerollsLeft: 'hak',
  phase2: 'Aşama 2',
  unlocked: 'açık',
  done: 'Tamam',
  previewLocked: 'Kilitli görünüm önizleniyor',
  captainsLog: 'Seyir Defteri',
  medals: 'Madalyalar',
  records: 'Rekorlar',
  noRecordsYet: 'İlk kaydını oluşturmak için bir sefer tamamla.',
  lifetimeStats: 'Toplam İstatistikler',
  totalRuns: 'Sefer',
  totalSunk: 'Batırılan Düşman',
  totalDodges: 'Kusursuz Sıyrılma',
  bestGrade: 'En İyi Not',
  kegsPopped: 'Tetiklenen Nesne',
  skiffsSunk: 'Batırılan Hazine Gemisi',
  medalUnlocked: 'Madalya Kazanıldı!',
  hull: 'Gövde',
  sail: 'Yelken',
  pennant: 'Flama',
  trim: 'Detay',
  wake: 'İz',
  allTimeRank: 'Sıralama',
  bossWavePrefix: 'BOSS',
  miniBossPrefix: 'MİNİ-BOSS',
  secondWind: 'İkinci Rüzgar!',
  rankLabel: 'Sv',
};

const DICTIONARIES: Record<Locale, Translations> = {
  en: EN,
  tr: TR,
};

export function getTranslations(locale: Locale): Translations {
  return DICTIONARIES[locale] ?? EN;
}

export function detectDefaultLocale(navLang?: string): Locale {
  if (!navLang) return 'en';
  return navLang.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function parseLocale(raw: string | null | undefined): Locale {
  if (raw === 'tr' || raw === 'en') return raw;
  return 'en';
}
