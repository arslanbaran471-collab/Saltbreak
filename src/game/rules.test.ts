import test from 'node:test';
import assert from 'node:assert/strict';
import { detectPortal, mergeSaveData, parseSaveJson } from './portal';
import {
  activatePowerUp,
  applyDamageToPlayer,
  buildSpawnQueue,
  buildWaveConfig,
  calculateScoreAward,
  canTransition,
  circlesOverlap,
  clampDt,
  clampInsideArena,
  countActiveAttackTokens,
  createEnemyProjectile,
  createWorld,
  DEFAULT_ARENA,
  ENEMY_SPECS,
  getComboArcPoint,
  getComboTier,
  getEnemyMaxHp,
  getPlayerMoveStats,
  getWorldDifficultyMult,
  getWorldForWave,
  isBossWave,
  isWorldUnlocked,
  pickPowerUpKind,
  pickSafeSpawnPosition,
  PLAYER_CONSTANTS,
  POWERUP_DURATIONS,
  spawnEnemy,
  spawnPickup,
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
    w3.drifters + w3.gunners + w3.bombers + w3.bruisers + w3.mortars + w3.rammers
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

test('multi-world progression cycles every 10 waves with boss encounters', () => {
  assert.equal(getWorldForWave(1), 'cove');
  assert.equal(getWorldForWave(10), 'cove');
  assert.equal(getWorldForWave(11), 'swamp');
  assert.equal(getWorldForWave(20), 'swamp');
  assert.equal(getWorldForWave(21), 'cove');

  assert.equal(isBossWave(1), false);
  assert.equal(isBossWave(9), false);
  assert.equal(isBossWave(10), true);
  assert.equal(isBossWave(11), false);
  assert.equal(isBossWave(20), true);

  const w10 = buildWaveConfig(10);
  assert.equal(w10.isBossWave, true);
  assert.equal(w10.bossKind, 'boss_galleon');
  assert.deepEqual(buildSpawnQueue(w10), ['boss_galleon']);

  const w20 = buildWaveConfig(20);
  assert.equal(w20.isBossWave, true);
  assert.equal(w20.worldId, 'swamp');
  assert.equal(w20.bossKind, 'boss_croc');
  assert.deepEqual(buildSpawnQueue(w20), ['boss_croc']);
});

test('spawnEnemy scales boss HP on later world cycles', () => {
  const w10World = createWorld(0, 1, 10);
  const b1 = spawnEnemy(w10World, 'boss_galleon');
  assert.equal(b1.maxHp, ENEMY_SPECS.boss_galleon.hp);

  const w20World = createWorld(0, 1, 20);
  const b2 = spawnEnemy(w20World, 'boss_croc');
  assert.ok(b2.maxHp > ENEMY_SPECS.boss_croc.hp);
});

test('isWorldUnlocked locks Bayou Swamp until Wave 10 boss is defeated (Wave 11)', () => {
  assert.equal(isWorldUnlocked('cove', 1), true);
  assert.equal(isWorldUnlocked('swamp', 1), false);
  assert.equal(isWorldUnlocked('swamp', 9), false);
  assert.equal(isWorldUnlocked('swamp', 10), false);
  assert.equal(isWorldUnlocked('swamp', 11), true);
  assert.equal(isWorldUnlocked('swamp', 22), true);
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
  assert.equal(Math.round(clampedFast.vx), 520);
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
  assert.ok(swampW11.bombers > 0);
  assert.ok(swampW11.bruisers > 0);
  assert.ok(getEnemyMaxHp('bruiser', 11) > getEnemyMaxHp('bruiser', 1));
  assert.ok(getEnemyMaxHp('drifter', 11) > getEnemyMaxHp('drifter', 1));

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
