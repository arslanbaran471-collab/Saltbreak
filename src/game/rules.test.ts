import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareGrades,
  createEmptyMetaProgress,
  evaluateRunMedals,
  getRunRank,
  MEDAL_DEFS,
  mergeMetaProgress,
  parseMetaJson,
  recordTopRun,
} from './achievements';
import { clampVolume, SoundEffects } from './audio';
import {
  DEFAULT_COSMETICS,
  getCosmeticUnlockProgress,
  getNextUnlockGoal,
  HULL_OPTIONS,
  isCosmeticUnlocked,
  parseCosmeticsJson,
  sanitizeCosmetics,
} from './cosmetics';
import { detectDefaultLocale, getTranslations, parseLocale } from './i18n';
import {
  canOfferRewardedRevive,
  detectPortal,
  getAdCapabilities,
  mergeSaveData,
  MIDGAME_AD_COOLDOWN_SEC,
  parseSaveJson,
  shouldShowMidgameAd,
} from './portal';
import {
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
  activatePowerUp,
  applyDamageToPlayer,
  applyFreezeToEnemy,
  applySlowToPlayer,
  buildSpawnQueue,
  buildWaveConfig,
  calculateScoreAward,
  canTransition,
  circlesOverlap,
  clampDt,
  clampInsideArena,
  clampScreenShakeIntensity,
  computeScreenShakeMagnitude,
  countActiveAttackTokens,
  createEnemyProjectile,
  createWorld,
  DEFAULT_ARENA,
  ENEMY_SPECS,
  getBomberBlastRadius,
  getComboArcPoint,
  getComboTier,
  getEffectivePlayerMoveStats,
  getEnemyMaxHp,
  getPlayerMoveStats,
  getSeaPropKindForWorld,
  getWorldDifficultyMult,
  getWorldForWave,
  getWorldLocalWave,
  isBossWave,
  isTreasureWave,
  isWorldUnlocked,
  pickPowerUpKind,
  pickSafeSpawnPosition,
  PLAYER_CONSTANTS,
  POWERUP_DURATIONS,
  spawnEnemy,
  spawnPickup,
  spawnSeaPropsForWave,
  tickPlayerPowerUps,
} from './rules';

test('clampDt bounds frame hiccups and negative values', () => {
  assert.equal(clampDt(-1), 0);
  assert.equal(clampDt(Number.NaN), 0);
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(2.5), 0.05);
});

test('circlesOverlap accurately detects edge contact and separation', () => {
  assert.equal(circlesOverlap(0, 0, 10, 20, 0, 10), true);
  assert.equal(circlesOverlap(0, 0, 10, 21, 0, 10), false);
});

test('clampInsideArena keeps entities inside breakwater walls', () => {
  const res = clampInsideArena(-50, 350, 19, DEFAULT_ARENA);
  assert.equal(res.hitWall, true);
  assert.equal(res.x, DEFAULT_ARENA.wallThickness + 19);
  assert.equal(res.nx, 1);

  const inside = clampInsideArena(500, 350, 19, DEFAULT_ARENA);
  assert.equal(inside.hitWall, false);
});

test('wave config ramps difficulty across multiple knobs', () => {
  const w1 = buildWaveConfig(1);
  const w3 = buildWaveConfig(3);
  const w5 = buildWaveConfig(5);

  assert.ok(w1.drifters > 0);
  assert.ok(w1.gunners >= 2);
  assert.equal(w1.rammers, 0);
  assert.ok(w3.rammers > 0);
  assert.ok(w5.speedMult > w1.speedMult);
  assert.ok(w5.spawnInterval < w1.spawnInterval);
  assert.ok(w5.maxConcurrent > w1.maxConcurrent);
  assert.ok(w5.attackTokenBudget >= w1.attackTokenBudget);

  const w1Queue = buildSpawnQueue(w1);
  assert.equal(w1Queue[0], 'drifter');
  assert.equal(w1Queue[1], 'gunner');

  const queue = buildSpawnQueue(w3);
  assert.equal(
    queue.length,
    w3.drifters + w3.gunners + w3.bombers + w3.bruisers + w3.mortars + w3.rammers + w3.vipers + w3.specials
  );
  assert.equal(queue[0], 'drifter');
  assert.ok(queue.includes('gunner'));
  assert.ok(queue.includes('bomber'));
  assert.ok(queue.includes('bruiser'));
});

