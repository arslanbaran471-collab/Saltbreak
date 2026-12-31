import {
  ArenaBounds,
  Enemy,
  EnemyKind,
  Pickup,
  Player,
  PowerUpKind,
  Projectile,
  SeaProp,
  SeaPropKind,
  WaveConfig,
  WorldId,
  WorldState,
} from './types';

export const WORLD_NAMES: Record<WorldId, string> = {
  cove: 'Pirate Cove',
  swamp: 'Bayou Swamp',
  arctic: 'Antarctic Drift',
};

export const BOSS_NAMES: Record<'boss_galleon' | 'boss_croc' | 'boss_frost', string> = {
  boss_galleon: 'Captain Ironbeard',
  boss_croc: 'King Snapjaw',
  boss_frost: 'King Nanook',
};

export function getWorldForWave(wave: number): WorldId {
  const w = Math.max(1, Math.floor(wave));
  const cycle = Math.floor((w - 1) / 10);
  const mod = cycle % 3;
  return mod === 0 ? 'cove' : mod === 1 ? 'swamp' : 'arctic';
}

export function isWorldUnlocked(worldId: WorldId, bestWave: number): boolean {
  if (worldId === 'cove') return true;
  if (worldId === 'swamp') return bestWave >= 11;
  return bestWave >= 21;
}

export const MINI_BOSS_NAMES: Record<WorldId, string> = {
  cove: 'Ironjaw Shark',
  swamp: 'Bogfang Elder',
  arctic: 'Glacier Tusk',
};

export const MINI_BOSS_KINDS: Record<WorldId, EnemyKind> = {
  cove: 'viper',
  swamp: 'viper',
  arctic: 'rammer',
};

export function isMiniBossWave(wave: number): boolean {
  const w = Math.max(1, Math.floor(wave));
  return w % 10 === 5;
}

export function isBossWave(wave: number): boolean {
  const w = Math.max(1, Math.floor(wave));
  return w % 10 === 0;
}

export function isTreasureWave(wave: number): boolean {
  const w = Math.max(1, Math.floor(wave));
  const mod = w % 10;
  return mod === 4 || mod === 8;
}

export function getWorldLocalWave(wave: number): number {
  const w = Math.max(1, Math.floor(wave));
  return ((w - 1) % 10) + 1;
}

export function getSeaPropKindForWorld(worldId: WorldId): SeaPropKind {
  if (worldId === 'swamp') return 'venom_pod';
  if (worldId === 'arctic') return 'frost_crystal';
  return 'keg';
}

export function getBomberBlastRadius(worldId: WorldId): number {
  return worldId === 'swamp' ? 104 : 92;
}

export function isBossKind(
  kind: EnemyKind
): kind is 'boss_galleon' | 'boss_croc' | 'boss_frost' {
  return kind === 'boss_galleon' || kind === 'boss_croc' || kind === 'boss_frost';
}

export const DEFAULT_ARENA: ArenaBounds = {
  width: 1120,
  height: 700,
  wallThickness: 46,
};

export const PLAYER_CONSTANTS = {
  radius: 19,
  maxHp: 5,
  accel: 1550,
  maxSpeed: 310,
  friction: 6.2,
  dashSpeed: 620,
  dashDuration: 0.135,
  dashCooldown: 1.95,
  dashBufferWindow: 0.13,
  invulnAfterHit: 1.15,
  fireCooldown: 0.19,
  boltSpeed: 760,
  boltRadius: 6,
  boltLife: 1.15,
  comboDuration: 4.0,
  maxCombo: 8,
  slowDuration: 3.2,
  slowFactor: 0.54,
};

export const POWERUP_KINDS: PowerUpKind[] = ['multishot', 'shield', 'speed'];

export const POWERUP_DURATIONS: Record<PowerUpKind, number> = {
  multishot: 8.0,
  shield: 6.5,
  speed: 7.5,
};

export const POWERUP_LABELS: Record<PowerUpKind, string> = {
  multishot: 'Triple Shot',
  shield: 'Shield',
  speed: 'Speed Boost',
};

export function pickPowerUpKind(
  lastKind: PowerUpKind | null,
  rand: () => number = Math.random
): PowerUpKind {
  const pool =
    lastKind !== null ? POWERUP_KINDS.filter((k) => k !== lastKind) : POWERUP_KINDS;
  const idx = Math.floor(clamp(rand(), 0, 0.9999) * pool.length);
  return pool[idx];
}

