import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from './engine';
import { createRescue, RESCUE_SECONDS, stepRescue } from './rescue';
import { createWorld, distanceSq, spawnSeaPropsForWave } from './rules';

test('SOS routes span clear water on waves 2 and 7 in every region', () => {
  for (let wave = 1; wave <= 40; wave++) {
    const w = createWorld(0, wave, wave);
    spawnSeaPropsForWave(w, 3, () => 0.1);
    const r = createRescue(w);
    if (![2, 7].includes(wave % 10)) {
      assert.equal(r, null);
      continue;
    }
    assert.ok(r);
    assert.ok(Math.abs(r.dock.x - r.survivor.x) >= 330);
    for (const target of [r.dock, r.survivor]) {
      assert.ok(target.y > 150 && target.y < w.arena.height - 150);
      for (const prop of w.seaProps) assert.ok(distanceSq(prop.x, prop.y, target.x, target.y) >= 90 ** 2);
    }
  }
});

test('a dock visit alone pays nothing, pickup and delivery pay once with capped hull', () => {
  for (const hp of [2, 5]) {
    const w = createWorld(0, 2, 2);
    const r = w.rescue = createRescue(w)!;
    w.player.hp = hp;
    Object.assign(w.player, r.dock);
    assert.equal(stepRescue(w, 0.1), undefined);
    Object.assign(w.player, r.survivor);
    assert.equal(stepRescue(w, 0.1)?.kind, 'aboard');
    assert.equal(w.score, 0);
    Object.assign(w.player, r.dock);
    assert.equal(stepRescue(w, 0.1)?.kind, 'delivered');
    assert.equal(stepRescue(w, 0.1), undefined);
    assert.equal(w.rescues, 1);
    assert.equal(w.score, hp === 5 ? 500 : 300);
    assert.equal(w.player.hp, Math.min(hp + 1, w.player.maxHp));
  }
});

test('timeout is harmless on either leg, even on the frame the target is reached', () => {
  for (const aboard of [true, false]) {
    const w = createWorld(0, 7, 7);
    const r = w.rescue = createRescue(w)!;
    r.aboard = aboard;
    Object.assign(w.player, aboard ? r.dock : r.survivor);
    assert.equal(stepRescue(w, RESCUE_SECONDS)?.kind, 'expired');
    assert.equal(w.rescue, null);
    assert.equal(w.score, 0);
    assert.equal(w.rescues, 0);
    assert.equal(w.player.hp, w.player.maxHp);
  }
});

test('SOS waits during pause and hitstop, carries across clear, and resets on restart', () => {
  const engine = new GameEngine(() => {});
  engine.startGame();
  const w = engine.world;
  const clearWave = () => {
    w.spawnQueue = [];
    w.enemies = [];
    w.waveClearDelay = 0.01;
    engine.step(0.02);
  };
  clearWave();
  assert.equal(w.wave, 2);
  const mission = w.rescue;
  assert.ok(mission);
  const time = mission.remaining;
  engine.togglePause();
  engine.step(0.03);
  engine.togglePause();
  w.hitstopTimer = 0.02;
  engine.step(0.03);
  assert.equal(mission.remaining, time);
  w.pickups = [];
  Object.assign(w.player, mission.survivor);
  engine.step(0.02);
  assert.ok(mission.aboard);
  clearWave();
  assert.equal(w.wave, 3);
  assert.equal(w.rescue, mission);
  Object.assign(w.player, mission.dock);
  engine.step(0.02);
  assert.equal(engine.getHudSnapshot().rescues, 1);
  assert.equal(engine.broadsideCharge, 45);
  engine.startGame(2);
  assert.equal(w.rescues, 0);
  assert.ok(w.rescue);
  engine.returnToTitle();
  assert.equal(w.rescue, null);
});
