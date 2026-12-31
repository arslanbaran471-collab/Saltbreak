import * as T from 'three';
import {
  getHullOption,
  getTrimOption,
  getPennantOption,
  getSailOption,
  type BoatCosmetics,
} from './cosmetics';

export function part(
  parent: T.Object3D,
  shape: T.BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
) {
  const mesh = new T.Mesh(
    shape,
    new T.MeshStandardMaterial({ color, flatShading: true, side: T.DoubleSide }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
export function oval(
  p: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  d: number,
) {
  const m = part(p, new T.SphereGeometry(1, 16, 12), c, x, y, z);
  m.scale.set(a, b, d);
  return m;
}
export function rod(p: T.Object3D, c: string, r: number, ...points: number[][]) {
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
  return part(p, new T.TubeGeometry(curve, points.length * 3, r, 8), c, 0, 0, 0);
}
export function light(scene: T.Scene) {
  const key = new T.DirectionalLight('#ffeed2', 2.5);
  key.position.set(-4, 7, 4);
  const rim = new T.DirectionalLight('#ffad54', 3);
  rim.position.set(2, 3, -5);
  scene.add(key, rim, new T.HemisphereLight('#fffaff', '#b2b8ea', 1.48));
}
export function sloop(c: BoatCosmetics) {
  const ship = new T.Group(),
    h = getHullOption(c.hull),
    gold = getTrimOption(c.trim).metal;
  const cloth = getSailOption(c.sail),
    wood = '#462031',
    flag = getPennantOption(c.pennant).color;
  // Stepped hull with a raised prow and aft deck.
  for (const [i, color] of [wood, h.gunwale, gold, h.gunwale, wood, gold, h.deck].entries()) {
    const levels = [0, 0.19, 0.34, 0.4, 0.69, 0.78, 0.84, 0.88];
    const y = levels[i],
      dy = levels[i + 1] - y;
    const geo = new T.CylinderGeometry(1 + y * 0.5 + dy * 0.5, 1 + y * 0.5, dy, 16);
    const pos = geo.attributes.position;
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j);
      pos.setXYZ(j, x * 1.5, pos.getY(j) + x * x * 0.16, pos.getZ(j) * 0.67);
    }
    geo.computeVertexNormals();
    part(ship, geo, color, 0, y + dy / 2, 0);
  }
  for (const i of [-1, 0, 1]) {
    const z = 0.87 - i * i * 0.125;
    oval(ship, gold, i, 0.57 + i * i * 0.08, z, 0.19, 0.19, 0.09);
    oval(ship, '#131d31', i, 0.57 + i * i * 0.08, z + 0.06, 0.135, 0.135, 0.08);
  }
  rod(ship, wood, 0.065, [-2.94, 1.72, 0], [-1.45, 1, 0]);
  for (const x of [-2.84, 1.86]) rod(ship, wood, 0.019, [x, x < 0 ? 1.66 : 1.18, 0], [0, 4.1, 0]);
  for (const [x, size] of [
    [0, 1],
    [1.28, 0.63],
  ]) {
    const top = 1 + 3.5 * size;
    rod(ship, wood, 0.069, [x, 0.85, 0], [x, top, 0]);
    rod(ship, wood, 0.06, [x - 1.45 * size, top - 0.55, 0.15], [x + 1.23 * size, top - 0.55, 0.15]);
    oval(ship, gold, x, top, 0, 0.108, 0.108, 0.108);
    for (let i = 0; i < 7; i++) {
      const panel = new T.PlaneGeometry(1, 1, 5, 10),
        a = panel.attributes.position;
      for (let j = 0; j < a.count; j++) {
        const u = (i + a.getX(j) + 0.5) / 7,
          v = 0.5 - a.getY(j);
        a.setXYZ(
          j,
          x + (u - 0.54) * (2.36 - 0.4 * v) * size - 0.42 * Math.sin(v * 3),
          top - 0.58 - 2.24 * v * size + 0.23 * v * Math.sin(u * Math.PI),
          0.2 + size * (0.59 * Math.sin(v * 3) + 0.14 * Math.sin(u * Math.PI)),
        );
      }
      panel.computeVertexNormals();
      part(ship, panel, i === 1 || i === 5 ? cloth.stripe : cloth.base, 0, 0, 0);
    }
    const pennant = new T.Shape();
    pennant.moveTo(0, 0);
    pennant.quadraticCurveTo(0.52, 0.14, 1.23, -0.07);
    pennant.lineTo(0.86, -0.19);
    pennant.lineTo(1.1, -0.36);
    pennant.lineTo(0, -0.32);
    part(ship, new T.ShapeGeometry(pennant), flag, x, top - 0.05, 0).scale.setScalar(size);
  }
  return ship;
}
export function leviathan() {
  const monster = new T.Group(),
    skin = '#af2758',
    dark = '#45183e';
  const mantle = new T.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, 1.86);
  part(monster, mantle, skin, 0, 0, 0).scale.set(1.33, 1.56, 1.26);
  const arms: T.Group[] = [];
  for (const s of [-1, 1]) {
    oval(monster, dark, s * 0.49, 0.27, 1.06, 0.48, 0.44, 0.21);
    oval(monster, '#ffc949', s * 0.49, 0.25, 1.15, 0.4, 0.36, 0.21);
    oval(monster, dark, s * 0.43, 0.25, 1.34, 0.096, 0.26, 0.06);
    oval(monster, '#fffdea', s * 0.37, 0.37, 1.4, 0.054, 0.057, 0.02);
    oval(monster, skin, s * 0.52, 0.65, 1.13, 0.62, 0.21, 0.23).rotation.z = s * 0.43;
    for (let j = 0; j < 3; j++)
      oval(monster, '#ff865f', s * (0.18 + j * 0.22), 1.27 - j * 0.08, 0.71, 0.09, 0.08, 0.1);
    for (let i = 0; i < 2; i++) {
      const arm = new T.Group();
      arms.push(arm);
      monster.add(arm);
      arm.position.set(s * 0.88, -0.6, i * 0.86);
      const path = new T.CatmullRomCurve3(
        [
          [0, 0, 0],
          [0.68, 0.32, 0],
          [1.12, 1.6, 0.18],
          [0.75, 2.18, 0.31],
          [0.47, 1.97, 0.52],
        ].map(([x, y, z]) => new T.Vector3(s * x, y, z)),
      );
      const tube = new T.TubeGeometry(path, 32, 0.36, 10),
        a = tube.attributes.position;
      for (let k = 0; k <= 32; k++) {
        const center = path.getPointAt(k / 32);
        for (let j = k * 11; j < k * 11 + 11; j++) {
          const v = new T.Vector3().fromBufferAttribute(a, j).lerp(center, k / 36);
          a.setXYZ(j, v.x, v.y, v.z);
        }
        if (k % 4 === 0 && k < 28)
          oval(
            arm,
            '#ff9b78',
            center.x,
            center.y,
            center.z + 0.33 * (1 - k / 36),
            0.105 - k * 0.002,
            0.12 - k * 0.002,
            0.056,
          );
      }
      part(arm, tube, skin, 0, 0, 0);
      if (i) arm.scale.set(0.92, 0.57, 1);
    }
  }
  return { monster, arms };
}
export function disposeModels(scene: T.Object3D) {
  scene.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.geometry.dispose();
      m.material.dispose();
    }
  });
}
