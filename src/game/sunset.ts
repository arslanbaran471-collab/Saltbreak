// Painted once per resize. Stable seed keeps the islands and highlights in place.
export function sunset(canvas: HTMLCanvasElement) {
  const w = (canvas.width = innerWidth),
    h = (canvas.height = innerHeight);
  const c = canvas.getContext('2d')!;
  let seed = 57;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const horizon = h * (w > h ? 0.54 : 0.47),
    x = w * (w > h ? 0.71 : 0.56),
    r = Math.min(w, h) * 0.174;
  const sky = c.createLinearGradient(0, 0, 0, horizon);
  ['#164c83', '#588fb3', '#fc9990', '#ffd17c', '#fff4bc'].forEach((v, i) => sky.addColorStop(i / 4, v));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  const sun = c.createRadialGradient(x, horizon - r, 0, x, horizon - r, r * 3);
  sun.addColorStop(0, '#fffdea');
  sun.addColorStop(0.332, '#fff7bd');
  sun.addColorStop(0.334, '#ffde8288');
  sun.addColorStop(1, '#ff992200');
  c.fillStyle = sun;
  c.fillRect(0, 0, w, horizon);
  function ellipse(x: number, y: number, a: number, b: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, a, b, 0, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 25; i++) {
    const u = rand() * w,
      v = rand() * horizon,
      s = (0.08 + rand() * 0.38) * r;
    for (let j = -3; j <= 3; j++)
      ellipse(u + j * s * 0.45, v, s * (1 + rand()), s * (4 - Math.abs(j)) * 0.15, '#ffefd02c');
    ellipse(u, v + s * 0.32, s * 3, s * 0.06, '#fff7cb70');
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side === 1 ? 0 : w, horizon);
    c.scale(side, 1);
    for (let i = 0; i < 3; i++) {
      const length = w * [0.45, 0.31, 0.17][i];
      c.fillStyle = ['#95608073', '#49476fbb', '#113857'][i];
      c.beginPath();
      c.moveTo(0, 1);
      for (let j = 0; j <= 24; j++)
        c.lineTo((j * length) / 24, (-(24 - j) * (0.35 + rand() * 0.4 + Math.sin(j * 0.6) * 0.3) * r) / 15);
      c.lineTo(length, 1);
      c.fill();
    }
    c.restore();
  }
  c.strokeStyle = '#263651';
  c.lineCap = 'round';
  for (let j = 0; j < 7; j++) {
    const u = x - r * (0.7 + rand() * 1.7),
      v = horizon * 0.2 + rand() * horizon * 0.38,
      s = r * (0.03 + rand() * 0.07);
    c.lineWidth = s * 0.24;
    c.beginPath();
    c.moveTo(u - s, v - s * 0.44);
    c.quadraticCurveTo(u - s * 0.18, v - s * 0.4, u, v);
    c.quadraticCurveTo(u + s * 0.18, v - s * 0.65, u + s, v - s * 0.8);
    c.stroke();
  }
  const sea = c.createLinearGradient(0, horizon, 0, h);
  ['#43b7bb', '#147c96', '#065473', '#072943'].forEach((v, i) => sea.addColorStop(i / 3, v));
  c.fillStyle = sea;
  c.fillRect(0, horizon, w, h - horizon);
  for (let j = 0; j < 1500; j++) {
    const t = rand() ** 2,
      u = rand() * w;
    const gold = Math.abs(u - x) < r * (1 - t * 0.6) * rand();
    ellipse(
      u,
      horizon + t * (h - horizon),
      r * (0.035 + rand() * 0.37) * (0.42 + t),
      0.4 + t * 3,
      gold ? '#ffe8a7af' : rand() > 0.5 ? '#92faff44' : '#05355a42',
    );
  }
}