test('calculateScoreAward applies combo multiplier cleanly', () => {
  assert.equal(calculateScoreAward(100, 1), 100);
  assert.equal(calculateScoreAward(100, 2), 125);
  assert.equal(calculateScoreAward(100, 5), 200);
  // Clamps beyond maxCombo (8)
  assert.equal(calculateScoreAward(100, 99), calculateScoreAward(100, 8));
});

test('pickSafeSpawnPosition spawns enemies away from player', () => {
  const world = createWorld();
  const pos = pickSafeSpawnPosition(
    world.arena,
    world.player.x,
    world.player.y,
    240,
    () => 0.35
  );
  const dist = Math.hypot(pos.x - world.player.x, pos.y - world.player.y);
  assert.ok(dist >= 240);
});

test('applyDamageToPlayer respects dash invulnerability and reaches defeat cleanly', () => {
  const world = createWorld(150, 1);
  world.phase = 'playing';

  // Invulnerable while dashing
  world.player.dashTimer = 0.1;
  assert.equal(applyDamageToPlayer(world, 1, 1, 0), false);
  assert.equal(world.player.hp, 5);

  // Vulnerable otherwise and combo resets
  world.player.dashTimer = 0;
  world.combo = 4;
  world.score = 500;
  assert.equal(applyDamageToPlayer(world, 2, 1, 0), true);
  assert.equal(world.player.hp, 3);
  assert.equal(world.combo, 1);

  // Can reach 0 HP and trigger defeat delay + update best score
  world.player.invulnTimer = 0;
  assert.equal(applyDamageToPlayer(world, 3, 1, 0), true);
  assert.equal(world.player.hp, 0);
  assert.ok(world.defeatDelayTimer > 0);
  assert.equal(world.bestScore, 500);
  assert.equal(world.isNewBest, true);
});

test('attack token counter ignores dying enemies', () => {
  const world = createWorld();
  const e1 = spawnEnemy(world, 'mortar', () => 0.2);
  const e2 = spawnEnemy(world, 'rammer', () => 0.8);
  e1.hasToken = true;
  e2.hasToken = true;
  assert.equal(countActiveAttackTokens(world.enemies), 2);
  e1.state = 'dying';
  assert.equal(countActiveAttackTokens(world.enemies), 1);
});

test('state machine allows valid transitions only', () => {
  assert.equal(canTransition('title', 'playing'), true);
  assert.equal(canTransition('title', 'paused'), false);
  assert.equal(canTransition('playing', 'paused'), true);
  assert.equal(canTransition('paused', 'playing'), true);
  assert.equal(canTransition('playing', 'gameover'), true);
  assert.equal(canTransition('gameover', 'playing'), true);
});

test('multi-world progression cycles every 10 waves across Cove, Swamp, and Arctic', () => {
  assert.equal(getWorldForWave(1), 'cove');
  assert.equal(getWorldForWave(10), 'cove');
  assert.equal(getWorldForWave(11), 'swamp');
  assert.equal(getWorldForWave(20), 'swamp');
  assert.equal(getWorldForWave(21), 'arctic');
  assert.equal(getWorldForWave(30), 'arctic');
  assert.equal(getWorldForWave(31), 'cove');

  assert.equal(isBossWave(1), false);
  assert.equal(isBossWave(10), true);
  assert.equal(isBossWave(20), true);
  assert.equal(isBossWave(30), true);

  const w10 = buildWaveConfig(10);
  assert.equal(w10.isBossWave, true);
  assert.equal(w10.bossKind, 'boss_galleon');
  assert.deepEqual(buildSpawnQueue(w10), ['boss_galleon']);

  const w20 = buildWaveConfig(20);
  assert.equal(w20.isBossWave, true);
  assert.equal(w20.worldId, 'swamp');
  assert.equal(w20.bossKind, 'boss_croc');
  assert.deepEqual(buildSpawnQueue(w20), ['boss_croc']);

  const w30 = buildWaveConfig(30);
  assert.equal(w30.isBossWave, true);
  assert.equal(w30.worldId, 'arctic');
  assert.equal(w30.bossKind, 'boss_frost');
  assert.deepEqual(buildSpawnQueue(w30), ['boss_frost']);
});

