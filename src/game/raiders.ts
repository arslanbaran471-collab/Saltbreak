const atlasUrl = new URL('./enemies.webp', import.meta.url).href;
import type { Enemy, WorldId } from './types';

const sprites = typeof Image === 'undefined' ? null : new Image();
if (sprites) sprites.src = atlasUrl;
const colors = { cove: '#ffd264', swamp: '#c2ff56', arctic: '#87f8ff' };
export function drawRaider(ctx: CanvasRenderingContext2D, e: Enemy, world: WorldId, flash: boolean) {
  if (!sprites?.naturalWidth || (e.kind !== 'drifter' && e.kind !== 'gunner')) return false;
  const ranged = e.kind === 'gunner',
    aiming = e.state === 'telegraph';
  const row = { cove: 0, swamp: 2, arctic: 4 }[world] + Number(ranged);
  const frame = aiming ? 3 : Math.round(1 + Math.sin(e.bobPhase * (world === 'swamp' ? 2.5 : 1.7)));
  const radius = e.radius;
  ctx.save();
  // A squeeze before the lunge, then extend along the attack axis.
  if (aiming) ctx.scale(0.95, 1.08);
  if (e.state === 'attack' && !ranged) ctx.scale(1.12, 0.93);
  if (flash) ctx.filter = 'brightness(4) saturate(0)';
  const half = radius * 1.61;
  ctx.drawImage(sprites, frame * 128, row * 128, 128, 128, -half, -half, 2 * half, 2 * half);
  ctx.restore();
  if (aiming) {
    ctx.save();
    ctx.translate(radius * 1.48, 0);
    ctx.strokeStyle = colors[world];
    ctx.lineWidth = 2.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (ranged) ctx.arc(0, 0, 3.7, 0, Math.PI * 2);
    else {
      ctx.moveTo(-3, -5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-3, 5);
    }
    ctx.stroke();
    ctx.restore();
  }
  return true;
}
