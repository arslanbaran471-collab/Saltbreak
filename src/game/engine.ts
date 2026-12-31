import {
  compareGrades,
  createEmptyMetaProgress,
  evaluateRunMedals,
  getRunRank,
  MEDAL_MAP,
  MedalDef,
  MedalId,
  mergeMetaProgress,
  MetaProgress,
  parseMetaJson,
  recordTopRun,
} from './achievements';
import { clampVolume, SoundEffects } from './audio';
import {
  BoatCosmetics,
  DEFAULT_COSMETICS,
  getWakeOption,
  parseCosmeticsJson,
  sanitizeCosmetics,
} from './cosmetics';
import { detectDefaultLocale, getTranslations, Locale, parseLocale } from './i18n';
import { createRescue, stepRescue } from './rescue';
import {
  canOfferRewardedRevive,
  mergeSaveData,
  PortalBridge,
  shouldShowMidgameAd,
} from './portal';
import {
  activatePowerUp,
  angleLerp,
  applyDamageToPlayer,
  applyFreezeToEnemy,
  applySlowToPlayer,
  BOSS_NAMES,
  MINI_BOSS_NAMES,
  buildSpawnQueue,
  buildWaveConfig,
  calculateScoreAward,
  circlesOverlap,
  clamp,
  clampDt,
  clampInsideArena,
  clampScreenShakeIntensity,
  countActiveAttackTokens,
  createEnemyProjectile,
  createWorld,
  distanceSq,
  ENEMY_SPECS,
  findAutoAimTarget,
  getBomberBlastRadius,
  getComboTier,
  getEffectivePlayerMoveStats,
  getSeaPropKindForWorld,
  getWorldDifficultyMult,
  getWorldForWave,
  isBossKind,
  isTreasureWave,
  isWorldUnlocked,
  pickPowerUpKind,
  PLAYER_CONSTANTS,
  POWERUP_DURATIONS,
  POWERUP_LABELS,
  spawnEnemy,
  spawnPickup,
  spawnSeaPropsForWave,
  SQUID_FAN,
  SQUID_RANGE,
  tickPlayerPowerUps,
  WORLD_NAMES,
} from './rules';
import {
  BlessingDef,
  BlessingId,
  BlessingRanks,
  calculateRunGrade,
  createEmptyBlessings,
  getBoltSpeedMult,
  getBroadsideChargeGain,
  getCritInterval,
  getDashHitRadiusBonus,
  getDashSmashDamage,
  getFireCooldownMult,
  getPickupMagnetRadius,
  getShotBounces,
  getStormMineCount,
  getTotalBlessingCount,
  getVolleyOffsets,
  isDraftWave,
  pickBlessingChoices,
} from './upgrades';
import {
  DashAfterimage,
  Enemy,
  FloatingText,
  GamePhase,
  HudSnapshot,
  Particle,
  SeaProp,
  WorldId,
  WorldState,
} from './types';

const STORAGE_SCORE_KEY = 'saltbreak_best_score_v1';
const STORAGE_WAVE_KEY = 'saltbreak_best_wave_v1';
const STORAGE_COSMETICS_KEY = 'saltbreak_cosmetics_v1';
const STORAGE_META_KEY = 'saltbreak_meta_v1';
const STORAGE_LOCALE_KEY = 'saltbreak_locale_v1';
const STORAGE_AUTOFIRE_KEY = 'saltbreak_autofire_v1';
const STORAGE_SFX_VOL_KEY = 'saltbreak_sfx_vol_v1';
const STORAGE_MUSIC_VOL_KEY = 'saltbreak_music_vol_v1';
const STORAGE_SHAKE_ENABLED_KEY = 'saltbreak_shake_enabled_v1';
const STORAGE_SHAKE_INTENSITY_KEY = 'saltbreak_shake_intensity_v1';

const PARTICLE_POOL_SIZE = 420;
const FLOAT_TEXT_POOL_SIZE = 36;
const AFTERIMAGE_POOL_SIZE = 10;
const CONFETTI_COLORS = ['#F0B446', '#E65345', '#F6FBF9', '#34D399', '#38BDF8'];

const trWorld = {cove:'Korsan Koyu',swamp:'Bataklık',arctic:'Buz Denizi'};
function wasBossUnlockText(wave: number, worldId: WorldId, locale: Locale): string {
  if (locale==='tr') return wave===11 || wave===21 ? trWorld[worldId]+' açıldı!' : trWorld[worldId]+' · Dalga '+wave;
  if (wave === 11) return 'Bayou Swamp Unlocked!';
  if (wave === 21) return 'Antarctic Drift Unlocked!';
  return `${WORLD_NAMES[worldId]} · Wave ${wave}`;
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  fireHeld: boolean;
  fireJustPressed: boolean;
  dashJustPressed: boolean;
  broadsideJustPressed: boolean;
  pointerActive: boolean;
  pointerWorldX: number;
  pointerWorldY: number;
  touchMoveX: number;
  touchMoveY: number;
}

export class GameEngine {
  readonly world: WorldState;
  cosmetics: BoatCosmetics = { ...DEFAULT_COSMETICS };
  meta: MetaProgress = createEmptyMetaProgress();
  locale: Locale = 'en';
  autoFire = false;
  screenShakeEnabled = true;
  screenShakeIntensity = 1;
  private miniBossSpawnedThisWave = false;
  private lootSkiffSpawnedThisWave = false;
  private tookDamageThisWave = false;
  private untouchableWaves = 0;
  private broadsidesFired = 0;
  private propsTriggered = 0;
  private skiffsSunk = 0;
  private pickupsCollected = 0;
  private newMedalsThisRun: MedalId[] = [];
  private medalToast: MedalDef | null = null;
  private medalToastTimer = 0;
  private runRank: number | null = null;
  private runRecorded = false;
  readonly particles: Particle[];
  readonly floatingTexts: FloatingText[];
  readonly dashAfterimages: DashAfterimage[];
  readonly sound = new SoundEffects();
  readonly portal: PortalBridge;
  readonly input: InputState = {
    up: false,
    down: false,
    left: false,
    right: false,
    fireHeld: false,
    fireJustPressed: false,
    dashJustPressed: false,
    broadsideJustPressed: false,
    pointerActive: false,
    pointerWorldX: 0,
    pointerWorldY: 0,
    touchMoveX: 0,
    touchMoveY: 0,
  };

  broadsideCharge = 0; // 0..100
  broadsideRingTimer = 0;
  perfectDodges = 0;
  maxCombo = 1;
  blessingRanks: BlessingRanks = createEmptyBlessings();
  draftChoices: BlessingDef[] = [];
  draftRerollsLeft = 1;
  private seaPropRespawnTimer = 11.5;
  private volleyCounter = 0;
  private pendingDraftAfterClear = false;
  private lastDraftWave = -1;

  private particleCursor = 0;
  private textCursor = 0;
  private afterimageCursor = 0;
  private afterimageTimer = 0;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private lastHudEmit = 0;
  private damageFlash = 0;
  private titleAmbientTimer = 0;
  private pausedByPortal = false;
  private userMuted = false;
  private portalMuted = false;
  private reviveUsedThisRun = false;
  private adBusy = false;
  private lastMidgameAdAtMs = 0;

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    const savedScore = this.readStorageInt(STORAGE_SCORE_KEY, 0);
    const savedWave = this.readStorageInt(STORAGE_WAVE_KEY, 1);
    this.world = createWorld(savedScore, savedWave, 1);
    this.meta = this.readStoredMeta();
    this.locale = this.readStoredLocale();
    this.autoFire = this.readStoredAutoFire();
    this.cosmetics = this.readStoredCosmetics({
      bestScore: savedScore,
      bestWave: savedWave,
      unlockedMedals: this.meta.unlockedMedals,
    });
    this.sound.setSfxVolume(this.readStorageFloat(STORAGE_SFX_VOL_KEY, 0.85));
    this.sound.setMusicVolume(this.readStorageFloat(STORAGE_MUSIC_VOL_KEY, 0.65));
    this.screenShakeEnabled = this.readInitialShakeEnabled();
    this.screenShakeIntensity = clampScreenShakeIntensity(
      this.readStorageFloat(STORAGE_SHAKE_INTENSITY_KEY, 1)
    );

    this.portal = new PortalBridge({
      onAudioEnabledChange: (enabled) => {
        this.portalMuted = !enabled;
        this.applyMuteState();
        this.emitHud(true);
      },
      onPause: () => {
        if (this.world.phase === 'playing') {
          this.pausedByPortal = true;
          this.world.phase = 'paused';
          this.clearHeldInput();
          this.portal.gameplayStop();
          this.syncBodyDataset();
          this.emitHud(true);
        }
      },
      onResume: () => {
        if (this.pausedByPortal && this.world.phase === 'paused') {
          this.pausedByPortal = false;
          this.world.phase = 'playing';
          this.clearHeldInput();
          this.portal.gameplayStart();
          this.syncBodyDataset();
          this.emitHud(true);
        }
      },
    });
    this.portalMuted = !this.portal.isAudioEnabled();
    this.applyMuteState();
    this.portal.loadSave().then((cloud) => {
      if (!cloud) return;
      const merged = mergeSaveData(
        { bestScore: this.world.bestScore, bestWave: this.world.bestWave },
        cloud
      );
      if (merged.bestScore > this.world.bestScore || merged.bestWave > this.world.bestWave) {
        this.world.bestScore = merged.bestScore;
        this.world.bestWave = merged.bestWave;
        this.writeStorageInt(STORAGE_SCORE_KEY, merged.bestScore);
        this.writeStorageInt(STORAGE_WAVE_KEY, merged.bestWave);
      }
      if (cloud.meta) {
        this.meta = mergeMetaProgress(this.meta, cloud.meta);
        this.writeStoredMeta(this.meta);
      }
      if (cloud.cosmetics) {
        this.cosmetics = sanitizeCosmetics(cloud.cosmetics, {
          bestScore: this.world.bestScore,
          bestWave: this.world.bestWave,
          unlockedMedals: this.meta.unlockedMedals,
        });
        this.writeStoredCosmetics(this.cosmetics);
      }
      this.emitHud(true);
    });