test('spawnEnemy scales boss HP cleanly with tougher escalation across all 3 bosses', () => {
  assert.ok(ENEMY_SPECS.boss_croc.hp > ENEMY_SPECS.boss_galleon.hp);
  assert.ok(ENEMY_SPECS.boss_frost.hp > ENEMY_SPECS.boss_croc.hp);

  const w10World = createWorld(0, 1, 10);
  const b1 = spawnEnemy(w10World, 'boss_galleon');
  assert.equal(b1.maxHp, ENEMY_SPECS.boss_galleon.hp);

  const w20World = createWorld(0, 11, 20);
  const b2 = spawnEnemy(w20World, 'boss_croc');
  assert.ok(b2.maxHp > ENEMY_SPECS.boss_croc.hp);

  const w30World = createWorld(0, 21, 30);
  const b3 = spawnEnemy(w30World, 'boss_frost');
  assert.ok(b3.maxHp > ENEMY_SPECS.boss_frost.hp);
});

test('isWorldUnlocked locks Bayou Swamp until Wave 11 and Antarctic Drift until Wave 21', () => {
  assert.equal(isWorldUnlocked('cove', 1), true);
  assert.equal(isWorldUnlocked('swamp', 10), false);
  assert.equal(isWorldUnlocked('swamp', 11), true);
  assert.equal(isWorldUnlocked('arctic', 11), false);
  assert.equal(isWorldUnlocked('arctic', 20), false);
  assert.equal(isWorldUnlocked('arctic', 21), true);
});

test('floating power-up crates assign types without immediate repeats and update player stats', () => {
  const world = createWorld();
  world.phase = 'playing';

  const k1 = pickPowerUpKind('multishot', () => 0.1);
  assert.notEqual(k1, 'multishot');

  const c1 = spawnPickup(world, 'crate', () => 0.5);
  assert.equal(c1.kind, 'crate');
  assert.ok(c1.powerUp);
  assert.equal(c1.maxLife, 16);

  const c2 = spawnPickup(world, 'crate', () => 0.5);
  assert.notEqual(c2.powerUp, c1.powerUp);

  // Activate all three and verify durations, shield block, and speed boost stats
  activatePowerUp(world.player, 'multishot');
  activatePowerUp(world.player, 'shield');
  activatePowerUp(world.player, 'speed');

  assert.equal(world.player.multiShotTimer, POWERUP_DURATIONS.multishot);
  assert.equal(world.player.shieldTimer, POWERUP_DURATIONS.shield);
  assert.equal(world.player.speedTimer, POWERUP_DURATIONS.speed);

  // Shield prevents hull damage and preserves combo
  world.combo = 5;
  assert.equal(applyDamageToPlayer(world, 2, 1, 0), false);
  assert.equal(world.player.hp, PLAYER_CONSTANTS.maxHp);
  assert.equal(world.combo, 5);

  // Speed boost increases speed/accel and lowers dash cooldown
  const boosted = getPlayerMoveStats(world.player);
  assert.ok(boosted.maxSpeed > PLAYER_CONSTANTS.maxSpeed);
  assert.ok(boosted.accel > PLAYER_CONSTANTS.accel);
  assert.ok(boosted.dashCooldown < PLAYER_CONSTANTS.dashCooldown);

  // Timers tick down and clamp cleanly at 0
  tickPlayerPowerUps(world.player, 10);
  assert.equal(world.player.multiShotTimer, 0);
  assert.equal(world.player.shieldTimer, 0);
  assert.equal(world.player.speedTimer, 0);

  const normal = getPlayerMoveStats(world.player);
  assert.equal(normal.maxSpeed, PLAYER_CONSTANTS.maxSpeed);
});

test('gunner enemies spawn with valid specs and create aimed enemy projectiles', () => {
  const world = createWorld();
  const gunner = spawnEnemy(world, 'gunner', () => 0.4);
  assert.equal(gunner.kind, 'gunner');
  assert.equal(gunner.hp, ENEMY_SPECS.gunner.hp);
  assert.ok(gunner.cooldownTimer > 0);

  const pr = createEnemyProjectile(99, 100, 100, 0, 300, true);
  assert.equal(pr.fromPlayer, false);
  assert.equal(pr.isSwamp, true);
  assert.equal(Math.round(pr.vx), 300);
  assert.equal(Math.round(pr.vy), 0);

  const clampedFast = createEnemyProjectile(100, 0, 0, 0, 9999, false);
  assert.equal(Math.round(clampedFast.vx), 560);
});

