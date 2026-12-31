import { LifetimeStats, MedalDef, MedalId, RunRecord } from './achievements';
import { Locale } from './i18n';
import { BlessingDef, BlessingRanks } from './upgrades';

export type WorldId = 'cove' | 'swamp' | 'arctic';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type EnemyKind =
  | 'drifter'
  | 'gunner'
  | 'bomber'
  | 'bruiser'
  | 'mortar'
  | 'rammer'
  | 'viper'
  | 'squid'
  | 'corsair'
  | 'shaman'
  | 'cryo'
  | 'loot_skiff'
  | 'boss_galleon'
  | 'boss_croc'
  | 'boss_frost';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rescue {
  survivor: Vec2;
  dock: Vec2;
  aboard: boolean;
  remaining: number;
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
  slowTimer: number;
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
  isMiniBoss?: boolean;
  freezeTimer?: number;
  enragedTriggered?: boolean;
  escapeTimer?: number;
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
  isArctic?: boolean;
  isCrit?: boolean;
  isBroadside?: boolean;
  grazed?: boolean;
  hitEnemyIds?: number[];
  bouncesLeft?: number;
}

export type SeaPropKind = 'keg' | 'venom_pod' | 'frost_crystal';

export interface SeaProp {
  id: number;
  kind: SeaPropKind;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  bobPhase: number;
  hitFlashTimer: number;
  fuseTimer: number; // >0 once damaged/triggered and sizzling before boom
}

export interface ActivePool {
  id: number;
  kind: 'venom' | 'frost';
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  tickTimer: number;
}

export interface WaterMine {
  id: number;
  x: number;
  y: number;
  radius: number;
  life: number;
  maxLife: number;
  armedTimer: number;
  bobPhase: number;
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
  isMiniBossWave?: boolean;
  miniBossKind?: EnemyKind | null;
  miniBossName?: string | null;
  drifters: number;
  gunners: number;
  bombers: number;
  bruisers: number;
  mortars: number;
  rammers: number;
  vipers: number;
  specials: number;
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
  maxCombo: number;
  comboProgress: number; // 0..1
  comboBurstSeq: number; // increments each time combo chains up
  dashReadyRatio: number; // 0..1
  broadsideCharge: number; // 0..100
  broadsideReady: boolean;
  perfectDodges: number;
  draftChoices: BlessingDef[];
  draftRerollsLeft: number;
  blessingRanks: BlessingRanks;
  totalBlessings: number;
  enemiesRemaining: number;
  waveBanner: string | null;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  activePowerUps: ActivePowerUpSnapshot[];
  slowedRatio: number; // 0..1 when bitten by viper/frost serpent
  muted: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  screenShakeEnabled: boolean;
  screenShakeIntensity: number; // 0..1
  autoFire: boolean;
  locale: Locale;
  runTimeSec: number;
  enemiesDefeated: number;
  beaconsCollected: number;
  rescues: number;
  propsTriggered: number;
  skiffsSunk: number;
  broadsidesFired: number;
  unlockedMedals: MedalId[];
  newMedalsThisRun: MedalId[];
  medalToast: MedalDef | null;
  topRuns: RunRecord[];
  lifetime: LifetimeStats;
  runRank: number | null;
  isNewBest: boolean;
  damageFlash: number; // 0..1
  canReviveWithAd: boolean;
  reviveUsedThisRun: boolean;
  adBusy: boolean;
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
  seaProps: SeaProp[];
  pools: ActivePool[];
  mines: WaterMine[];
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
  rescue: Rescue | null;
  rescues: number;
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
