import test from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine } from './engine';
import { spawnEnemy } from './rules';
import { drawRaider } from './raiders';

for (const [wave, world, name] of [
  [1, 'cove', 'Korsan Koyu'],
  [11, 'swamp', 'Bataklık'],
  [21, 'arctic', 'Buz Denizi'],
] as const) {
  test(world + ' uses the selected route and Turkish wave banner', () => {
    const engine = new GameEngine(() => {});
    engine.setLocale('tr');
    engine.world.bestWave = wave;
    engine.startGame(wave);
    assert.equal(engine.world.worldId, world);
    assert.equal(engine.world.waveBannerText, name + ' · Dalga ' + wave);
    for (const kind of ['drifter', 'gunner'] as const) {
      const enemy = spawnEnemy(engine.world, kind);
      // Non-browser environments must fall back without touching the canvas.
      assert.equal(drawRaider({} as CanvasRenderingContext2D, enemy, world, false), false);
    }
  });
}