export function activatePowerUp(player: Player, kind: PowerUpKind): void {
  const dur = POWERUP_DURATIONS[kind];
  if (kind === 'multishot') {
    player.multiShotTimer = Math.max(player.multiShotTimer, dur);
  } else if (kind === 'shield') {
    player.shieldTimer = Math.max(player.shieldTimer, dur);
  } else if (kind === 'speed') {
    player.speedTimer = Math.max(player.speedTimer, dur);
  }
}

export function tickPlayerPowerUps(player: Player, dt: number): void {
  if (player.multiShotTimer > 0) {
    player.multiShotTimer = Math.max(0, player.multiShotTimer - dt);
  }
  if (player.shieldTimer > 0) {
    player.shieldTimer = Math.max(0, player.shieldTimer - dt);
  }
  if (player.speedTimer > 0) {
    player.speedTimer = Math.max(0, player.speedTimer - dt);
  }
  if (player.slowTimer > 0) {
    player.slowTimer = Math.max(0, player.slowTimer - dt);
  }
}

export function applySlowToPlayer(player: Player, duration = PLAYER_CONSTANTS.slowDuration): boolean {
  if (player.shieldTimer > 0 || player.dashTimer > 0) return false;
  player.slowTimer = Math.max(player.slowTimer, duration);
  return true;
}

export function getPlayerMoveStats(player: Player): {
  accel: number;
  maxSpeed: number;
  dashSpeed: number;
  dashCooldown: number;
} {
  const boosted = player.speedTimer > 0;
  const slowed = player.slowTimer > 0;
  const slowMult = slowed ? PLAYER_CONSTANTS.slowFactor : 1;
  return {
    accel: (boosted ? PLAYER_CONSTANTS.accel * 1.42 : PLAYER_CONSTANTS.accel) * slowMult,
    maxSpeed: (boosted ? PLAYER_CONSTANTS.maxSpeed * 1.42 : PLAYER_CONSTANTS.maxSpeed) * slowMult,
    dashSpeed:
      (boosted ? PLAYER_CONSTANTS.dashSpeed * 1.15 : PLAYER_CONSTANTS.dashSpeed) *
      (slowed ? 0.84 : 1),
    dashCooldown: boosted ? PLAYER_CONSTANTS.dashCooldown * 0.78 : PLAYER_CONSTANTS.dashCooldown,
  };
}

export function getEffectivePlayerMoveStats(
  player: Player,
  galeRank = 0
): {
  accel: number;
  maxSpeed: number;
  dashSpeed: number;
  dashCooldown: number;
} {
  const base = getPlayerMoveStats(player);
  const rank = Math.max(0, galeRank);
  return {
    accel: base.accel * (1 + rank * 0.12),
    maxSpeed: base.maxSpeed * (1 + rank * 0.12),
    dashSpeed: base.dashSpeed * (1 + rank * 0.06),
    dashCooldown: base.dashCooldown * Math.pow(0.86, rank),
  };
}

export function applyFreezeToEnemy(enemy: Enemy, duration: number): boolean {
  if (enemy.state === 'dying' || duration <= 0) return false;
  const scale = isBossKind(enemy.kind) ? 0.42 : enemy.isMiniBoss ? 0.65 : 1;
  const applied = duration * scale;
  enemy.freezeTimer = Math.max(enemy.freezeTimer ?? 0, applied);
  enemy.vx *= 0.25;
  enemy.vy *= 0.25;
  return true;
}

// The inside pair leaves a navigable channel at the squid's preferred range.
export const SQUID_FAN = [-0.52, -0.18, 0.18, 0.52] as const;
export const SQUID_RANGE = 420;

export const ENEMY_SPECS: Record<
  EnemyKind,
  {
    radius: number;
    hp: number;
    speed: number;
    score: number;
    telegraphDuration: number;
    attackCooldown: number;
  }