test('combo meter tiers escalate and arc points sweep symmetrically left to right', () => {
  assert.equal(getComboTier(2).tier, 'gold');
  assert.equal(getComboTier(4).tier, 'amber');
  assert.equal(getComboTier(6).tier, 'blaze');
  assert.equal(getComboTier(8).tier, 'inferno');
  assert.ok(getComboTier(8).flareCount > getComboTier(2).flareCount);

  const left = getComboArcPoint(76, 62, 52, 0);
  const mid = getComboArcPoint(76, 62, 52, 0.5);
  const right = getComboArcPoint(76, 62, 52, 1);

  assert.ok(left.x < mid.x && mid.x < right.x);
  assert.ok(Math.abs(left.y - right.y) < 0.01);
  assert.ok(mid.y < left.y);
});

test('bombers and bruisers spawn cleanly and Bayou Swamp scales harder than Pirate Cove', () => {
  const coveW1 = buildWaveConfig(1);
  const swampW11 = buildWaveConfig(11);
  const coveDiff = getWorldDifficultyMult(1);
  const swampDiff = getWorldDifficultyMult(11);

  assert.ok(swampDiff.speedMult > coveDiff.speedMult);
  assert.ok(swampDiff.hpMult > coveDiff.hpMult);
  assert.ok(swampDiff.cooldownMult < coveDiff.cooldownMult);
  assert.ok(swampDiff.projectileSpeedMult > coveDiff.projectileSpeedMult);

  const coveTotal =
    coveW1.drifters + coveW1.gunners + coveW1.bombers + coveW1.bruisers + coveW1.mortars + coveW1.rammers;
  const swampTotal =
    swampW11.drifters + swampW11.gunners + swampW11.bombers + swampW11.bruisers + swampW11.mortars + swampW11.rammers;
  assert.ok(swampTotal > coveTotal);
  assert.equal(swampW11.bombers, 0);
  const arcticW21 = buildWaveConfig(21);
  assert.equal(arcticW21.bombers, 0);
  const coveW3 = buildWaveConfig(3);
  assert.ok(coveW3.bombers > 0);
  assert.ok(coveW3.vipers > 0); // Hammerhead Reef Sharks in Pirate Cove!
  assert.ok(swampW11.bruisers > 0);
  assert.ok(getEnemyMaxHp('bruiser', 11) > getEnemyMaxHp('bruiser', 1));
  assert.ok(getEnemyMaxHp('drifter', 11) > getEnemyMaxHp('drifter', 1));

  // Mid-world Mini-Boss waves (5, 15, 25) front-load their world's alpha creature!
  const w5 = buildWaveConfig(5);
  assert.equal(w5.isMiniBossWave, true);
  assert.equal(w5.miniBossName, 'Ironjaw Shark');
  assert.equal(buildSpawnQueue(w5)[0], 'viper');
  const w15 = buildWaveConfig(15);
  assert.equal(w15.isMiniBossWave, true);
  assert.equal(w15.miniBossName, 'Bogfang Elder');
  assert.equal(buildSpawnQueue(w15)[0], 'viper');
  const w25 = buildWaveConfig(25);
  assert.equal(w25.isMiniBossWave, true);
  assert.equal(w25.miniBossName, 'Glacier Tusk');
  assert.equal(buildSpawnQueue(w25)[0], 'rammer');

  const swampWorld = createWorld(0, 11, 11);
  const bomber = spawnEnemy(swampWorld, 'bomber', () => 0.3);
  const bruiser = spawnEnemy(swampWorld, 'bruiser', () => 0.7);
  const drifter = spawnEnemy(swampWorld, 'drifter', () => 0.5);
  assert.equal(bomber.kind, 'bomber');
  assert.equal(bruiser.kind, 'bruiser');
  assert.ok(drifter.cooldownTimer > 0); // Drifters now prepare lunge attacks!
});

