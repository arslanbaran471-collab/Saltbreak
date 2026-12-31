import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from './engine';
import {
  buildSpawnQueue, buildWaveConfig, countActiveAttackTokens, ENEMY_SPECS,
  spawnEnemy, SQUID_FAN, SQUID_RANGE,
} from './rules';

test('reef squid replaces a raider without increasing wave size or displacing bosses', () => {
  for (let wave = 1; wave <= 60; wave++) {
    const c = buildWaveConfig(wave);
    const queue = buildSpawnQueue(c);
    const hasSquid = wave > 1 && !c.isMiniBossWave && !c.isBossWave;
    assert.equal(queue.filter(k => k === 'squid').length, hasSquid ? 1 : 0);
    if (c.isBossWave) assert.deepEqual(queue, [c.bossKind]);
    else {
      assert.equal(queue.filter(k => k === 'drifter').length, c.drifters - Number(hasSquid));
      if (c.isMiniBossWave) assert.equal(queue[0], c.miniBossKind);
    }
  }
});

test('fan holds its aim, respects freeze and attack budget, then recoils and releases token', () => {
  const engine = new GameEngine(() => {});
  engine.startGame();
  const w = engine.world;
  w.spawnTimer = 20;
  w.pickups = [];
  w.seaProps = [];
  const squid = spawnEnemy(w, 'squid');
  Object.assign(squid, { x: w.player.x - 280, y: w.player.y, cooldownTimer: 0 });
  w.waveConfig.attackTokenBudget = 0;
  engine.step(0.01);
  assert.equal(squid.state, 'active');
  w.waveConfig.attackTokenBudget = 1;
  engine.step(0.01);
  assert.equal(countActiveAttackTokens(w.enemies), 1);
  assert.equal(squid.stateTimer, ENEMY_SPECS.squid.telegraphDuration);
  const angle = squid.angle;
  w.player.y += 120;
  squid.freezeTimer = 0.08;
  engine.step(0.05);
  engine.step(0.05);
  assert.equal(squid.stateTimer, ENEMY_SPECS.squid.telegraphDuration);
  for (let i = 0; i < 20 && w.projectiles.length === 0; i++) engine.step(0.05);
  assert.equal(w.projectiles.length, 4);
  assert.equal(countActiveAttackTokens(w.enemies), 0);
  assert.ok(squid.vx < 0);
  w.projectiles.forEach((p, i) => {
    assert.ok(Math.abs(Math.atan2(p.vy, p.vx) - angle - SQUID_FAN[i]) < 1e-6);
    assert.ok(Math.abs(Math.hypot(p.vx, p.vy) * p.life + 25 - SQUID_RANGE) < 1e-6);
  });
});
