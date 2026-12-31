// Regenerate in the local Vite page with (await import('/scripts/enemyAtlas.ts')).download()
// Rows: Cove, Swamp, Arctic. Each pair has a charger then a ranged attacker.
// Columns: three swim poses and a wind-up. All face east, one unit = hit radius.
import * as T from 'three';
import { part, oval, rod, light, disposeModels } from '../src/game/models';
const ink = '#15152d',
  gold = '#ffb62e',
  white = '#fffbd6';
function model(row: number, frame: number) {
  const p = new T.Group(),
    swing = [-0.23, 0, 0.23, 0][frame],
    wind = frame === 3;
  const ball = oval.bind(null, p),
    line = rod.bind(null, p);
  const sides = [-1, 1];
  function spike(c: string, x: number, y: number, z: number, r: number, l: number, angle = 0) {
    const o = part(p, new T.ConeGeometry(r, l, 6), c, x, y, z);
    o.rotation.z = -Math.PI / 2;
    o.rotation.y = angle;
  }
  function eyes(x: number, d: number) {
    for (const s of sides) {
      ball(ink, x, 0.58, s * d, 0.29, 0.19, 0.22);
      ball(wind ? '#ff5532' : gold, x + 0.04, 0.7, s * d, 0.21, 0.13, 0.165);
      ball(ink, x + 0.12, 0.8, s * d, 0.095, 0.05, 0.09);
      ball(white, x + 0.14, 0.85, s * d + 0.04, 0.035, 0.03, 0.035);
    }
  }
  if (row < 2) {
    // Cutlass sloop and double-barrel brig.
    ball(ink, 0, 0, 0, 1.35, 0.37, 0.85);
    ball('#ae4726', 0, 0.18, 0, 1.29, 0.31, 0.79);
    ball(gold, 0, 0.33, 0, 1.17, 0.25, 0.7);
    ball('#622039', 0, 0.43, 0, 1.09, 0.24, 0.62);
    for (const s of sides) {
      if (row === 1) {
        line(ink, 0.208, [0.12, 0.55, s * 0.34], [1.36, 0.55, s * 0.34]);
        line(wind ? '#ff4729' : gold, 0.23, [1.03, 0.55, s * 0.34], [1.19, 0.55, s * 0.34]);
      } else spike(white, 1.23, 0.4, s * 0.31, 0.145, 0.78, s * 0.16);
      line('#c82837', 0.093, [-0.4, 0.66, s * 0.26], [-1.48, 0.52, s * 0.29 + swing]);
    }
    for (let i = -3; i <= 3; i++) {
      line(
        row === 0 ? (i % 2 ? '#e6283b' : white) : '#2d2349',
        0.16,
        [-0.58, 0.72, i * 0.268],
        [-0.14 + swing * 0.28, 0.88, i * 0.268],
        [0.13, 0.7, i * 0.268],
      );
    }
    if (row === 1) {
      ball(white, -0.28, 1, 0, 0.29, 0.09, 0.34);
      for (const s of sides) ball(ink, -0.22, 1.09, s * 0.135, 0.1, 0.045, 0.08);
    }
  } else if (row === 2) {
    // Reed gator, serrated jaw.
    line('#38602d', 0.28, [-0.47, 0, 0], [-1, 0.1, swing], [-1.54, 0, swing * 1.7]);
    ball('#437622', -0.16, 0.05, 0, 1, 0.45, 0.75);
    for (const s of sides) {
      for (const x of [-0.55, 0.22]) ball('#87b928', x + s * swing, 0, s * 0.71, 0.26, 0.16, 0.335);
      ball('#86b32a', 0.91, 0.22, s * (wind ? 0.4 : 0.18), 0.68, 0.26, 0.225).rotation.y =
        -s * (wind ? 0.35 : 0.1);
      for (let i = 0; i < 4; i++)
        spike(white, 0.72 + i * 0.195, 0.36, s * (wind ? 0.29 + i * 0.055 : 0.39), 0.101, 0.24, s * 1.24);
    }
    for (let i = 0; i < 4; i++) spike('#c9e73e', -0.99 + i * 0.27, 0.48, 0, 0.18, 0.4, Math.PI);
    eyes(0.34, 0.38);
  } else if (row === 3) {
    // Venom toad, inflated poison sacs.
    for (const s of sides) {
      line('#53347b', 0.235, [-1.16, 0, s * 0.45], [-0.41, 0.12, s * 1.01], [-0.22, 0.12, s * 0.57]);
      ball('#bf6aff', -0.48, 0.31, s * 0.68, 0.44, 0.34, wind ? 0.57 : 0.38);
      ball('#84cd32', 0.64 + swing, 0.1, s * 0.83, 0.35, 0.17, 0.2);
    }
    ball('#52871d', -0.09, 0.24, 0, 1.02, 0.49, 0.81);
    ball('#9cdf33', 0.48, 0.36, 0, 0.68, 0.26, 0.75);
    eyes(0.47, 0.49);
    ball(ink, 1, 0.52, 0, 0.26, 0.21, 0.36);
    ball('#caff50', 1.15, 0.63, 0, wind ? 0.36 : 0.15, 0.12, wind ? 0.36 : 0.18);
    for (const s of sides) ball('#e4ff81', -0.43, 0.73, s * 0.29, 0.14, 0.06, 0.13);
  } else if (row === 4) {
    // Ice seal with a split tail, white muzzle and swept flippers.
    ball('#244871', -0.1, 0.08, 0, 1.16, 0.61, 0.67);
    ball('#779fc9', 0.44, 0.28, 0, 0.77, 0.47, 0.7);
    for (const s of sides) {
      ball('#356596', -1.12, 0.1, s * 0.23 + swing, 0.48, 0.16, 0.208).rotation.y = -s * 0.57;
      ball('#142954', -0.25, 0.1, s * 0.77, 0.63, 0.21, 0.23).rotation.y = s * (0.85 + swing);
      ball(white, 0.99, 0.43, s * 0.21, 0.39, 0.27, 0.27);
      spike('#91fcff', 0.03, 0.6, s * 0.48, 0.18, 0.57, Math.PI + s * 0.6);
    }
    ball(ink, 1.31, 0.6, 0, 0.15, 0.12, 0.18);
    eyes(0.59, 0.42);
  } else {
    // Crystal crab with hinged launch claws.
    ball('#113560', 0, 0.1, 0, 1, 0.56, 0.92);
    part(p, new T.IcosahedronGeometry(0.82, 0), '#1ea6cb', -0.15, 0.36, 0);
    for (const s of sides) {
      for (let i = 0; i < 3; i++) {
        const x = -0.93 + i * 0.46;
        line('#4578b4', 0.12, [x, 0.12, s * 0.38], [x - 0.22, 0.18, s * 0.95], [x + swing, 0, s * 1.22]);
      }
      ball('#4697e1', 0.69, 0.3, s * 0.83, 0.5, 0.34, 0.38);
      for (const j of sides)
        spike('#bffbff', 1.15, 0.32, s * (0.83 + j * 0.17), 0.2, 0.72, j * s * (wind ? 0.21 : -0.25));
      spike('#83edff', -0.79, 0.67, s * 0.34, 0.255, 0.97, Math.PI + s * 0.3);
    }
    eyes(0.49, 0.31);
    ball(wind ? white : '#73fcff', 0.03, 1.08, 0, 0.22, 0.13, 0.19);
  }
  return p;
}
export function bake() {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  const size = 128;
  renderer.setSize(size * 4, size * 6);
  const camera = new T.OrthographicCamera(-1.84, 1.84, 1.84, -1.84, 0.1, 30);
  camera.position.set(0, 12, 2);
  camera.lookAt(0, 0, 0);
  renderer.setClearColor(0, 0);
  renderer.autoClear = false;
  renderer.clear();
  for (let row = 0; row < 6; row++)
    for (let i = 0; i < 4; i++) {
      const scene = new T.Scene();
      light(scene);
      scene.add(model(row, i));
      renderer.setViewport(i * size, (5 - row) * size, size, size);
      renderer.render(scene, camera);
      disposeModels(scene);
    }
  const canvas = document.createElement('canvas');
  canvas.width = size * 4;
  canvas.height = size * 6;
  canvas.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
  const result = canvas.toDataURL('image/webp', 0.94);
  renderer.dispose();
  return result;
}
export function download() {
  const a = document.createElement('a');
  a.href = bake();
  a.download = 'enemies.webp';
  a.click();
}