    this.particles = Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      endSize: 1,
      life: 0,
      maxLife: 0.4,
      color: '#ffffff',
      alpha: 1,
      kind: 'circle',
      drag: 0,
      rot: 0,
      vrot: 0,
    }));

    this.floatingTexts = Array.from({ length: FLOAT_TEXT_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -40,
      life: 0,
      maxLife: 0.8,
      text: '',
      color: '#FDE68A',
      scale: 1,
      tilt: 0,
    }));

    this.dashAfterimages = Array.from({ length: AFTERIMAGE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      angle: 0,
      life: 0,
      maxLife: 0.25,
    }));

    // Seed two bobbing decorative beacons on the live title screen
    this.seedTitleShowcase();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  private readStorageInt(key: string, fallback: number): number {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      const n = parseInt(raw, 10);
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    } catch {
      return fallback;
    }
  }

  private writeStorageInt(key: string, value: number): void {
    try {
      window.localStorage.setItem(key, String(Math.floor(value)));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }

  private readStorageFloat(key: string, fallback: number): number {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null || raw === '') return fallback;
      const n = parseFloat(raw);
      return Number.isFinite(n) ? clampVolume(n) : fallback;
    } catch {
      return fallback;
    }
  }

  private writeStorageFloat(key: string, value: number): void {
    try {
      window.localStorage.setItem(key, clampVolume(value).toFixed(2));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }

  private readInitialShakeEnabled(): boolean {
    try {
      const raw = window.localStorage.getItem(STORAGE_SHAKE_ENABLED_KEY);
      if (raw === '0' || raw === 'false') return false;
      if (raw === '1' || raw === 'true') return true;
      if (
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return false;
      }
      return true;
    } catch {
      return true;
    }
  }

  private writeStorageBool(key: string, value: boolean): void {
    try {
      window.localStorage.setItem(key, value ? '1' : '0');
    } catch {
      // Ignore storage quota/privacy errors
    }
  }

  private readStoredCosmetics(progress: {
    bestScore: number;
    bestWave: number;
    unlockedMedals?: MedalId[];
  }): BoatCosmetics {
    try {
      const raw = window.localStorage.getItem(STORAGE_COSMETICS_KEY);
      return parseCosmeticsJson(raw, progress);
    } catch {
      return { ...DEFAULT_COSMETICS };
    }
  }

  private writeStoredCosmetics(cosmetics: BoatCosmetics): void {
    try {
      window.localStorage.setItem(STORAGE_COSMETICS_KEY, JSON.stringify(cosmetics));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }

  private readStoredMeta(): MetaProgress {
    try {
      return parseMetaJson(window.localStorage.getItem(STORAGE_META_KEY));
    } catch {
      return createEmptyMetaProgress();
    }
  }

  private writeStoredMeta(meta: MetaProgress): void {
    try {
      window.localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));
    } catch {
      // Ignore storage quota/privacy errors
    }
  }

  private readStoredLocale(): Locale {
    try {
      const raw = window.localStorage.getItem(STORAGE_LOCALE_KEY);
      if (raw === 'tr' || raw === 'en') return parseLocale(raw);
      return detectDefaultLocale(
        typeof navigator !== 'undefined' ? navigator.language : undefined
      );
    } catch {
      return 'en';
    }
  }

  private readStoredAutoFire(): boolean {
    try {
      const raw = window.localStorage.getItem(STORAGE_AUTOFIRE_KEY);
      return raw === '1' || raw === 'true';
    } catch {
      return false;
    }
  }

  setLocale(locale: Locale): void {
    this.locale = parseLocale(locale);
    try {
      window.localStorage.setItem(STORAGE_LOCALE_KEY, this.locale);
    } catch {
      // Ignore storage errors
    }
    this.sound.unlock();
    this.sound.playUiClick(false);
    this.emitHud(true);
  }

  toggleLocale(): void {
    this.setLocale(this.locale === 'en' ? 'tr' : 'en');
  }

  setAutoFire(enabled: boolean): void {
    this.autoFire = Boolean(enabled);
    this.writeStorageBool(STORAGE_AUTOFIRE_KEY, this.autoFire);
    this.sound.unlock();
    this.sound.playUiClick(this.autoFire);
    this.emitHud(true);
  }

  toggleAutoFire(): void {
    this.setAutoFire(!this.autoFire);
  }

  setCosmetic<K extends keyof BoatCosmetics>(slot: K, value: BoatCosmetics[K]): BoatCosmetics {
    const next = sanitizeCosmetics(
      { ...this.cosmetics, [slot]: value },
      {
        bestScore: this.world.bestScore,
        bestWave: this.world.bestWave,
        unlockedMedals: this.meta.unlockedMedals,
      }
    );
    this.cosmetics = next;
    this.writeStoredCosmetics(next);
    this.portal.saveData({
      bestScore: this.world.bestScore,
      bestWave: this.world.bestWave,
      cosmetics: next,
      meta: this.meta,
    });
    this.sound.unlock();
    this.sound.playUiClick(true);
    return next;
  }

  private persistProgress(): void {
    this.writeStorageInt(STORAGE_SCORE_KEY, this.world.bestScore);
    this.writeStorageInt(STORAGE_WAVE_KEY, this.world.bestWave);
    this.writeStoredMeta(this.meta);
    this.portal.saveData({
      bestScore: this.world.bestScore,
      bestWave: this.world.bestWave,
      cosmetics: this.cosmetics,
      meta: this.meta,
    });
  }

  private checkMedals(grade?: 'S' | 'A' | 'B' | 'C'): void {
    const earned = evaluateRunMedals({
      enemiesDefeated: this.world.enemiesDefeated,
      maxCombo: this.maxCombo,
      perfectDodges: this.perfectDodges,
      broadsidesFired: this.broadsidesFired,
      propsTriggered: this.propsTriggered,
      untouchableWaves: this.untouchableWaves,
      pickupsCollected: this.pickupsCollected,
      skiffsSunk: this.skiffsSunk,
      wave: this.world.wave,
      grade,
    });
    let changed = false;
    for (const id of earned) {
      if (!this.meta.unlockedMedals.includes(id)) {
        this.meta.unlockedMedals.push(id);
        this.newMedalsThisRun.push(id);
        this.medalToast = MEDAL_MAP[id];
        this.medalToastTimer = 3.2;
        changed = true;
      }
    }
    if (changed) {
      this.sound.playMedalUnlock();
      this.persistProgress();
      this.emitHud(true);
    }
  }

  private recordCompletedRun(): void {
    if (this.runRecorded) return;
    this.runRecorded = true;
    const w = this.world;
    const grade = calculateRunGrade({
      wave: w.wave,
      score: w.score,
      maxCombo: this.maxCombo,
      perfectDodges: this.perfectDodges,
    });
    this.meta.lifetime.totalRuns += 1;
    this.meta.lifetime.totalSunk += w.enemiesDefeated;
    this.meta.lifetime.totalDodges += this.perfectDodges;
    this.meta.lifetime.totalPropsTriggered += this.propsTriggered;
    this.meta.lifetime.totalSkiffsSunk += this.skiffsSunk;
    this.meta.lifetime.bestGrade = compareGrades(this.meta.lifetime.bestGrade, grade);
    if (w.score > 0) {
      this.meta.topRuns = recordTopRun(this.meta.topRuns, {
        score: Math.round(w.score),
        wave: w.wave,
        worldId: w.worldId,
        grade,
        maxCombo: this.maxCombo,
        timestamp: Date.now(),
      });
      this.runRank = getRunRank(this.meta.topRuns, Math.round(w.score));
    }
    this.checkMedals(grade);
    this.persistProgress();
  }

  private applyMuteState(): void {
    this.sound.setMuted(this.userMuted || this.portalMuted);
  }

  private seedTitleShowcase(): void {
    this.world.pickups = [
      {
        id: this.world.nextId++,
        kind: 'beacon',
        x: this.world.arena.width * 0.76,
        y: this.world.arena.height * 0.30,
        radius: 15,
        life: 999,
        maxLife: 999,
        bobPhase: 0.5,
      },
      {
        id: this.world.nextId++,
        kind: 'beacon',
        x: this.world.arena.width * 0.80,
        y: this.world.arena.height * 0.72,
        radius: 15,
        life: 999,
        maxLife: 999,
        bobPhase: 2.1,
      },
    ];
    this.world.seaProps = [
      {
        id: this.world.nextId++,
        kind:
          this.world.worldId === 'arctic'
            ? 'frost_crystal'
            : this.world.worldId === 'swamp'
              ? 'venom_pod'
              : 'keg',
        x: this.world.arena.width * 0.54,
        y: this.world.arena.height * 0.25,
        radius: 16,
        hp: 2,
        maxHp: 2,
        bobPhase: 1.2,
        hitFlashTimer: 0,
        fuseTimer: 0,
      },
    ];
  }

  private syncBodyDataset(): void {
    if (typeof document !== 'undefined') {
      document.body.dataset.state = this.world.phase;
    }
  }

  clearHeldInput(): void {
    this.input.up = false;
    this.input.down = false;
    this.input.left = false;
    this.input.right = false;
    this.input.fireHeld = false;
    this.input.fireJustPressed = false;
    this.input.dashJustPressed = false;
    this.input.broadsideJustPressed = false;
    this.input.touchMoveX = 0;
    this.input.touchMoveY = 0;
  }

  private getEffectiveBestWave(): number {
    return this.world.bestWave;
  }

  previewWorld(worldId: WorldId): void {
    if (this.world.phase !== 'title') return;
    if (!isWorldUnlocked(worldId, this.getEffectiveBestWave())) return;
    this.world.worldId = worldId;
    this.world.wave = worldId === 'arctic' ? 21 : worldId === 'swamp' ? 11 : 1;
    this.world.waveConfig = buildWaveConfig(this.world.wave);
    const propKind = getSeaPropKindForWorld(worldId);
    for (const sp of this.world.seaProps) {
      sp.kind = propKind;
    }
    this.sound.unlock();
    this.sound.playUiClick(worldId !== 'cove');
    this.emitHud(true);
  }

  startGame(startWave = 1): void {
    this.sound.unlock();
    const bestScore = Math.max(this.world.bestScore, this.world.score);
    const bestWave = Math.max(this.world.bestWave, this.world.wave);
    const requested = Math.max(1, Math.floor(startWave));
    const requestedWorld = getWorldForWave(requested);
    const safeStart = isWorldUnlocked(requestedWorld, bestWave) && requested <= bestWave
      ? requested
      : 1;
    const fresh = createWorld(bestScore, bestWave, safeStart);
    Object.assign(this.world, fresh);
    this.world.phase = 'playing';
    this.world.waveBannerText = fresh.waveConfig.isBossWave && fresh.waveConfig.bossKind && isBossKind(fresh.waveConfig.bossKind)
      ? `BOSS: ${BOSS_NAMES[fresh.waveConfig.bossKind]}`
      : this.locale==='tr' ? trWorld[fresh.worldId]+' · Dalga '+safeStart : `${WORLD_NAMES[fresh.worldId]} · Wave ${safeStart}`;
    this.world.waveBannerTimer = fresh.waveConfig.isBossWave ? 2.4 : 2.0;
    if (fresh.waveConfig.isBossWave) {
      this.world.spawnTimer = 0.2;
    }
    this.world.beaconSpawnTimer = 1.6;
    this.world.crateSpawnTimer = 11.5;
    this.damageFlash = 0;
    this.broadsideCharge = 25;
    this.broadsideRingTimer = 0;
    this.perfectDodges = 0;
    this.maxCombo = 1;
    this.blessingRanks = createEmptyBlessings();
    this.draftChoices = [];
    this.draftRerollsLeft = 1;
    this.seaPropRespawnTimer = 11.5;
    this.volleyCounter = 0;
    this.pendingDraftAfterClear = false;
    this.lastDraftWave = -1;
    this.miniBossSpawnedThisWave = false;
    this.lootSkiffSpawnedThisWave = false;
    this.tookDamageThisWave = false;
    this.untouchableWaves = 0;
    this.broadsidesFired = 0;
    this.propsTriggered = 0;
    this.skiffsSunk = 0;
    this.pickupsCollected = 0;
    this.newMedalsThisRun = [];
    this.medalToast = null;
    this.medalToastTimer = 0;
    this.runRank = null;
    this.runRecorded = false;
    this.reviveUsedThisRun = false;
    this.adBusy = false;
    this.clearPools();
    this.clearHeldInput();

    // Seed interactive tactical sea props (Powder Kegs / Venom Pods / Frost Crystals)
    spawnSeaPropsForWave(this.world, this.world.waveConfig.isBossWave ? 2 : 3);

    // Place a welcoming golden beacon off to the right-upper basin
    this.world.pickups.push({
      id: this.world.nextId++,
      kind: 'beacon',
      x: this.world.arena.width * 0.68,
      y: this.world.arena.height * 0.36,
      radius: 15,
      life: 12,
      maxLife: 12,
      bobPhase: 0.3,
    });

    // Place one inviting floating supply crate on the left-lower side
    const startCrateKind = pickPowerUpKind(this.world.lastPowerUpKind);
    this.world.lastPowerUpKind = startCrateKind;
    this.world.pickups.push({
      id: this.world.nextId++,
      kind: 'crate',
      powerUp: startCrateKind,
      x: this.world.arena.width * 0.32,
      y: this.world.arena.height * 0.64,
      radius: 20,
      life: 16,
      maxLife: 16,
      bobPhase: 1.4,
    });

    this.pausedByPortal = false;
    this.world.rescue = createRescue(this.world);
    this.portal.gameplayStart();
    this.sound.playStartBell();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  private panAt(worldX: number): number {
    return clamp((worldX - this.world.player.x) / (this.world.arena.width * 0.45), -0.82, 0.82);
  }

  togglePause(): void {
    if (this.draftChoices.length > 0) return;
    this.sound.unlock();
    this.pausedByPortal = false;
    if (this.world.phase === 'playing') {
      this.world.phase = 'paused';
      this.portal.gameplayStop();
      this.sound.playUiClick(false);
      this.clearHeldInput();
      this.syncBodyDataset();
      this.emitHud(true);
    } else if (this.world.phase === 'paused') {
      this.world.phase = 'playing';
      this.portal.gameplayStart();
      this.sound.playUiClick(true);
      this.clearHeldInput();
      this.syncBodyDataset();
      this.emitHud(true);
    }
  }

  returnToTitle(): void {
    const bestScore = Math.max(this.world.bestScore, this.world.score);
    const bestWave = Math.max(this.world.bestWave, this.world.wave);
    const keepWorld = isWorldUnlocked(this.world.worldId, bestWave) ? this.world.worldId : 'cove';
    const fresh = createWorld(
      bestScore,
      bestWave,
      keepWorld === 'arctic' ? 21 : keepWorld === 'swamp' ? 11 : 1
    );
    Object.assign(this.world, fresh);
    this.world.phase = 'title';
    this.pausedByPortal = false;
    this.portal.gameplayStop();
    this.damageFlash = 0;
    this.draftChoices = [];
    this.draftRerollsLeft = 1;
    this.pendingDraftAfterClear = false;
    this.lastDraftWave = -1;
    this.reviveUsedThisRun = false;
    this.adBusy = false;
    this.broadsideCharge = 0;
    this.broadsideRingTimer = 0;
    this.medalToast = null;
    this.medalToastTimer = 0;
    this.clearPools();
    this.clearHeldInput();
    this.seedTitleShowcase();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  /** Optional rewarded-ad Second Wind revive (max once per run, only on ad-enabled portals). */
  async requestRewardedRevive(): Promise<boolean> {
    if (this.adBusy) return false;
    const caps = this.portal.getAdCapabilities();
    if (
      !canOfferRewardedRevive({
        hasRewardedAd: caps.rewarded,
        reviveUsedThisRun: this.reviveUsedThisRun,
        phase: this.world.phase,
      })
    ) {
      return false;
    }

    this.adBusy = true;
    const prevPortalMuted = this.portalMuted;
    this.portalMuted = true;
    this.applyMuteState();
    this.portal.gameplayStop();
    this.emitHud(true);

    let rewarded = false;
    try {
      rewarded = await this.portal.showRewardedAd();
    } finally {
      this.adBusy = false;
      this.portalMuted = prevPortalMuted;
      this.applyMuteState();
    }

    if (!rewarded || this.world.phase !== 'gameover') {
      this.emitHud(true);
      return false;
    }

    // Grant clean Second Wind revive with protective bubble and safe space
    const w = this.world;
    const p = w.player;
    this.reviveUsedThisRun = true;
    p.hp = Math.min(p.maxHp, 3);
    p.invulnTimer = 2.6;
    p.shieldTimer = Math.max(p.shieldTimer, 2.6);
    p.slowTimer = 0;
    p.hitFlashTimer = 0;
    p.vx = 0;
    p.vy = 0;
    w.defeatDelayTimer = 0;
    w.phase = 'playing';
    w.waveBannerText = 'Second Wind!';
    w.waveBannerTimer = 1.6;
    this.damageFlash = 0;

    // Clear enemy projectiles & active hazards near player for a fair comeback
    w.projectiles = w.projectiles.filter(
      (pr) => pr.fromPlayer || Math.hypot(pr.x - p.x, pr.y - p.y) > 280
    );
    w.hazards = w.hazards.filter(
      (hz) => Math.hypot(hz.x - p.x, hz.y - p.y) > 260
    );
    for (let i = 0; i < w.enemies.length; i++) {
      const e = w.enemies[i];
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 200) {
        const push = (200 - d) * 1.4;
        e.vx += (dx / d) * push;
        e.vy += (dy / d) * push;
      }
    }

    this.spawnFloatText(p.x, p.y - 34, 'SECOND WIND!', '#F0B446', 1.25);
    this.spawnParticle(p.x, p.y, 0, 0, 16, 145, 0.45, '#38BDF8', 'ring', 0.92, 0);
    this.sound.playBlessingPick();
    this.clearHeldInput();
    this.portal.gameplayStart();
    this.syncBodyDataset();
    this.emitHud(true);
    return true;
  }

  /** Starts a fresh run after an optional cooldown-gated midgame ad on supported portals. */
  async restartWithOptionalAd(startWave = 1): Promise<void> {
    if (this.adBusy) return;
    const caps = this.portal.getAdCapabilities();
    const nowMs = Date.now();
    const secondsSinceLastAd =
      this.lastMidgameAdAtMs === 0 ? Infinity : (nowMs - this.lastMidgameAdAtMs) / 1000;

    if (
      this.world.phase === 'gameover' &&
      shouldShowMidgameAd({
        hasMidgameAd: caps.midgame,
        runTimeSec: this.world.runTimeSec,
        wave: this.world.wave,
        secondsSinceLastAd,
      })
    ) {
      this.adBusy = true;
      const prevPortalMuted = this.portalMuted;
      this.portalMuted = true;
      this.applyMuteState();
      this.portal.gameplayStop();
      this.emitHud(true);
      try {
        const shown = await this.portal.showMidgameAd();
        if (shown) {
          this.lastMidgameAdAtMs = Date.now();
        }
      } finally {
        this.adBusy = false;
        this.portalMuted = prevPortalMuted;
        this.applyMuteState();
      }
    }

    this.startGame(startWave);
  }

  toggleMute(): boolean {
    this.sound.unlock();
    this.userMuted = !this.userMuted;
    this.applyMuteState();
    this.emitHud(true);
    return this.sound.isMuted();
  }

  setSfxVolume(volume: number): void {
    this.sound.unlock();
    const clean = clampVolume(volume);
    this.sound.setSfxVolume(clean);
    this.writeStorageFloat(STORAGE_SFX_VOL_KEY, clean);
    this.sound.playSfxPreview();
    this.emitHud(true);
  }

  setMusicVolume(volume: number): void {
    this.sound.unlock();
    const clean = clampVolume(volume);
    this.sound.setMusicVolume(clean);
    this.writeStorageFloat(STORAGE_MUSIC_VOL_KEY, clean);
    this.emitHud(true);
  }

  setScreenShakeEnabled(enabled: boolean): void {
    this.screenShakeEnabled = Boolean(enabled);
    this.writeStorageBool(STORAGE_SHAKE_ENABLED_KEY, this.screenShakeEnabled);
    this.emitHud(true);
  }

  toggleScreenShake(): void {
    this.setScreenShakeEnabled(!this.screenShakeEnabled);
  }

  setScreenShakeIntensity(intensity: number): void {
    const clean = clampScreenShakeIntensity(intensity);
    this.screenShakeIntensity = clean;
    this.writeStorageFloat(STORAGE_SHAKE_INTENSITY_KEY, clean);
    this.emitHud(true);
  }

  private addBroadsideCharge(rawAmount: number): void {
    const gain = getBroadsideChargeGain(rawAmount, this.blessingRanks.powder_kegs);
    if (gain <= 0) return;
    const prev = this.broadsideCharge;
    this.broadsideCharge = Math.min(100, this.broadsideCharge + gain);
    if (prev < 100 && this.broadsideCharge >= 100) {
      this.sound.playBroadsideReady();
      const p = this.world.player;
      this.spawnParticle(p.x, p.y, 0, 0, 18, 72, 0.45, '#FDE047', 'ring', 0.92, 0);
      this.spawnFloatText(p.x, p.y - 30, 'BROADSIDE READY! [E]', '#FDE047', 1.18);
      this.emitHud(true);
    }
  }

  triggerBroadside(): boolean {
    const w = this.world;
    if (w.phase !== 'playing' || this.draftChoices.length > 0) return false;
    if (this.broadsideCharge < 100) return false;
    this.sound.unlock();
    this.broadsideCharge = 0;
    this.broadsideRingTimer = 0.55;
    this.broadsidesFired += 1;
    this.checkMedals();

    const p = w.player;
    p.squashX = 1.24;
    p.squashY = 0.8;
    p.invulnTimer = Math.max(p.invulnTimer, 0.35);
    w.hitstopTimer = 0.055;
    w.trauma = Math.min(1, w.trauma + 0.56);

    const shotCount = 12 + this.blessingRanks.twin_cannon * 2;
    const damage = 2 + Math.floor(this.blessingRanks.powder_kegs / 2);
    for (let i = 0; i < shotCount; i++) {
      const a = p.aimAngle + (i * Math.PI * 2) / shotCount;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      w.projectiles.push({
        id: w.nextId++,
        x: p.x + dx * 24,
        y: p.y + dy * 24,
        vx: dx * 700,
        vy: dy * 700,
        radius: 8.5,
        damage,
        life: 0.78,
        maxLife: 0.78,
        fromPlayer: true,
        isBroadside: true,
        isCrit: true,
        hitEnemyIds: [],
      });
    }

    // Vaporize incoming enemy projectiles inside the shockwave blast radius
    const clearRadius = 210;
    let clearedShots = 0;
    for (let i = w.projectiles.length - 1; i >= 0; i--) {
      const pr = w.projectiles[i];
      if (!pr.fromPlayer && distanceSq(pr.x, pr.y, p.x, p.y) <= clearRadius * clearRadius) {
        this.spawnBurst(pr.x, pr.y, 4, '#FDE68A', 40, 120, 2.5, 4.5, 0.14, 0.28, 'spark');
        w.projectiles.splice(i, 1);
        clearedShots++;
      }
    }

    // Push nearby enemies back radially
    for (let i = 0; i < w.enemies.length; i++) {
      const e = w.enemies[i];
      if (e.state === 'dying') continue;
      const dx = e.x - p.x;
      const dy = e.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < 250) {
        const push = (1 - d / 250) * 440 * (isBossKind(e.kind) ? 0.3 : 1);
        e.vx += (dx / d) * push;
        e.vy += (dy / d) * push;
      }
    }

    this.sound.playBroadsideBlast();
    this.spawnParticle(p.x, p.y, 0, 0, 20, 215, 0.42, '#FDE047', 'ring', 0.92, 0);
    this.spawnParticle(p.x, p.y, 0, 0, 14, 155, 0.34, '#FFF7ED', 'ring', 0.85, 0);
    this.spawnBurst(p.x, p.y, 24, '#FDE047', 120, 340, 4, 8, 0.22, 0.48, 'spark');
    this.spawnBurst(p.x, p.y, 16, '#E0F2FE', 80, 250, 4, 7.5, 0.26, 0.56, 'bubble');
    this.spawnFloatText(
      p.x,
      p.y - 34,
      clearedShots > 0 ? `BROADSIDE! · ${clearedShots} DEFLECT` : 'BROADSIDE!',
      '#FDE047',
      1.32
    );
    this.emitHud(true);
    return true;
  }

  rerollDraft(): boolean {
    if (this.draftChoices.length === 0 || this.draftRerollsLeft <= 0) return false;
    const currentIds = new Set(this.draftChoices.map((c) => c.id));
    // Prefer fresh options not currently displayed; fall back to full pool if nearly maxed
    const freshPool = pickBlessingChoices(this.blessingRanks, 10).filter(
      (def) => !currentIds.has(def.id)
    );
    const nextChoices =
      freshPool.length >= 3
        ? freshPool.slice(0, 3)
        : pickBlessingChoices(this.blessingRanks, 3);
    if (nextChoices.length === 0) return false;
    this.draftChoices = nextChoices;
    this.draftRerollsLeft -= 1;
    this.sound.unlock();
    this.sound.playUiClick(true);
    this.emitHud(true);
    return true;
  }

  selectBlessing(id: BlessingId): void {
    const valid = this.draftChoices.find((c) => c.id === id);
    if (!valid) return;

    this.blessingRanks[id] = Math.min(valid.maxRank, (this.blessingRanks[id] ?? 0) + 1);
    const p = this.world.player;
    if (id === 'iron_hull') {
      p.maxHp = Math.min(8, p.maxHp + 1);
      p.hp = Math.min(p.maxHp, p.hp + 2);
    } else if (id === 'copper_plating') {
      p.shieldTimer = Math.max(p.shieldTimer, 2.2);
    } else if (id === 'powder_kegs') {
      this.addBroadsideCharge(30);
    }

    this.draftChoices = [];
    this.draftRerollsLeft = 1;
    this.pendingDraftAfterClear = false;
    this.clearHeldInput();
    this.sound.unlock();
    this.sound.playBlessingPick();
    this.spawnConfetti(p.x, p.y, 24);
    this.spawnParticle(p.x, p.y, 0, 0, 16, 86, 0.44, valid.accent, 'ring', 0.9, 0);
    this.spawnFloatText(p.x, p.y - 34, `${valid.name.toUpperCase()}!`, valid.accent, 1.28);
    // Immediately advance to the next wave so the cleared wave never re-triggers the draft!
    this.advanceToNextWave();
    this.portal.gameplayStart();
    this.emitHud(true);
  }

  private advanceToNextWave(): void {
    const w = this.world;
    w.wave += 1;
    if (w.wave > w.bestWave) {
      w.bestWave = w.wave;
      this.persistProgress();
    }
    w.waveConfig = buildWaveConfig(w.wave);
    w.worldId = w.waveConfig.worldId;
    w.spawnQueue = buildSpawnQueue(w.waveConfig);
    w.spawnTimer = 0.85;
    w.waveClearDelay = 0;
    w.repairSpawnedThisWave = false;
    this.pendingDraftAfterClear = false;
    this.miniBossSpawnedThisWave = false;
    this.lootSkiffSpawnedThisWave = false;
    this.tookDamageThisWave = false;
    w.pools = [];
    w.mines = [];
    w.seaProps = [];
    spawnSeaPropsForWave(w, w.waveConfig.isBossWave ? 2 : 3);
    // Finishing a wave early never cuts short a rescue already in progress.
    w.rescue ??= createRescue(w);
    if (this.blessingRanks.copper_plating > 0) {
      const shieldDur = 1.2 + this.blessingRanks.copper_plating * 1.1;
      w.player.shieldTimer = Math.max(w.player.shieldTimer, shieldDur);
      this.spawnParticle(w.player.x, w.player.y, 0, 0, 18, 66, 0.38, '#38BDF8', 'ring', 0.88, 0);
    }
    w.waveBannerText = w.waveConfig.isBossWave
      ? this.locale==='tr' ? 'Bölüm sonu · Dalga '+w.wave : `Boss Wave ${w.wave}!`
      : w.waveConfig.isMiniBossWave && w.waveConfig.miniBossName
        ? `MINI-BOSS: ${w.waveConfig.miniBossName}!`
        : wasBossUnlockText(w.wave, w.worldId,this.locale);
    w.waveBannerTimer = 2.2;
    this.checkMedals();
  }

  private clearPools(): void {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].active = false;
    }
    for (let i = 0; i < this.floatingTexts.length; i++) {
      this.floatingTexts[i].active = false;
    }
    for (let i = 0; i < this.dashAfterimages.length; i++) {
      this.dashAfterimages[i].active = false;
    }
  }

  private spawnAfterimage(x: number, y: number, angle: number): void {
    const img = this.dashAfterimages[this.afterimageCursor];
    this.afterimageCursor = (this.afterimageCursor + 1) % this.dashAfterimages.length;
    img.active = true;
    img.x = x;
    img.y = y;
    img.angle = angle;
    img.life = 0.24;
    img.maxLife = 0.24;
  }

  spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    endSize: number,
    maxLife: number,
    color: string,
    kind: Particle['kind'] = 'circle',
    alpha = 0.9,
    drag = 2.6,
    rot = 0,
    vrot = 0
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % this.particles.length;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.endSize = endSize;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.kind = kind;
    p.alpha = alpha;
    p.drag = drag;
    p.rot = rot;
    p.vrot = vrot;
  }

  spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    sizeMin: number,
    sizeMax: number,
    lifeMin = 0.22,
    lifeMax = 0.5,
    kind: Particle['kind'] = 'circle'
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speedMin + Math.random() * (speedMax - speedMin);
      const sz = sizeMin + Math.random() * (sizeMax - sizeMin);
      const lf = lifeMin + Math.random() * (lifeMax - lifeMin);
      const drag =
        kind === 'spark'
          ? 4.2
          : kind === 'confetti' || kind === 'debris'
            ? 2.2
            : kind === 'smoke'
              ? 3.8
              : kind === 'bubble'
                ? 3.6
                : kind === 'droplet'
                  ? 3.0
                  : 3.2;
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        sz,
        kind === 'ring'
          ? sz * 2.2
          : kind === 'smoke'
            ? sz * 2.1
            : kind === 'confetti' || kind === 'debris'
              ? sz * 0.85
              : kind === 'bubble'
                ? sz * 1.35
                : kind === 'droplet'
                  ? sz * 0.35
                  : 0.6,
        lf,
        color,
        kind,
        kind === 'bubble' ? 0.78 : kind === 'smoke' ? 0.62 : 0.95,
        drag,
        Math.random() * Math.PI * 2,
        kind === 'confetti' || kind === 'star' || kind === 'debris'
          ? (Math.random() - 0.5) * 18
          : kind === 'smoke'
            ? (Math.random() - 0.5) * 2
            : 0
      );
    }
  }

  private spawnWaterSplash(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    power = 1
  ): void {
    const isSwamp = this.world.worldId === 'swamp';
    const isArctic = this.world.worldId === 'arctic';
    const sprayMain = isArctic ? '#7DD3FC' : isSwamp ? '#BEF264' : '#E0F2FE';
    const sprayFoam = isArctic ? '#F0F9FF' : isSwamp ? '#ECFCCB' : '#FFFFFF';
    const ringCol = isArctic ? '#38BDF8' : isSwamp ? '#A3E635' : '#BAE6FD';
    const baseAngle = Math.atan2(-dirY, -dirX);

    // Concentric splash ripples under the hull
    this.spawnParticle(x, y, 0, 0, 14 * power, 54 * power, 0.38, sprayFoam, 'ring', 0.82, 0);
    this.spawnParticle(x, y, 0, 0, 8 * power, 74 * power, 0.52, ringCol, 'ring', 0.5, 0);

    // High-energy V-fan of water droplets kicking back & outward
    const count = Math.round(14 * power);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 2.1;
      const a = baseAngle + spread;
      const speed = (120 + Math.random() * 210) * power;
      const sz = (3.5 + Math.random() * 4.5) * Math.min(1.25, power);
      this.spawnParticle(
        x + (Math.random() - 0.5) * 12,
        y + (Math.random() - 0.5) * 12,
        Math.cos(a) * speed,
        Math.sin(a) * speed,
        sz,
        sz * 0.25,
        0.24 + Math.random() * 0.24,
        i % 3 === 0 ? sprayFoam : sprayMain,
        'droplet',
        0.94,
        2.8
      );
    }

    // Lingering foam bubbles
    this.spawnBurst(x, y, Math.round(6 * power), sprayFoam, 40, 130, 3.5, 6.5, 0.3, 0.56, 'bubble');
  }

  private spawnExplosion(
    x: number,
    y: number,
    scale: number,
    primaryColor: string,
    isSwamp: boolean,
    isBoss: boolean,
    fromDash: boolean
  ): void {
    const isArctic = this.world.worldId === 'arctic';
    const sprayFoam = isArctic ? '#F0F9FF' : isSwamp ? '#ECFCCB' : '#FFFFFF';
    const sprayTint = isArctic ? '#67E8F9' : isSwamp ? '#A3E635' : '#BAE6FD';
    const smokeCol = isArctic ? '#1E3A5F' : isSwamp ? '#365314' : '#334155';
    const smokeLight = isArctic ? '#38BDF8' : isSwamp ? '#4D7C0F' : '#64748B';

    // Bright starburst core flash
    this.spawnParticle(x, y, 0, 0, 16 * scale, 42 * scale, isBoss ? 0.24 : 0.16, '#FFFBE6', 'flash', 1, 0, Math.random() * Math.PI);
    this.spawnParticle(x, y, 0, 0, 11 * scale, 28 * scale, isBoss ? 0.2 : 0.13, isArctic ? '#38BDF8' : isSwamp ? '#D9F99D' : '#FB923C', 'flash', 0.92, 0, Math.random() * Math.PI);

    // Double shockwave rings on the water surface
    this.spawnParticle(x, y, 0, 0, 12 * scale, 62 * scale, isBoss ? 0.68 : 0.38, fromDash || isBoss ? '#FDE68A' : sprayFoam, 'ring', 0.9, 0);
    this.spawnParticle(x, y, 0, 0, 20 * scale, 88 * scale, isBoss ? 0.85 : 0.52, sprayTint, 'ring', 0.55, 0);

    // Billowing smoke plume expanding as it dissolves
    const smokeCount = isBoss ? 14 : Math.round(6 * scale);
    this.spawnBurst(x, y, smokeCount, smokeCol, 28, 120 * scale, 7 * scale, 13 * scale, 0.42, isBoss ? 0.9 : 0.66, 'smoke');
    this.spawnBurst(x, y, Math.max(3, Math.round(smokeCount * 0.6)), smokeLight, 20, 95 * scale, 6 * scale, 11 * scale, 0.36, 0.6, 'smoke');

    // Spinning wooden ship planks (Cove), armored scales (Swamp), or crystal ice shards (Arctic)
    const debrisCount = isBoss ? 18 : Math.round(8 * scale);
    const debrisCol = isArctic ? '#BAE6FD' : isSwamp ? '#1A4731' : '#7C4321';
    this.spawnBurst(x, y, debrisCount, debrisCol, 90, 260 * scale, 4.5, 8.5, 0.36, isBoss ? 0.85 : 0.62, 'debris');
    this.spawnBurst(x, y, Math.max(3, Math.round(debrisCount * 0.6)), primaryColor, 85, 240 * scale, 4, 7.5, 0.34, 0.58, 'debris');

    // Radial water splash crown droplets
    const dropletCount = isBoss ? 24 : Math.round(12 * scale);
    this.spawnBurst(x, y, dropletCount, sprayTint, 110, 290 * scale, 4, 7.5, 0.28, 0.52, 'droplet');
    this.spawnBurst(x, y, Math.round(dropletCount * 0.5), sprayFoam, 85, 220 * scale, 3.5, 6, 0.22, 0.44, 'droplet');

    // Fiery streaks, popping bubbles & bright star accents
    this.spawnBurst(x, y, isBoss ? 16 : 8, isArctic ? '#E0F2FE' : isSwamp ? '#FEF08A' : '#FB923C', 110, 290 * scale, 3.5, 6.5, 0.18, 0.36, 'spark');
    this.spawnBurst(x, y, isBoss ? 14 : 6, '#F0FDFA', 45, 165 * scale, 4, 7.5, 0.32, 0.64, 'bubble');
    this.spawnBurst(x, y, isBoss ? 18 : fromDash ? 10 : 6, '#FDE68A', 85, 260 * scale, 4.5, 8.5, 0.24, 0.54, 'star');
  }

  spawnConfetti(x: number, y: number, count = 18): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 90 + Math.random() * 210;
      const col = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      this.spawnParticle(
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        5 + Math.random() * 4,
        3.2,
        0.55 + Math.random() * 0.45,
        col,
        i % 4 === 0 ? 'star' : 'confetti',
        0.96,
        2.3,
        Math.random() * Math.PI * 2,
        (Math.random() - 0.5) * 16
      );
    }
  }

  spawnFloatText(x: number, y: number, text: string, color = '#FDE68A', scale = 1): void {
    const ft = this.floatingTexts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % this.floatingTexts.length;
    ft.active = true;
    ft.x = x;
    ft.y = y;
    ft.vy = -58;
    ft.life = 0.88;
    ft.maxLife = 0.88;
    ft.text = text;
    ft.color = color;
    ft.scale = scale;
    ft.tilt = (Math.random() - 0.5) * 0.18;
  }

  step(rawDt: number): void {
    const dt = clampDt(rawDt);
    if (dt === 0) return;

    const w = this.world;

    // Pause or Captain's Blessing draft freezes simulation while keeping gentle music ticking
    if (w.phase === 'paused' || this.draftChoices.length > 0) {
      this.sound.tickAmbience(dt, w.worldId, false);
      if (this.draftChoices.length > 0) {
        this.updateParticles(dt * 0.35);
      }
      return;
    }

    // Real-time visual timers & environmental wave crashes tick even during hitstop
    w.time += dt;
    const bossOrMiniAlive =
      w.bossActive ||
      w.enemies.some((e) => e.state !== 'dying' && (isBossKind(e.kind) || Boolean(e.isMiniBoss)));
    this.sound.tickAmbience(dt, w.worldId, w.phase === 'playing', bossOrMiniAlive);
    if (this.medalToastTimer > 0) {
      this.medalToastTimer = Math.max(0, this.medalToastTimer - dt);
      if (this.medalToastTimer === 0) {
        this.medalToast = null;
        this.emitHud(true);
      }
    }
    if (w.trauma > 0) {
      w.trauma = Math.max(0, w.trauma - dt * 1.9);
    }
    if (this.broadsideRingTimer > 0) {
      this.broadsideRingTimer = Math.max(0, this.broadsideRingTimer - dt);
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.8);
    }
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateAfterimages(dt);

    if (w.phase === 'title') {
      this.updateTitleAmbient(dt);
      return;
    }

    if (w.phase === 'gameover') {
      return;
    }

    // Hitstop freezes physics while keeping flashes/shake crisp
    if (w.hitstopTimer > 0) {
      w.hitstopTimer = Math.max(0, w.hitstopTimer - dt);
      if (w.player.hitFlashTimer > 0) {
        w.player.hitFlashTimer = Math.max(0, w.player.hitFlashTimer - dt);
      }
      for (let i = 0; i < w.enemies.length; i++) {
        if (w.enemies[i].hitFlashTimer > 0) {
          w.enemies[i].hitFlashTimer = Math.max(0, w.enemies[i].hitFlashTimer - dt);
        }
      }
      return;
    }

    // Defeat beat before presenting Game Over modal
    if (w.defeatDelayTimer > 0) {
      w.defeatDelayTimer = Math.max(0, w.defeatDelayTimer - dt);
      this.updateEnemies(dt);
      this.updateHazards(dt);
      if (w.defeatDelayTimer === 0) {
        w.phase = 'gameover';
        this.recordCompletedRun();
        this.portal.gameplayStop();
        this.portal.sendScore(w.score);
        this.sound.playDefeat();
        this.clearHeldInput();
        this.syncBodyDataset();
        this.emitHud(true);
      }
      return;
    }

    w.runTimeSec += dt;

    // Banner countdown
    if (w.waveBannerTimer > 0) {
      w.waveBannerTimer = Math.max(0, w.waveBannerTimer - dt);
      if (w.waveBannerTimer === 0) w.waveBannerText = null;
    }

    // Combo decay
    if (w.combo > 1) {
      w.comboTimer -= dt;
      if (w.comboTimer <= 0) {
        w.combo = 1;
        w.comboTimer = 0;
      }
    }

    this.updatePlayer(dt);
    this.updateWaveSpawner(dt);
    this.updateProjectiles(dt);
    this.updateSeaProps(dt);
    this.updatePools(dt);
    this.updateMines(dt);
    this.updateEnemies(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);
    if (this.draftChoices.length === 0) this.updateRescue(dt);

    // Clear one-shot edges
    this.input.fireJustPressed = false;
    this.input.dashJustPressed = false;
    this.input.broadsideJustPressed = false;

    // Check best score live
    if (w.score > w.bestScore) {
      w.bestScore = w.score;
      w.isNewBest = true;
    }
    if (w.wave > w.bestWave) {
      w.bestWave = w.wave;
    }

    // Throttled HUD emission (~15Hz) to avoid React churn
    if (w.time - this.lastHudEmit >= 0.065) {
      this.emitHud(false);
    }
  }

  private updateTitleAmbient(dt: number): void {
    const p = this.world.player;
    const t = this.world.time;
    const nx = this.world.arena.width * 0.65 + Math.sin(t * 0.42) * 58;
    const ny = this.world.arena.height * 0.52 + Math.sin(t * 0.84) * 28;
    const vx = Math.cos(t * 0.42) * 58 * 0.42;
    const vy = Math.cos(t * 0.84) * 28 * 0.84;
    p.x = nx;
    p.y = ny;
    p.angle = Math.atan2(vy, vx);
    p.aimAngle = p.angle;
    this.titleAmbientTimer -= dt;
    if (this.titleAmbientTimer <= 0) {
      this.titleAmbientTimer = 0.24;
      const sternX = p.x - Math.cos(p.angle) * 18;
      const sternY = p.y - Math.sin(p.angle) * 18;
      this.spawnParticle(
        sternX,
        sternY,
        0,
        0,
        8,
        34,
        0.95,
        this.world.worldId === 'arctic'
          ? '#BAE6FD'
          : this.world.worldId === 'swamp'
            ? '#BEF264'
            : '#E8F8F5',
        'ring',
        0.34,
        0
      );
      if (this.world.pickups.length > 0) {
        const pk =
          this.world.pickups[Math.floor(Math.random() * this.world.pickups.length)];
        const isSwamp = this.world.worldId === 'swamp';
        this.spawnParticle(
          pk.x + (Math.random() - 0.5) * 28,
          pk.y + (Math.random() - 0.5) * 24,
          (Math.random() - 0.5) * 18,
          -20 - Math.random() * 18,
          isSwamp ? 4.2 : 5,
          0.5,
          0.85,
          isSwamp ? '#BEF264' : '#FFF3C4',
          isSwamp ? 'circle' : 'star',
          0.9,
          1.2,
          Math.random() * Math.PI,
          5
        );
      }
    }
  }

  private updatePlayer(dt: number): void {
    const w = this.world;
    const p = w.player;

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.hitFlashTimer > 0) p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.fireRecoil > 0) p.fireRecoil = Math.max(0, p.fireRecoil - dt * 6);
    tickPlayerPowerUps(p, dt);

    const moveStats = getEffectivePlayerMoveStats(p, this.blessingRanks.gale_sails);

    if (this.input.broadsideJustPressed && this.broadsideCharge >= 100) {
      this.input.broadsideJustPressed = false;
      this.triggerBroadside();
    }

    // Input buffer for dash
    if (this.input.dashJustPressed) {
      p.dashBufferTimer = PLAYER_CONSTANTS.dashBufferWindow;
    } else if (p.dashBufferTimer > 0) {
      p.dashBufferTimer = Math.max(0, p.dashBufferTimer - dt);
    }

    // Gather movement intent
    let ix = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0) + this.input.touchMoveX;
    let iy = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0) + this.input.touchMoveY;
    const ilen = Math.hypot(ix, iy);
    if (ilen > 1) {
      ix /= ilen;
      iy /= ilen;
    }

    // Trigger Wake Dash if buffered and off cooldown
    if (p.dashBufferTimer > 0 && p.dashCooldown <= 0 && p.dashTimer <= 0) {
      p.dashBufferTimer = 0;
      p.dashTimer = PLAYER_CONSTANTS.dashDuration;
      p.dashCooldown = moveStats.dashCooldown;
      if (ilen > 0.1) {
        p.dashDirX = ix;
        p.dashDirY = iy;
      } else {
        p.dashDirX = Math.cos(p.angle);
        p.dashDirY = Math.sin(p.angle);
      }
      p.vx = p.dashDirX * moveStats.dashSpeed;
      p.vy = p.dashDirY * moveStats.dashSpeed;
      p.angle = Math.atan2(p.dashDirY, p.dashDirX);
      p.squashX = 1.32;
      p.squashY = 0.72;
      this.sound.playDash();
      w.trauma = Math.min(1, w.trauma + 0.1);
      this.spawnWaterSplash(p.x, p.y, p.dashDirX, p.dashDirY, 1.15);

      // Storm Wake blessing drops exploding sea mines behind the player's stern!
      const mineCount = getStormMineCount(this.blessingRanks.storm_wake);
      if (mineCount > 0) {
        const perpX = -p.dashDirY;
        const perpY = p.dashDirX;
        for (let m = 0; m < mineCount; m++) {
          const lateral = (m - (mineCount - 1) / 2) * 24;
          const mx = clamp(
            p.x - p.dashDirX * 18 + perpX * lateral,
            w.arena.wallThickness + 24,
            w.arena.width - w.arena.wallThickness - 24
          );
          const my = clamp(
            p.y - p.dashDirY * 18 + perpY * lateral,
            w.arena.wallThickness + 24,
            w.arena.height - w.arena.wallThickness - 24
          );
          w.mines.push({
            id: w.nextId++,
            x: mx,
            y: my,
            radius: 11,
            life: 7.5,
            maxLife: 7.5,
            armedTimer: 0.25,
            bobPhase: Math.random() * Math.PI * 2,
          });
        }
        this.sound.playMineDeploy(this.panAt(p.x));
      }
    }

    if (p.dashTimer > 0) {
      const prevDash = p.dashTimer;
      p.dashTimer = Math.max(0, p.dashTimer - dt);
      p.vx = p.dashDirX * moveStats.dashSpeed;
      p.vy = p.dashDirY * moveStats.dashSpeed;
      this.afterimageTimer -= dt;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.036;
        this.spawnAfterimage(p.x, p.y, p.angle);
      }

      // Twin side rooster-tail water spray fanning out from port & starboard hull
      const perpX = -p.dashDirY;
      const perpY = p.dashDirX;
      const wakeSkin = getWakeOption(this.cosmetics.wake, w.worldId);
      const foamCol = wakeSkin.foam;
      const dropletCol = wakeSkin.droplet;

      for (const side of [-1, 1]) {
        const sx = p.x - p.dashDirX * 8 + perpX * side * 12;
        const sy = p.y - p.dashDirY * 8 + perpY * side * 12;
        const vx = -p.dashDirX * (95 + Math.random() * 80) + perpX * side * (110 + Math.random() * 95);
        const vy = -p.dashDirY * (95 + Math.random() * 80) + perpY * side * (110 + Math.random() * 95);
        this.spawnParticle(sx, sy, vx, vy, 4.4, 1.0, 0.24, Math.random() < 0.45 ? foamCol : dropletCol, 'droplet', 0.92, 3.0);
      }

      // Trail foam wake ribbon under boat
      this.spawnParticle(
        p.x - p.dashDirX * 16 + (Math.random() - 0.5) * 10,
        p.y - p.dashDirY * 16 + (Math.random() - 0.5) * 10,
        -p.dashDirX * 85 + (Math.random() - 0.5) * 40,
        -p.dashDirY * 85 + (Math.random() - 0.5) * 40,
        8.5,
        2.0,
        0.34,
        foamCol,
        'wake',
        0.78,
        2.4
      );
      if (Math.random() < 0.65) {
        this.spawnParticle(
          p.x + (Math.random() - 0.5) * 16,
          p.y + (Math.random() - 0.5) * 16,
          -p.dashDirX * 45,
          -p.dashDirY * 45,
          5.2,
          0.6,
          0.26,
          wakeSkin.spark,
          'star',
          0.88,
          3,
          Math.random() * Math.PI,
          11
        );
      }

      // Settle bow-break splash right as dash finishes
      if (prevDash > 0 && p.dashTimer === 0) {
        this.spawnWaterSplash(p.x + p.dashDirX * 8, p.y + p.dashDirY * 8, -p.dashDirX, -p.dashDirY, 0.65);
      }
    } else {
      p.vx += ix * moveStats.accel * dt;
      p.vy += iy * moveStats.accel * dt;
      const damp = Math.exp(-PLAYER_CONSTANTS.friction * dt);
      p.vx *= damp;
      p.vy *= damp;
      const spd = Math.hypot(p.vx, p.vy);
      if (spd > moveStats.maxSpeed) {
        const scale = moveStats.maxSpeed / spd;
        p.vx *= scale;
        p.vy *= scale;
      }
      // Mint tailwind sparks when speed boost is active and sailing fast
      if (p.speedTimer > 0 && spd > 120 && Math.random() < 0.55) {
        const bx = p.x - Math.cos(p.angle) * 16 + (Math.random() - 0.5) * 18;
        const by = p.y - Math.sin(p.angle) * 16 + (Math.random() - 0.5) * 18;
        this.spawnParticle(
          bx,
          by,
          -Math.cos(p.angle) * (70 + Math.random() * 60),
          -Math.sin(p.angle) * (70 + Math.random() * 60),
          4.2,
          0.8,
          0.26,
          Math.random() < 0.5 ? '#5EEAD4' : '#CCFBF1',
          'spark',
          0.9,
          3.2
        );
      }
    }

    // Integrate & clamp inside breakwater basin
    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const clamped = clampInsideArena(p.x, p.y, p.radius, w.arena);
    p.x = clamped.x;
    p.y = clamped.y;
    if (clamped.hitWall) {
      if (p.dashTimer > 0) {
        this.sound.playWaveCrash(0.68, w.worldId === 'swamp');
      }
      if (clamped.nx !== 0) p.vx = clamped.nx * Math.abs(p.vx) * 0.28;
      if (clamped.ny !== 0) p.vy = clamped.ny * Math.abs(p.vy) * 0.28;
    }

    // Smooth rudder angle toward movement velocity
    const movedSpeed = Math.hypot(p.vx, p.vy);
    if (movedSpeed > 22) {
      const targetAngle = Math.atan2(p.vy, p.vx);
      p.angle = angleLerp(p.angle, targetAngle, 1 - Math.exp(-12 * dt));
    }

    // Aim angle: mouse pointer if active, otherwise auto-aim nearest enemy, else facing
    if (this.input.pointerActive) {
      p.aimAngle = Math.atan2(
        this.input.pointerWorldY - p.y,
        this.input.pointerWorldX - p.x
      );
    } else {
      const auto = findAutoAimTarget(p.x, p.y, w.enemies);
      if (auto) {
        p.aimAngle = Math.atan2(auto.y - p.y, auto.x - p.x);
      } else {
        p.aimAngle = p.angle;
      }
    }

    // Distance-synced wake ripples (never skates when stopped)
    const distMoved = Math.hypot(p.x - prevX, p.y - prevY);
    p.wakeDist += distMoved;
    if (p.wakeDist >= 11) {
      p.wakeDist = 0;
      const sternX = p.x - Math.cos(p.angle) * 16;
      const sternY = p.y - Math.sin(p.angle) * 16;
      const perpX = -Math.sin(p.angle);
      const perpY = Math.cos(p.angle);
      const wakeColor = this.cosmetics.wake === 'foam' ? '#E2F6F5' : getWakeOption(this.cosmetics.wake, w.worldId).droplet;
      this.spawnParticle(
        sternX + perpX * 6,
        sternY + perpY * 6,
        perpX * 18,
        perpY * 18,
        4.5,
        10,
        0.55,
        wakeColor,
        'wake',
        0.48,
        1.8
      );
      this.spawnParticle(
        sternX - perpX * 6,
        sternY - perpY * 6,
        -perpX * 18,
        -perpY * 18,
        4.5,
        10,
        0.55,
        wakeColor,
        'wake',
        0.48,
        1.8
      );
    }

    // Exponential damping back to neutral squash
    const squashRecover = 1 - Math.exp(-14 * dt);
    p.squashX += (1 - p.squashX) * squashRecover;
    p.squashY += (1 - p.squashY) * squashRecover;

    // Firing Signal Bolt (pointer click/hold, F/J, or accessible Auto-Fire when enemies exist)
    const hasLivingEnemy = w.enemies.some((e) => e.state !== 'dying');
    const shouldFire =
      this.input.fireHeld ||
      this.input.fireJustPressed ||
      (this.autoFire && hasLivingEnemy);
    if (shouldFire && p.fireCooldown <= 0) {
      this.firePlayerBolt();
    }
  }

  private firePlayerBolt(): void {
    const w = this.world;
    const p = w.player;
    const multi = p.multiShotTimer > 0;
    const twinRank = this.blessingRanks.twin_cannon;
    const powderRank = this.blessingRanks.powder_kegs;
    const reloadRank = this.blessingRanks.fleet_reload;
    const bounces = getShotBounces(this.blessingRanks.chain_shot);
    this.volleyCounter += 1;
    const critEvery = getCritInterval(powderRank);
    const isCrit = critEvery > 0 && this.volleyCounter % critEvery === 0;

    const baseCd = multi
      ? PLAYER_CONSTANTS.fireCooldown * 0.88
      : PLAYER_CONSTANTS.fireCooldown;
    p.fireCooldown = baseCd * getFireCooldownMult(reloadRank);
    p.fireRecoil = isCrit ? 1.25 : 1;
    p.squashX = isCrit ? 0.88 : 0.92;
    p.squashY = isCrit ? 1.13 : 1.09;

    const boltSpeed =
      PLAYER_CONSTANTS.boltSpeed * getBoltSpeedMult(reloadRank) * (isCrit ? 1.1 : 1);
    const offsets = getVolleyOffsets(multi, twinRank);
    for (const off of offsets) {
      const a = p.aimAngle + off;
      const dirX = Math.cos(a);
      const dirY = Math.sin(a);
      const muzzleX = p.x + dirX * 22;
      const muzzleY = p.y + dirY * 22;

      w.projectiles.push({
        id: w.nextId++,
        x: muzzleX,
        y: muzzleY,
        vx: dirX * boltSpeed,
        vy: dirY * boltSpeed,
        radius: PLAYER_CONSTANTS.boltRadius + (multi ? 0.8 : 0) + (isCrit ? 2.2 : 0),
        damage: isCrit ? 2 : 1,
        life: PLAYER_CONSTANTS.boltLife + (bounces > 0 ? 0.28 : 0),
        maxLife: PLAYER_CONSTANTS.boltLife + (bounces > 0 ? 0.28 : 0),
        fromPlayer: true,
        isCrit,
        bouncesLeft: bounces,
        hitEnemyIds: [],
      });

      this.spawnBurst(
        muzzleX,
        muzzleY,
        isCrit ? 5 : multi ? 3 : 4,
        isCrit ? '#FEF08A' : multi ? '#FDBA74' : '#FDE68A',
        50,
        isCrit ? 185 : 145,
        2.5,
        isCrit ? 6 : 5,
        0.12,
        0.24,
        'spark'
      );
    }

    // Subtle recoil impulse
    const kick = multi ? 34 : 28;
    p.vx -= Math.cos(p.aimAngle) * kick;
    p.vy -= Math.sin(p.aimAngle) * kick;

    if (isCrit) {
      this.sound.playCritShot();
    } else {
      this.sound.playShot(multi);
    }
  }

  private updateWaveSpawner(dt: number): void {
    const w = this.world;

    // Spawn periodic golden salvage beacons
    w.beaconSpawnTimer -= dt;
    if (w.beaconSpawnTimer <= 0 && w.pickups.length < 4) {
      w.beaconSpawnTimer = 5.4 + Math.random() * 2.2;
      spawnPickup(w, 'beacon');
    }

    // Spawn floating power-up supply crates (at most one active crate at a time)
    w.crateSpawnTimer -= dt;
    if (w.crateSpawnTimer <= 0) {
      const hasCrate = w.pickups.some((pk) => pk.kind === 'crate');
      if (!hasCrate) {
        const crate = spawnPickup(w, 'crate');
        this.spawnParticle(crate.x, crate.y, 0, 0, 10, 38, 0.45, '#E2F6F5', 'ring', 0.65, 0);
        this.spawnBurst(crate.x, crate.y, 6, '#BAE6FD', 35, 95, 2.5, 5, 0.24, 0.4, 'bubble');
        w.crateSpawnTimer = 11.5 + Math.random() * 3.5;
      } else {
        w.crateSpawnTimer = 2.0;
      }
    }

    // Drop one repair buoy per wave if player is hurt
    if (!w.repairSpawnedThisWave && w.player.hp <= 3 && w.wave >= 2) {
      w.repairSpawnedThisWave = true;
      spawnPickup(w, 'repair');
    }

    // Periodically replenish interactive Sea Props during long / boss fights
    if (w.seaProps.length < (w.waveConfig.isBossWave ? 2 : 3)) {
      this.seaPropRespawnTimer -= dt;
      if (this.seaPropRespawnTimer <= 0) {
        const added = spawnSeaPropsForWave(w, 1);
        if (added.length > 0) {
          this.spawnParticle(
            added[0].x,
            added[0].y,
            0,
            0,
            10,
            42,
            0.42,
            w.worldId === 'arctic' ? '#67E8F9' : w.worldId === 'swamp' ? '#A3E635' : '#FB923C',
            'ring',
            0.7,
            0
          );
        }
        this.seaPropRespawnTimer = w.waveConfig.isBossWave ? 10.5 : 13.0;
      }
    }

    // Spawn one Golden Loot Skiff mid-wave on treasure waves (4, 8, 14, 18, 24, ...)
    if (
      !this.lootSkiffSpawnedThisWave &&
      isTreasureWave(w.wave) &&
      w.spawnQueue.length <= Math.max(2, Math.floor((w.waveConfig.drifters + w.waveConfig.gunners) * 0.5))
    ) {
      this.lootSkiffSpawnedThisWave = true;
      const skiff = spawnEnemy(w, 'loot_skiff');
      skiff.escapeTimer = 14.5;
      // Place it sweeping cleanly across the top-or-side basin opposite the player
      skiff.x = w.player.x < w.arena.width * 0.5 ? w.arena.width - w.arena.wallThickness - 44 : w.arena.wallThickness + 44;
      skiff.y = w.player.y < w.arena.height * 0.5 ? w.arena.height - w.arena.wallThickness - 80 : w.arena.wallThickness + 80;
      skiff.targetX = w.arena.width - skiff.x;
      skiff.targetY = w.arena.height - skiff.y;
      this.sound.playBeacon(6);
      this.spawnFloatText(skiff.x, skiff.y - 26, 'LOOT SKIFF!', '#FDE047', 1.24);
      this.spawnParticle(skiff.x, skiff.y, 0, 0, 16, 62, 0.45, '#FDE047', 'ring', 0.88, 0);
    }

    // Count living enemies (loot skiff doesn't block wave clear if it's about to escape, though sinking it counts!)
    let aliveCount = 0;
    for (let i = 0; i < w.enemies.length; i++) {
      if (w.enemies[i].state !== 'dying') aliveCount++;
    }

    if (w.spawnQueue.length > 0) {
      w.spawnTimer -= dt;
      if (w.spawnTimer <= 0 && aliveCount < w.waveConfig.maxConcurrent) {
        const nextKind = w.spawnQueue.shift()!;
        const spawned = spawnEnemy(w, nextKind);
        const boss = isBossKind(nextKind);
        const promoteMiniBoss =
          !boss && Boolean(w.waveConfig.isMiniBossWave) && !this.miniBossSpawnedThisWave;
        if (promoteMiniBoss) {
          this.miniBossSpawnedThisWave = true;
          spawned.isMiniBoss = true;
          spawned.radius = Math.round(spawned.radius * 1.48);
          spawned.maxHp = Math.round(spawned.maxHp * 3.8);
          spawned.hp = spawned.maxHp;
          spawned.scoreValue = spawned.scoreValue * 4;
        }
        this.spawnParticle(
          spawned.x,
          spawned.y,
          0,
          0,
          boss ? 22 : promoteMiniBoss ? 18 : 10,
          boss ? 110 : promoteMiniBoss ? 84 : 44,
          boss ? 0.72 : promoteMiniBoss ? 0.6 : 0.45,
          boss || promoteMiniBoss
            ? '#FDE68A'
            : w.worldId === 'swamp'
              ? '#84CC16'
              : '#D8F3F0',
          'ring',
          boss || promoteMiniBoss ? 0.85 : 0.6,
          0
        );
        if (boss) {
          w.bossActive = true;
          w.trauma = Math.min(1, w.trauma + 0.45);
          w.waveBannerText = `BOSS: ${BOSS_NAMES[nextKind]}`;
          w.waveBannerTimer = 2.4;
          this.sound.playBossHorn();
          this.emitHud(true);
        } else if (promoteMiniBoss) {
          w.trauma = Math.min(1, w.trauma + 0.3);
          w.waveBannerText = `MINI-BOSS: ${w.waveConfig.miniBossName ?? MINI_BOSS_NAMES[w.worldId]}`;
          w.waveBannerTimer = 2.2;
          this.sound.playBossHorn();
          this.emitHud(true);
        }
        w.spawnTimer = w.waveConfig.spawnInterval;
      }
      return;
    }

    // Wave cleared when queue empty and all enemies defeated
    if (aliveCount === 0) {
      if (w.waveClearDelay <= 0) {
        const wasBoss = w.waveConfig.isBossWave;
        w.waveClearDelay = wasBoss ? 2.6 : 1.65;
        this.sound.playWaveClear(wasBoss);
        this.sound.playWaveCrash(wasBoss ? 0.78 : 0.48, w.worldId === 'swamp');
        const clearBonus = wasBoss ? 500 + 150 * w.wave : 150 * w.wave;
        w.score += clearBonus;
        w.bossActive = false;
        w.hazards = [];
        // Clear leftover enemy projectiles into celebratory sparkles so players can't die during wave clear!
        for (let i = w.projectiles.length - 1; i >= 0; i--) {
          const pr = w.projectiles[i];
          if (!pr.fromPlayer) {
            this.spawnBurst(pr.x, pr.y, 4, '#FDE68A', 35, 110, 2.5, 4.5, 0.16, 0.34, 'star');
            w.projectiles.splice(i, 1);
          }
        }
        if (!this.tookDamageThisWave) {
          this.untouchableWaves += 1;
          this.checkMedals();
        }
        if (wasBoss) {
          const nextWorld = getWorldForWave(w.wave + 1);
          const healed = Math.min(w.player.maxHp - w.player.hp, 2);
          w.player.hp = Math.min(w.player.maxHp, w.player.hp + 2);
          w.waveBannerText = this.locale==='tr' ? trWorld[nextWorld]+' rotasına giriyorsun!' : `Entering ${WORLD_NAMES[nextWorld]}!`;
          w.waveBannerTimer = 2.6;
          this.spawnConfetti(w.player.x, w.player.y, 46);
          this.spawnBurst(w.player.x, w.player.y, 18, '#FDE68A', 90, 290, 5, 9, 0.35, 0.72, 'star');
          this.spawnFloatText(
            w.player.x,
            w.player.y - 38,
            healed > 0 ? `+${clearBonus} · +${healed} HULL` : `+${clearBonus} BOSS CLEAR`,
            '#FDE68A',
            1.42
          );
        } else {
          w.waveBannerText = this.locale==='tr' ? w.wave+'. dalga tamamlandı!' : `Wave ${w.wave} Clear!`;
          w.waveBannerTimer = 1.65;
          this.spawnConfetti(w.player.x, w.player.y, 26);
          this.spawnFloatText(w.player.x, w.player.y - 36, `+${clearBonus} CLEAR ★`, '#FDE68A', 1.38);
        }
        this.spawnParticle(w.player.x, w.player.y, 0, 0, 18, wasBoss ? 140 : 92, 0.55, '#FDE68A', 'ring', 0.85, 0);
        this.pendingDraftAfterClear = isDraftWave(w.wave) && this.lastDraftWave !== w.wave;
        this.emitHud(true);
      } else {
        w.waveClearDelay -= dt;
        if (w.waveClearDelay <= 0) {
          if (this.pendingDraftAfterClear && this.lastDraftWave !== w.wave) {
            this.pendingDraftAfterClear = false;
            this.lastDraftWave = w.wave;
            const choices = pickBlessingChoices(this.blessingRanks, 3);
            if (choices.length > 0) {
              this.draftChoices = choices;
              this.draftRerollsLeft = 1;
              this.clearHeldInput();
              this.portal.gameplayStop();
              this.emitHud(true);
              return;
            }
          }
          this.advanceToNextWave();
          this.emitHud(true);
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const w = this.world;
    for (let i = w.projectiles.length - 1; i >= 0; i--) {
      const pr = w.projectiles[i];
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      const clamped = clampInsideArena(pr.x, pr.y, pr.radius, w.arena);
      if (pr.life <= 0) {
        w.projectiles.splice(i, 1);
        continue;
      }
      if (clamped.hitWall) {
        if (pr.fromPlayer && (pr.bouncesLeft ?? 0) > 0) {
          pr.bouncesLeft = (pr.bouncesLeft ?? 0) - 1;
          pr.x = clamped.x;
          pr.y = clamped.y;
          if (clamped.nx !== 0) pr.vx = Math.abs(pr.vx) * Math.sign(clamped.nx);
          if (clamped.ny !== 0) pr.vy = Math.abs(pr.vy) * Math.sign(clamped.ny);
          this.sound.playRicochet(this.panAt(pr.x));
          this.spawnBurst(pr.x, pr.y, 5, '#FDE047', 45, 135, 2.5, 4.5, 0.12, 0.22, 'spark');
        } else {
          this.spawnBurst(pr.x, pr.y, 4, pr.isArctic ? '#A5F3FC' : '#E8F8F5', 40, 120, 2, 4, 0.12, 0.24, 'circle');
          w.projectiles.splice(i, 1);
          continue;
        }
      }

      if (pr.fromPlayer) {
        let hit = false;
        let consumed = false;
        // Player cannonballs can detonate interactive Sea Props (Powder Kegs / Venom Pods / Frost Crystals)
        for (let s = 0; s < w.seaProps.length; s++) {
          const prop = w.seaProps[s];
          if (prop.fuseTimer > 0) continue;
          if (circlesOverlap(pr.x, pr.y, pr.radius, prop.x, prop.y, prop.radius)) {
            prop.hp -= pr.damage;
            prop.hitFlashTimer = 0.08;
            this.spawnBurst(pr.x, pr.y, 5, '#FDE68A', 45, 130, 2.5, 4.5, 0.12, 0.24, 'spark');
            if (prop.hp <= 0) {
              this.triggerSeaProp(prop);
            } else {
              this.sound.playHit(false, this.panAt(prop.x));
            }
            hit = true;
            consumed = !pr.isBroadside;
            break;
          }
        }
        if (!hit) {
          for (let j = 0; j < w.enemies.length; j++) {
            const e = w.enemies[j];
            if (e.state === 'dying') continue;
            if (pr.hitEnemyIds && pr.hitEnemyIds.includes(e.id)) continue;
            if (circlesOverlap(pr.x, pr.y, pr.radius, e.x, e.y, e.radius)) {
              if (pr.hitEnemyIds) pr.hitEnemyIds.push(e.id);
              const knockMult = 0.2 * (1 + this.blessingRanks.copper_plating * 0.45);
              this.damageEnemy(e, pr.damage, pr.vx * knockMult, pr.vy * knockMult);
              if (pr.isCrit) {
                this.spawnBurst(pr.x, pr.y, 7, '#FDE047', 65, 195, 3, 6, 0.16, 0.34, 'star');
              }
              hit = true;
              if (!pr.isBroadside && (pr.bouncesLeft ?? 0) > 0) {
                // Ricochet toward nearest other living enemy!
                let nextTarget: Enemy | null = null;
                let bestD2 = 340 * 340;
                for (let k = 0; k < w.enemies.length; k++) {
                  const cand = w.enemies[k];
                  if (cand.state === 'dying' || cand.id === e.id) continue;
                  if (pr.hitEnemyIds && pr.hitEnemyIds.includes(cand.id)) continue;
                  const d2 = distanceSq(pr.x, pr.y, cand.x, cand.y);
                  if (d2 < bestD2) {
                    bestD2 = d2;
                    nextTarget = cand;
                  }
                }
                if (nextTarget) {
                  const spd = Math.hypot(pr.vx, pr.vy);
                  const ang = Math.atan2(nextTarget.y - pr.y, nextTarget.x - pr.x);
                  pr.vx = Math.cos(ang) * spd;
                  pr.vy = Math.sin(ang) * spd;
                  pr.bouncesLeft = (pr.bouncesLeft ?? 0) - 1;
                  this.sound.playRicochet(this.panAt(pr.x));
                  consumed = false;
                } else {
                  consumed = true;
                }
              } else if (!pr.isBroadside) {
                consumed = true;
              }
              break;
            }
          }
        }
        if (consumed) {
          w.projectiles.splice(i, 1);
        }
      } else {
        const p = w.player;
        if (circlesOverlap(pr.x, pr.y, pr.radius, p.x, p.y, p.radius)) {
          if (p.dashTimer > 0) {
            // Reward skillful Wake Dash dodges cleanly through incoming shots!
            if (!pr.grazed) {
              pr.grazed = true;
              this.perfectDodges += 1;
              p.dashCooldown = Math.max(0, p.dashCooldown - 0.45);
              w.comboTimer = Math.min(PLAYER_CONSTANTS.comboDuration, w.comboTimer + 1.3);
              const bonus = calculateScoreAward(60, w.combo);
              w.score += bonus;
              this.addBroadsideCharge(12);
              this.sound.playPerfectDodge();
              this.spawnParticle(p.x, p.y, 0, 0, 14, 52, 0.28, '#67E8F9', 'ring', 0.9, 0);
              this.spawnBurst(pr.x, pr.y, 6, '#E0F2FE', 60, 165, 2.5, 5, 0.16, 0.32, 'star');
              this.spawnFloatText(p.x, p.y - 28, `DODGE! +${bonus}`, '#67E8F9', 1.12);
              this.emitHud(true);
            }
            continue;
          }
          const hit = applyDamageToPlayer(w, pr.damage, pr.vx, pr.vy);
          if (hit) {
            this.damageFlash = 1;
            this.tookDamageThisWave = true;
            this.sound.playPlayerHurt();
            this.spawnBurst(
              pr.x,
              pr.y,
              10,
              pr.isArctic ? '#67E8F9' : pr.isSwamp ? '#A3E635' : '#EF4444',
              60,
              190,
              3,
              6.5,
              0.18,
              0.38,
              'spark'
            );
            this.spawnFloatText(p.x, p.y - 24, '-1 Hull', '#FCA5A5', 1.15);
            this.emitHud(true);
            w.projectiles.splice(i, 1);
          } else if (p.shieldTimer > 0) {
            this.sound.playShieldBlock();
            this.spawnBurst(pr.x, pr.y, 10, '#38BDF8', 75, 210, 3, 6, 0.18, 0.36, 'spark');
            this.spawnParticle(p.x, p.y, 0, 0, 22, 54, 0.24, '#BAE6FD', 'ring', 0.85, 0);
            this.spawnFloatText(p.x, p.y - 26, 'BLOCKED!', '#BAE6FD', 1.05);
            w.projectiles.splice(i, 1);
          }
        }
      }
    }
  }

  private triggerSeaProp(prop: SeaProp): void {
    const w = this.world;
    const idx = w.seaProps.findIndex((p) => p.id === prop.id);
    if (idx === -1) return;
    w.seaProps.splice(idx, 1);

    this.propsTriggered += 1;
    this.checkMedals();
    const pan = this.panAt(prop.x);

    if (prop.kind === 'keg') {
      const blastR = 132;
      w.hitstopTimer = Math.max(w.hitstopTimer, 0.048);
      w.trauma = Math.min(1, w.trauma + 0.48);
      this.sound.playKegBoom(pan);
      this.spawnExplosion(prop.x, prop.y, 1.65, '#EF4444', false, false, true);
      this.spawnParticle(prop.x, prop.y, 0, 0, 22, blastR * 1.05, 0.42, '#FDE047', 'ring', 0.94, 0);
      this.spawnFloatText(prop.x, prop.y - 22, 'BOOM!', '#FDE047', 1.38);

      let hits = 0;
      for (let i = 0; i < w.enemies.length; i++) {
        const e = w.enemies[i];
        if (e.state === 'dying') continue;
        if (circlesOverlap(e.x, e.y, e.radius, prop.x, prop.y, blastR)) {
          const dx = e.x - prop.x;
          const dy = e.y - prop.y;
          const d = Math.hypot(dx, dy) || 1;
          this.damageEnemy(e, 6, (dx / d) * 320, (dy / d) * 320);
          hits++;
        }
      }
      // Chain-detonate any adjacent kegs!
      for (let s = w.seaProps.length - 1; s >= 0; s--) {
        const other = w.seaProps[s];
        if (circlesOverlap(other.x, other.y, other.radius, prop.x, prop.y, blastR)) {
          this.triggerSeaProp(other);
        }
      }
      if (hits > 0) this.addBroadsideCharge(hits * 6);
    } else if (prop.kind === 'venom_pod') {
      const poolR = 112;
      this.sound.playVenomPop(pan);
      w.trauma = Math.min(1, w.trauma + 0.25);
      this.spawnBurst(prop.x, prop.y, 18, '#A3E635', 65, 220, 4, 8.5, 0.24, 0.52, 'bubble');
      this.spawnParticle(prop.x, prop.y, 0, 0, 16, poolR, 0.36, '#BEF264', 'ring', 0.9, 0);
      this.spawnFloatText(prop.x, prop.y - 22, 'SPORE BURST!', '#D9F99D', 1.24);
      w.pools.push({
        id: w.nextId++,
        kind: 'venom',
        x: prop.x,
        y: prop.y,
        radius: poolR,
        life: 4.8,
        maxLife: 4.8,
        tickTimer: 0.15,
      });
      for (let i = 0; i < w.enemies.length; i++) {
        const e = w.enemies[i];
        if (e.state !== 'dying' && circlesOverlap(e.x, e.y, e.radius, prop.x, prop.y, poolR)) {
          this.damageEnemy(e, 2, 0, 0);
        }
      }
    } else {
      // Arctic Frost Crystal freezes all nearby enemies & creates a chilled slick!
      const frostR = 148;
      this.sound.playFreezeShatter(pan);
      w.hitstopTimer = Math.max(w.hitstopTimer, 0.042);
      w.trauma = Math.min(1, w.trauma + 0.32);
      this.spawnBurst(prop.x, prop.y, 20, '#A5F3FC', 85, 260, 4.5, 9, 0.24, 0.56, 'star');
      this.spawnParticle(prop.x, prop.y, 0, 0, 18, frostR, 0.42, '#67E8F9', 'ring', 0.95, 0);
      this.spawnFloatText(prop.x, prop.y - 24, 'FREEZE!', '#BAE6FD', 1.34);
      w.pools.push({
        id: w.nextId++,
        kind: 'frost',
        x: prop.x,
        y: prop.y,
        radius: 108,
        life: 3.8,
        maxLife: 3.8,
        tickTimer: 0.4,
      });
      for (let i = 0; i < w.enemies.length; i++) {
        const e = w.enemies[i];
        if (e.state === 'dying') continue;
        if (circlesOverlap(e.x, e.y, e.radius, prop.x, prop.y, frostR)) {
          applyFreezeToEnemy(e, 2.5);
          this.damageEnemy(e, 2, 0, 0);
        }
      }
    }
  }

  private updateSeaProps(dt: number): void {
    const w = this.world;
    const p = w.player;
    for (let i = w.seaProps.length - 1; i >= 0; i--) {
      const prop = w.seaProps[i];
      prop.bobPhase += dt * 2.8;
      if (prop.hitFlashTimer > 0) prop.hitFlashTimer = Math.max(0, prop.hitFlashTimer - dt);
      if (prop.fuseTimer > 0) {
        prop.fuseTimer -= dt;
        if (prop.fuseTimer <= 0) {
          this.triggerSeaProp(prop);
          continue;
        }
      }
      // Dashing right through a sea prop immediately triggers it safely!
      if (p.dashTimer > 0 && circlesOverlap(p.x, p.y, p.radius + 6, prop.x, prop.y, prop.radius)) {
        this.triggerSeaProp(prop);
      }
    }
  }

  private updatePools(dt: number): void {
    const w = this.world;
    for (let i = w.pools.length - 1; i >= 0; i--) {
      const pool = w.pools[i];
      pool.life -= dt;
      if (pool.life <= 0) {
        w.pools.splice(i, 1);
        continue;
      }
      pool.tickTimer -= dt;
      if (pool.tickTimer <= 0) {
        pool.tickTimer = pool.kind === 'venom' ? 0.55 : 0.7;
        for (let j = 0; j < w.enemies.length; j++) {
          const e = w.enemies[j];
          if (e.state === 'dying') continue;
          if (circlesOverlap(e.x, e.y, e.radius, pool.x, pool.y, pool.radius)) {
            if (pool.kind === 'venom') {
              this.damageEnemy(e, 1, 0, 0);
              e.vx *= 0.65;
              e.vy *= 0.65;
            } else {
              applyFreezeToEnemy(e, 0.95);
            }
          }
        }
      }
    }
  }

  private updateMines(dt: number): void {
    const w = this.world;
    for (let i = w.mines.length - 1; i >= 0; i--) {
      const mine = w.mines[i];
      mine.bobPhase += dt * 4;
      mine.life -= dt;
      if (mine.armedTimer > 0) mine.armedTimer = Math.max(0, mine.armedTimer - dt);
      if (mine.life <= 0) {
        this.detonateMine(mine, i);
        continue;
      }
      if (mine.armedTimer <= 0) {
        let triggered = false;
        for (let j = 0; j < w.enemies.length; j++) {
          const e = w.enemies[j];
          if (e.state !== 'dying' && circlesOverlap(e.x, e.y, e.radius, mine.x, mine.y, mine.radius + 32)) {
            triggered = true;
            break;
          }
        }
        if (triggered) {
          this.detonateMine(mine, i);
        }
      }
    }
  }

  private detonateMine(mine: { x: number; y: number }, index: number): void {
    const w = this.world;
    w.mines.splice(index, 1);
    const blastR = 92;
    this.sound.playSplashExplosion(false, this.panAt(mine.x));
    w.trauma = Math.min(1, w.trauma + 0.24);
    this.spawnParticle(mine.x, mine.y, 0, 0, 14, blastR, 0.34, '#C084FC', 'ring', 0.9, 0);
    this.spawnBurst(mine.x, mine.y, 12, '#E9D5FF', 75, 220, 3.5, 6.5, 0.18, 0.4, 'star');
    for (let j = 0; j < w.enemies.length; j++) {
      const e = w.enemies[j];
      if (e.state === 'dying') continue;
      if (circlesOverlap(e.x, e.y, e.radius, mine.x, mine.y, blastR)) {
        const dx = e.x - mine.x;
        const dy = e.y - mine.y;
        const d = Math.hypot(dx, dy) || 1;
        this.damageEnemy(e, 3 + this.blessingRanks.storm_wake, (dx / d) * 260, (dy / d) * 260);
      }
    }
  }

  private damageEnemy(
    e: Enemy,
    damage: number,
    knockX: number,
    knockY: number,
    fromDash = false
  ): void {
    const w = this.world;
    if (e.state === 'dying') return;

    const boss = isBossKind(e.kind);
    const frozenBonus = (e.freezeTimer ?? 0) > 0 && fromDash ? 2 : 1;
    const rawDamage = damage * frozenBonus;
    if (frozenBonus > 1) {
      e.freezeTimer = 0;
      this.sound.playFreezeShatter(this.panAt(e.x));
      this.spawnFloatText(e.x, e.y - 30, 'SHATTER!', '#A5F3FC', 1.32);
    }
    const actualDamage = boss && fromDash ? Math.min(rawDamage, 5) : rawDamage;
    e.hp -= actualDamage;
    e.hitFlashTimer = 0.08;
    e.hitSquish = boss ? 0.55 : 1;
    e.vx += knockX * (boss ? 0.2 : 1);
    e.vy += knockY * (boss ? 0.2 : 1);

    // Dramatic Boss Phase 2 Enrage Transition at 50% HP
    if (boss && !e.enragedTriggered && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.enragedTriggered = true;
      w.hitstopTimer = Math.max(w.hitstopTimer, 0.08);
      w.trauma = Math.min(1, w.trauma + 0.55);
      this.sound.playBossPhase2();
      this.spawnParticle(
        e.x,
        e.y,
        0,
        0,
        e.radius * 0.8,
        e.radius * 3.4,
        0.55,
        e.kind === 'boss_frost' ? '#67E8F9' : e.kind === 'boss_croc' ? '#A3E635' : '#FB923C',
        'ring',
        0.95,
        0
      );
      this.spawnFloatText(e.x, e.y - 54, 'PHASE 2 · ENRAGED!', '#FDE047', 1.44);
    }

    if (e.hp <= 0) {
      e.hp = 0;
      e.state = 'dying';
      e.deathTimer = boss ? 0.78 : 0.36;
      e.hasToken = false;
      w.enemiesDefeated += 1;

      if (fromDash && this.blessingRanks.ramming_prow > 0) {
        w.player.dashCooldown *= 0.52;
      }

      if (e.kind === 'loot_skiff') {
        this.skiffsSunk += 1;
        this.sound.playTreasureSink(this.panAt(e.x));
        this.spawnConfetti(e.x, e.y, 34);
        this.spawnBurst(e.x, e.y, 16, '#FDE047', 90, 260, 4.5, 8.5, 0.28, 0.62, 'star');
        // Guaranteed bonus supply crate (or repair if player is low HP)!
        const dropKind = w.player.hp <= 2 ? 'repair' : 'crate';
        const drop = spawnPickup(w, dropKind);
        drop.x = clamp(e.x, w.arena.wallThickness + 64, w.arena.width - w.arena.wallThickness - 64);
        drop.y = clamp(e.y, w.arena.wallThickness + 64, w.arena.height - w.arena.wallThickness - 64);
        this.spawnFloatText(e.x, e.y - 32, 'TREASURE! +DROP', '#FDE047', 1.38);
      }

      const prevCombo = w.combo;
      const basePts = e.scoreValue + (fromDash ? 75 : 0);
      const awarded = calculateScoreAward(basePts, w.combo);
      w.score += awarded;
      w.combo = Math.min(PLAYER_CONSTANTS.maxCombo, w.combo + 1);
      if (w.combo > this.maxCombo) this.maxCombo = w.combo;
      w.comboTimer = PLAYER_CONSTANTS.comboDuration;
      w.comboBurstSeq += 1;
      this.addBroadsideCharge(
        boss ? 45 : e.kind === 'loot_skiff' ? 30 : e.kind === 'bruiser' ? 18 : e.kind === 'mortar' ? 15 : 10
      );
      this.checkMedals();

      if (w.combo >= 2) {
        const tier = getComboTier(w.combo);
        this.spawnBurst(
          w.player.x,
          w.player.y,
          tier.flareCount,
          tier.endColor,
          65,
          165,
          3.5,
          6.8,
          0.22,
          0.42,
          'star'
        );
        this.spawnParticle(w.player.x, w.player.y, 0, 0, 22, 62, 0.34, tier.color, 'ring', 0.72, 0);
        if (w.combo < 4 || w.combo % 2 !== 0) {
          this.sound.playComboFlare(w.combo);
        }
      }

      w.hitstopTimer = boss ? 0.1 : fromDash ? 0.062 : 0.044;
      w.trauma = Math.min(
        1,
        w.trauma + (boss ? 0.75 : fromDash ? 0.38 : e.kind === 'mortar' ? 0.36 : 0.24)
      );
      const pan = this.panAt(e.x);
      if (fromDash) {
        this.sound.playSmash(pan);
      } else {
        this.sound.playHit(true, pan);
      }

      const burstColor = boss
        ? e.kind === 'boss_croc'
          ? '#65A30D'
          : e.kind === 'boss_frost'
            ? '#38BDF8'
            : '#DC2626'
        : w.worldId === 'arctic'
          ? e.kind === 'viper'
            ? '#22D3EE'
            : e.kind === 'gunner'
              ? '#7DD3FC'
              : e.kind === 'bomber'
                ? '#38BDF8'
                : e.kind === 'bruiser'
                  ? '#BAE6FD'
                  : '#E0F2FE'
          : w.worldId === 'swamp'
            ? e.kind === 'drifter'
              ? '#65A30D'
              : e.kind === 'viper'
                ? '#22C55E'
                : e.kind === 'gunner'
                  ? '#84CC16'
                  : e.kind === 'bomber'
                    ? '#BEF264'
                    : e.kind === 'bruiser'
                      ? '#365314'
                      : e.kind === 'mortar'
                        ? '#A3E635'
                        : '#3F6212'
            : e.kind === 'drifter'
              ? '#DC2626'
              : e.kind === 'gunner'
                ? '#38BDF8'
                : e.kind === 'bomber'
                  ? '#F97316'
                  : e.kind === 'bruiser'
                    ? '#F59E0B'
                    : e.kind === 'mortar'
                      ? '#F0B446'
                      : '#991B1B';
      const boomScale = boss
        ? 1.85
        : e.kind === 'bruiser'
          ? 1.42
          : e.kind === 'bomber'
            ? 1.48
            : e.kind === 'mortar'
              ? 1.25
              : fromDash
                ? 1.22
                : 1.0;
      this.spawnExplosion(e.x, e.y, boomScale, burstColor, w.worldId === 'swamp', boss, fromDash);
      if (boss || e.kind === 'mortar' || e.kind === 'bomber' || e.kind === 'bruiser') {
        this.sound.playSplashExplosion(boss || e.kind === 'bomber', this.panAt(e.x));
      }

      if (e.kind === 'bomber') {
        this.detonateBomber(e, true);
      } else if (e.kind === 'cryo') {
        // Cryo-Prism shatters into 6 radial frost shards on destruction!
        const shardSpd = 265 * getWorldDifficultyMult(w.wave).projectileSpeedMult;
        for (let k = 0; k < 6; k++) {
          const a = e.angle + (k * Math.PI * 2) / 6;
          w.projectiles.push(
            createEnemyProjectile(
              w.nextId++,
              e.x + Math.cos(a) * 14,
              e.y + Math.sin(a) * 14,
              a,
              shardSpd,
              false,
              6.5,
              2.2,
              true
            )
          );
        }
        this.spawnParticle(e.x, e.y, 0, 0, 18, 72, 0.36, '#67E8F9', 'ring', 0.9, 0);
        this.spawnFloatText(e.x, e.y - 24, 'SHATTER!', '#A5F3FC', 1.15);
      }

      if (boss) {
        w.bossActive = false;
        this.portal.happyTime();
        this.portal.sendScore(w.score);
        // Secondary ring of perimeter blasts around the defeated boss hull
        for (let b = 0; b < 5; b++) {
          const ba = (b * Math.PI * 2) / 5 + Math.random() * 0.4;
          const bx = e.x + Math.cos(ba) * 42;
          const by = e.y + Math.sin(ba) * 42;
          this.spawnExplosion(bx, by, 0.85, burstColor, w.worldId === 'swamp', false, true);
        }
        this.spawnConfetti(e.x, e.y, 44);
        this.spawnFloatText(e.x, e.y - 34, `BOSS DEFEATED +${awarded}`, '#FDE68A', 1.48);
        // Clear lingering escorts with splash explosions so transition feels triumphant
        for (let k = 0; k < w.enemies.length; k++) {
          const other = w.enemies[k];
          if (other.id !== e.id && other.state !== 'dying') {
            other.hp = 0;
            other.state = 'dying';
            other.deathTimer = 0.35;
            other.hasToken = false;
            this.spawnExplosion(other.x, other.y, 0.8, '#FDE68A', w.worldId === 'swamp', false, false);
          }
        }
      } else if (fromDash) {
        this.spawnConfetti(e.x, e.y, 12);
        this.spawnFloatText(e.x, e.y - 20, `SMASH +${awarded}`, '#FDE68A', 1.32);
      } else if (w.combo >= 4 && w.combo !== prevCombo && w.combo % 2 === 0) {
        this.sound.playComboMilestone(w.combo);
        this.spawnConfetti(e.x, e.y, 16);
        const shout = w.combo >= 8 ? 'MAX' : w.combo >= 6 ? 'ON FIRE' : 'SUPER';
        this.spawnFloatText(e.x, e.y - 20, `${shout} +${awarded}`, '#FDE68A', 1.34);
      } else {
        this.spawnFloatText(
          e.x,
          e.y - 16,
          `+${awarded}`,
          w.combo >= 3 ? '#FDE68A' : '#FFFFFF',
          w.combo >= 3 ? 1.18 : 1.04
        );
      }
      this.emitHud(true);
    } else {
      this.sound.playHit(false, this.panAt(e.x));
      this.spawnBurst(e.x, e.y, 6, '#FDE68A', 55, 145, 3, 5.5, 0.14, 0.26, 'star');
      this.spawnBurst(e.x, e.y, 3, '#E8F8F5', 30, 90, 3, 5, 0.22, 0.4, 'bubble');
      if (boss) {
        this.emitHud(false);
      }
    }
  }

  private updateEnemies(dt: number): void {
    const w = this.world;
    const p = w.player;
    const tokenBudget = w.waveConfig.attackTokenBudget;
    const isSwamp = w.worldId === 'swamp';
    const isArctic = w.worldId === 'arctic';
    const diff = getWorldDifficultyMult(w.wave);

    for (let i = w.enemies.length - 1; i >= 0; i--) {
      const e = w.enemies[i];
      e.bobPhase += dt * 3.1;
      if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
      if (e.hitSquish > 0) e.hitSquish = Math.max(0, e.hitSquish - dt * 6.5);
      if (e.spawnScale < 1) {
        e.spawnScale = Math.min(1, e.spawnScale + dt * (isBossKind(e.kind) ? 1.8 : 3.6));
      }

      // KO dissolve phase
      if (e.state === 'dying') {
        e.deathTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= Math.exp(-6 * dt);
        e.vy *= Math.exp(-6 * dt);
        if (e.deathTimer <= 0) {
          w.enemies.splice(i, 1);
        }
        continue;
      }

      // Frost crystal freeze status slows/halts movement & delays attacks
      if ((e.freezeTimer ?? 0) > 0) {
        e.freezeTimer = Math.max(0, (e.freezeTimer ?? 0) - dt);
        e.vx *= Math.exp(-7 * dt);
        e.vy *= Math.exp(-7 * dt);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const fClamp = clampInsideArena(e.x, e.y, e.radius, w.arena);
        e.x = fClamp.x;
        e.y = fClamp.y;
        continue;
      }

      // Golden Loot Skiff flees swiftly around the harbor basin dropping coin glints!
      if (e.kind === 'loot_skiff') {
        e.escapeTimer = (e.escapeTimer ?? 12) - dt;
        if (Math.random() < 0.35) {
          this.spawnParticle(
            e.x - Math.cos(e.angle) * 18,
            e.y - Math.sin(e.angle) * 18,
            (Math.random() - 0.5) * 28,
            (Math.random() - 0.5) * 28,
            4.5,
            0.8,
            0.42,
            '#FDE047',
            'star',
            0.9,
            1.8,
            Math.random() * Math.PI,
            9
          );
        }
        const tx = e.targetX - e.x;
        const ty = e.targetY - e.y;
        const td = Math.hypot(tx, ty);
        if (td < 90) {
          // Pick a fresh far corner to dash across
          e.targetX = e.x < w.arena.width * 0.5 ? w.arena.width - w.arena.wallThickness - 95 : w.arena.wallThickness + 95;
          e.targetY = e.y < w.arena.height * 0.5 ? w.arena.height - w.arena.wallThickness - 95 : w.arena.wallThickness + 95;
        }
        const spd = ENEMY_SPECS.loot_skiff.speed;
        const desiredVx = (tx / (td || 1)) * spd;
        const desiredVy = (ty / (td || 1)) * spd;
        e.vx += (desiredVx - e.vx) * (1 - Math.exp(-4.5 * dt));
        e.vy += (desiredVy - e.vy) * (1 - Math.exp(-4.5 * dt));
        e.angle = angleLerp(e.angle, Math.atan2(e.vy, e.vx), 1 - Math.exp(-7 * dt));
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const lc = clampInsideArena(e.x, e.y, e.radius, w.arena);
        e.x = lc.x;
        e.y = lc.y;
        if (e.escapeTimer <= 0) {
          this.spawnBurst(e.x, e.y, 8, '#FDE047', 40, 120, 3, 6, 0.2, 0.45, 'spark');
          this.spawnFloatText(e.x, e.y - 20, 'ESCAPED!', '#FEF3C7', 1.1);
          w.enemies.splice(i, 1);
          continue;
        }
        // Allow player Wake Dash to smash the fleeing Loot Skiff without taking contact damage
        const skiffRamBonus = p.dashTimer > 0 ? getDashHitRadiusBonus(this.blessingRanks.ramming_prow) : 0;
        if (p.dashTimer > 0 && circlesOverlap(p.x, p.y, p.radius + skiffRamBonus, e.x, e.y, e.radius)) {
          this.damageEnemy(e, getDashSmashDamage(this.blessingRanks.ramming_prow), p.dashDirX * 220, p.dashDirY * 220, true);
        }
        continue;
      }

      const spec = ENEMY_SPECS[e.kind];
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      const dirX = dx / dist;
      const dirY = dy / dist;

      // Crocodile jaw animation in Bayou Swamp & for King Snapjaw
      if ((isSwamp && (e.kind === 'drifter' || e.kind === 'rammer')) || e.kind === 'boss_croc') {
        const wantOpen =
          e.state === 'telegraph' || e.state === 'attack'
            ? 1
            : dist < (e.kind === 'boss_croc' ? 195 : 145)
              ? 0.55 + Math.max(0, Math.sin(w.time * 10 + e.id)) * 0.45
              : Math.max(0, Math.sin(w.time * 2.4 + e.id)) * 0.16;
        e.jawOpen += (wantOpen - e.jawOpen) * (1 - Math.exp(-10 * dt));
      } else {
        e.jawOpen = 0;
      }

      // Soft separation between enemies so they don't stack into one blob
      let sepX = 0;
      let sepY = 0;
      for (let j = 0; j < w.enemies.length; j++) {
        if (i === j) continue;
        const other = w.enemies[j];
        if (other.state === 'dying') continue;
        const sdx = e.x - other.x;
        const sdy = e.y - other.y;
        const sd = Math.hypot(sdx, sdy);
        const minSep = e.radius + other.radius + 10;
        if (sd > 0.01 && sd < minSep) {
          const push = (minSep - sd) / minSep;
          sepX += (sdx / sd) * push * 130;
          sepY += (sdy / sd) * push * 130;
        }
      }

      if (e.kind === 'squid') {
        // Orbit at mid-range, lock the fan, then jet backwards after firing.
        // The aim stays fixed through the warning, even if the player dashes.
        if (e.state === 'active') {
          const pull = clamp((dist - 285) / 90, -1, 1);
          const strafe = Math.sin(e.bobPhase * 0.65) * 0.65;
          const speed = spec.speed * w.waveConfig.speedMult;
          const ease = 1 - Math.exp(-6 * dt);
          e.vx += ((dirX * pull - dirY * strafe) * speed + sepX - e.vx) * ease;
          e.vy += ((dirY * pull + dirX * strafe) * speed + sepY - e.vy) * ease;
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), ease);
          e.cooldownTimer -= dt;
          if (e.cooldownTimer <= 0 && dist < SQUID_RANGE && dist > 165 &&
              countActiveAttackTokens(w.enemies) < tokenBudget) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration;
            e.angle = Math.atan2(dy, dx);
            e.vx = e.vy = 0;
            this.sound.playSquidCall(this.panAt(e.x), w.worldId);
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          e.vx = e.vy = 0;
          if (e.stateTimer <= 0) {
            const speed = Math.min(360, 245 * diff.projectileSpeedMult);
            for (const offset of SQUID_FAN) {
              const a = e.angle + offset;
              w.projectiles.push(createEnemyProjectile(
                w.nextId++, e.x + Math.cos(a) * 25, e.y + Math.sin(a) * 25,
                a, speed, isSwamp, 7, (SQUID_RANGE - 25) / speed, isArctic
              ));
            }
            e.state = 'recover';
            e.stateTimer = 0.58;
            e.hasToken = false;
            e.vx = -Math.cos(e.angle) * 225;
            e.vy = -Math.sin(e.angle) * 225;
            this.spawnBurst(e.x, e.y, 9, '#D1FAFF', 40, 140, 2, 5, 0.15, 0.36, 'bubble');
            this.sound.playInkJet(this.panAt(e.x));
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.exp(-5 * dt);
          e.vy *= Math.exp(-5 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'corsair') {
        // Pirate Cove exclusive: agile Twin-Flintlock Brig firing parallel twin shots!
        if (e.state === 'active') {
          const strafeSign = e.id % 2 === 0 ? 1 : -1;
          const tangentX = -dirY * strafeSign;
          const tangentY = dirX * strafeSign;
          const pull = dist < 170 ? -0.55 : dist > 300 ? 0.72 : 0.1;
          const spd = spec.speed * w.waveConfig.speedMult;
          const targetVx = (tangentX * 0.85 + dirX * pull) * spd + sepX * 0.7;
          const targetVy = (tangentY * 0.85 + dirY * pull) * spd + sepY * 0.7;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-5.8 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-5.8 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-8.5 * dt));

          e.cooldownTimer -= dt;
          if (e.cooldownTimer <= 0 && dist < 500 && countActiveAttackTokens(w.enemies) < tokenBudget) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration * Math.max(0.76, diff.cooldownMult);
            e.angle = Math.atan2(dy, dx);
            e.vx += tangentX * 140;
            e.vy += tangentY * 140;
          }
        } else if (e.state === 'telegraph') {
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-6.5 * dt));
          e.vx *= Math.exp(-6 * dt);
          e.vy *= Math.exp(-6 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const shotSpeed = 355 * diff.projectileSpeedMult;
            const perpX = -Math.sin(e.angle) * 8;
            const perpY = Math.cos(e.angle) * 8;
            const fwdX = Math.cos(e.angle) * (e.radius + 7);
            const fwdY = Math.sin(e.angle) * (e.radius + 7);
            for (const s of [-1, 1]) {
              w.projectiles.push(
                createEnemyProjectile(
                  w.nextId++,
                  e.x + fwdX + perpX * s,
                  e.y + fwdY + perpY * s,
                  e.angle,
                  shotSpeed,
                  false,
                  7.2,
                  3.0,
                  false
                )
              );
            }
            this.spawnBurst(e.x + fwdX, e.y + fwdY, 8, '#FDE047', 50, 150, 3, 5.5, 0.14, 0.26, 'spark');
            this.sound.playEnemyShot(false, this.panAt(e.x));
            e.hasToken = false;
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'shaman') {
        // Bayou Swamp exclusive: Voodoo Lantern Skiff firing 3-way toxic burst & healing nearby swamp allies!
        if (e.state === 'active') {
          const strafeSign = e.id % 2 === 0 ? 1 : -1;
          const tangentX = -dirY * strafeSign;
          const tangentY = dirX * strafeSign;
          const pull = dist < 210 ? -0.6 : dist > 330 ? 0.6 : 0;
          const spd = spec.speed * w.waveConfig.speedMult;
          const targetVx = (tangentX * 0.7 + dirX * pull) * spd + sepX * 0.65;
          const targetVy = (tangentY * 0.7 + dirY * pull) * spd + sepY * 0.65;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-4.2 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-4.2 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-6 * dt));

          e.cooldownTimer -= dt;
          if (e.cooldownTimer <= 0 && countActiveAttackTokens(w.enemies) < tokenBudget) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration * Math.max(0.76, diff.cooldownMult);
            e.vx *= 0.28;
            e.vy *= 0.28;
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-8 * dt);
          e.vy *= Math.exp(-8 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            // Heal nearby damaged swamp allies (+1 HP, capped at maxHp)
            let healedAny = false;
            for (let k = 0; k < w.enemies.length; k++) {
              const ally = w.enemies[k];
              if (
                ally.id !== e.id &&
                ally.state !== 'dying' &&
                ally.hp < ally.maxHp &&
                !isBossKind(ally.kind) &&
                distanceSq(e.x, e.y, ally.x, ally.y) <= 185 * 185
              ) {
                ally.hp = Math.min(ally.maxHp, ally.hp + 1);
                healedAny = true;
                this.spawnParticle(ally.x, ally.y, 0, 0, 12, 34, 0.35, '#C084FC', 'ring', 0.85, 0);
              }
            }
            if (healedAny) {
              this.spawnParticle(e.x, e.y, 0, 0, 18, 170, 0.48, '#A855F7', 'ring', 0.45, 0);
            }
            // 3-way spread of toxic swamp bolts
            const baseA = Math.atan2(dy, dx);
            const shotSpeed = 285 * diff.projectileSpeedMult;
            for (const off of [-0.34, 0, 0.34]) {
              const a = baseA + off;
              w.projectiles.push(
                createEnemyProjectile(
                  w.nextId++,
                  e.x + Math.cos(a) * (e.radius + 5),
                  e.y + Math.sin(a) * (e.radius + 5),
                  a,
                  shotSpeed,
                  true,
                  8.2,
                  3.3,
                  false
                )
              );
            }
            this.sound.playBroadside(true, this.panAt(e.x));
            e.hasToken = false;
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'cryo') {
        // Antarctic Drift exclusive: Cryo-Prism Iceberg firing 4-way rotating frost beams & shattering on death!
        if (e.state === 'active') {
          const strafeSign = e.id % 2 === 0 ? 1 : -1;
          const tangentX = -dirY * strafeSign;
          const tangentY = dirX * strafeSign;
          const pull = dist < 190 ? -0.4 : dist > 320 ? 0.55 : 0;
          const spd = spec.speed * w.waveConfig.speedMult;
          const targetVx = (tangentX * 0.65 + dirX * pull) * spd + sepX * 0.6;
          const targetVy = (tangentY * 0.65 + dirY * pull) * spd + sepY * 0.6;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-3.4 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-3.4 * dt));
          e.angle += dt * 0.85 * strafeSign;

          e.cooldownTimer -= dt;
          if (e.cooldownTimer <= 0 && countActiveAttackTokens(w.enemies) < tokenBudget) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration * Math.max(0.75, diff.cooldownMult);
            e.vx *= 0.2;
            e.vy *= 0.2;
          }
        } else if (e.state === 'telegraph') {
          e.angle += dt * 2.8;
          e.vx *= Math.exp(-8 * dt);
          e.vy *= Math.exp(-8 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const shotSpeed = 300 * diff.projectileSpeedMult;
            for (let k = 0; k < 4; k++) {
              const a = e.angle + (k * Math.PI) / 2;
              w.projectiles.push(
                createEnemyProjectile(
                  w.nextId++,
                  e.x + Math.cos(a) * (e.radius + 4),
                  e.y + Math.sin(a) * (e.radius + 4),
                  a,
                  shotSpeed,
                  false,
                  7.8,
                  3.1,
                  true
                )
              );
            }
            this.spawnBurst(e.x, e.y, 8, '#A5F3FC', 45, 140, 2.5, 5, 0.16, 0.3, 'spark');
            this.sound.playEnemyShot(false, this.panAt(e.x));
            e.hasToken = false;
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'viper') {
        // Serpentine Swamp Viper / Frost Serpent — slithers in waves, lunges, and SLOWS player on bite!
        if (e.state === 'active') {
          const weave = Math.sin(w.time * 5.8 + e.id * 1.9) * 0.72;
          const tangentX = -dirY * weave;
          const tangentY = dirX * weave;
          const spd = spec.speed * w.waveConfig.speedMult;
          const targetVx = (dirX + tangentX) * spd + sepX * 0.65;
          const targetVy = (dirY + tangentY) * spd + sepY * 0.65;
          const k = 1 - Math.exp(-7.2 * dt);
          e.vx += (targetVx - e.vx) * k;
          e.vy += (targetVy - e.vy) * k;
          e.angle = angleLerp(e.angle, Math.atan2(e.vy, e.vx), 1 - Math.exp(-10 * dt));

          e.cooldownTimer -= dt;
          if (
            e.cooldownTimer <= 0 &&
            dist < 225 &&
            countActiveAttackTokens(w.enemies) < tokenBudget
          ) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration * Math.max(0.76, diff.cooldownMult);
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
            e.vx *= 0.22;
            e.vy *= 0.22;
            this.sound.playPredatorWarning(w.worldId, this.panAt(e.x));
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-9 * dt);
          e.vy *= Math.exp(-9 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.26;
            const lungeSpeed = (isArctic ? 510 : 470) * Math.min(1.28, diff.speedMult);
            e.vx = e.chargeDirX * lungeSpeed;
            e.vy = e.chargeDirY * lungeSpeed;
            this.sound.playLunge(this.panAt(e.x),w.worldId);
            this.spawnBurst(
              e.x,
              e.y,
              6,
              isArctic ? '#67E8F9' : '#4ADE80',
              40,
              125,
              2.5,
              5,
              0.16,
              0.3,
              'wake'
            );
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.34;
            e.hasToken = false;
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.exp(-6 * dt);
          e.vy *= Math.exp(-6 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'drifter') {
        // Pirate raider sloop (Cove) / Snapping crocodile (Swamp) with active lunge attack!
        if (e.state === 'active') {
          const spd = spec.speed * w.waveConfig.speedMult;
          const targetVx = dirX * spd + sepX;
          const targetVy = dirY * spd + sepY;
          const k = 1 - Math.exp(-5.5 * dt);
          e.vx += (targetVx - e.vx) * k;
          e.vy += (targetVy - e.vy) * k;
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-7 * dt));

          e.cooldownTimer -= dt;
          if (
            e.cooldownTimer <= 0 &&
            dist < 215 &&
            countActiveAttackTokens(w.enemies) < tokenBudget
          ) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = (isSwamp ? 0.36 : 0.44) * Math.max(0.78, diff.cooldownMult);
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
            e.vx *= 0.25;
            e.vy *= 0.25;
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-8 * dt);
          e.vy *= Math.exp(-8 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.28;
            const lungeSpeed = (isSwamp ? 440 : 395) * Math.min(1.3, diff.speedMult);
            e.vx = e.chargeDirX * lungeSpeed;
            e.vy = e.chargeDirY * lungeSpeed;
            this.sound.playLunge(this.panAt(e.x),w.worldId);
            this.spawnBurst(e.x, e.y, 6, isSwamp ? '#BEF264' : '#E0F2FE', 40, 120, 3, 5.5, 0.16, 0.3, 'wake');
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (Math.random() < 0.55) {
            this.spawnParticle(
              e.x - e.chargeDirX * 14,
              e.y - e.chargeDirY * 14,
              -e.chargeDirX * 50,
              -e.chargeDirY * 50,
              4.2,
              1,
              0.2,
              isSwamp ? '#BEF264' : '#FFFFFF',
              'droplet',
              0.78,
              2.5
            );
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.32;
            e.hasToken = false;
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.exp(-6.5 * dt);
          e.vy *= Math.exp(-6.5 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'active';
            e.cooldownTimer = (1.9 + Math.random() * 0.7) * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'bomber') {
        // Explosive Powder Keg Fireship (Cove) / Toxic Gas Spore-Toad (Swamp)
        if (e.state === 'active') {
          const spd = spec.speed * w.waveConfig.speedMult;
          const targetVx = dirX * spd + sepX * 0.85;
          const targetVy = dirY * spd + sepY * 0.85;
          const k = 1 - Math.exp(-5.8 * dt);
          e.vx += (targetVx - e.vx) * k;
          e.vy += (targetVy - e.vy) * k;
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-8 * dt));

          // Trailing fuse sparks / toxic bubbles
          if (Math.random() < 0.45) {
            this.spawnParticle(
              e.x - Math.cos(e.angle) * 14,
              e.y - Math.sin(e.angle) * 14,
              (Math.random() - 0.5) * 40,
              (Math.random() - 0.5) * 40,
              isSwamp ? 4 : 3.5,
              0.8,
              0.24,
              isSwamp ? '#A3E635' : '#FB923C',
              isSwamp ? 'bubble' : 'spark',
              0.9,
              2.5
            );
          }

          if (dist < (isSwamp ? 114 : 102)) {
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration * Math.max(0.8, diff.cooldownMult);
            this.sound.playFuseTick(this.panAt(e.x));
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-9 * dt);
          e.vy *= Math.exp(-9 * dt);
          e.stateTimer -= dt;
          if (Math.random() < 0.65) {
            this.spawnParticle(
              e.x + (Math.random() - 0.5) * 18,
              e.y + (Math.random() - 0.5) * 18,
              (Math.random() - 0.5) * 80,
              (Math.random() - 0.5) * 80,
              4.2,
              0.6,
              0.2,
              isSwamp ? '#FEF08A' : '#FDE047',
              'spark',
              0.95,
              2.6
            );
          }
          if (e.stateTimer <= 0) {
            e.hp = 0;
            e.state = 'dying';
            e.deathTimer = 0.25;
            e.hasToken = false;
            this.detonateBomber(e, false);
          }
        }
      } else if (e.kind === 'bruiser') {
        // Heavy Armored Broadside Brig (Cove) / Moss Snap-Turtle Brute (Swamp) — 3-shot spread volley!
        if (e.state === 'active') {
          const preferred = 275;
          const tangentX = -dirY * (e.id % 2 === 0 ? 1 : -1);
          const tangentY = dirX * (e.id % 2 === 0 ? 1 : -1);
          const pull = dist < preferred - 60 ? -0.55 : dist > preferred + 65 ? 0.8 : 0.1;
          const moveSpd = spec.speed * w.waveConfig.speedMult;
          const targetVx = (tangentX * 0.62 + dirX * pull) * moveSpd + sepX * 0.6;
          const targetVy = (tangentY * 0.62 + dirY * pull) * moveSpd + sepY * 0.6;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-3.5 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-3.5 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-5.5 * dt));

          e.cooldownTimer -= dt;
          if (
            e.cooldownTimer <= 0 &&
            dist < 560 &&
            countActiveAttackTokens(w.enemies) < tokenBudget
          ) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration * Math.max(0.78, diff.cooldownMult);
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
            e.vx *= 0.25;
            e.vy *= 0.25;
          }
        } else if (e.state === 'telegraph') {
          const aim = Math.atan2(dy, dx);
          e.angle = angleLerp(e.angle, aim, 1 - Math.exp(-4.2 * dt));
          e.vx *= Math.exp(-8 * dt);
          e.vy *= Math.exp(-8 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const shotSpeed = 295 * diff.projectileSpeedMult;
            const spread = [-0.28, 0, 0.28];
            for (const off of spread) {
              const a = e.angle + off;
              const mx = e.x + Math.cos(a) * (e.radius + 7);
              const my = e.y + Math.sin(a) * (e.radius + 7);
              w.projectiles.push(
                createEnemyProjectile(w.nextId++, mx, my, a, shotSpeed, isSwamp, 8, 3.2, isArctic)
              );
            }
            const fx = e.x + Math.cos(e.angle) * e.radius;
            const fy = e.y + Math.sin(e.angle) * e.radius;
            this.spawnBurst(fx, fy, 10, isSwamp ? '#BEF264' : '#FDBA74', 55, 165, 3, 6, 0.16, 0.3, 'spark');
            this.sound.playBroadside(isSwamp, this.panAt(e.x));
            e.vx -= Math.cos(e.angle) * 75;
            e.vy -= Math.sin(e.angle) * 75;
            e.hasToken = false;
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'gunner') {
        // Ranged Pirate Gunboat (Cove) / Venom Spitting Snapper (Swamp)
        if (e.state === 'active') {
          const preferred = 245;
          const tangentX = -dirY * (e.id % 2 === 0 ? 1 : -1);
          const tangentY = dirX * (e.id % 2 === 0 ? 1 : -1);
          const pull = dist < preferred - 55 ? -0.75 : dist > preferred + 65 ? 0.75 : 0;
          const moveSpd = spec.speed * w.waveConfig.speedMult;
          const targetVx = (tangentX * 0.75 + dirX * pull) * moveSpd + sepX * 0.7;
          const targetVy = (tangentY * 0.75 + dirY * pull) * moveSpd + sepY * 0.7;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-4.5 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-4.5 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-8 * dt));

          e.cooldownTimer -= dt;
          if (
            e.cooldownTimer <= 0 &&
            dist < 560 &&
            countActiveAttackTokens(w.enemies) < tokenBudget
          ) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration * Math.max(0.76, diff.cooldownMult);
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
            e.vx *= 0.25;
            e.vy *= 0.25;
          }
        } else if (e.state === 'telegraph') {
          // Track player smoothly during telegraph so dodge timing feels fair
          const aim = Math.atan2(dy, dx);
          e.angle = angleLerp(e.angle, aim, 1 - Math.exp(-6.5 * dt));
          e.chargeDirX = Math.cos(e.angle);
          e.chargeDirY = Math.sin(e.angle);
          e.vx *= Math.exp(-8 * dt);
          e.vy *= Math.exp(-8 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const muzzleX = e.x + Math.cos(e.angle) * (e.radius + 7);
            const muzzleY = e.y + Math.sin(e.angle) * (e.radius + 7);
            const shotSpeed = 305 * diff.projectileSpeedMult;
            w.projectiles.push(
              createEnemyProjectile(w.nextId++, muzzleX, muzzleY, e.angle, shotSpeed, isSwamp, 7.5, 3.2, isArctic)
            );
            this.spawnBurst(
              muzzleX,
              muzzleY,
              6,
              isSwamp ? '#BEF264' : '#FDBA74',
              45,
              140,
              2.5,
              5,
              0.14,
              0.26,
              'spark'
            );
            this.spawnParticle(
              muzzleX,
              muzzleY,
              0,
              0,
              6,
              22,
              0.18,
              isSwamp ? '#D9F99D' : '#FEF08A',
              'ring',
              0.85,
              0
            );
            // Tiny recoil kick
            e.vx -= Math.cos(e.angle) * 95;
            e.vy -= Math.sin(e.angle) * 95;
            if (w.worldId === 'arctic') {
              this.sound.playArcticShot(this.panAt(e.x));
            } else {
              this.sound.playEnemyShot(isSwamp, this.panAt(e.x));
            }
            e.hasToken = false;
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * diff.cooldownMult;
          }
        }
      } else if (e.kind === 'mortar') {
        // Broadside mortar raft (Cove) / Swamp spore mortar (Swamp)
        if (e.state === 'active') {
          const preferred = 270;
          const moveSign = dist < preferred - 55 ? -1 : dist > preferred + 85 ? 1 : 0;
          const targetVx = dirX * spec.speed * moveSign + sepX * 0.5;
          const targetVy = dirY * spec.speed * moveSign + sepY * 0.5;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-3 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-3 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-5 * dt));

          e.cooldownTimer -= dt;
          if (
            e.cooldownTimer <= 0 &&
            countActiveAttackTokens(w.enemies) < tokenBudget
          ) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration;
            e.targetX = clamp(
              p.x + p.vx * 0.25,
              w.arena.wallThickness + 55,
              w.arena.width - w.arena.wallThickness - 55
            );
            e.targetY = clamp(
              p.y + p.vy * 0.25,
              w.arena.wallThickness + 55,
              w.arena.height - w.arena.wallThickness - 55
            );
            w.hazards.push({
              id: w.nextId++,
              x: e.targetX,
              y: e.targetY,
              originX: e.x,
              originY: e.y,
              radius: 68,
              telegraphTimer: spec.telegraphDuration,
              telegraphDuration: spec.telegraphDuration,
              activeTimer: 0.24,
              exploded: false,
              ownerId: e.id,
            });
            this.sound.playTelegraphMortar(this.panAt(e.x));
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-7 * dt);
          e.vy *= Math.exp(-7 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.hasToken = false;
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown / Math.min(1.4, w.waveConfig.speedMult);
          }
        }
      } else if (e.kind === 'rammer') {
        // Corsair cutter (Cove) / Giant ambush gator (Swamp)
        if (e.state === 'active') {
          const orbitSpeed = spec.speed * 0.65 * w.waveConfig.speedMult;
          const tangentX = -dirY * (e.id % 2 === 0 ? 1 : -1);
          const tangentY = dirX * (e.id % 2 === 0 ? 1 : -1);
          const pull = dist > 260 ? 0.65 : dist < 150 ? -0.6 : 0;
          const targetVx = (tangentX * 0.8 + dirX * pull) * orbitSpeed + sepX * 0.7;
          const targetVy = (tangentY * 0.8 + dirY * pull) * orbitSpeed + sepY * 0.7;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-5 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-5 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-9 * dt));

          e.cooldownTimer -= dt;
          if (
            e.cooldownTimer <= 0 &&
            dist < 420 &&
            countActiveAttackTokens(w.enemies) < tokenBudget
          ) {
            e.hasToken = true;
            e.state = 'telegraph';
            e.stateTimer = spec.telegraphDuration;
            e.chargeDirX = dirX;
            e.chargeDirY = dirY;
            e.angle = Math.atan2(dirY, dirX);
            e.vx *= 0.2;
            e.vy *= 0.2;
            this.sound.playTelegraphRammer(this.panAt(e.x));
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-9 * dt);
          e.vy *= Math.exp(-9 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.52;
            const chargeSpeed = 520 * Math.min(1.25, w.waveConfig.speedMult);
            e.vx = e.chargeDirX * chargeSpeed;
            e.vy = e.chargeDirY * chargeSpeed;
            this.spawnBurst(e.x, e.y, 7, '#F0FDFA', 40, 120, 3, 6, 0.16, 0.3, 'wake');
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (Math.random() < 0.55) {
            this.spawnParticle(
              e.x - e.chargeDirX * 14,
              e.y - e.chargeDirY * 14,
              -e.chargeDirX * 50,
              -e.chargeDirY * 50,
              5,
              1,
              0.24,
              isSwamp ? '#BEF264' : '#FDE68A',
              'wake',
              0.55,
              2
            );
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.45;
            e.hasToken = false;
            this.fireRammerFlankBurst(e, isSwamp, diff.projectileSpeedMult, isArctic);
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.exp(-6.5 * dt);
          e.vy *= Math.exp(-6.5 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown / Math.min(1.35, w.waveConfig.speedMult);
          }
        }
      } else if (isBossKind(e.kind)) {
        // Harder Multi-Phase Boss AI: Captain Ironbeard, King Snapjaw & King Nanook
        const enraged = e.hp <= e.maxHp * 0.5;
        const bossSpeedBoost = enraged ? 1.28 : 1;
        const bossCdMult = (enraged ? 0.72 : 0.96) * Math.max(0.74, diff.cooldownMult);
        const bossIsSwamp = e.kind === 'boss_croc';
        const bossIsArctic = e.kind === 'boss_frost';

        if (e.state === 'active') {
          const orbitSpeed = spec.speed * w.waveConfig.speedMult * bossSpeedBoost;
          const tangentX = -dirY;
          const tangentY = dirX;
          const pull = dist > 250 ? 0.76 : dist < 160 ? -0.45 : 0.08;
          const targetVx = (tangentX * 0.7 + dirX * pull) * orbitSpeed;
          const targetVy = (tangentY * 0.7 + dirY * pull) * orbitSpeed;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-4.4 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-4.4 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-6.2 * dt));

          e.cooldownTimer -= dt;
          if (e.cooldownTimer <= 0) {
            const pattern = e.bossPattern % 4;
            e.bossPattern += 1;

            if (pattern === 0) {
              // Pattern 0: 3-zone (4-zone enraged!) mortar/spore/cryo barrage
              const spread = enraged
                ? [
                    { ox: 0, oy: 0 },
                    { ox: 96, oy: -48 },
                    { ox: -96, oy: 48 },
                    { ox: 0, oy: 92 },
                  ]
                : [
                    { ox: 0, oy: 0 },
                    { ox: 92, oy: -48 },
                    { ox: -92, oy: 48 },
                  ];
              const teleDur = enraged ? 0.76 : 0.86;
              for (const s of spread) {
                const tx = clamp(
                  p.x + p.vx * 0.25 + s.ox,
                  w.arena.wallThickness + 60,
                  w.arena.width - w.arena.wallThickness - 60
                );
                const ty = clamp(
                  p.y + p.vy * 0.25 + s.oy,
                  w.arena.wallThickness + 60,
                  w.arena.height - w.arena.wallThickness - 60
                );
                w.hazards.push({
                  id: w.nextId++,
                  x: tx,
                  y: ty,
                  originX: e.x,
                  originY: e.y,
                  radius: enraged ? 68 : 64,
                  telegraphTimer: teleDur,
                  telegraphDuration: teleDur,
                  activeTimer: 0.25,
                  exploded: false,
                  ownerId: e.id,
                });
              }
              this.sound.playTelegraphMortar(this.panAt(e.x));
              e.cooldownTimer = (spec.attackCooldown + 0.2) * bossCdMult;
            } else if (pattern === 1) {
              // Pattern 1: Heavy ramming charge / crocodile lunge / icebreaker ram
              e.state = 'telegraph';
              e.stateTimer = spec.telegraphDuration * (enraged ? 0.82 : 1);
              e.chargeDirX = dirX;
              e.chargeDirY = dirY;
              e.angle = Math.atan2(dirY, dirX);
              e.vx *= 0.2;
              e.vy *= 0.2;
              this.sound.playTelegraphRammer(this.panAt(e.x));
            } else if (pattern === 2) {
              // Pattern 2: 5-shot (7-shot enraged!) broadside cannon volley / venom / frost fan
              const baseAngle = Math.atan2(dy, dx);
              const shotSpeed = (enraged ? 375 : 340) * Math.min(1.28, w.waveConfig.speedMult);
              const angles = enraged
                ? [-0.57, -0.38, -0.19, 0, 0.19, 0.38, 0.57]
                : [-0.42, -0.21, 0, 0.21, 0.42];
              for (const off of angles) {
                const a = baseAngle + off;
                const mx = e.x + Math.cos(a) * (e.radius + 6);
                const my = e.y + Math.sin(a) * (e.radius + 6);
                w.projectiles.push(
                  createEnemyProjectile(
                    w.nextId++,
                    mx,
                    my,
                    a,
                    shotSpeed,
                    bossIsSwamp,
                    8.5,
                    3.1,
                    bossIsArctic
                  )
                );
              }
              this.spawnBurst(
                e.x + Math.cos(baseAngle) * e.radius,
                e.y + Math.sin(baseAngle) * e.radius,
                bossIsArctic ? 20 : 14,
                bossIsArctic ? '#67E8F9' : bossIsSwamp ? '#BEF264' : '#FDBA74',
                65,
                bossIsArctic ? 245 : 195,
                3.5,
                bossIsArctic ? 7.5 : 6.5,
                0.18,
                0.38,
                bossIsArctic ? 'star' : 'spark'
              );
              if (bossIsArctic) {
                this.spawnParticle(e.x, e.y, 0, 0, e.radius * 0.85, e.radius * 2.5, 0.48, '#67E8F9', 'ring', 0.9, 0);
                this.sound.playIceNova(this.panAt(e.x));
              } else {
                this.sound.playBroadside(bossIsSwamp, this.panAt(e.x));
              }
              e.cooldownTimer = spec.attackCooldown * 0.9 * bossCdMult;
            } else {
              // Pattern 3: Summon tougher escort packs per world
              let escorts = 0;
              for (let k = 0; k < w.enemies.length; k++) {
                if (w.enemies[k].state !== 'dying' && !isBossKind(w.enemies[k].kind)) {
                  escorts++;
                }
              }
              const maxEscorts = bossIsArctic ? 6 : bossIsSwamp ? 5 : 4;
              if (escorts < maxEscorts) {
                const toSpawn = Math.min(enraged ? 3 : 2, maxEscorts - escorts);
                for (let s = 0; s < toSpawn; s++) {
                  const escortKind = bossIsArctic
                    ? s === 0
                      ? 'viper' // Orca
                      : s === 1
                        ? 'rammer' // Bull Walrus
                        : 'drifter' // Leopard Seal
                    : bossIsSwamp
                      ? s === 0
                        ? 'viper' // Bayou Viper
                        : s === 1
                          ? 'rammer' // Ambush Bull Gator
                          : 'drifter' // Bayou Gator
                      : s === 0
                        ? 'gunner' // Pirate Cannon Brig
                        : s === 1
                          ? 'bomber' // Powder-Keg Fire Raft (Cove only!)
                          : 'viper'; // Hammerhead Shark
                  const spawned = spawnEnemy(w, escortKind);
                  this.spawnParticle(
                    spawned.x,
                    spawned.y,
                    0,
                    0,
                    10,
                    44,
                    0.45,
                    bossIsArctic ? '#67E8F9' : bossIsSwamp ? '#84CC16' : '#FDE68A',
                    'ring',
                    0.7,
                    0
                  );
                }
                this.spawnFloatText(
                  e.x,
                  e.y - 52,
                  enraged ? 'ENRAGED!' : bossIsArctic ? 'FROST PACK!' : bossIsSwamp ? 'PACK!' : 'ALL HANDS!',
                  bossIsArctic ? '#BAE6FD' : '#FDE68A',
                  1.26
                );
              }
              e.cooldownTimer = spec.attackCooldown * 0.85 * bossCdMult;
            }
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-9 * dt);
          e.vy *= Math.exp(-9 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.62;
            const chargeSpeed =
              (bossIsArctic ? 510 : bossIsSwamp ? 495 : 445) *
              Math.min(1.26, w.waveConfig.speedMult) *
              (enraged ? 1.16 : 1);
            e.vx = e.chargeDirX * chargeSpeed;
            e.vy = e.chargeDirY * chargeSpeed;
            this.sound.playBossHorn();
            this.spawnBurst(e.x, e.y, 12, '#F0FDFA', 50, 150, 4, 8, 0.2, 0.38, 'wake');
          }
        } else if (e.state === 'attack') {
          e.stateTimer -= dt;
          if (Math.random() < 0.7) {
            this.spawnParticle(
              e.x - e.chargeDirX * 32,
              e.y - e.chargeDirY * 32,
              -e.chargeDirX * 60,
              -e.chargeDirY * 60,
              7,
              1.5,
              0.28,
              bossIsArctic ? '#67E8F9' : bossIsSwamp ? '#BEF264' : '#FDE68A',
              'wake',
              0.6,
              2
            );
          }
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.65;
          }
        } else if (e.state === 'recover') {
          e.vx *= Math.exp(-5.5 * dt);
          e.vy *= Math.exp(-5.5 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'active';
            e.cooldownTimer = spec.attackCooldown * 0.9;
          }
        }
      }

      e.x += e.vx * dt;
      e.y += e.vy * dt;
      const clamped = clampInsideArena(e.x, e.y, e.radius, w.arena);
      e.x = clamped.x;
      e.y = clamped.y;
      if (clamped.hitWall && (e.kind === 'rammer' || isBossKind(e.kind)) && e.state === 'attack') {
        e.state = 'recover';
        e.stateTimer = isBossKind(e.kind) ? 0.72 : 0.55;
        e.hasToken = false;
        e.vx = clamped.nx * 100;
        e.vy = clamped.ny * 100;
        if (isBossKind(e.kind)) {
          w.trauma = Math.min(1, w.trauma + 0.38);
          // Boss wall slam radiates 4-way shockwave projectiles!
          for (const a of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
            w.projectiles.push(
              createEnemyProjectile(
                w.nextId++,
                e.x + Math.cos(a) * (e.radius * 0.6),
                e.y + Math.sin(a) * (e.radius * 0.6),
                a,
                265 * diff.projectileSpeedMult,
                e.kind === 'boss_croc',
                7.5,
                2.2,
                e.kind === 'boss_frost'
              )
            );
          }
        }
        this.sound.playWallSlam(this.panAt(e.x), isBossKind(e.kind));
        if (e.kind === 'rammer') {
          this.fireRammerFlankBurst(e, isSwamp, diff.projectileSpeedMult, isArctic);
        }
        this.spawnBurst(e.x, e.y, 10, '#E8F8F5', 40, 140, 2.5, 5.5, 0.16, 0.34, 'circle');
      }

      // Check collision with player (wider hit radius with Iron Ram blessing!)
      const ramBonus = p.dashTimer > 0 ? getDashHitRadiusBonus(this.blessingRanks.ramming_prow) : 0;
      if (circlesOverlap(p.x, p.y, p.radius + ramBonus, e.x, e.y, e.radius)) {
        if (p.dashTimer > 0) {
          const smashDmg = getDashSmashDamage(this.blessingRanks.ramming_prow);
          this.damageEnemy(e, smashDmg, p.dashDirX * 260, p.dashDirY * 260, true);
          if (isBossKind(e.kind)) {
            // Bounce player cleanly off boss hull on dash ram
            p.dashTimer = 0;
            p.invulnTimer = Math.max(p.invulnTimer, 0.35);
            p.vx = -p.dashDirX * 290;
            p.vy = -p.dashDirY * 290;
          }
        } else {
          const hit = applyDamageToPlayer(w, 1, p.x - e.x, p.y - e.y);
          if (hit) {
            this.damageFlash = 1;
            this.tookDamageThisWave = true;
            const crocBite =
              isSwamp && (e.kind === 'drifter' || e.kind === 'rammer' || e.kind === 'boss_croc');
            if (e.kind === 'viper') {
              const slowed = applySlowToPlayer(p, PLAYER_CONSTANTS.slowDuration);
              this.sound.playBite();
              this.spawnBurst(
                p.x,
                p.y,
                14,
                isArctic ? '#67E8F9' : isSwamp ? '#4ADE80' : '#FCA5A5',
                85,
                220,
                3.5,
                6.5,
                0.22,
                0.45,
                'bubble'
              );
              this.spawnFloatText(
                p.x,
                p.y - 26,
                slowed
                  ? isArctic
                    ? 'ORCA BITE! SLOWED'
                    : isSwamp
                      ? 'VENOM! SLOWED'
                      : 'SHARK BITE! SLOWED'
                  : '-1 Hull',
                isArctic ? '#A5F3FC' : isSwamp ? '#BBF7D0' : '#FECACA',
                1.28
              );
            } else if (crocBite) {
              e.jawOpen = 1;
              this.sound.playBite();
              this.spawnBurst(p.x, p.y, 14, '#EF4444', 90, 250, 3.5, 7, 0.22, 0.45, 'circle');
              this.spawnBurst(p.x, p.y, 6, '#FEF9C3', 60, 170, 2.5, 4.5, 0.14, 0.28, 'spark');
              this.spawnFloatText(p.x, p.y - 26, 'CHOMP! -1', '#FCA5A5', 1.28);
            } else {
              this.sound.playPlayerHurt();
              this.spawnBurst(p.x, p.y, 14, '#E65345', 80, 240, 3.5, 7, 0.22, 0.45, 'circle');
              this.spawnFloatText(p.x, p.y - 24, '-1 Hull', '#FCA5A5', 1.15);
            }
            this.emitHud(true);
            const pd = distanceSq(p.x, p.y, e.x, e.y);
            if (pd > 0.01) {
              const l = Math.sqrt(pd);
              e.vx += ((e.x - p.x) / l) * (isBossKind(e.kind) ? 90 : 200);
              e.vy += ((e.y - p.y) / l) * (isBossKind(e.kind) ? 90 : 200);
            }
          } else if (p.shieldTimer > 0 && p.invulnTimer <= 0) {
            // Shimmering shield deflection!
            p.invulnTimer = 0.28;
            this.sound.playShieldBlock();
            this.spawnBurst(p.x, p.y, 10, '#38BDF8', 75, 210, 3, 6, 0.18, 0.36, 'spark');
            this.spawnParticle(p.x, p.y, 0, 0, 24, 56, 0.26, '#BAE6FD', 'ring', 0.85, 0);
            this.spawnFloatText(p.x, p.y - 26, 'BLOCKED!', '#BAE6FD', 1.05);
            const pd = distanceSq(p.x, p.y, e.x, e.y);
            if (pd > 0.01) {
              const l = Math.sqrt(pd);
              e.vx += ((e.x - p.x) / l) * (isBossKind(e.kind) ? 110 : 280);
              e.vy += ((e.y - p.y) / l) * (isBossKind(e.kind) ? 110 : 280);
            }
          }
        }
      }
    }
  }

  private fireRammerFlankBurst(
    e: Enemy,
    isSwamp: boolean,
    projSpeedMult: number,
    isArctic = false
  ): void {
    const w = this.world;
    const speed = 280 * projSpeedMult;
    const baseAngle = e.angle;
    for (const side of [-Math.PI / 2, Math.PI / 2]) {
      const a = baseAngle + side;
      const mx = e.x + Math.cos(a) * (e.radius + 4);
      const my = e.y + Math.sin(a) * (e.radius + 4);
      w.projectiles.push(
        createEnemyProjectile(w.nextId++, mx, my, a, speed, isSwamp, 7, 2.4, isArctic)
      );
    }
    this.spawnParticle(
      e.x,
      e.y,
      0,
      0,
      14,
      58,
      0.34,
      isArctic ? '#67E8F9' : isSwamp ? '#A3E635' : '#FB923C',
      'ring',
      0.8,
      0
    );
    if (isArctic) {
      this.sound.playArcticShot(this.panAt(e.x));
    } else {
      this.sound.playEnemyShot(isSwamp, this.panAt(e.x));
    }
  }

  private detonateBomber(e: Enemy, fromKill: boolean): void {
    const w = this.world;
    const p = w.player;
    const isSwamp = w.worldId === 'swamp';
    const blastRadius = getBomberBlastRadius(w.worldId);

    w.trauma = Math.min(1, w.trauma + 0.42);
    if (!fromKill) {
      this.spawnExplosion(e.x, e.y, 1.5, isSwamp ? '#84CC16' : '#F97316', isSwamp, false, true);
      this.sound.playSplashExplosion(true, this.panAt(e.x));
    }
    this.spawnParticle(
      e.x,
      e.y,
      0,
      0,
      18,
      blastRadius * 1.12,
      0.38,
      isSwamp ? '#D9F99D' : '#FDE047',
      'ring',
      0.92,
      0
    );

    // Damage player if caught in blast (dash & shield still protect cleanly)
    if (circlesOverlap(p.x, p.y, p.radius, e.x, e.y, blastRadius * 0.88)) {
      const hit = applyDamageToPlayer(w, 1, p.x - e.x, p.y - e.y);
      if (hit) {
        this.damageFlash = 1;
        this.tookDamageThisWave = true;
        this.sound.playPlayerHurt();
        this.spawnFloatText(p.x, p.y - 24, '-1 Hull', '#FCA5A5', 1.15);
        this.emitHud(true);
      } else if (p.shieldTimer > 0 && p.invulnTimer <= 0) {
        p.invulnTimer = 0.25;
        this.sound.playShieldBlock();
        this.spawnFloatText(p.x, p.y - 26, 'BLOCKED!', '#BAE6FD', 1.05);
      }
    }

    // Juicy chain reaction: shooting a bomber blasts nearby enemies!
    if (fromKill) {
      for (let i = 0; i < w.enemies.length; i++) {
        const other = w.enemies[i];
        if (other.id === e.id || other.state === 'dying') continue;
        if (circlesOverlap(other.x, other.y, other.radius, e.x, e.y, blastRadius)) {
          this.damageEnemy(other, 4, (other.x - e.x) * 2.5, (other.y - e.y) * 2.5);
        }
      }
      this.spawnFloatText(e.x, e.y - 22, 'BOOM!', '#FDBA74', 1.24);
    }
  }

  private updateHazards(dt: number): void {
    const w = this.world;
    const p = w.player;

    for (let i = w.hazards.length - 1; i >= 0; i--) {
      const hz = w.hazards[i];
      if (!hz.exploded) {
        hz.telegraphTimer -= dt;
        if (hz.telegraphTimer <= 0) {
          hz.exploded = true;
          const isSwamp = w.worldId === 'swamp';
          const isArctic = w.worldId === 'arctic';
          this.sound.playSplashExplosion(false, this.panAt(hz.x));
          w.trauma = Math.min(1, w.trauma + 0.26);
          this.spawnParticle(hz.x, hz.y, 0, 0, 14, 34, 0.14, isArctic ? '#E0F2FE' : isSwamp ? '#D9F99D' : '#FFFBE6', 'flash', 0.95, 0, Math.random() * Math.PI);
          this.spawnBurst(hz.x, hz.y, 16, isArctic ? '#7DD3FC' : isSwamp ? '#BEF264' : '#BAE6FD', 90, 270, 4.5, 8.5, 0.26, 0.5, 'droplet');
          this.spawnBurst(hz.x, hz.y, 8, isArctic ? '#F0F9FF' : isSwamp ? '#ECFCCB' : '#FFFFFF', 60, 200, 3.5, 7, 0.24, 0.48, 'bubble');
          this.spawnBurst(hz.x, hz.y, 6, isArctic ? '#1E3A5F' : isSwamp ? '#4D7C0F' : '#64748B', 30, 110, 7, 13, 0.34, 0.58, 'smoke');
          this.spawnBurst(hz.x, hz.y, 8, isArctic ? '#A5F3FC' : isSwamp ? '#FEF08A' : '#FB923C', 95, 230, 3, 5.5, 0.16, 0.32, 'spark');
          this.spawnParticle(hz.x, hz.y, 0, 0, hz.radius * 0.35, hz.radius * 1.15, 0.34, '#FFFFFF', 'ring', 0.88, 0);
          this.spawnParticle(hz.x, hz.y, 0, 0, hz.radius * 0.52, hz.radius * 1.4, 0.52, isArctic ? '#38BDF8' : isSwamp ? '#A3E635' : '#7DD3FC', 'ring', 0.5, 0);

          if (circlesOverlap(p.x, p.y, p.radius, hz.x, hz.y, hz.radius * 0.88)) {
            const hit = applyDamageToPlayer(w, 1, p.x - hz.x, p.y - hz.y);
            if (hit) {
              this.damageFlash = 1;
              this.tookDamageThisWave = true;
              this.sound.playPlayerHurt();
              this.spawnFloatText(p.x, p.y - 24, '-1 Hull', '#FCA5A5', 1.15);
              this.emitHud(true);
            } else if (p.shieldTimer > 0 && p.invulnTimer <= 0) {
              p.invulnTimer = 0.25;
              this.sound.playShieldBlock();
              this.spawnBurst(p.x, p.y, 10, '#38BDF8', 75, 210, 3, 6, 0.18, 0.36, 'spark');
              this.spawnParticle(p.x, p.y, 0, 0, 24, 58, 0.26, '#BAE6FD', 'ring', 0.85, 0);
              this.spawnFloatText(p.x, p.y - 26, 'BLOCKED!', '#BAE6FD', 1.05);
            }
          }
        }
      } else {
        hz.activeTimer -= dt;
        if (hz.activeTimer <= 0) {
          w.hazards.splice(i, 1);
        }
      }
    }
  }

  private updateRescue(dt: number): void {
    const event = stepRescue(this.world, dt);
    if (!event) return;
    const { x, y } = this.world.player;
    const t = getTranslations(this.locale);
    if (event.kind === 'expired') {
      this.spawnFloatText(x, y - 38, t.rescueExpired, '#FFE6BD', 1);
    } else if (event.kind === 'aboard') {
      this.sound.playBoarding(this.panAt(x));
      this.spawnParticle(x, y, 0, 0, 18, 64, 0.45, '#FDBA74', 'ring', 0.9, 0);
    } else {
      this.addBroadsideCharge(20);
      this.sound.playMooring(this.panAt(x));
      this.sound.playRepair();
      this.spawnConfetti(x, y, 16);
      this.spawnBurst(x, y, 12, '#6EE7B7', 55, 140, 4, 7, 0.3, 0.6, 'star');
      const reward = event.repaired ? `+${event.points} · +1 ${t.hull}` : `+${event.points}`;
      this.spawnFloatText(x, y - 68, `SOS · ${reward}`, '#A7F3D0', 1.16);
      this.emitHud(true);
    }
  }

  private updatePickups(dt: number): void {
    const w = this.world;
    const p = w.player;

    const magnetRadius = getPickupMagnetRadius(this.blessingRanks.salvage_magnet);
    const magnetPullSpeed = 165 + this.blessingRanks.salvage_magnet * 115;

    for (let i = w.pickups.length - 1; i >= 0; i--) {
      const pk = w.pickups[i];
      pk.bobPhase += dt * 3.4;
      pk.life -= dt;
      if (pk.life <= 0) {
        w.pickups.splice(i, 1);
        continue;
      }

      // Smooth tide magnet pulls nearby salvage & crates toward the player
      const mdx = p.x - pk.x;
      const mdy = p.y - pk.y;
      const md = Math.hypot(mdx, mdy);
      if (md > 4 && md < magnetRadius) {
        const strength = 1 - md / magnetRadius;
        const stepDist = Math.min(md, magnetPullSpeed * (0.35 + strength * 0.9) * dt);
        pk.x += (mdx / md) * stepDist;
        pk.y += (mdy / md) * stepDist;
      }

      if (circlesOverlap(p.x, p.y, p.radius + 8, pk.x, pk.y, pk.radius)) {
        this.pickupsCollected += 1;
        this.checkMedals();
        if (pk.kind === 'beacon') {
          w.beaconsCollected += 1;
          w.combo = Math.min(PLAYER_CONSTANTS.maxCombo, w.combo + 1);
          if (w.combo > this.maxCombo) this.maxCombo = w.combo;
          w.comboTimer = PLAYER_CONSTANTS.comboDuration;
          w.comboBurstSeq += 1;
          const beaconBase = Math.round(125 * (1 + this.blessingRanks.salvage_magnet * 0.25));
          const pts = calculateScoreAward(beaconBase, w.combo);
          w.score += pts;
          this.addBroadsideCharge(14);
          this.sound.playBeacon(w.combo);
          this.spawnBurst(pk.x, pk.y, 10, '#F0B446', 65, 195, 4.5, 8.5, 0.28, 0.54, 'star');
          this.spawnConfetti(pk.x, pk.y, 10);
          this.spawnParticle(pk.x, pk.y, 0, 0, 12, 52, 0.4, '#FDE68A', 'ring', 0.88, 0);
          this.spawnFloatText(pk.x, pk.y - 18, `★ +${pts}`, '#FDE68A', 1.24);
        } else if (pk.kind === 'crate' && pk.powerUp) {
          const kind = pk.powerUp;
          activatePowerUp(p, kind);
          this.addBroadsideCharge(10);
          const color =
            kind === 'multishot' ? '#FB923C' : kind === 'shield' ? '#38BDF8' : '#2DD4BF';
          const textCol =
            kind === 'multishot' ? '#FED7AA' : kind === 'shield' ? '#E0F2FE' : '#CCFBF1';
          this.sound.playPowerUp(kind);
          w.trauma = Math.min(1, w.trauma + 0.14);
          this.spawnWaterSplash(pk.x, pk.y, 0, -1, 0.9);
          this.spawnBurst(pk.x, pk.y, 8, '#B47A42', 70, 210, 4, 8, 0.28, 0.52, 'debris');
          this.spawnBurst(pk.x, pk.y, 12, color, 80, 230, 4.5, 9, 0.26, 0.55, 'star');
          this.spawnParticle(pk.x, pk.y, 0, 0, 14, 62, 0.42, color, 'ring', 0.86, 0);
          this.spawnFloatText(
            pk.x,
            pk.y - 22,
            `${POWERUP_LABELS[kind].toUpperCase()}!`,
            textCol,
            1.28
          );
        } else {
          if (p.hp < p.maxHp) {
            p.hp = Math.min(p.maxHp, p.hp + 1);
            this.spawnFloatText(pk.x, pk.y - 16, '+1 Hull', '#6EE7B7', 1.18);
          } else {
            w.score += 200;
            this.spawnFloatText(pk.x, pk.y - 16, '+200', '#6EE7B7', 1.12);
          }
          this.sound.playRepair();
          this.spawnBurst(pk.x, pk.y, 14, '#34D399', 50, 180, 3, 6, 0.22, 0.48, 'circle');
          this.spawnParticle(pk.x, pk.y, 0, 0, 12, 44, 0.4, '#6EE7B7', 'ring', 0.8, 0);
        }
        w.pickups.splice(i, 1);
        this.emitHud(true);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
      if (pt.drag > 0) {
        const d = Math.exp(-pt.drag * dt);
        pt.vx *= d;
        pt.vy *= d;
      }
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      ft.life -= dt;
      if (ft.life <= 0) {
        ft.active = false;
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= Math.exp(-3.4 * dt);
    }
  }

  private updateAfterimages(dt: number): void {
    for (let i = 0; i < this.dashAfterimages.length; i++) {
      const img = this.dashAfterimages[i];
      if (!img.active) continue;
      img.life -= dt;
      if (img.life <= 0) {
        img.active = false;
      }
    }
  }

  getHudSnapshot(): HudSnapshot {
    const w = this.world;
    const p = w.player;
    let alive = 0;
    let bossName: string | null = null;
    let bossHp = 0;
    let bossMaxHp = 0;
    for (let i = 0; i < w.enemies.length; i++) {
      const e = w.enemies[i];
      if (e.state !== 'dying') {
        alive++;
        if (isBossKind(e.kind)) {
          bossName = BOSS_NAMES[e.kind];
          bossHp = Math.max(0, Math.ceil(e.hp));
          bossMaxHp = e.maxHp;
        } else if (e.isMiniBoss && bossName === null) {
          bossName = `MINI-BOSS · ${w.waveConfig.miniBossName ?? MINI_BOSS_NAMES[w.worldId]}`;
          bossHp = Math.max(0, Math.ceil(e.hp));
          bossMaxHp = e.maxHp;
        }
      }
    }
    const activePowerUps: HudSnapshot['activePowerUps'] = [];
    if (p.multiShotTimer > 0) {
      activePowerUps.push({
        kind: 'multishot',
        remaining: p.multiShotTimer,
        duration: POWERUP_DURATIONS.multishot,
      });
    }
    if (p.shieldTimer > 0) {
      activePowerUps.push({
        kind: 'shield',
        remaining: p.shieldTimer,
        duration: POWERUP_DURATIONS.shield,
      });
    }
    if (p.speedTimer > 0) {
      activePowerUps.push({
        kind: 'speed',
        remaining: p.speedTimer,
        duration: POWERUP_DURATIONS.speed,
      });
    }
    const effStats = getEffectivePlayerMoveStats(p, this.blessingRanks.gale_sails);
    return {
      phase: w.phase as GamePhase,
      worldId: w.worldId,
      worldName: this.locale === 'tr' ? trWorld[w.worldId] : WORLD_NAMES[w.worldId],
      score: Math.round(w.score),
      bestScore: Math.round(w.bestScore),
      bestWave: Math.round(w.bestWave),
      wave: w.wave,
      hp: p.hp,
      maxHp: p.maxHp,
      combo: w.combo,
      maxCombo: this.maxCombo,
      comboProgress:
        w.combo > 1 ? clamp(w.comboTimer / PLAYER_CONSTANTS.comboDuration, 0, 1) : 0,
      comboBurstSeq: w.comboBurstSeq,
      dashReadyRatio: clamp(1 - p.dashCooldown / Math.max(0.2, effStats.dashCooldown), 0, 1),
      broadsideCharge: Math.round(this.broadsideCharge),
      broadsideReady: this.broadsideCharge >= 100,
      perfectDodges: this.perfectDodges,
      draftChoices: this.draftChoices,
      draftRerollsLeft: this.draftRerollsLeft,
      blessingRanks: { ...this.blessingRanks },
      totalBlessings: getTotalBlessingCount(this.blessingRanks),
      enemiesRemaining: alive + w.spawnQueue.length,
      waveBanner: w.waveBannerText,
      bossName,
      bossHp,
      bossMaxHp,
      activePowerUps,
      slowedRatio:
        p.slowTimer > 0 ? clamp(p.slowTimer / PLAYER_CONSTANTS.slowDuration, 0, 1) : 0,
      muted: this.sound.isMuted(),
      sfxVolume: this.sound.getSfxVolume(),
      musicVolume: this.sound.getMusicVolume(),
      screenShakeEnabled: this.screenShakeEnabled,
      screenShakeIntensity: this.screenShakeIntensity,
      autoFire: this.autoFire,
      locale: this.locale,
      runTimeSec: Math.round(w.runTimeSec),
      enemiesDefeated: w.enemiesDefeated,
      beaconsCollected: w.beaconsCollected,
      rescues: w.rescues,
      propsTriggered: this.propsTriggered,
      skiffsSunk: this.skiffsSunk,
      broadsidesFired: this.broadsidesFired,
      unlockedMedals: [...this.meta.unlockedMedals],
      newMedalsThisRun: [...this.newMedalsThisRun],
      medalToast: this.medalToast,
      topRuns: this.meta.topRuns,
      lifetime: { ...this.meta.lifetime },
      runRank: this.runRank,
      isNewBest: w.isNewBest,
      damageFlash: this.damageFlash,
      canReviveWithAd: canOfferRewardedRevive({
        hasRewardedAd: this.portal.getAdCapabilities().rewarded,
        reviveUsedThisRun: this.reviveUsedThisRun,
        phase: w.phase,
      }),
      reviveUsedThisRun: this.reviveUsedThisRun,
      adBusy: this.adBusy,
    };
  }

  emitHud(force: boolean): void {
    if (force || this.world.time - this.lastHudEmit >= 0.065) {
      this.lastHudEmit = this.world.time;
      this.onHudUpdate(this.getHudSnapshot());
    }
  }
}
