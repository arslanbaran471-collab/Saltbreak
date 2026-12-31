import { useEffect, useRef } from 'react';
import * as T from 'three';
import type { BoatCosmetics } from '../game/cosmetics';
import { disposeModels, leviathan, light, oval, sloop } from '../game/models';
import { sunset } from '../game/sunset';

export default function Harbor({ cosmetics }: { cosmetics: BoatCosmetics }) {
  const sky = useRef<HTMLCanvasElement>(null),
    view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = view.current!,
      backdrop = sky.current!;
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!context) return;
    const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
    const scene = new T.Scene(),
      camera = new T.OrthographicCamera(-5, 5, 4, -4, 0.1, 60);
    camera.position.set(0, 4, 20);
    camera.lookAt(0, 0, 0);
    light(scene);
    const ship = sloop(cosmetics),
      { monster, arms } = leviathan();
    scene.add(ship, monster);
    monster.position.set(2.36, -1, -2);
    monster.rotation.y = -0.48;
    monster.scale.setScalar(1.14);
    ship.position.set(-0.95, -2.02, 1);
    ship.rotation.y = 0.46;
    for (const body of [ship, monster]) {
      const y = body === ship ? 0 : -0.45;
      oval(body, '#12738d', 0, y, 0, 2.31, 0.09, 1.34);
      for (let i = 0; i < 22; i++) {
        const a = i * 2.4;
        oval(
          body,
          i % 3 ? '#a5f6f3' : '#faffec',
          2.03 * Math.cos(a),
          y + 0.08,
          1.15 * Math.sin(a),
          0.21 + 0.23 * Math.sin(i) ** 2,
          0.045 + 0.08 * Math.cos(a * 5) ** 2,
          0.17,
        );
      }
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0,
      last = -100;
    function draw(ms: number) {
      if (!reduced.matches) frame = requestAnimationFrame(draw);
      if (ms - last < 32) return;
      last = ms;
      const t = ms * 0.001;
      ship.rotation.z = 0.072 + 0.044 * Math.sin(t * 1.55);
      ship.position.y = -2.02 + 0.095 * Math.sin(t * 1.55);
      monster.position.y = -1 + 0.12 * Math.cos(t * 1.8);
      arms.forEach(
        (arm, i) =>
          (arm.rotation.z = (i % 2 ? 0.64 : 0) * (i < 2 ? 1 : -1) + 0.13 * Math.sin(t * 1.45 + i)),
      );
      renderer.render(scene, camera);
    }
    function resize() {
      sunset(backdrop);
      const w = canvas.clientWidth,
        h = canvas.clientHeight,
        unit = Math.max(9.8 / w, 7.3 / h) / 2;
      Object.assign(camera, { left: -w * unit, right: w * unit, top: h * unit, bottom: -h * unit });
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      renderer.setSize(w, h, false);
      cancelAnimationFrame(frame);
      last = -100;
      draw(0);
    }
    resize();
    window.addEventListener('resize', resize);
    reduced.addEventListener('change', resize);
    return () => {
      window.removeEventListener('resize', resize);
      reduced.removeEventListener('change', resize);
      cancelAnimationFrame(frame);
      disposeModels(scene);
      renderer.dispose();
    };
  }, [cosmetics]);
  return (
    <>
      <canvas ref={sky} aria-hidden className="sky" />
      <canvas ref={view} aria-hidden className="models" />
    </>
  );
}
