export type WorldId = 'cove' | 'swamp';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type EnemyKind =
  | 'drifter'
  | 'gunner'
  | 'bomber'
  | 'bruiser'
  | 'mortar'
  | 'rammer'
  | 'boss_galleon'
  | 'boss_croc';

export interface Vec2 {
  x: number;
  y: number;
}

export type PowerUpKind = 'multishot' | 'shield' | 'speed';

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  aimAngle: number;
  radius: number;
  hp: number;
  maxHp: number;
  invulnTimer: number;
  hitFlashTimer: number;
  dashTimer: number;
  dashCooldown: number;
  dashBufferTimer: number;
  dashDirX: number;
  dashDirY: number;
  fireCooldown: number;
  fireRecoil: number;
  squashX: number;
  squashY: number;
  wakeDist: number;
  multiShotTimer: number;
  shieldTimer: number;
  speedTimer: number;
}

export type EnemyState = 'active' | 'telegraph' | 'attack' | 'recover' | 'dying';

export interface DashAfterimage {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  life: number;
  maxLife: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  state: EnemyState;
  stateTimer: number;
  cooldownTimer: number;
  hitFlashTimer: number;
  hitSquish: number;
  spawnScale: number;
  deathTimer: number;
  hasToken: boolean;
  targetX: number;
  targetY: number;
  chargeDirX: number;
  chargeDirY: number;
  bobPhase: number;
  scoreValue: number;
  jawOpen: number;
  bossPattern: number;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  fromPlayer: boolean;
  isSwamp?: boolean;
}

export interface HazardZone {
  id: number;
  x: number;
  y: number;
  originX: number;
  originY: number;
  radius: number;
  telegraphTimer: number;
  telegraphDuration: number;
  activeTimer: number;
  exploded: boolean;
  ownerId: number;
}

export type PickupKind = 'beacon' | 'repair' | 'crate';

export interface Pickup {
  id: number;
  kind: PickupKind;
  powerUp?: PowerUpKind;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  bobPhase: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  kind:
    | 'circle'
    | 'ring'
    | 'spark'
    | 'wake'
    | 'confetti'
    | 'star'
    | 'bubble'
    | 'droplet'
    | 'smoke'
    | 'debris'
    | 'flash';
  drag: number;
  rot: number;
  vrot: number;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
  scale: number;
  tilt: number;
}

export interface WaveConfig {
  wave: number;
  worldId: WorldId;
  isBossWave: boolean;
  drifters: number;
  gunners: number;
  bombers: number;
  bruisers: number;
  mortars: number;
  rammers: number;
  bossKind: EnemyKind | null;
  speedMult: number;
  spawnInterval: number;
  maxConcurrent: number;
  attackTokenBudget: number;
}

export interface ActivePowerUpSnapshot {
  kind: PowerUpKind;
  remaining: number;
  duration: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  worldId: WorldId;
  worldName: string;
  score: number;
  bestScore: number;
  bestWave: number;
  wave: number;
  hp: number;
  maxHp: number;
  combo: number;
  comboProgress: number; // 0..1
  comboBurstSeq: number; // increments each time combo chains up
  dashReadyRatio: number; // 0..1
  enemiesRemaining: number;
  waveBanner: string | null;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  activePowerUps: ActivePowerUpSnapshot[];
  muted: boolean;
  runTimeSec: number;
  enemiesDefeated: number;
  beaconsCollected: number;
  isNewBest: boolean;
  damageFlash: number; // 0..1
}

export interface ArenaBounds {
  width: number;
  height: number;
  wallThickness: number;
}

export interface WorldState {
  phase: GamePhase;
  worldId: WorldId;
  arena: ArenaBounds;
  player: Player;
  enemies: Enemy[];
  projectiles: Projectile[];
  hazards: HazardZone[];
  pickups: Pickup[];
  score: number;
  bestScore: number;
  bestWave: number;
  isNewBest: boolean;
  wave: number;
  waveConfig: WaveConfig;
  spawnQueue: EnemyKind[];
  spawnTimer: number;
  waveBannerTimer: number;
  waveBannerText: string | null;
  waveClearDelay: number;
  combo: number;
  comboTimer: number;
  comboBurstSeq: number;
  runTimeSec: number;
  enemiesDefeated: number;
  beaconsCollected: number;
  nextId: number;
  hitstopTimer: number;
  trauma: number;
  time: number;
  defeatDelayTimer: number;
  beaconSpawnTimer: number;
  crateSpawnTimer: number;
  lastPowerUpKind: PowerUpKind | null;
  repairSpawnedThisWave: boolean;
  bossActive: boolean;
}
