import { getTranslations, type Locale } from './i18n';
import { DOCK_RADIUS, LIFEBELT_RADIUS, RESCUE_SECONDS } from './rescue';
import type { Rescue, Vec2 } from './types';

const INK = '#122D38';
const MINT = '#79FFD0';
const AMBER = '#FFCA6B';
const TAU = Math.PI * 2;

// Draw in world space beneath enemies and shots so the route never hides danger.
export function drawRescue(ctx: CanvasRenderingContext2D, r: Rescue, player: Vec2, time: number) {
  const target = r.aboard ? r.dock : r.survivor;
  const radius = r.aboard ? DOCK_RADIUS : LIFEBELT_RADIUS;
  const color = r.aboard ? MINT : AMBER;
  ctx.save();
  if (r.aboard) {
    ctx.save();
    ctx.strokeStyle = 'rgba(188,255,230,.7)';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 14]);
    ctx.lineDashOffset = -time * 36;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.restore();
  }
  ctx.translate(target.x, target.y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = r.aboard ? 'rgba(16,185,129,.42)' : 'rgba(255,158,65,.32)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.stroke();
  const pulse = (time * 1.25) % 1;
  ctx.globalAlpha = 1 - pulse;
  ctx.beginPath();
  ctx.arc(0, 0, radius + 4 + pulse * 14, 0, TAU);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.translate(0, 2 * Math.sin(time * 4));
  if (r.aboard) {
    // Harbour pennant with a white repair cross.
    ctx.fillStyle = '#098663';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-12, 18);
    ctx.lineTo(-12, -20);
    ctx.lineTo(17, -20);
    ctx.lineTo(13, -8);
    ctx.lineTo(17, 3);
    ctx.lineTo(-12, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF9EA';
    ctx.fillRect(-7, -11, 15, 5);
    ctx.fillRect(-2, -16, 5, 15);
    ctx.fillRect(-13, 3, 2, 14);
  } else {
    // A stranded sailor waving from a striped life ring.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 9, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = '#FF743D';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = '#FFF9EA';
    ctx.lineCap = 'butt';
    ctx.setLineDash([7, 12]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7, 1);
    ctx.lineTo(13, -4);
    ctx.lineTo(14 + 4 * Math.sin(8 * time), -14);
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFC38B';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-2, -4, 9, 0, TAU);
    ctx.fillStyle = '#FFC38B';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.fillRect(-6, -5, 2, 4);
    ctx.fillRect(0, -5, 2, 4);
    ctx.fillStyle = '#FFF9EA';
    ctx.beginPath();
    ctx.roundRect(-13, -17, 22, 9, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Use CSS pixels so the countdown stays legible in landscape and follows
// the edge of a panning portrait camera when the target is out of sight.
export function drawRescueLabel(
  ctx: CanvasRenderingContext2D, r: Rescue, locale: Locale,
  view: { offsetX: number; offsetY: number; scale: number; cssWidth: number }
) {
  const target = r.aboard ? r.dock : r.survivor;
  const sx = view.offsetX + view.scale * target.x;
  const sy = view.offsetY + view.scale * target.y;
  const t = getTranslations(locale);
  const label = r.aboard ? t.rescueDock : t.rescuePickup;
  const direction = sx < 0 ? '◀ ' : sx > view.cssWidth ? '▶ ' : '';
  const text = `${direction}${label}  ${Math.ceil(r.remaining)}s`;
  const color = r.remaining <= 3 ? '#FFA694' : r.aboard ? MINT : AMBER;
  ctx.save();
  ctx.font = '800 13px "Rubik", sans-serif';
  const width = Math.ceil(ctx.measureText(text).width) + 24;
  const margin = width / 2 + 10;
  const x = Math.max(margin, Math.min(view.cssWidth - margin, sx));
  const y = sy - (r.aboard ? DOCK_RADIUS : LIFEBELT_RADIUS) * view.scale - 24;
  ctx.translate(x, y);
  ctx.fillStyle = INK;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-width / 2, -14, width, 28, 10);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFF9EA';
  ctx.fillText(text, 0, -1);
  ctx.fillStyle = color;
  ctx.fillRect(-width / 2 + 10, 9, (width - 20) * r.remaining / RESCUE_SECONDS, 2);
  ctx.restore();
}