> = {
  drifter: {
    radius: 17,
    hp: 3,
    speed: 132,
    score: 115,
    telegraphDuration: 0.31,
    attackCooldown: 0.98,
  },
  gunner: {
    radius: 19,
    hp: 3,
    speed: 114,
    score: 185,
    telegraphDuration: 0.48,
    attackCooldown: 1.68,
  },
  bomber: {
    radius: 18,
    hp: 3,
    speed: 168,
    score: 215,
    telegraphDuration: 0.56,
    attackCooldown: 0.78,
  },
  bruiser: {
    radius: 26,
    hp: 8,
    speed: 88,
    score: 320,
    telegraphDuration: 0.58,
    attackCooldown: 2.05,
  },
  mortar: {
    radius: 23,
    hp: 5,
    speed: 38,
    score: 245,
    telegraphDuration: 0.68,
    attackCooldown: 2.45,
  },
  rammer: {
    radius: 18,
    hp: 4,
    speed: 158,
    score: 205,
    telegraphDuration: 0.54,
    attackCooldown: 1.85,
  },
  squid: {
    radius: 25,
    hp: 6,
    speed: 113,
    score: 325,
    telegraphDuration: 0.95,
    attackCooldown: 2.6,
  },
  viper: {
    radius: 16,
    hp: 4,
    speed: 185,
    score: 250,
    telegraphDuration: 0.28,
    attackCooldown: 1.18,
  },
  corsair: {
    radius: 20,
    hp: 6,
    speed: 166,
    score: 295,
    telegraphDuration: 0.38,
    attackCooldown: 1.42,
  },
  shaman: {
    radius: 21,
    hp: 7,
    speed: 106,
    score: 350,
    telegraphDuration: 0.46,
    attackCooldown: 1.85,
  },
  cryo: {
    radius: 20,
    hp: 7,
    speed: 90,
    score: 390,
    telegraphDuration: 0.44,
    attackCooldown: 1.62,
  },
  loot_skiff: {
    radius: 22,
    hp: 6,
    speed: 148,
    score: 800,
    telegraphDuration: 0.3,
    attackCooldown: 99,
  },
  boss_galleon: {
    radius: 44,
    hp: 68,
    speed: 84,
    score: 2100,
    telegraphDuration: 0.58,
    attackCooldown: 1.38,
  },
  boss_croc: {
    radius: 45,
    hp: 88,
    speed: 102,
    score: 2700,
    telegraphDuration: 0.48,
    attackCooldown: 1.22,
  },
  boss_frost: {
    radius: 48,
    hp: 116,
    speed: 98,
    score: 3400,
    telegraphDuration: 0.46,
    attackCooldown: 1.12,
  },
};

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function clampDt(rawDt: number): number {
  if (!Number.isFinite(rawDt) || rawDt <= 0) return 0;
  return Math.min(rawDt, 0.05);
}