test('portal adapter detects host platforms and merges cloud/local saves safely', () => {
  assert.equal(detectPortal(undefined), 'standalone');
  assert.equal(detectPortal({}), 'standalone');
  assert.equal(detectPortal({ ytgame: { game: {} } }), 'youtube');
  assert.equal(detectPortal({ CrazyGames: { SDK: {} } }), 'crazygames');
  assert.equal(detectPortal({ PokiSDK: {} }), 'poki');

  assert.deepEqual(mergeSaveData({ bestScore: 1200, bestWave: 4 }, { bestScore: 900, bestWave: 12 }), {
    bestScore: 1200,
    bestWave: 12,
  });
  assert.deepEqual(mergeSaveData({ bestScore: Number.NaN, bestWave: 0 }, null), {
    bestScore: 0,
    bestWave: 1,
  });
  assert.deepEqual(parseSaveJson('{"bestScore":4500.9,"bestWave":15}'), {
    bestScore: 4500,
    bestWave: 15,
  });
  assert.equal(parseSaveJson('not-json'), null);
});

test('portal monetization helpers detect ad SDKs and enforce fair revive/midgame gating', () => {
  const cgWin = { CrazyGames: { SDK: { ad: { requestAd: () => {} } } } };
  const pokiWin = { PokiSDK: { commercialBreak: async () => {}, rewardedBreak: async () => true } };
  const gdWin = { gdsdk: { showAd: async () => {} } };
  const gmWin = { sdk: { showBanner: () => {} } };

  assert.equal(detectPortal(gdWin), 'gamedistribution');
  assert.equal(detectPortal(gmWin), 'gamemonetize');

  assert.deepEqual(getAdCapabilities('standalone', {}), { midgame: false, rewarded: false });
  assert.deepEqual(getAdCapabilities('youtube', { ytgame: { game: {} } }), {
    midgame: false,
    rewarded: false,
  });
  assert.deepEqual(getAdCapabilities('crazygames', cgWin), { midgame: true, rewarded: true });
  assert.deepEqual(getAdCapabilities('poki', pokiWin), { midgame: true, rewarded: true });
  assert.deepEqual(getAdCapabilities('gamedistribution', gdWin), { midgame: true, rewarded: true });
  assert.deepEqual(getAdCapabilities('gamemonetize', gmWin), { midgame: true, rewarded: false });

  assert.equal(
    canOfferRewardedRevive({ hasRewardedAd: true, reviveUsedThisRun: false, phase: 'gameover' }),
    true
  );
  assert.equal(
    canOfferRewardedRevive({ hasRewardedAd: true, reviveUsedThisRun: true, phase: 'gameover' }),
    false
  );
  assert.equal(
    canOfferRewardedRevive({ hasRewardedAd: false, reviveUsedThisRun: false, phase: 'gameover' }),
    false
  );
  assert.equal(
    canOfferRewardedRevive({ hasRewardedAd: true, reviveUsedThisRun: false, phase: 'playing' }),
    false
  );

  assert.equal(
    shouldShowMidgameAd({
      hasMidgameAd: false,
      runTimeSec: 120,
      wave: 10,
      secondsSinceLastAd: 999,
    }),
    false
  );
  assert.equal(
    shouldShowMidgameAd({
      hasMidgameAd: true,
      runTimeSec: 120,
      wave: 5,
      secondsSinceLastAd: MIDGAME_AD_COOLDOWN_SEC - 1,
    }),
    false
  );
  assert.equal(
    shouldShowMidgameAd({
      hasMidgameAd: true,
      runTimeSec: 10,
      wave: 1,
      secondsSinceLastAd: MIDGAME_AD_COOLDOWN_SEC + 10,
    }),
    false
  );
  assert.equal(
    shouldShowMidgameAd({
      hasMidgameAd: true,
      runTimeSec: 40,
      wave: 1,
      secondsSinceLastAd: MIDGAME_AD_COOLDOWN_SEC + 10,
    }),
    true
  );
  assert.equal(
    shouldShowMidgameAd({
      hasMidgameAd: true,
      runTimeSec: 12,
      wave: 2,
      secondsSinceLastAd: Infinity,
    }),
    true
  );
});

