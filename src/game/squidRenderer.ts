import { ENEMY_SPECS, SQUID_FAN, SQUID_RANGE } from './rules';
import type { Enemy, WorldId } from './types';

const INK = '#211833';
const REEF = {
  cove: { mantle: '#DA3C64', fin: '#88244D', light: '#FF9668', spots: '#FFEA91' },
  swamp: { mantle: '#8D49C3', fin: '#4E2867', light: '#E58BFF', spots: '#C4FF77' },
  arctic: { mantle: '#247BC5', fin: '#263F86', light: '#86EDFF', spots: '#D6FFFC' },
};

export function drawSquidWarning(ctx: CanvasRenderingContext2D, e: Enemy, world: WorldId) {
  const progress = 1 - e.stateTimer / ENEMY_SPECS.squid.telegraphDuration;
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(e.angle);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const a of SQUID_FAN) {
    ctx.moveTo(29 * Math.cos(a), 29 * Math.sin(a));
    ctx.lineTo(SQUID_RANGE * Math.cos(a), SQUID_RANGE * Math.sin(a));
  }
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(154,24,65,0.26)';
  ctx.stroke();
  ctx.setLineDash(world === 'swamp' ? [2, 7] : world === 'arctic' ? [13, 5, 2, 5] : [7, 10]);
  ctx.lineDashOffset = -progress * 34;
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = progress > 0.76 ? '#FFF1D4' : REEF[world].spots;
  ctx.stroke();
  ctx.restore();
}

export function drawReefSquid(ctx: CanvasRenderingContext2D, e: Enemy, world: WorldId, flash: boolean) {
  const skin = REEF[world];
  const ready = e.state === 'telegraph';
  const phase = e.bobPhase * (ready ? 3.2 : 1.65);
  const base = flash ? '#FFFFFF' : skin.mantle;
  const light = flash ? '#FFFFFF' : skin.light;
  const glow = ready ? '#FFF4A8' : skin.spots;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    // Fins fold in during the backwards jet.
    const spread = e.state === 'recover' ? 14 : 23 + Math.sin(phase) * 2;
    ctx.fillStyle = flash ? base : skin.fin;
    ctx.beginPath();
    ctx.moveTo(-24, 2);
    ctx.quadraticCurveTo(-21, spread + 6, -3, spread);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Three independently curling arms on each side of the mantle.
    for (let i = 2; i >= 0; i--) {
      const curl = Math.sin(phase + i * 1.6 + side) * (ready ? 2 : 5);
      const tx = 29 - 4 * i + (ready ? 6 : 0);
      const ty = 4 + i * 10 + curl;
      ctx.beginPath();
      ctx.moveTo(5, 3 + i * 4);
      ctx.bezierCurveTo(17, i * 12 + curl, tx + 6, ty - 7, tx, ty);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 8 - i * 0.5;
      ctx.stroke();
      ctx.strokeStyle = i === 1 ? light : base;
      ctx.lineWidth -= 3.5;
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, ty, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Venom sacs or a crown of ice behind the mantle.
  if (world !== 'cove')
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(1, side);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = ready ? glow : light;
        ctx.beginPath();
        if (world === 'arctic') {
          ctx.moveTo(-20 + i * 6, 5 + i * 3);
          ctx.lineTo(-31 + i * 6, 10 + i * 5);
          ctx.lineTo(-10 + i * 6, 9 + i * 3);
        } else if (world === 'swamp') {
          ctx.arc(-18 + i * 7, 9 + i * 3, (ready ? 6 : 4) + 0.65 * Math.sin(phase + i), 0, 2 * Math.PI);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  const shade = ctx.createRadialGradient(-8, -7, 1, -5, -4, 24);
  shade.addColorStop(0, light);
  shade.addColorStop(0.61, base);
  shade.addColorStop(1, flash ? base : skin.fin);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.bezierCurveTo(-14, -24, 15, -23, 16, 0);
  ctx.bezierCurveTo(15, 23, -14, 24, -28, 0);
  ctx.fill();
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(1, side);
    ctx.fillStyle = glow;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(-18 + i * 6, 4 + i * 3.2, 1.2 + i * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(8, 8, 8.5, 6.6, -0.32, 0, Math.PI * 2);
    ctx.fillStyle = ready ? '#FFBE47' : '#FFFAEA';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(11, 7, ready ? 2 : 3.6, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(10, 4.7, 2, 2);
    ctx.restore();
  }
  ctx.restore();
}