export function distanceSq(ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function circlesOverlap(
  ax: number,
  ay: number,
  ar: number,
  bx: number,
  by: number,
  br: number
): boolean {
  const r = ar + br;
  return distanceSq(ax, ay, bx, by) <= r * r;
}

export function clampInsideArena(
  x: number,
  y: number,
  radius: number,
  arena: ArenaBounds
): { x: number; y: number; hitWall: boolean; nx: number; ny: number } {
  const minX = arena.wallThickness + radius;
  const maxX = arena.width - arena.wallThickness - radius;
  const minY = arena.wallThickness + radius;
  const maxY = arena.height - arena.wallThickness - radius;

  let cx = x;
  let cy = y;
  let hitWall = false;
  let nx = 0;
  let ny = 0;

  if (cx < minX) {
    cx = minX;
    hitWall = true;
    nx = 1;
  } else if (cx > maxX) {
    cx = maxX;
    hitWall = true;
    nx = -1;
  }

  if (cy < minY) {
    cy = minY;
    hitWall = true;
    ny = 1;
  } else if (cy > maxY) {
    cy = maxY;
    hitWall = true;
    ny = -1;
  }

  return { x: cx, y: cy, hitWall, nx, ny };
}

export interface WorldDifficultyMult {
  speedMult: number;
  hpMult: number;
  cooldownMult: number;
  projectileSpeedMult: number;
}

export function getWorldDifficultyMult(wave: number): WorldDifficultyMult {
  const w = Math.max(1, Math.floor(wave));
  const worldId = getWorldForWave(w);
  const localWave = ((w - 1) % 10) + 1;
  const cycle = Math.floor((w - 1) / 10);
  const isSwamp = worldId === 'swamp';
  const isArctic = worldId === 'arctic';

  return {
    speedMult: Math.min(
      2.15,
      1 + (localWave - 1) * 0.08 + cycle * 0.16 + (isSwamp ? 0.16 : isArctic ? 0.28 : 0)
    ),
    hpMult: 1 + cycle * 0.34 + (isSwamp ? 0.32 : isArctic ? 0.55 : 0),
    cooldownMult: Math.max(0.48, 1 - cycle * 0.14 - (isSwamp ? 0.14 : isArctic ? 0.24 : 0)),
    projectileSpeedMult: Math.min(
      1.72,
      1 + cycle * 0.16 + (isSwamp ? 0.14 : isArctic ? 0.24 : 0)
    ),
  };
}

export function getEnemyMaxHp(kind: EnemyKind, wave: number): number {
  const spec = ENEMY_SPECS[kind];
  const { hpMult } = getWorldDifficultyMult(wave);
  if (isBossKind(kind)) {
    const cycleScale = Math.max(1, Math.ceil(Math.max(1, wave) / 10));
    return Math.round(spec.hp * (1 + (cycleScale - 1) * 0.52));
  }
  return Math.max(spec.hp, Math.round(spec.hp * hpMult));
}

export function buildWaveConfig(wave: number): WaveConfig {
  const w = Math.max(1, Math.floor(wave));
  const worldId = getWorldForWave(w);
  const isSwamp = worldId === 'swamp';
  const isArctic = worldId === 'arctic';
  const cycle = Math.floor((w - 1) / 10);
  const bossWave = isBossWave(w);
  const miniBossWave = isMiniBossWave(w);
  const localWave = ((w - 1) % 10) + 1;
  const { speedMult } = getWorldDifficultyMult(w);

  if (bossWave) {
    return {
      wave: w,
      worldId,
      isBossWave: true,
      isMiniBossWave: false,
      miniBossKind: null,
      miniBossName: null,
      drifters: 0,
      gunners: 0,
      bombers: 0,
      bruisers: 0,
      mortars: 0,
      rammers: 0,
      vipers: 0,
      specials: 0,
      bossKind:
        worldId === 'cove'
          ? 'boss_galleon'
          : worldId === 'swamp'
            ? 'boss_croc'
            : 'boss_frost',
      speedMult,
      spawnInterval: 0.85,
      maxConcurrent: isArctic ? 11 : isSwamp ? 9 : 8,
      attackTokenBudget: isArctic ? 8 : isSwamp ? 6 : 5,
    };
  }

  const tierBonus = isArctic ? 2 : isSwamp ? 1 : 0;
  const drifters =
    2 + Math.floor(localWave * 1.15) + tierBonus + cycle + (isSwamp ? 2 : isArctic ? 1 : 0);
  const gunners =
    localWave === 1
      ? isArctic
        ? 4
        : isSwamp
          ? 3
          : 2
      : Math.min(8, 1 + Math.floor(localWave * 0.8) + tierBonus + cycle);
  // Only Pirate Cove uses exploding powder-keg bombers — Swamp & Arctic use world-native creatures!
  const bombers =
    worldId !== 'cove' || localWave < 2
      ? 0
      : Math.min(6, Math.floor(localWave * 0.55) + (cycle > 0 ? 1 : 0));
  const bruisers =
    localWave < 3 && !isSwamp && !isArctic
      ? 0
      : Math.min(
          5,
          Math.max(
            1,
            Math.floor((localWave + (isArctic ? 2 : isSwamp ? 1 : -1)) * 0.45) +
              (cycle > 0 ? 1 : 0)
          )
        );
  const mortars =
    localWave === 1
      ? isArctic
        ? 3
        : isSwamp
          ? 2
          : 1
      : Math.min(6, Math.floor((localWave + 1) * 0.65) + tierBonus);
  const rammers =
    localWave < 2 && !isSwamp && !isArctic
      ? 0
      : Math.min(
          8,
          Math.floor((localWave - (isSwamp || isArctic ? 0 : 1)) * 0.85) +
            1 +
            tierBonus +
            (isArctic ? 2 : 0)
        );
  const vipers =
    isSwamp || isArctic
      ? Math.min(7, (isArctic ? 2 : 2) + Math.floor(localWave * 0.55))
      : localWave < 2
        ? 0
        : Math.min(4, Math.floor(localWave * 0.45));
  const specials =
    worldId === 'cove'
      ? localWave < 3
        ? 0
        : Math.min(4, Math.floor((localWave - 1) * 0.5))
      : Math.min(5, (isArctic ? 2 : 1) + Math.floor(localWave * 0.45));

  const spawnInterval = Math.max(
    isArctic ? 0.3 : isSwamp ? 0.36 : 0.45,
    1.2 - (localWave - 1) * 0.09 - cycle * 0.11 - (isArctic ? 0.22 : isSwamp ? 0.14 : 0)
  );
  const maxConcurrent = Math.min(
    20,
    6 + Math.floor(localWave * 0.95) + (isArctic ? 6 : isSwamp ? 4 : 0) + cycle
  );
  const attackTokenBudget = Math.min(
    12,
    4 + Math.floor(localWave / 3) + (isArctic ? 3 : isSwamp ? 2 : 1) + cycle
  );

  return {
    wave: w,
    worldId,
    isBossWave: false,
    isMiniBossWave: miniBossWave,
    miniBossKind: miniBossWave ? MINI_BOSS_KINDS[worldId] : null,
    miniBossName: miniBossWave ? MINI_BOSS_NAMES[worldId] : null,
    drifters,
    gunners,
    bombers,
    bruisers,
    mortars,
    rammers,
    vipers,
    specials,
    bossKind: null,
    speedMult,
    spawnInterval,
    maxConcurrent,
    attackTokenBudget,
  };
}

export function buildSpawnQueue(config: WaveConfig): EnemyKind[] {
  if (config.isBossWave && config.bossKind) {
    return [config.bossKind];
  }
  const specialKind: EnemyKind =
    config.worldId === 'arctic' ? 'cryo' : config.worldId === 'swamp' ? 'shaman' : 'corsair';
  const queue: EnemyKind[] = [];
  if (config.isMiniBossWave && config.miniBossKind) {
    queue.push(config.miniBossKind);
  }
  const total =
    config.drifters +
    config.gunners +
    config.bombers +
    config.bruisers +
    config.mortars +
    config.rammers +
    config.vipers +
    config.specials;
  let d = config.drifters;
  let g = config.gunners;
  let b = config.bombers;
  let br = config.bruisers;
  let m = config.mortars;
  let r = config.rammers;
  let v = config.vipers;
  let sp = config.specials;

  // Deterministic interleaved mix: weaves gunners, vipers, world-specials, bombers, rammers, mortars, bruisers
  for (let i = 0; i < total; i++) {
    const slot = i % 8;
    if (i === 0 && d > 0) {
      queue.push('drifter');
      d--;
    } else if (i === 1 && g > 0) {
      queue.push('gunner');
      g--;
    } else if (slot === 1 && g > 0) {
      queue.push('gunner');
      g--;
    } else if (slot === 2 && v > 0) {
      queue.push('viper');
      v--;
    } else if (slot === 3 && sp > 0) {
      queue.push(specialKind);
      sp--;
    } else if (slot === 4 && b > 0) {
      queue.push('bomber');
      b--;
    } else if (slot === 5 && r > 0) {
      queue.push('rammer');
      r--;
    } else if (slot === 6 && m > 0) {
      queue.push('mortar');
      m--;
    } else if (slot === 7 && br > 0) {
      queue.push('bruiser');
      br--;
    } else if (sp > 0) {
      queue.push(specialKind);
      sp--;
    } else if (v > 0) {
      queue.push('viper');
      v--;
    } else if (g > 0) {
      queue.push('gunner');
      g--;
    } else if (b > 0) {
      queue.push('bomber');
      b--;
    } else if (d > 0) {
      queue.push('drifter');
      d--;
    } else if (r > 0) {
      queue.push('rammer');
      r--;
    } else if (br > 0) {
      queue.push('bruiser');
      br--;
    } else if (m > 0) {
      queue.push('mortar');
      m--;
    }
  }
  // Trade one early raider for a reef squid without adding to the wave budget.
  if (config.wave >= 2 && !config.isMiniBossWave) {
    const slot = queue.indexOf('drifter', 1);
    if (slot !== -1) queue[slot] = 'squid';
  }
  return queue;
}

export function calculateScoreAward(basePoints: number, combo: number): number {
  const safeCombo = clamp(Math.floor(combo), 1, PLAYER_CONSTANTS.maxCombo);
  return Math.round(basePoints * (1 + (safeCombo - 1) * 0.25));
}

export interface ComboTierMeta {
  tier: 'gold' | 'amber' | 'blaze' | 'inferno';
  color: string;
  glow: string;
  endColor: string;
  label: string;
  flareCount: number;
}

export function getComboTier(combo: number): ComboTierMeta {
  if (combo >= 8) {
    return {
      tier: 'inferno',
      color: '#F43F5E',
      glow: '#FFF1F2',
      endColor: '#FDE047',
      label: 'MAX',
      flareCount: 10,
    };
  }
  if (combo >= 6) {
    return {
      tier: 'blaze',
      color: '#EF4444',
      glow: '#FECACA',
      endColor: '#FDBA74',
      label: 'BLAZE',
      flareCount: 8,
    };
  }
  if (combo >= 4) {
    return {
      tier: 'amber',
      color: '#F97316',
      glow: '#FFEDD5',
      endColor: '#FDE047',
      label: 'HOT',
      flareCount: 6,
    };
  }
  return {
    tier: 'gold',
    color: '#F0B446',
    glow: '#FEF9C3',
    endColor: '#FDE68A',
    label: 'CHAIN',
    flareCount: 4,
  };
}

/**
 * Computes coordinates along an upright nautical gauge arch (left 195° over top 270° to right 345° in SVG coords).
 */
export function getComboArcPoint(
  cx: number,
  cy: number,
  radius: number,
  progress: number
): { x: number; y: number; angleRad: number } {
  const p = clamp(progress, 0, 1);
  const startDeg = 195;
  const endDeg = 345;
  const deg = startDeg + (endDeg - startDeg) * p;
  const angleRad = (deg * Math.PI) / 180;
  return {
    x: cx + Math.cos(angleRad) * radius,
    y: cy + Math.sin(angleRad) * radius,
    angleRad,
  };
}

export function createEnemyProjectile(
  id: number,
  originX: number,
  originY: number,
  angle: number,
  speed: number,
  isSwamp: boolean,
  radius = 7.5,
  life = 3.1,
  isArctic = false
): Projectile {
  const safeSpeed = clamp(speed, 160, 560);
  return {
    id,
    x: originX,
    y: originY,
    vx: Math.cos(angle) * safeSpeed,
    vy: Math.sin(angle) * safeSpeed,
    radius,
    damage: 1,
    life,
    maxLife: life,
    fromPlayer: false,
    isSwamp,
    isArctic,
  };
}

export function createInitialPlayer(arena: ArenaBounds): Player {
  return {
    x: arena.width / 2,
    y: arena.height / 2,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    aimAngle: -Math.PI / 2,
    radius: PLAYER_CONSTANTS.radius,
    hp: PLAYER_CONSTANTS.maxHp,
    maxHp: PLAYER_CONSTANTS.maxHp,
    invulnTimer: 0,
    hitFlashTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashBufferTimer: 0,
    dashDirX: 0,
    dashDirY: -1,
    fireCooldown: 0,
    fireRecoil: 0,
    squashX: 1,
    squashY: 1,
    wakeDist: 0,
    multiShotTimer: 0,
    shieldTimer: 0,
    speedTimer: 0,
    slowTimer: 0,
  };
}

export function createWorld(bestScore = 0, bestWave = 1, startWave = 1): WorldState {
  const arena = { ...DEFAULT_ARENA };
  const waveConfig = buildWaveConfig(startWave);
  return {
    phase: 'title',
    worldId: waveConfig.worldId,
    arena,
    player: createInitialPlayer(arena),
    enemies: [],
    projectiles: [],
    hazards: [],
    pickups: [],
    seaProps: [],
    pools: [],
    mines: [],
    score: 0,
    bestScore,
    bestWave,
    isNewBest: false,
    wave: startWave,
    waveConfig,
    spawnQueue: buildSpawnQueue(waveConfig),
    spawnTimer: 0.75,
    waveBannerTimer: 0,
    waveBannerText: null,
    waveClearDelay: 0,
    combo: 1,
    comboTimer: 0,
    comboBurstSeq: 0,
    runTimeSec: 0,
    enemiesDefeated: 0,
    beaconsCollected: 0,
    rescue: null,
    rescues: 0,
    nextId: 1,
    hitstopTimer: 0,
    trauma: 0,
    time: 0,
    defeatDelayTimer: 0,
    beaconSpawnTimer: 2.2,
    crateSpawnTimer: 4.5,
    lastPowerUpKind: null,
    repairSpawnedThisWave: false,
    bossActive: false,
  };
}

export function pickSafeSpawnPosition(
  arena: ArenaBounds,
  playerX: number,
  playerY: number,
  minDistFromPlayer: number,
  rand: () => number = Math.random
): { x: number; y: number } {
  const margin = arena.wallThickness + 44;
  const w = arena.width - margin * 2;
  const h = arena.height - margin * 2;

  for (let attempt = 0; attempt < 20; attempt++) {
    const edge = Math.floor(rand() * 4);
    let x = margin;
    let y = margin;
    if (edge === 0) {
      x = margin + rand() * w;
      y = margin + rand() * 36;
    } else if (edge === 1) {
      x = margin + rand() * w;
      y = arena.height - margin - rand() * 36;
    } else if (edge === 2) {
      x = margin + rand() * 36;
      y = margin + rand() * h;
    } else {
      x = arena.width - margin - rand() * 36;
      y = margin + rand() * h;
    }

    if (distanceSq(x, y, playerX, playerY) >= minDistFromPlayer * minDistFromPlayer) {
      return { x, y };
    }
  }

  // Fallback opposite corner
  return {
    x: playerX < arena.width / 2 ? arena.width - margin - 20 : margin + 20,
    y: playerY < arena.height / 2 ? arena.height - margin - 20 : margin + 20,
  };
}

export function spawnEnemy(
  world: WorldState,
  kind: EnemyKind,
  rand: () => number = Math.random
): Enemy {
  const spec = ENEMY_SPECS[kind];
  const boss = isBossKind(kind);
  const minDist = boss ? 300 : kind === 'mortar' ? 280 : 240;
  const pos = boss
    ? { x: world.arena.width * 0.5, y: world.arena.wallThickness + 88 }
    : pickSafeSpawnPosition(world.arena, world.player.x, world.player.y, minDist, rand);

  const hpScaled = getEnemyMaxHp(kind, world.wave);

  const enemy: Enemy = {
    id: world.nextId++,
    kind,
    x: pos.x,
    y: pos.y,
    vx: 0,
    vy: 0,
    angle: Math.atan2(world.player.y - pos.y, world.player.x - pos.x),
    radius: spec.radius,
    hp: hpScaled,
    maxHp: hpScaled,
    state: 'active',
    stateTimer: 0,
    cooldownTimer: kind === 'squid' ? 1.1 : boss
      ? 1.35
      : kind === 'mortar'
        ? 1.15 + rand() * 0.85
        : kind === 'bruiser'
          ? 1.3 + rand() * 0.8
          : kind === 'gunner'
            ? 0.85 + rand() * 0.6
            : kind === 'corsair'
              ? 0.95 + rand() * 0.6
              : kind === 'shaman'
                ? 1.2 + rand() * 0.7
                : kind === 'cryo'
                  ? 1.0 + rand() * 0.6
                  : kind === 'viper'
                    ? 0.85 + rand() * 0.65
                    : kind === 'rammer'
                      ? 0.9 + rand() * 0.7
                      : kind === 'drifter'
                        ? 1.1 + rand() * 0.85
                        : 0.4,
    hitFlashTimer: 0,
    hitSquish: 0,
    spawnScale: boss ? 0.55 : 0.25,
    deathTimer: 0,
    hasToken: false,
    targetX: world.player.x,
    targetY: world.player.y,
    chargeDirX: 0,
    chargeDirY: 0,
    bobPhase: rand() * Math.PI * 2,
    scoreValue: spec.score,
    jawOpen: 0,
    bossPattern: 0,
  };

  world.enemies.push(enemy);
  return enemy;
}

export function countActiveAttackTokens(enemies: Enemy[]): number {
  let count = 0;
  for (let i = 0; i < enemies.length; i++) {
    if (enemies[i].hasToken && enemies[i].state !== 'dying') count++;
  }
  return count;
}

export function applyDamageToPlayer(
  world: WorldState,
  amount: number,
  knockX: number,
  knockY: number
): boolean {
  const p = world.player;
  if (world.phase !== 'playing') return false;
  if (world.defeatDelayTimer > 0) return false;
  if (p.invulnTimer > 0 || p.dashTimer > 0 || p.shieldTimer > 0) return false;

  p.hp = Math.max(0, p.hp - Math.max(1, Math.round(amount)));
  p.invulnTimer = PLAYER_CONSTANTS.invulnAfterHit;
  p.hitFlashTimer = 0.14;
  p.squashX = 1.28;
  p.squashY = 0.74;

  const len = Math.hypot(knockX, knockY);
  if (len > 0.001) {
    p.vx += (knockX / len) * 320;
    p.vy += (knockY / len) * 320;
  }

  // Reset combo on taking a hit
  world.combo = 1;
  world.comboTimer = 0;
  world.hitstopTimer = 0.06;
  world.trauma = Math.min(1, world.trauma + 0.65);

  if (p.hp <= 0) {
    world.defeatDelayTimer = 0.55;
    if (world.score > world.bestScore) {
      world.bestScore = world.score;
      world.isNewBest = true;
    }
    if (world.wave > world.bestWave) {
      world.bestWave = world.wave;
    }
  }
  return true;
}

export function spawnPickup(
  world: WorldState,
  kind: Pickup['kind'],
  rand: () => number = Math.random,
  powerUp?: PowerUpKind
): Pickup {
  const margin = world.arena.wallThickness + 88;
  const x = margin + rand() * (world.arena.width - margin * 2);
  const y = margin + rand() * (world.arena.height - margin * 2);
  const isCrate = kind === 'crate';
  const resolvedPowerUp = isCrate
    ? powerUp ?? pickPowerUpKind(world.lastPowerUpKind, rand)
    : undefined;
  if (isCrate && resolvedPowerUp) {
    world.lastPowerUpKind = resolvedPowerUp;
  }
  const pickup: Pickup = {
    id: world.nextId++,
    kind,
    powerUp: resolvedPowerUp,
    x,
    y,
    radius: isCrate ? 20 : kind === 'repair' ? 16 : 15,
    life: isCrate ? 16 : kind === 'repair' ? 14 : 11,
    maxLife: isCrate ? 16 : kind === 'repair' ? 14 : 11,
    bobPhase: rand() * Math.PI * 2,
  };
  world.pickups.push(pickup);
  return pickup;
}

export function spawnSeaPropsForWave(
  world: WorldState,
  count: number,
  rand: () => number = Math.random
): SeaProp[] {
  const created: SeaProp[] = [];
  const kind = getSeaPropKindForWorld(world.worldId);
  const margin = world.arena.wallThickness + 92;
  const minPlayerDist = 140;
  const minPropDist = 155;
  const targetCount = Math.max(0, Math.min(5, Math.floor(count)));

  for (let i = 0; i < targetCount; i++) {
    let bestX = margin + rand() * (world.arena.width - margin * 2);
    let bestY = margin + rand() * (world.arena.height - margin * 2);
    let placed = false;

    for (let attempt = 0; attempt < 24; attempt++) {
      const cx = margin + rand() * (world.arena.width - margin * 2);
      const cy = margin + rand() * (world.arena.height - margin * 2);
      if (distanceSq(cx, cy, world.player.x, world.player.y) < minPlayerDist * minPlayerDist) {
        continue;
      }
      // Keep replenished explosives away from both ends of an active rescue.
      const mission = world.rescue;
      if (mission && (distanceSq(cx, cy, mission.dock.x, mission.dock.y) < 90 ** 2 ||
          (!mission.aboard && distanceSq(cx, cy, mission.survivor.x, mission.survivor.y) < 90 ** 2))) {
        continue;
      }
      let overlapsProp = false;
      for (const existing of world.seaProps) {
        if (distanceSq(cx, cy, existing.x, existing.y) < minPropDist * minPropDist) {
          overlapsProp = true;
          break;
        }
      }
      if (!overlapsProp) {
        bestX = cx;
        bestY = cy;
        placed = true;
        break;
      }
    }

    if (!placed && (world.rescue || world.seaProps.length >= 2)) continue;

    const prop: SeaProp = {
      id: world.nextId++,
      kind,
      x: bestX,
      y: bestY,
      radius: kind === 'keg' ? 16 : kind === 'venom_pod' ? 17 : 18,
      hp: 2,
      maxHp: 2,
      bobPhase: rand() * Math.PI * 2,
      hitFlashTimer: 0,
      fuseTimer: 0,
    };
    world.seaProps.push(prop);
    created.push(prop);
  }
  return created;
}

export function canTransition(from: WorldState['phase'], to: WorldState['phase']): boolean {
  if (from === to) return false;
  switch (from) {
    case 'title':
      return to === 'playing';
    case 'playing':
      return to === 'paused' || to === 'gameover' || to === 'title';
    case 'paused':
      return to === 'playing' || to === 'title';
    case 'gameover':
      return to === 'playing' || to === 'title';
  }
}

export function findAutoAimTarget(
  px: number,
  py: number,
  enemies: Enemy[]
): Enemy | null {
  let best: Enemy | null = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.state === 'dying') continue;
    const d2 = distanceSq(px, py, e.x, e.y);
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      best = e;
    }
  }
  return best;
}

export function angleLerp(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * clamp(t, 0, 1);
}

export function clampScreenShakeIntensity(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return clamp(value, 0, 1);
}

export function computeScreenShakeMagnitude(
  trauma: number,
  enabled: boolean,
  intensity: number
): number {
  if (!enabled || !Number.isFinite(trauma) || trauma <= 0) return 0;
  const scaled = clampScreenShakeIntensity(intensity);
  if (scaled <= 0) return 0;
  const t = clamp(trauma, 0, 1);
  return t * t * 11 * scaled;
}