test('dash is nerfed, viper slow reduces speed, and world-unique enemies spawn cleanly', () => {
  assert.ok(PLAYER_CONSTANTS.dashCooldown >= 1.8);
  assert.ok(PLAYER_CONSTANTS.dashDuration <= 0.15);

  const world = createWorld(0, 21, 21);
  const normalStats = getPlayerMoveStats(world.player);
  applySlowToPlayer(world.player);
  const slowedStats = getPlayerMoveStats(world.player);
  assert.ok(world.player.slowTimer > 0);
  assert.ok(slowedStats.maxSpeed < normalStats.maxSpeed);

  const arcticQueue = buildSpawnQueue(buildWaveConfig(21));
  assert.ok(arcticQueue.includes('viper'));
  assert.ok(arcticQueue.includes('cryo'));

  const swampQueue = buildSpawnQueue(buildWaveConfig(11));
  assert.ok(swampQueue.includes('viper'));
  assert.ok(swampQueue.includes('shaman'));

  const coveQueue = buildSpawnQueue(buildWaveConfig(4));
  assert.ok(coveQueue.includes('corsair'));

  const corsair = spawnEnemy(world, 'corsair', () => 0.4);
  const shaman = spawnEnemy(world, 'shaman', () => 0.5);
  const cryo = spawnEnemy(world, 'cryo', () => 0.6);
  assert.ok(corsair.cooldownTimer >= 0.9);
  assert.ok(shaman.cooldownTimer >= 1.1);
  assert.ok(cryo.cooldownTimer >= 0.9);
});

test('boat cosmetics respect unlocks, sanitize bad JSON, and preserve defaults', () => {
  const freshProgress = { bestScore: 0, bestWave: 1 };
  const unlockedProgress = { bestScore: 12000, bestWave: 25 };

  const gilded = HULL_OPTIONS.find((h) => h.id === 'gilded')!;
  const crimson = HULL_OPTIONS.find((h) => h.id === 'crimson')!;
  assert.equal(isCosmeticUnlocked(crimson, freshProgress), true);
  assert.equal(isCosmeticUnlocked(gilded, freshProgress), false);
  assert.equal(isCosmeticUnlocked(gilded, unlockedProgress), true);

  assert.deepEqual(
    sanitizeCosmetics({ hull: 'gilded', sail: 'aurora', pennant: 'ice', trim: 'cyan', wake: 'aurora' }, freshProgress),
    DEFAULT_COSMETICS
  );
  assert.deepEqual(
    sanitizeCosmetics({ hull: 'gilded', sail: 'aurora', pennant: 'ice', trim: 'cyan', wake: 'aurora' }, unlockedProgress),
    { hull: 'gilded', sail: 'aurora', pennant: 'ice', trim: 'cyan', wake: 'aurora' }
  );
  assert.deepEqual(parseCosmeticsJson('broken{json', freshProgress), DEFAULT_COSMETICS);
});

test('clampVolume and SoundEffects manage SFX and music volumes independently', () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(1.9), 1);
  assert.equal(clampVolume(Number.NaN), 0);
  assert.equal(clampVolume(0.42), 0.42);

  const sfx = new SoundEffects();
  sfx.setSfxVolume(0.35);
  sfx.setMusicVolume(0.8);
  assert.equal(sfx.getSfxVolume(), 0.35);
  assert.equal(sfx.getMusicVolume(), 0.8);

  sfx.setSfxVolume(0);
  assert.equal(sfx.getSfxVolume(), 0);
  assert.equal(sfx.getMusicVolume(), 0.8);

  sfx.setMusicVolume(2.5);
  assert.equal(sfx.getMusicVolume(), 1);
});

test('screen shake helpers clamp intensity and scale trauma magnitude cleanly', () => {
  assert.equal(clampScreenShakeIntensity(-0.2), 0);
  assert.equal(clampScreenShakeIntensity(1.5), 1);
  assert.equal(clampScreenShakeIntensity(Number.NaN), 0);
  assert.equal(clampScreenShakeIntensity(0.6), 0.6);

  assert.equal(computeScreenShakeMagnitude(1, false, 1), 0);
  assert.equal(computeScreenShakeMagnitude(1, true, 0), 0);
  assert.equal(computeScreenShakeMagnitude(0, true, 1), 0);
  assert.equal(computeScreenShakeMagnitude(-0.5, true, 1), 0);
  assert.equal(computeScreenShakeMagnitude(1, true, 1), 11);
  assert.equal(computeScreenShakeMagnitude(1, true, 0.5), 5.5);
  assert.ok(
    Math.abs(computeScreenShakeMagnitude(0.5, true, 0.5) - 0.25 * 11 * 0.5) < 1e-9
  );
  assert.equal(computeScreenShakeMagnitude(2, true, 2), 11);
});

