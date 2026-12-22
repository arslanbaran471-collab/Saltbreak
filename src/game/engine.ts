import { SoundEffects } from './audio';
import { mergeSaveData, PortalBridge } from './portal';
import {
  activatePowerUp,
  angleLerp,
  applyDamageToPlayer,
  BOSS_NAMES,
  buildSpawnQueue,
  buildWaveConfig,
  calculateScoreAward,
  circlesOverlap,
  clamp,
  clampDt,
  clampInsideArena,
  countActiveAttackTokens,
  createEnemyProjectile,
  createWorld,
  distanceSq,
  ENEMY_SPECS,
  findAutoAimTarget,
  getComboTier,
  getPlayerMoveStats,
  getWorldDifficultyMult,
  getWorldForWave,
  isBossKind,
  isWorldUnlocked,
  pickPowerUpKind,
  PLAYER_CONSTANTS,
  POWERUP_DURATIONS,
  POWERUP_LABELS,
  spawnEnemy,
  spawnPickup,
  tickPlayerPowerUps,
  WORLD_NAMES,
} from './rules';
import {
  DashAfterimage,
  Enemy,
  FloatingText,
  GamePhase,
  HudSnapshot,
  Particle,
  WorldId,
  WorldState,
} from './types';

const STORAGE_SCORE_KEY = 'saltbreak_best_score_v1';
const STORAGE_WAVE_KEY = 'saltbreak_best_wave_v1';

const PARTICLE_POOL_SIZE = 420;
const FLOAT_TEXT_POOL_SIZE = 36;
const AFTERIMAGE_POOL_SIZE = 10;
const CONFETTI_COLORS = ['#F0B446', '#E65345', '#F6FBF9', '#34D399', '#38BDF8'];

function wasBossUnlockText(wave: number, worldId: WorldId): string {
  if (wave === 11) return 'Bayou Swamp Unlocked!';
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
  pointerActive: boolean;
  pointerWorldX: number;
  pointerWorldY: number;
  touchMoveX: number;
  touchMoveY: number;
}