test('blessings draft, volley scaling, magnet radius, crit cadence, and run grade work cleanly', () => {
  assert.equal(isDraftWave(1), false);
  assert.equal(isDraftWave(3), true);
  assert.equal(isDraftWave(6), true);
  assert.equal(isDraftWave(10), true);
  assert.equal(isDraftWave(13), true);

  const ranks = createEmptyBlessings();
  assert.equal(getTotalBlessingCount(ranks), 0);
  const picks = pickBlessingChoices(ranks, 3, () => 0.2);
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks.map((p) => p.id)).size, 3);

  ranks.twin_cannon = 2;
  ranks.powder_kegs = 3;
  ranks.salvage_magnet = 2;
  assert.equal(getTotalBlessingCount(ranks), 7);
  const remaining = pickBlessingChoices(ranks, 3, () => 0.5);
  assert.ok(remaining.every((p) => p.id !== 'twin_cannon' && p.id !== 'powder_kegs'));

  assert.equal(getVolleyOffsets(false, 0).length, 1);
  assert.equal(getVolleyOffsets(false, 1).length, 3);
  assert.equal(getVolleyOffsets(true, 1).length, 5);
  assert.equal(getPickupMagnetRadius(0), 58);
  assert.ok(getPickupMagnetRadius(2) > getPickupMagnetRadius(1));
  assert.equal(getCritInterval(0), 0);
  assert.equal(getCritInterval(3), 2);
  assert.ok(getBroadsideChargeGain(10, 2) > 10);

  assert.equal(calculateRunGrade({ wave: 1, score: 100, maxCombo: 1, perfectDodges: 0 }), 'C');
  assert.equal(calculateRunGrade({ wave: 5, score: 3500, maxCombo: 4, perfectDodges: 1 }), 'B');
  assert.equal(calculateRunGrade({ wave: 10, score: 9000, maxCombo: 6, perfectDodges: 3 }), 'A');
  assert.equal(calculateRunGrade({ wave: 21, score: 18000, maxCombo: 8, perfectDodges: 6 }), 'S');
});

test('new blessings helpers scale ram damage, ricochet bounces, mines, and fire rate', () => {
  assert.equal(getDashSmashDamage(0), 2);
  assert.equal(getDashSmashDamage(2), 6);
  assert.ok(getDashHitRadiusBonus(2) > getDashHitRadiusBonus(0));
  assert.equal(getShotBounces(0), 0);
  assert.equal(getShotBounces(3), 3);
  assert.equal(getShotBounces(9), 3);
  assert.equal(getStormMineCount(2), 2);
  assert.ok(getFireCooldownMult(2) < getFireCooldownMult(0));
  assert.ok(getBoltSpeedMult(2) > 1);

  const world = createWorld();
  const baseStats = getEffectivePlayerMoveStats(world.player, 0);
  const galeStats = getEffectivePlayerMoveStats(world.player, 2);
  assert.ok(galeStats.dashCooldown < baseStats.dashCooldown);
  assert.ok(galeStats.maxSpeed > baseStats.maxSpeed);
});

test('sea props spawn safely per world, freeze scales on bosses, and treasure waves trigger cleanly', () => {
  assert.equal(getSeaPropKindForWorld('cove'), 'keg');
  assert.equal(getSeaPropKindForWorld('swamp'), 'venom_pod');
  assert.equal(getSeaPropKindForWorld('arctic'), 'frost_crystal');
  assert.equal(getBomberBlastRadius('swamp'), 104);
  assert.equal(getBomberBlastRadius('cove'), 92);
  assert.equal(isTreasureWave(4), true);
  assert.equal(isTreasureWave(8), true);
  assert.equal(isTreasureWave(14), true);
  assert.equal(isTreasureWave(5), false);
  assert.equal(getWorldLocalWave(11), 1);
  assert.equal(getWorldLocalWave(20), 10);

  const arcticWorld = createWorld(0, 21, 21);
  const props = spawnSeaPropsForWave(arcticWorld, 3, () => 0.5);
  assert.ok(props.length >= 1);
  assert.equal(props[0].kind, 'frost_crystal');

  const regular = spawnEnemy(arcticWorld, 'drifter', () => 0.2);
  const boss = spawnEnemy(arcticWorld, 'boss_frost', () => 0.5);
  applyFreezeToEnemy(regular, 2.0);
  applyFreezeToEnemy(boss, 2.0);
  assert.equal(regular.freezeTimer, 2.0);
  assert.ok((boss.freezeTimer ?? 0) < (regular.freezeTimer ?? 0));
});

test('achievements evaluate medals, merge safely, rank top runs, and gate legendary cosmetics', () => {
  const earned = evaluateRunMedals({
    enemiesDefeated: 12,
    maxCombo: 8,
    perfectDodges: 5,
    broadsidesFired: 3,
    propsTriggered: 3,
    untouchableWaves: 1,
    pickupsCollected: 5,
    skiffsSunk: 1,
    wave: 21,
    grade: 'S',
  });
  assert.ok(earned.includes('first_blood'));
  assert.ok(earned.includes('chain_master'));
  assert.ok(earned.includes('ghost_sails'));
  assert.ok(earned.includes('broadside_cap'));
  assert.ok(earned.includes('keg_chain'));
  assert.ok(earned.includes('untouchable'));
  assert.ok(earned.includes('crate_hoarder'));
  assert.ok(earned.includes('treasure_hunter'));
  assert.ok(earned.includes('ironbeard_bane'));
  assert.ok(earned.includes('bayou_conqueror'));
  assert.ok(earned.includes('s_rank'));
  assert.equal(earned.includes('arctic_legend'), false);
  assert.equal(MEDAL_DEFS.length, 12);

  assert.equal(compareGrades('C', 'A'), 'A');
  assert.equal(compareGrades('S', 'B'), 'S');

  let top = recordTopRun([], { score: 1200, wave: 4, worldId: 'cove', grade: 'B', maxCombo: 3, timestamp: 1 });
  top = recordTopRun(top, { score: 5000, wave: 9, worldId: 'cove', grade: 'A', maxCombo: 6, timestamp: 2 });
  assert.equal(getRunRank(top, 5000), 1);
  assert.equal(getRunRank(top, 1200), 2);

  const m1 = createEmptyMetaProgress();
  m1.unlockedMedals = ['first_blood'];
  m1.lifetime.totalRuns = 2;
  const m2 = parseMetaJson('{"unlockedMedals":["s_rank","invalid"],"lifetime":{"totalRuns":5,"bestGrade":"S"}}');
  const merged = mergeMetaProgress(m1, m2);
  assert.deepEqual(merged.unlockedMedals.sort(), ['first_blood', 's_rank']);
  assert.equal(merged.lifetime.totalRuns, 5);
  assert.equal(merged.lifetime.bestGrade, 'S');
  assert.deepEqual(parseMetaJson('not-json'), createEmptyMetaProgress());

  const sovereign = HULL_OPTIONS.find((h) => h.id === 'sovereign')!;
  assert.equal(isCosmeticUnlocked(sovereign, { bestScore: 0, bestWave: 1, unlockedMedals: [] }), false);
  assert.equal(isCosmeticUnlocked(sovereign, { bestScore: 0, bestWave: 1, unlockedMedals: ['s_rank'] }), true);

  const prog = getCosmeticUnlockProgress(HULL_OPTIONS.find((h) => h.id === 'obsidian')!, { bestScore: 750, bestWave: 2 });
  assert.ok(prog && prog.ratio > 0 && prog.ratio < 1);
  const nextGoal = getNextUnlockGoal({ bestScore: 500, bestWave: 2 });
  assert.ok(nextGoal && nextGoal.label.length > 0);
});

test('i18n supports EN/TR switching and safe locale detection', () => {
  assert.equal(detectDefaultLocale('tr-TR'), 'tr');
  assert.equal(detectDefaultLocale('en-US'), 'en');
  assert.equal(detectDefaultLocale(undefined), 'en');
  assert.equal(parseLocale('tr'), 'tr');
  assert.equal(parseLocale('fr'), 'en');
  assert.equal(getTranslations('en').play, 'Play');
  assert.equal(getTranslations('tr').play, 'Oyna');
  assert.ok(getTranslations('tr').captainsLog.length > 0);
  assert.ok(getTranslations('tr').reroll.length > 0);
  assert.ok(getTranslations('en').phase2.length > 0);
});