export class GameEngine {
  readonly world: WorldState;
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
    pointerActive: false,
    pointerWorldX: 0,
    pointerWorldY: 0,
    touchMoveX: 0,
    touchMoveY: 0,
  };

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

  constructor(onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.onHudUpdate = onHudUpdate;
    const savedScore = this.readStorageInt(STORAGE_SCORE_KEY, 0);
    const savedWave = this.readStorageInt(STORAGE_WAVE_KEY, 1);
    this.world = createWorld(savedScore, savedWave);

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
        this.emitHud(true);
      }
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

  private persistProgress(): void {
    this.writeStorageInt(STORAGE_SCORE_KEY, this.world.bestScore);
    this.writeStorageInt(STORAGE_WAVE_KEY, this.world.bestWave);
    this.portal.saveData({
      bestScore: this.world.bestScore,
      bestWave: this.world.bestWave,
    });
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
    this.input.touchMoveX = 0;
    this.input.touchMoveY = 0;
  }

  previewWorld(worldId: WorldId): void {
    if (this.world.phase !== 'title') return;
    if (!isWorldUnlocked(worldId, this.world.bestWave)) return;
    this.world.worldId = worldId;
    this.world.wave = worldId === 'swamp' ? 11 : 1;
    this.world.waveConfig = buildWaveConfig(this.world.wave);
    this.sound.unlock();
    this.sound.playUiClick(worldId === 'swamp');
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
      : `${WORLD_NAMES[fresh.worldId]} · Wave ${safeStart}`;
    this.world.waveBannerTimer = fresh.waveConfig.isBossWave ? 2.4 : 2.0;
    this.world.beaconSpawnTimer = 1.6;
    this.world.crateSpawnTimer = 11.5;
    this.damageFlash = 0;
    this.clearPools();
    this.clearHeldInput();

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
    this.portal.gameplayStart();
    this.sound.playStartBell();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  private panAt(worldX: number): number {
    return clamp((worldX - this.world.player.x) / (this.world.arena.width * 0.45), -0.82, 0.82);
  }

  togglePause(): void {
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
    const fresh = createWorld(bestScore, bestWave, keepWorld === 'swamp' ? 11 : 1);
    Object.assign(this.world, fresh);
    this.world.phase = 'title';
    this.pausedByPortal = false;
    this.portal.gameplayStop();
    this.damageFlash = 0;
    this.clearPools();
    this.clearHeldInput();
    this.seedTitleShowcase();
    this.syncBodyDataset();
    this.emitHud(true);
  }

  toggleMute(): boolean {
    this.sound.unlock();
    this.userMuted = !this.userMuted;
    this.applyMuteState();
    this.emitHud(true);
    return this.sound.isMuted();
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
    const sprayMain = isSwamp ? '#BEF264' : '#E0F2FE';
    const sprayFoam = isSwamp ? '#ECFCCB' : '#FFFFFF';
    const ringCol = isSwamp ? '#A3E635' : '#BAE6FD';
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
    const sprayFoam = isSwamp ? '#ECFCCB' : '#FFFFFF';
    const sprayTint = isSwamp ? '#A3E635' : '#BAE6FD';
    const smokeCol = isSwamp ? '#365314' : '#334155';
    const smokeLight = isSwamp ? '#4D7C0F' : '#64748B';

    // Bright starburst core flash
    this.spawnParticle(x, y, 0, 0, 16 * scale, 42 * scale, isBoss ? 0.24 : 0.16, '#FFFBE6', 'flash', 1, 0, Math.random() * Math.PI);
    this.spawnParticle(x, y, 0, 0, 11 * scale, 28 * scale, isBoss ? 0.2 : 0.13, isSwamp ? '#D9F99D' : '#FB923C', 'flash', 0.92, 0, Math.random() * Math.PI);

    // Double shockwave rings on the water surface
    this.spawnParticle(x, y, 0, 0, 12 * scale, 62 * scale, isBoss ? 0.68 : 0.38, fromDash || isBoss ? '#FDE68A' : sprayFoam, 'ring', 0.9, 0);
    this.spawnParticle(x, y, 0, 0, 20 * scale, 88 * scale, isBoss ? 0.85 : 0.52, sprayTint, 'ring', 0.55, 0);

    // Billowing smoke plume expanding as it dissolves
    const smokeCount = isBoss ? 14 : Math.round(6 * scale);
    this.spawnBurst(x, y, smokeCount, smokeCol, 28, 120 * scale, 7 * scale, 13 * scale, 0.42, isBoss ? 0.9 : 0.66, 'smoke');
    this.spawnBurst(x, y, Math.max(3, Math.round(smokeCount * 0.6)), smokeLight, 20, 95 * scale, 6 * scale, 11 * scale, 0.36, 0.6, 'smoke');

    // Spinning wooden ship planks (Cove) or armored scales (Swamp)
    const debrisCount = isBoss ? 18 : Math.round(8 * scale);
    this.spawnBurst(x, y, debrisCount, isSwamp ? '#1A4731' : '#7C4321', 90, 260 * scale, 4.5, 8.5, 0.36, isBoss ? 0.85 : 0.62, 'debris');
    this.spawnBurst(x, y, Math.max(3, Math.round(debrisCount * 0.6)), primaryColor, 85, 240 * scale, 4, 7.5, 0.34, 0.58, 'debris');

    // Radial water splash crown droplets
    const dropletCount = isBoss ? 24 : Math.round(12 * scale);
    this.spawnBurst(x, y, dropletCount, sprayTint, 110, 290 * scale, 4, 7.5, 0.28, 0.52, 'droplet');
    this.spawnBurst(x, y, Math.round(dropletCount * 0.5), sprayFoam, 85, 220 * scale, 3.5, 6, 0.22, 0.44, 'droplet');

    // Fiery streaks, popping bubbles & bright star accents
    this.spawnBurst(x, y, isBoss ? 16 : 8, isSwamp ? '#FEF08A' : '#FB923C', 110, 290 * scale, 3.5, 6.5, 0.18, 0.36, 'spark');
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

    // Pause freezes simulation completely
    if (w.phase === 'paused') {
      return;
    }

    // Real-time visual timers & environmental wave crashes tick even during hitstop
    w.time += dt;
    this.sound.tickAmbience(dt, w.worldId === 'swamp', w.phase === 'playing');
    if (w.trauma > 0) {
      w.trauma = Math.max(0, w.trauma - dt * 1.9);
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
        this.persistProgress();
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
    this.updateEnemies(dt);
    this.updateHazards(dt);
    this.updatePickups(dt);

    // Clear one-shot edges
    this.input.fireJustPressed = false;
    this.input.dashJustPressed = false;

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
    p.x = this.world.arena.width * 0.64 + Math.sin(this.world.time * 0.65) * 18;
    p.y = this.world.arena.height * 0.52 + Math.cos(this.world.time * 0.9) * 10;
    p.angle = -0.35 + Math.sin(this.world.time * 0.65) * 0.22;
    p.aimAngle = p.angle;
    this.titleAmbientTimer -= dt;
    if (this.titleAmbientTimer <= 0) {
      this.titleAmbientTimer = 0.34;
      this.spawnParticle(
        p.x,
        p.y,
        0,
        0,
        14,
        48,
        1.1,
        '#E8F8F5',
        'ring',
        0.3,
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

    const moveStats = getPlayerMoveStats(p);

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
      const isSwamp = w.worldId === 'swamp';
      const foamCol = isSwamp ? '#ECFCCB' : '#FFFFFF';
      const dropletCol = isSwamp ? '#BEF264' : '#7DD3FC';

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
          '#FDE68A',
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
      this.spawnParticle(
        sternX + perpX * 6,
        sternY + perpY * 6,
        perpX * 18,
        perpY * 18,
        4.5,
        10,
        0.55,
        '#E2F6F5',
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
        '#E2F6F5',
        'wake',
        0.48,
        1.8
      );
    }

    // Exponential damping back to neutral squash
    const squashRecover = 1 - Math.exp(-14 * dt);
    p.squashX += (1 - p.squashX) * squashRecover;
    p.squashY += (1 - p.squashY) * squashRecover;

    // Firing Signal Bolt (pointer click/hold or F/J/Enter)
    if ((this.input.fireHeld || this.input.fireJustPressed) && p.fireCooldown <= 0) {
      this.firePlayerBolt();
    }
  }

  private firePlayerBolt(): void {
    const w = this.world;
    const p = w.player;
    const multi = p.multiShotTimer > 0;
    p.fireCooldown = multi
      ? PLAYER_CONSTANTS.fireCooldown * 0.88
      : PLAYER_CONSTANTS.fireCooldown;
    p.fireRecoil = 1;
    p.squashX = 0.92;
    p.squashY = 1.09;

    const offsets = multi ? [-0.19, 0, 0.19] : [0];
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
        vx: dirX * PLAYER_CONSTANTS.boltSpeed,
        vy: dirY * PLAYER_CONSTANTS.boltSpeed,
        radius: multi ? PLAYER_CONSTANTS.boltRadius + 0.8 : PLAYER_CONSTANTS.boltRadius,
        damage: 1,
        life: PLAYER_CONSTANTS.boltLife,
        maxLife: PLAYER_CONSTANTS.boltLife,
        fromPlayer: true,
      });

      this.spawnBurst(
        muzzleX,
        muzzleY,
        multi ? 3 : 4,
        multi ? '#FDBA74' : '#FDE68A',
        50,
        145,
        2.5,
        5,
        0.12,
        0.22,
        'spark'
      );
    }

    // Subtle recoil impulse
    p.vx -= Math.cos(p.aimAngle) * (multi ? 34 : 28);
    p.vy -= Math.sin(p.aimAngle) * (multi ? 34 : 28);

    this.sound.playShot(multi);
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

    // Count living enemies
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
        this.spawnParticle(
          spawned.x,
          spawned.y,
          0,
          0,
          boss ? 22 : 10,
          boss ? 110 : 44,
          boss ? 0.72 : 0.45,
          boss ? '#FDE68A' : w.worldId === 'swamp' ? '#84CC16' : '#D8F3F0',
          'ring',
          boss ? 0.85 : 0.6,
          0
        );
        if (boss) {
          w.bossActive = true;
          w.trauma = Math.min(1, w.trauma + 0.45);
          w.waveBannerText = `BOSS: ${BOSS_NAMES[nextKind]}`;
          w.waveBannerTimer = 2.4;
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
        if (wasBoss) {
          const nextWorld = getWorldForWave(w.wave + 1);
          const healed = Math.min(w.player.maxHp - w.player.hp, 2);
          w.player.hp = Math.min(w.player.maxHp, w.player.hp + 2);
          w.waveBannerText = `Entering ${WORLD_NAMES[nextWorld]}!`;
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
          w.waveBannerText = `Wave ${w.wave} Clear!`;
          w.waveBannerTimer = 1.65;
          this.spawnConfetti(w.player.x, w.player.y, 26);
          this.spawnFloatText(w.player.x, w.player.y - 36, `+${clearBonus} CLEAR ★`, '#FDE68A', 1.38);
        }
        this.spawnParticle(w.player.x, w.player.y, 0, 0, 18, wasBoss ? 140 : 92, 0.55, '#FDE68A', 'ring', 0.85, 0);
        this.emitHud(true);
      } else {
        w.waveClearDelay -= dt;
        if (w.waveClearDelay <= 0) {
          w.wave += 1;
          if (w.wave > w.bestWave) {
            w.bestWave = w.wave;
            this.persistProgress();
          }
          w.waveConfig = buildWaveConfig(w.wave);
          w.worldId = w.waveConfig.worldId;
          w.spawnQueue = buildSpawnQueue(w.waveConfig);
          w.spawnTimer = 0.85;
          w.repairSpawnedThisWave = false;
          w.waveBannerText = w.waveConfig.isBossWave
            ? `Boss Wave ${w.wave}!`
            : wasBossUnlockText(w.wave, w.worldId);
          w.waveBannerTimer = 2.2;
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
      if (clamped.hitWall || pr.life <= 0) {
        if (clamped.hitWall) {
          this.spawnBurst(pr.x, pr.y, 4, '#E8F8F5', 40, 120, 2, 4, 0.12, 0.24, 'circle');
        }
        w.projectiles.splice(i, 1);
        continue;
      }

      if (pr.fromPlayer) {
        let hit = false;
        for (let j = 0; j < w.enemies.length; j++) {
          const e = w.enemies[j];
          if (e.state === 'dying') continue;
          if (circlesOverlap(pr.x, pr.y, pr.radius, e.x, e.y, e.radius)) {
            this.damageEnemy(e, pr.damage, pr.vx * 0.2, pr.vy * 0.2);
            hit = true;
            break;
          }
        }
        if (hit) {
          w.projectiles.splice(i, 1);
        }
      } else {
        const p = w.player;
        if (circlesOverlap(pr.x, pr.y, pr.radius, p.x, p.y, p.radius)) {
          if (p.dashTimer > 0) {
            // Cleanly dodge through incoming shot while Wake Dashing
            continue;
          }
          const hit = applyDamageToPlayer(w, pr.damage, pr.vx, pr.vy);
          if (hit) {
            this.damageFlash = 1;
            this.sound.playPlayerHurt();
            this.spawnBurst(
              pr.x,
              pr.y,
              10,
              pr.isSwamp ? '#A3E635' : '#EF4444',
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
    const actualDamage = boss && fromDash ? Math.min(damage, 4) : damage;
    e.hp -= actualDamage;
    e.hitFlashTimer = 0.08;
    e.hitSquish = boss ? 0.55 : 1;
    e.vx += knockX * (boss ? 0.2 : 1);
    e.vy += knockY * (boss ? 0.2 : 1);

    if (e.hp <= 0) {
      e.hp = 0;
      e.state = 'dying';
      e.deathTimer = boss ? 0.78 : 0.36;
      e.hasToken = false;
      w.enemiesDefeated += 1;

      const prevCombo = w.combo;
      const basePts = e.scoreValue + (fromDash ? 75 : 0);
      const awarded = calculateScoreAward(basePts, w.combo);
      w.score += awarded;
      w.combo = Math.min(PLAYER_CONSTANTS.maxCombo, w.combo + 1);
      w.comboTimer = PLAYER_CONSTANTS.comboDuration;
      w.comboBurstSeq += 1;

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
          : '#DC2626'
        : w.worldId === 'swamp'
          ? e.kind === 'drifter'
            ? '#65A30D'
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

      if (e.kind === 'drifter') {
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
            this.sound.playLunge(this.panAt(e.x));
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
                createEnemyProjectile(w.nextId++, mx, my, a, shotSpeed, isSwamp, 8, 3.2)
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
              createEnemyProjectile(w.nextId++, muzzleX, muzzleY, e.angle, shotSpeed, isSwamp, 7.5, 3.2)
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
            this.sound.playEnemyShot(isSwamp, this.panAt(e.x));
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
            this.fireRammerFlankBurst(e, isSwamp, diff.projectileSpeedMult);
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
        // Boss AI: Captain Ironbeard (Galleon) & King Snapjaw (Giant Crocodile)
        if (e.state === 'active') {
          const orbitSpeed = spec.speed * w.waveConfig.speedMult;
          const tangentX = -dirY;
          const tangentY = dirX;
          const pull = dist > 260 ? 0.72 : dist < 170 ? -0.45 : 0.08;
          const targetVx = (tangentX * 0.68 + dirX * pull) * orbitSpeed;
          const targetVy = (tangentY * 0.68 + dirY * pull) * orbitSpeed;
          e.vx += (targetVx - e.vx) * (1 - Math.exp(-4 * dt));
          e.vy += (targetVy - e.vy) * (1 - Math.exp(-4 * dt));
          e.angle = angleLerp(e.angle, Math.atan2(dy, dx), 1 - Math.exp(-5.5 * dt));

          e.cooldownTimer -= dt;
          if (e.cooldownTimer <= 0) {
            const pattern = e.bossPattern % 4;
            e.bossPattern += 1;

            if (pattern === 0) {
              // Pattern 0: 3-shot mortar/spore barrage around player
              const spread = [
                { ox: 0, oy: 0 },
                { ox: 92, oy: -48 },
                { ox: -92, oy: 48 },
              ];
              for (const s of spread) {
                const tx = clamp(
                  p.x + p.vx * 0.22 + s.ox,
                  w.arena.wallThickness + 60,
                  w.arena.width - w.arena.wallThickness - 60
                );
                const ty = clamp(
                  p.y + p.vy * 0.22 + s.oy,
                  w.arena.wallThickness + 60,
                  w.arena.height - w.arena.wallThickness - 60
                );
                w.hazards.push({
                  id: w.nextId++,
                  x: tx,
                  y: ty,
                  originX: e.x,
                  originY: e.y,
                  radius: 64,
                  telegraphTimer: 0.92,
                  telegraphDuration: 0.92,
                  activeTimer: 0.25,
                  exploded: false,
                  ownerId: e.id,
                });
              }
              this.sound.playTelegraphMortar(this.panAt(e.x));
              e.cooldownTimer = spec.attackCooldown + 0.35;
            } else if (pattern === 1) {
              // Pattern 1: Heavy ramming charge / crocodile lunge
              e.state = 'telegraph';
              e.stateTimer = spec.telegraphDuration;
              e.chargeDirX = dirX;
              e.chargeDirY = dirY;
              e.angle = Math.atan2(dirY, dirX);
              e.vx *= 0.2;
              e.vy *= 0.2;
              this.sound.playTelegraphRammer(this.panAt(e.x));
            } else if (pattern === 2) {
              // Pattern 2: 5-shot broadside cannon volley / venom fan aimed at player
              const baseAngle = Math.atan2(dy, dx);
              const shotSpeed = 330 * Math.min(1.22, w.waveConfig.speedMult);
              for (const off of [-0.42, -0.21, 0, 0.21, 0.42]) {
                const a = baseAngle + off;
                const mx = e.x + Math.cos(a) * (e.radius + 6);
                const my = e.y + Math.sin(a) * (e.radius + 6);
                w.projectiles.push(
                  createEnemyProjectile(w.nextId++, mx, my, a, shotSpeed, e.kind === 'boss_croc', 8.5, 3.0)
                );
              }
              this.spawnBurst(
                e.x + Math.cos(baseAngle) * e.radius,
                e.y + Math.sin(baseAngle) * e.radius,
                12,
                e.kind === 'boss_croc' ? '#BEF264' : '#FDBA74',
                65,
                190,
                3.5,
                6.5,
                0.18,
                0.34,
                'spark'
              );
              this.sound.playBroadside(e.kind === 'boss_croc', this.panAt(e.x));
              e.cooldownTimer = spec.attackCooldown * 0.95;
            } else {
              // Pattern 3: Summon escort raiders / bombers / gunners (tougher packs in Bayou Swamp!)
              let escorts = 0;
              for (let k = 0; k < w.enemies.length; k++) {
                if (w.enemies[k].state !== 'dying' && !isBossKind(w.enemies[k].kind)) {
                  escorts++;
                }
              }
              const maxEscorts = e.kind === 'boss_croc' ? 5 : 3;
              if (escorts < maxEscorts) {
                const toSpawn = Math.min(e.kind === 'boss_croc' ? 3 : 2, maxEscorts - escorts);
                for (let s = 0; s < toSpawn; s++) {
                  const escortKind =
                    e.kind === 'boss_croc'
                      ? s === 0
                        ? 'gunner'
                        : s === 1
                          ? 'bomber'
                          : 'drifter'
                      : s === 0
                        ? 'drifter'
                        : 'bomber';
                  const spawned = spawnEnemy(w, escortKind);
                  this.spawnParticle(
                    spawned.x,
                    spawned.y,
                    0,
                    0,
                    10,
                    44,
                    0.45,
                    isSwamp ? '#84CC16' : '#FDE68A',
                    'ring',
                    0.7,
                    0
                  );
                }
                this.spawnFloatText(
                  e.x,
                  e.y - 52,
                  e.kind === 'boss_croc' ? 'PACK!' : 'ALL HANDS!',
                  '#FDE68A',
                  1.22
                );
              }
              e.cooldownTimer = spec.attackCooldown * 0.85 * diff.cooldownMult;
            }
          }
        } else if (e.state === 'telegraph') {
          e.vx *= Math.exp(-9 * dt);
          e.vy *= Math.exp(-9 * dt);
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.62;
            const chargeSpeed = (e.kind === 'boss_croc' ? 470 : 410) * Math.min(1.22, w.waveConfig.speedMult);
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
              8,
              1.5,
              0.28,
              e.kind === 'boss_croc' ? '#BEF264' : '#FDE68A',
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
        if (isBossKind(e.kind)) w.trauma = Math.min(1, w.trauma + 0.35);
        this.sound.playWallSlam(this.panAt(e.x), isBossKind(e.kind));
        if (e.kind === 'rammer') {
          this.fireRammerFlankBurst(e, isSwamp, diff.projectileSpeedMult);
        }
        this.spawnBurst(e.x, e.y, 10, '#E8F8F5', 40, 140, 2.5, 5.5, 0.16, 0.34, 'circle');
      }

      // Check collision with player
      if (circlesOverlap(p.x, p.y, p.radius, e.x, e.y, e.radius)) {
        if (p.dashTimer > 0) {
          this.damageEnemy(e, isBossKind(e.kind) ? 4 : 3, p.dashDirX * 310, p.dashDirY * 310, true);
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
            const crocBite =
              isSwamp && (e.kind === 'drifter' || e.kind === 'rammer' || e.kind === 'boss_croc');
            if (crocBite) {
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

  private fireRammerFlankBurst(e: Enemy, isSwamp: boolean, projSpeedMult: number): void {
    const w = this.world;
    const speed = 280 * projSpeedMult;
    const baseAngle = e.angle;
    for (const side of [-Math.PI / 2, Math.PI / 2]) {
      const a = baseAngle + side;
      const mx = e.x + Math.cos(a) * (e.radius + 4);
      const my = e.y + Math.sin(a) * (e.radius + 4);
      w.projectiles.push(
        createEnemyProjectile(w.nextId++, mx, my, a, speed, isSwamp, 7, 2.4)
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
      isSwamp ? '#A3E635' : '#FB923C',
      'ring',
      0.8,
      0
    );
    this.sound.playEnemyShot(isSwamp, this.panAt(e.x));
  }

  private detonateBomber(e: Enemy, fromKill: boolean): void {
    const w = this.world;
    const p = w.player;
    const isSwamp = w.worldId === 'swamp';
    const blastRadius = isSwamp ? 104 : 92;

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
          this.sound.playSplashExplosion(false, this.panAt(hz.x));
          w.trauma = Math.min(1, w.trauma + 0.26);
          this.spawnParticle(hz.x, hz.y, 0, 0, 14, 34, 0.14, isSwamp ? '#D9F99D' : '#FFFBE6', 'flash', 0.95, 0, Math.random() * Math.PI);
          this.spawnBurst(hz.x, hz.y, 16, isSwamp ? '#BEF264' : '#BAE6FD', 90, 270, 4.5, 8.5, 0.26, 0.5, 'droplet');
          this.spawnBurst(hz.x, hz.y, 8, isSwamp ? '#ECFCCB' : '#FFFFFF', 60, 200, 3.5, 7, 0.24, 0.48, 'bubble');
          this.spawnBurst(hz.x, hz.y, 6, isSwamp ? '#4D7C0F' : '#64748B', 30, 110, 7, 13, 0.34, 0.58, 'smoke');
          this.spawnBurst(hz.x, hz.y, 8, isSwamp ? '#FEF08A' : '#FB923C', 95, 230, 3, 5.5, 0.16, 0.32, 'spark');
          this.spawnParticle(hz.x, hz.y, 0, 0, hz.radius * 0.35, hz.radius * 1.15, 0.34, '#FFFFFF', 'ring', 0.88, 0);
          this.spawnParticle(hz.x, hz.y, 0, 0, hz.radius * 0.52, hz.radius * 1.4, 0.52, isSwamp ? '#A3E635' : '#7DD3FC', 'ring', 0.5, 0);

          if (circlesOverlap(p.x, p.y, p.radius, hz.x, hz.y, hz.radius * 0.88)) {
            const hit = applyDamageToPlayer(w, 1, p.x - hz.x, p.y - hz.y);
            if (hit) {
              this.damageFlash = 1;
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

  private updatePickups(dt: number): void {
    const w = this.world;
    const p = w.player;

    for (let i = w.pickups.length - 1; i >= 0; i--) {
      const pk = w.pickups[i];
      pk.bobPhase += dt * 3.4;
      pk.life -= dt;
      if (pk.life <= 0) {
        w.pickups.splice(i, 1);
        continue;
      }

      if (circlesOverlap(p.x, p.y, p.radius + 8, pk.x, pk.y, pk.radius)) {
        if (pk.kind === 'beacon') {
          w.beaconsCollected += 1;
          w.combo = Math.min(PLAYER_CONSTANTS.maxCombo, w.combo + 1);
          w.comboTimer = PLAYER_CONSTANTS.comboDuration;
          w.comboBurstSeq += 1;
          const pts = calculateScoreAward(125, w.combo);
          w.score += pts;
          this.sound.playBeacon(w.combo);
          this.spawnBurst(pk.x, pk.y, 10, '#F0B446', 65, 195, 4.5, 8.5, 0.28, 0.54, 'star');
          this.spawnConfetti(pk.x, pk.y, 10);
          this.spawnParticle(pk.x, pk.y, 0, 0, 12, 52, 0.4, '#FDE68A', 'ring', 0.88, 0);
          this.spawnFloatText(pk.x, pk.y - 18, `★ +${pts}`, '#FDE68A', 1.24);
        } else if (pk.kind === 'crate' && pk.powerUp) {
          const kind = pk.powerUp;
          activatePowerUp(p, kind);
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
    return {
      phase: w.phase as GamePhase,
      worldId: w.worldId,
      worldName: WORLD_NAMES[w.worldId],
      score: Math.round(w.score),
      bestScore: Math.round(w.bestScore),
      bestWave: Math.round(w.bestWave),
      wave: w.wave,
      hp: p.hp,
      maxHp: p.maxHp,
      combo: w.combo,
      comboProgress:
        w.combo > 1 ? clamp(w.comboTimer / PLAYER_CONSTANTS.comboDuration, 0, 1) : 0,
      comboBurstSeq: w.comboBurstSeq,
      dashReadyRatio: clamp(1 - p.dashCooldown / PLAYER_CONSTANTS.dashCooldown, 0, 1),
      enemiesRemaining: alive + w.spawnQueue.length,
      waveBanner: w.waveBannerText,
      bossName,
      bossHp,
      bossMaxHp,
      activePowerUps,
      muted: this.sound.isMuted(),
      runTimeSec: Math.round(w.runTimeSec),
      enemiesDefeated: w.enemiesDefeated,
      beaconsCollected: w.beaconsCollected,
      isNewBest: w.isNewBest,
      damageFlash: this.damageFlash,
    };
  }

  emitHud(force: boolean): void {
    if (force || this.world.time - this.lastHudEmit >= 0.065) {
      this.lastHudEmit = this.world.time;
      this.onHudUpdate(this.getHudSnapshot());
    }
  }
}
