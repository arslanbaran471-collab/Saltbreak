import { drawRaider } from './raiders';
import {
  BoatCosmetics,
  DEFAULT_COSMETICS,
  getHullOption,
  getPennantOption,
  getSailOption,
  getTrimOption,
  getWakeOption,
} from './cosmetics';
import { GameEngine } from './engine';
import { drawRescue, drawRescueLabel } from './rescueRenderer';
import { drawReefSquid, drawSquidWarning } from './squidRenderer';
import {
  computeScreenShakeMagnitude,
  ENEMY_SPECS,
  getBomberBlastRadius,
  getComboTier,
  getEffectivePlayerMoveStats,
  isBossKind,
  PLAYER_CONSTANTS,
} from './rules';
import { getPickupMagnetRadius, getVolleyOffsets } from './upgrades';
import { ActivePool, Enemy, HazardZone, Pickup, Player, SeaProp, WaterMine, WorldId } from './types';

/** Shared top-down boat sprite drawer used by both arena rendering and the drydock preview canvas. */
export function drawBoatHullAndRig(
  ctx: CanvasRenderingContext2D,
  cosmetics: BoatCosmetics,
  time: number,
  options?: {
    flash?: boolean;
    aimAngle?: number;
    recoil?: number;
    multiShot?: boolean;
    speedBoost?: boolean;
    drawTurret?: boolean;
  }
): void {
  const hull = getHullOption(cosmetics.hull);
  const sail = getSailOption(cosmetics.sail);
  const pennant = getPennantOption(cosmetics.pennant);
  const trim = getTrimOption(cosmetics.trim);
  const flash = Boolean(options?.flash);

  // Bowsprit spar at bow
  if (!flash) {
    ctx.strokeStyle = trim.metal;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(31, 0);
    ctx.stroke();
  }

  // Dark hull outline
  ctx.fillStyle = flash ? '#FFFFFF' : hull.outline;
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.quadraticCurveTo(7, 18, -18, 14);
  ctx.quadraticCurveTo(-25, 0, -18, -14);
  ctx.quadraticCurveTo(7, -18, 26, 0);
  ctx.closePath();
  ctx.fill();

  // Outer gunwale
  ctx.fillStyle = flash ? '#FFFFFF' : hull.gunwale;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.quadraticCurveTo(7, 14, -16, 11.5);
  ctx.quadraticCurveTo(-22, 0, -16, -11.5);
  ctx.quadraticCurveTo(7, -14, 22, 0);
  ctx.closePath();
  ctx.fill();

  // Inner teak/painted deck
  ctx.fillStyle = flash ? '#FFFFFF' : hull.deck;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.quadraticCurveTo(4, 8.8, -13, 7.6);
  ctx.lineTo(-15, -7.6);
  ctx.quadraticCurveTo(4, -8.8, 15, 0);
  ctx.closePath();
  ctx.fill();

  if (!flash) {
    // Bronze rails, corner lanterns and stays tied to the bowsprit.
    ctx.save();
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-17, side * 10.5);
      ctx.quadraticCurveTo(4, side * 13, 22, 0);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = side < 0 ? trim.highlight : trim.metal;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-17, side * 9);
      ctx.lineTo(-12, side * 19);
      ctx.lineTo(26, 0);
      ctx.strokeStyle = hull.outline;
      ctx.lineWidth = 1.15;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-16, side * 9, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = trim.highlight;
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Subtle deck plank center seam
    ctx.strokeStyle = hull.outline;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(13, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Billowed mainsail with chosen emblem
    ctx.save();
    ctx.translate(-16, 0);
    const billow = 9 + Math.sin(time * 5.2) * 1.6;
    const canvasShade = ctx.createLinearGradient(0, -18, 0, 18);
    canvasShade.addColorStop(0, sail.stripe);
    canvasShade.addColorStop(0.15, sail.base);
    canvasShade.addColorStop(0.8, sail.base);
    canvasShade.addColorStop(1, sail.stripe);
    ctx.fillStyle = canvasShade;
    ctx.beginPath();
    ctx.moveTo(3, -19);
    ctx.quadraticCurveTo(13 + billow, 0, 3, 19);
    ctx.quadraticCurveTo(-3, 0, 3, -19);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = sail.id === 'skull' || sail.id === 'bayou' || sail.id === 'aurora' ? sail.stripe : '#1A120B';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.62)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4, -14);
    ctx.quadraticCurveTo(9 + billow * 0.65, 0, 4, 14);
    ctx.stroke();

    if (sail.emblem === 'stripe') {
      ctx.fillStyle = sail.stripe;
      ctx.fillRect(5, -4.5, 6.5, 9);
    } else if (sail.emblem === 'cross') {
      ctx.fillStyle = sail.stripe;
      ctx.fillRect(6.5, -9, 3.2, 18);
      ctx.fillRect(3.2, -1.8, 9.5, 3.6);
    } else if (sail.emblem === 'skull') {
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(8.2, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#18181B';
      ctx.beginPath();
      ctx.arc(9.2, -1.3, 0.9, 0, Math.PI * 2);
      ctx.arc(9.2, 1.3, 0.9, 0, Math.PI * 2);
      ctx.fill();
    } else if (sail.emblem === 'scale') {
      ctx.fillStyle = sail.stripe;
      ctx.beginPath();
      ctx.moveTo(4.2, -6);
      ctx.lineTo(11.6, 0);
      ctx.lineTo(4.2, 6);
      ctx.closePath();
      ctx.fill();
    } else if (sail.emblem === 'star') {
      ctx.fillStyle = sail.stripe;
      ctx.beginPath();
      for (let s = 0; s < 8; s++) {
        const rr = s % 2 === 0 ? 5.2 : 2.1;
        const aa = (s * Math.PI) / 4;
        const sx = 8.4 + Math.cos(aa) * rr;
        const sy = Math.sin(aa) * rr;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();

    // Animated forked stern pennant
    const wave = Math.sin(time * 13) * 2.5;
    ctx.fillStyle = pennant.color;
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.quadraticCurveTo(-26, -6 + wave, -35, -4 - wave);
    ctx.lineTo(-30, -wave);
    ctx.lineTo(-35, 4 - wave);
    ctx.quadraticCurveTo(-26, 3 + wave, -18, 4);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = hull.outline;
    ctx.stroke();
  }

  // Mint tailwind speed ribbons when Speed Boost is active
  if (options?.speedBoost && !flash) {
    const flicker = 0.55 + Math.sin(time * 18) * 0.2;
    ctx.strokeStyle = `rgba(94, 234, 212, ${flicker})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const shift = (time * 80) % 14;
      ctx.beginPath();
      ctx.moveTo(6 - shift * 0.4, side * 18);
      ctx.lineTo(-18 - shift * 0.8, side * 21);
      ctx.stroke();
    }
  }

  // Optional inline turret (used by drydock preview)
  if (options?.drawTurret) {
    ctx.save();
    ctx.rotate(options.aimAngle ?? 0);
    const recoilOffset = -(options.recoil ?? 0) * 4.5;
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(4 + recoilOffset, -4, 17, 8);
    ctx.fillStyle = trim.metal;
    ctx.fillRect(6 + recoilOffset, -2.3, 13, 4.6);

    ctx.fillStyle = '#24353D';
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim.metal;
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim.highlight;
    ctx.beginPath();
    ctx.arc(-1.2, -1.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
  cssWidth: number;
  cssHeight: number;
}

export class HarborRenderer {
  private transform: ViewportTransform = {
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    cssWidth: 1120,
    cssHeight: 700,
  };
  private backdropCanvas: HTMLCanvasElement | null = null;
  private backdropKey = '';
  private camX = 560;
  private camScale = 1;
  private camInitialized = false;

  screenToWorld(
    clientX: number,
    clientY: number,
    rect: DOMRect
  ): { x: number; y: number } {
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.transform.offsetX) / this.transform.scale,
      y: (sy - this.transform.offsetY) / this.transform.scale,
    };
  }

  private ensureBackdrop(
    worldId: WorldId,
    width: number,
    height: number,
    wall: number
  ): HTMLCanvasElement {
    const key = `${worldId}x${width}x${height}x${wall}`;
    if (this.backdropCanvas && this.backdropKey === key) {
      return this.backdropCanvas;
    }
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const bctx = c.getContext('2d');
    if (bctx) {
      if (worldId === 'arctic') {
        this.paintArcticBackdrop(bctx, width, height, wall);
      } else if (worldId === 'swamp') {
        this.paintSwampBackdrop(bctx, width, height, wall);
      } else {
        this.paintCoveBackdrop(bctx, width, height, wall);
      }
    }
    this.backdropCanvas = c;
    this.backdropKey = key;
    return c;
  }

  private paintArcticBackdrop(
    bctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    wall: number
  ): void {
    // Crisp sunlit Antarctic cobalt-cerulean water
    const waterGrad = bctx.createRadialGradient(
      width * 0.4,
      height * 0.34,
      40,
      width * 0.5,
      height * 0.5,
      width * 0.68
    );
    waterGrad.addColorStop(0, '#1D74A8');
    waterGrad.addColorStop(0.55, '#12527E');
    waterGrad.addColorStop(1, '#0B3558');
    bctx.fillStyle = waterGrad;
    bctx.fillRect(wall - 2, wall - 2, width - wall * 2 + 4, height - wall * 2 + 4);

    // Subtle polar compass rose / latitude rings
    const cx = width / 2;
    const cy = height / 2;
    bctx.strokeStyle = 'rgba(224, 242, 254, 0.1)';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.arc(cx, cy, 92, 0, Math.PI * 2);
    bctx.stroke();
    bctx.beginPath();
    bctx.arc(cx, cy, 152, 0, Math.PI * 2);
    bctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      bctx.beginPath();
      bctx.moveTo(cx + Math.cos(a) * 68, cy + Math.sin(a) * 68);
      bctx.lineTo(cx + Math.cos(a) * 168, cy + Math.sin(a) * 168);
      bctx.stroke();
    }

    // Submerged glowing turquoise glacier shelves in corners
    bctx.fillStyle = 'rgba(103, 232, 249, 0.14)';
    const shelves: Array<[number, number, number]> = [
      [wall + 30, wall + 28, 128],
      [width - wall - 30, wall + 28, 118],
      [wall + 30, height - wall - 28, 124],
      [width - wall - 30, height - wall - 28, 120],
    ];
    for (const [sx, sy, sr] of shelves) {
      bctx.beginPath();
      bctx.arc(sx, sy, sr, 0, Math.PI * 2);
      bctx.fill();
    }

    // Crisp faceted floating ice floes near perimeter (purely visual backdrop)
    const floes: Array<[number, number, number, number]> = [
      [wall + 104, wall + 74, 24, 0.3],
      [width - wall - 114, wall + 86, 26, -0.4],
      [wall + 116, height - wall - 78, 25, 0.6],
      [width - wall - 108, height - wall - 86, 22, -0.25],
      [width * 0.24, height * 0.48, 18, 0.9],
      [width * 0.78, height * 0.52, 19, -0.6],
    ];
    for (const [fx, fy, fr, rot] of floes) {
      bctx.save();
      bctx.translate(fx, fy);
      bctx.rotate(rot);
      bctx.fillStyle = 'rgba(7, 30, 52, 0.28)';
      bctx.beginPath();
      for (let p = 0; p < 6; p++) {
        const a = (p * Math.PI) / 3;
        const rad = fr * (p % 2 === 0 ? 1.0 : 0.78);
        if (p === 0) bctx.moveTo(Math.cos(a) * rad + 3, Math.sin(a) * rad + 4);
        else bctx.lineTo(Math.cos(a) * rad + 3, Math.sin(a) * rad + 4);
      }
      bctx.closePath();
      bctx.fill();
      bctx.fillStyle = '#E0F2FE';
      bctx.beginPath();
      for (let p = 0; p < 6; p++) {
        const a = (p * Math.PI) / 3;
        const rad = fr * (p % 2 === 0 ? 1.0 : 0.78);
        if (p === 0) bctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else bctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      bctx.closePath();
      bctx.fill();
      bctx.strokeStyle = '#7DD3FC';
      bctx.lineWidth = 2;
      bctx.stroke();
      bctx.restore();
    }

    // Cast shadow from ice walls
    bctx.fillStyle = 'rgba(6, 26, 48, 0.36)';
    bctx.fillRect(wall, wall, width - wall * 2, 16);
    bctx.fillRect(wall, wall, 16, height - wall * 2);

    // Deep glacial cliff wall base
    bctx.fillStyle = '#3B6F91';
    bctx.beginPath();
    bctx.roundRect(0, 0, width, height, 18);
    bctx.rect(wall, wall, width - wall * 2, height - wall * 2);
    bctx.fill('evenodd');

    // Crisp sunlit snow-packed top shelf
    bctx.fillStyle = '#E6F4FA';
    bctx.beginPath();
    bctx.roundRect(4, 4, width - 8, height - 8, 14);
    bctx.rect(wall - 3, wall - 3, width - (wall - 3) * 2, height - (wall - 3) * 2);
    bctx.fill('evenodd');

    // Subtle glacier crack seams
    bctx.strokeStyle = 'rgba(56, 130, 175, 0.3)';
    bctx.lineWidth = 1.6;
    for (let x = 76; x < width - 52; x += 84) {
      bctx.beginPath();
      bctx.moveTo(x, 4);
      bctx.lineTo(x + 10, wall - 3);
      bctx.moveTo(x, height - wall + 3);
      bctx.lineTo(x - 10, height - 4);
      bctx.stroke();
    }
    for (let y = 76; y < height - 52; y += 84) {
      bctx.beginPath();
      bctx.moveTo(4, y);
      bctx.lineTo(wall - 3, y + 8);
      bctx.moveTo(width - wall + 3, y);
      bctx.lineTo(width - 4, y - 8);
      bctx.stroke();
    }

    // Crisp frosted cyan inner lip
    bctx.strokeStyle = '#BAE6FD';
    bctx.lineWidth = 3.5;
    bctx.strokeRect(
      wall - 1.5,
      wall - 1.5,
      width - (wall - 1.5) * 2,
      height - (wall - 1.5) * 2
    );

    // Steel polar research bollards with warm amber tops
    const posts: Array<[number, number]> = [
      [width * 0.28, wall * 0.48],
      [width * 0.5, wall * 0.48],
      [width * 0.72, wall * 0.48],
      [width * 0.28, height - wall * 0.48],
      [width * 0.5, height - wall * 0.48],
      [width * 0.72, height - wall * 0.48],
      [wall * 0.48, height * 0.5],
      [width - wall * 0.48, height * 0.5],
    ];
    for (const [bx, by] of posts) {
      bctx.fillStyle = 'rgba(7,30,52,0.32)';
      bctx.beginPath();
      bctx.arc(bx + 2.5, by + 3, 7.5, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#334155';
      bctx.beginPath();
      bctx.arc(bx, by, 7.5, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#38BDF8';
      bctx.beginPath();
      bctx.arc(bx - 1, by - 1, 3.6, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  private paintCoveBackdrop(
    bctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    wall: number
  ): void {
    // Sunlit shallow harbor water inside breakwater
    const waterGrad = bctx.createRadialGradient(
      width * 0.38,
      height * 0.32,
      40,
      width * 0.5,
      height * 0.5,
      width * 0.65
    );
    waterGrad.addColorStop(0, '#1D7C93');
    waterGrad.addColorStop(0.55, '#146278');
    waterGrad.addColorStop(1, '#0F4B5E');
    bctx.fillStyle = waterGrad;
    bctx.fillRect(wall - 2, wall - 2, width - wall * 2 + 4, height - wall * 2 + 4);

    // Subtle center compass rose with cardinal ticks
    const cx = width / 2;
    const cy = height / 2;
    bctx.strokeStyle = 'rgba(232, 248, 245, 0.09)';
    bctx.lineWidth = 2;
    bctx.beginPath();
    bctx.arc(cx, cy, 88, 0, Math.PI * 2);
    bctx.stroke();
    bctx.beginPath();
    bctx.arc(cx, cy, 138, 0, Math.PI * 2);
    bctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const inner = i % 2 === 0 ? 78 : 126;
      const outer = i % 2 === 0 ? 154 : 146;
      bctx.beginPath();
      bctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      bctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      bctx.stroke();
    }

    // Soft submerged shallow reef arcs near corners
    bctx.fillStyle = 'rgba(42, 148, 162, 0.14)';
    const cornerCenters: Array<[number, number]> = [
      [wall + 24, wall + 24],
      [width - wall - 24, wall + 24],
      [wall + 24, height - wall - 24],
      [width - wall - 24, height - wall - 24],
    ];
    for (const [rx, ry] of cornerCenters) {
      bctx.beginPath();
      bctx.arc(rx, ry, 108, 0, Math.PI * 2);
      bctx.fill();
    }

    // Cast shadow from top & left breakwater walls
    bctx.fillStyle = 'rgba(7, 36, 48, 0.34)';
    bctx.fillRect(wall, wall, width - wall * 2, 16);
    bctx.fillRect(wall, wall, 16, height - wall * 2);

    // Outer limestone ledge base
    bctx.fillStyle = '#53626A';
    bctx.beginPath();
    bctx.roundRect(0, 0, width, height, 18);
    bctx.rect(wall, wall, width - wall * 2, height - wall * 2);
    bctx.fill('evenodd');

    // Sunlit top stone walkway bevel
    bctx.fillStyle = '#CFCBC0';
    bctx.beginPath();
    bctx.roundRect(4, 4, width - 8, height - 8, 14);
    bctx.rect(wall - 3, wall - 3, width - (wall - 3) * 2, height - (wall - 3) * 2);
    bctx.fill('evenodd');

    // Stone slab joints
    bctx.strokeStyle = 'rgba(67, 81, 88, 0.28)';
    bctx.lineWidth = 1.5;
    for (let x = 64; x < width - 48; x += 64) {
      bctx.beginPath();
      bctx.moveTo(x, 4);
      bctx.lineTo(x, wall - 3);
      bctx.moveTo(x, height - wall + 3);
      bctx.lineTo(x, height - 4);
      bctx.stroke();
    }
    for (let y = 64; y < height - 48; y += 64) {
      bctx.beginPath();
      bctx.moveTo(4, y);
      bctx.lineTo(wall - 3, y);
      bctx.moveTo(width - wall + 3, y);
      bctx.lineTo(width - 4, y);
      bctx.stroke();
    }

    // Crisp inner coping rim
    bctx.strokeStyle = '#E8E5DC';
    bctx.lineWidth = 3;
    bctx.strokeRect(
      wall - 1.5,
      wall - 1.5,
      width - (wall - 1.5) * 2,
      height - (wall - 1.5) * 2
    );

    // Timber mooring bollards
    const bollards: Array<[number, number]> = [
      [width * 0.28, wall * 0.48],
      [width * 0.5, wall * 0.48],
      [width * 0.72, wall * 0.48],
      [width * 0.28, height - wall * 0.48],
      [width * 0.5, height - wall * 0.48],
      [width * 0.72, height - wall * 0.48],
      [wall * 0.48, height * 0.5],
      [width - wall * 0.48, height * 0.5],
    ];
    for (const [bx, by] of bollards) {
      bctx.fillStyle = 'rgba(7,36,48,0.28)';
      bctx.beginPath();
      bctx.arc(bx + 2.5, by + 3, 7, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#6B4C35';
      bctx.beginPath();
      bctx.arc(bx, by, 7, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#9C7556';
      bctx.beginPath();
      bctx.arc(bx - 1.5, by - 1.5, 3.2, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  private paintSwampBackdrop(
    bctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    wall: number
  ): void {
    // Murky sunlit emerald bayou water
    const waterGrad = bctx.createRadialGradient(
      width * 0.42,
      height * 0.36,
      40,
      width * 0.5,
      height * 0.5,
      width * 0.68
    );
    waterGrad.addColorStop(0, '#2A634E');
    waterGrad.addColorStop(0.58, '#1E4C3D');
    waterGrad.addColorStop(1, '#14372C');
    bctx.fillStyle = waterGrad;
    bctx.fillRect(wall - 2, wall - 2, width - wall * 2 + 4, height - wall * 2 + 4);

    // Subtle mossy shallows around edges
    bctx.fillStyle = 'rgba(77, 124, 52, 0.22)';
    const banks: Array<[number, number, number]> = [
      [wall + 30, wall + 30, 120],
      [width - wall - 30, wall + 30, 110],
      [wall + 30, height - wall - 30, 130],
      [width - wall - 30, height - wall - 30, 115],
      [width * 0.26, height * 0.52, 68],
      [width * 0.74, height * 0.44, 72],
    ];
    for (const [rx, ry, rr] of banks) {
      bctx.beginPath();
      bctx.arc(rx, ry, rr, 0, Math.PI * 2);
      bctx.fill();
    }

    // Scattered lily pads with notch & occasional pink lotus blossom
    const pads: Array<[number, number, number, number, boolean]> = [
      [wall + 102, wall + 86, 20, 0.4, true],
      [wall + 144, wall + 114, 15, 2.2, false],
      [width - wall - 110, wall + 92, 22, 1.3, false],
      [width - wall - 76, wall + 136, 14, 3.8, true],
      [wall + 112, height - wall - 96, 21, -0.7, false],
      [wall + 158, height - wall - 78, 13, 1.9, false],
      [width - wall - 122, height - wall - 88, 22, 0.9, true],
      [width - wall - 80, height - wall - 134, 15, 4.1, false],
      [width * 0.36, wall + 74, 16, 2.7, false],
      [width * 0.64, height - wall - 70, 17, 5.2, true],
      [width * 0.22, height * 0.44, 14, 0.2, false],
      [width * 0.80, height * 0.56, 16, 3.1, false],
    ];
    for (const [px, py, pr, rot, hasLotus] of pads) {
      bctx.save();
      bctx.translate(px, py);
      bctx.rotate(rot);
      // Soft shadow under pad
      bctx.fillStyle = 'rgba(10, 28, 22, 0.35)';
      bctx.beginPath();
      bctx.arc(2.5, 3, pr, 0.25, Math.PI * 2 - 0.25);
      bctx.lineTo(2.5, 3);
      bctx.closePath();
      bctx.fill();
      // Leaf pad
      bctx.fillStyle = '#3F7D44';
      bctx.beginPath();
      bctx.arc(0, 0, pr, 0.25, Math.PI * 2 - 0.25);
      bctx.lineTo(0, 0);
      bctx.closePath();
      bctx.fill();
      bctx.strokeStyle = '#65A35A';
      bctx.lineWidth = 1.6;
      bctx.stroke();
      // Leaf veins
      bctx.strokeStyle = 'rgba(163, 230, 120, 0.35)';
      bctx.lineWidth = 1;
      for (let v = 0; v < 4; v++) {
        const va = 0.8 + v * 1.25;
        bctx.beginPath();
        bctx.moveTo(0, 0);
        bctx.lineTo(Math.cos(va) * pr * 0.72, Math.sin(va) * pr * 0.72);
        bctx.stroke();
      }
      if (hasLotus) {
        bctx.fillStyle = '#F9A8D4';
        for (let p = 0; p < 6; p++) {
          const pa = (p * Math.PI) / 3;
          bctx.beginPath();
          bctx.ellipse(Math.cos(pa) * 4.5, Math.sin(pa) * 4.5, 4.2, 2.2, pa, 0, Math.PI * 2);
          bctx.fill();
        }
        bctx.fillStyle = '#FDE047';
        bctx.beginPath();
        bctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        bctx.fill();
      }
      bctx.restore();
    }

    // Cast shadow from boardwalk walls
    bctx.fillStyle = 'rgba(8, 26, 20, 0.42)';
    bctx.fillRect(wall, wall, width - wall * 2, 16);
    bctx.fillRect(wall, wall, 16, height - wall * 2);

    // Outer dark cypress timber base
    bctx.fillStyle = '#3B3429';
    bctx.beginPath();
    bctx.roundRect(0, 0, width, height, 18);
    bctx.rect(wall, wall, width - wall * 2, height - wall * 2);
    bctx.fill('evenodd');

    // Weathered mossy wooden boardwalk top
    bctx.fillStyle = '#655A48';
    bctx.beginPath();
    bctx.roundRect(4, 4, width - 8, height - 8, 14);
    bctx.rect(wall - 3, wall - 3, width - (wall - 3) * 2, height - (wall - 3) * 2);
    bctx.fill('evenodd');

    // Plank seams
    bctx.strokeStyle = 'rgba(38, 32, 24, 0.48)';
    bctx.lineWidth = 2;
    for (let x = 28; x < width - 20; x += 28) {
      bctx.beginPath();
      bctx.moveTo(x, 4);
      bctx.lineTo(x, wall - 3);
      bctx.moveTo(x, height - wall + 3);
      bctx.lineTo(x, height - 4);
      bctx.stroke();
    }
    for (let y = 28; y < height - 20; y += 28) {
      bctx.beginPath();
      bctx.moveTo(4, y);
      bctx.lineTo(wall - 3, y);
      bctx.moveTo(width - wall + 3, y);
      bctx.lineTo(width - 4, y);
      bctx.stroke();
    }

    // Moss tufts creeping onto the boardwalk edge
    bctx.fillStyle = '#4D7C3C';
    const tufts: Array<[number, number, number]> = [
      [180, wall - 5, 16],
      [420, wall - 6, 19],
      [780, wall - 5, 15],
      [280, height - wall + 5, 18],
      [620, height - wall + 6, 20],
      [900, height - wall + 5, 14],
      [wall - 5, 220, 15],
      [wall - 6, 480, 18],
      [width - wall + 5, 300, 16],
      [width - wall + 6, 520, 15],
    ];
    for (const [tx, ty, tr] of tufts) {
      bctx.beginPath();
      bctx.ellipse(tx, ty, tr, tr * 0.45, 0, 0, Math.PI * 2);
      bctx.fill();
    }

    // Inner timber coping rail
    bctx.strokeStyle = '#8C7E66';
    bctx.lineWidth = 3;
    bctx.strokeRect(
      wall - 1.5,
      wall - 1.5,
      width - (wall - 1.5) * 2,
      height - (wall - 1.5) * 2
    );

    // Gnarled cypress stumps / pilings along dock
    const stumps: Array<[number, number]> = [
      [width * 0.25, wall * 0.48],
      [width * 0.5, wall * 0.48],
      [width * 0.75, wall * 0.48],
      [width * 0.25, height - wall * 0.48],
      [width * 0.5, height - wall * 0.48],
      [width * 0.75, height - wall * 0.48],
      [wall * 0.48, height * 0.5],
      [width - wall * 0.48, height * 0.5],
    ];
    for (const [bx, by] of stumps) {
      bctx.fillStyle = 'rgba(10, 22, 16, 0.38)';
      bctx.beginPath();
      bctx.arc(bx + 2.5, by + 3, 8.5, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#4A3927';
      bctx.beginPath();
      bctx.arc(bx, by, 8.5, 0, Math.PI * 2);
      bctx.fill();
      bctx.fillStyle = '#7C6245';
      bctx.beginPath();
      bctx.arc(bx - 1, by - 1, 4.5, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    cssWidth: number,
    cssHeight: number
  ): void {
    const w = engine.world;
    const arena = w.arena;
    const isSwamp = w.worldId === 'swamp';
    const isArctic = w.worldId === 'arctic';

    // Responsive framing:
    // - Landscape phones/tablets/desktop keep the entire basin nestled clear between
    //   the slim top HUD ribbon and bottom status rim so enemies are never obscured.
    // - Portrait phones/tablets zoom closer so ships, splashes, and hazards read big and crisp,
    //   smoothly panning horizontally to follow the player's boat.
    const isPortrait = cssHeight > cssWidth * 1.02;
    const hudTopPad = w.phase === 'playing' && !isPortrait ? 56 : 0;
    const hudBottomPad = w.phase === 'playing' && !isPortrait ? 44 : 0;
    const availHeight = Math.max(200, cssHeight - hudTopPad - hudBottomPad);

    const scaleX = cssWidth / arena.width;
    const scaleY = availHeight / arena.height;
    const fitScale = Math.min(scaleX, scaleY) * 0.98;

    let targetScale = fitScale;
    if (isPortrait) {
      const pScaleY = cssHeight / arena.height;
      if (w.phase === 'title') {
        targetScale = Math.min(0.86, pScaleY * 0.49, Math.max(fitScale, cssWidth / 620));
      } else {
        const cap = cssWidth >= 600 ? 0.98 : 1.02;
        targetScale = Math.min(cap, pScaleY * 0.72, Math.max(fitScale, cssWidth / 430));
      }
    }

    const scaleLerp = this.camInitialized ? 0.14 : 1;
    this.camScale += (targetScale - this.camScale) * scaleLerp;
    const scale = this.camScale;

    const scaledW = arena.width * scale;
    const scaledH = arena.height * scale;

    let offsetX = 0;
    if (scaledW > cssWidth) {
      const targetCamX = w.phase === 'title' ? arena.width * 0.71 : w.player.x;
      const panLerp = this.camInitialized ? 0.14 : 1;
      this.camX += (targetCamX - this.camX) * panLerp;
      const rawOffsetX = cssWidth / 2 - this.camX * scale;
      const minOffsetX = cssWidth - scaledW - 6;
      const maxOffsetX = 6;
      offsetX = Math.max(minOffsetX, Math.min(maxOffsetX, rawOffsetX));
    } else {
      offsetX = (cssWidth - scaledW) / 2;
      this.camX = arena.width / 2;
    }

    const offsetY = hudTopPad + (availHeight - scaledH) / 2;
    this.camInitialized = true;

    this.transform = { scale, offsetX, offsetY, cssWidth, cssHeight };

    // Fast flat outer fill (matches active world)
    ctx.fillStyle = isArctic ? '#0A2E4D' : isSwamp ? '#113026' : '#0C4658';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    // Subtle outer swell lines
    ctx.save();
    ctx.strokeStyle = isArctic
      ? 'rgba(186, 230, 253, 0.08)'
      : isSwamp
        ? 'rgba(163, 230, 120, 0.05)'
        : 'rgba(210, 244, 244, 0.06)';
    ctx.lineWidth = 2;
    const waveDrift = (w.time * 16) % 96;
    for (let y = -96; y < cssHeight + 96; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y + waveDrift);
      for (let x = 0; x <= cssWidth; x += 120) {
        ctx.lineTo(x, y + waveDrift + Math.sin(x * 0.012 + w.time * 0.8 + y * 0.02) * 6);
      }
      ctx.stroke();
    }

    // World-specific atmospheric ocean signature behind the arena
    if (isArctic) {
      // Lightweight filled Aurora Borealis ribbon polygons (silky fast on CPU/mobile)
      const auroraColors = [
        'rgba(56, 189, 248, 0.10)',
        'rgba(52, 211, 153, 0.085)',
        'rgba(167, 139, 250, 0.07)',
      ];
      const segs = 6;
      for (let b = 0; b < 3; b++) {
        ctx.fillStyle = auroraColors[b];
        const baseY = cssHeight * (0.14 + b * 0.34);
        const halfH = 18 + b * 5;
        ctx.beginPath();
        for (let i = 0; i <= segs; i++) {
          const x = (i / segs) * cssWidth;
          const wave = Math.sin(i * 1.15 + w.time * (0.35 + b * 0.12) + b * 2.1) * 28;
          if (i === 0) ctx.moveTo(x, baseY + wave - halfH);
          else ctx.lineTo(x, baseY + wave - halfH);
        }
        for (let i = segs; i >= 0; i--) {
          const x = (i / segs) * cssWidth;
          const wave = Math.sin(i * 1.15 + w.time * (0.35 + b * 0.12) + b * 2.1) * 28;
          ctx.lineTo(x, baseY + wave + halfH);
        }
        ctx.closePath();
        ctx.fill();
      }
    } else if (isSwamp) {
      // Soft drifting marsh mist puffs outside the stone wall
      for (let i = 0; i < 6; i++) {
        const mx = ((w.time * (14 + i * 3) + i * 260) % (cssWidth + 280)) - 140;
        const my = (cssHeight * (0.12 + (i % 4) * 0.24)) + Math.sin(w.time * 0.5 + i) * 18;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(134, 239, 172, 0.05)' : 'rgba(163, 230, 53, 0.045)';
        ctx.beginPath();
        ctx.ellipse(mx, my, 120 + (i % 3) * 28, 36, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Warm sunlit aqua sheen bands across the outer Pirate Cove sea
      for (let i = 0; i < 4; i++) {
        const sx = ((w.time * 18 + i * 390) % (cssWidth + 320)) - 160;
        const sy = cssHeight * (0.15 + i * 0.22);
        ctx.fillStyle = 'rgba(186, 250, 244, 0.045)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 140, 28, -0.18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Camera trauma shake (respects accessibility toggle & intensity slider)
    const shakeMag = computeScreenShakeMagnitude(
      w.trauma,
      engine.screenShakeEnabled,
      engine.screenShakeIntensity
    );
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    ctx.save();
    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    const backdrop = this.ensureBackdrop(w.worldId, arena.width, arena.height, arena.wallThickness);
    ctx.drawImage(backdrop, 0, 0);

    this.drawAnimatedWaterDetails(ctx, w.worldId, arena.width, arena.height, arena.wallThickness, w.time);
    this.drawPools(ctx, w.pools, w.time);
    this.drawCornerLanterns(ctx, w.worldId, arena.width, arena.height, arena.wallThickness, w.time);
    this.drawHazards(ctx, w.hazards, w.worldId, w.time, 'ground');
    this.drawParticles(ctx, engine, 'wake');
    this.drawDashAfterimages(ctx, engine);
    this.drawMines(ctx, w.mines, w.time);
    this.drawSeaProps(ctx, w.seaProps, w.time);
    // Subtle Tide Magnet tether line pulling nearby salvage toward the player
    if (w.phase === 'playing' && w.pickups.length > 0) {
      const magR = getPickupMagnetRadius(engine.blessingRanks.salvage_magnet);
      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.lineWidth = 2;
      for (let i = 0; i < w.pickups.length; i++) {
        const pk = w.pickups[i];
        const d = Math.hypot(w.player.x - pk.x, w.player.y - pk.y);
        if (d > pk.radius + 12 && d < magR) {
          ctx.strokeStyle =
            pk.kind === 'repair'
              ? 'rgba(110, 231, 183, 0.42)'
              : pk.kind === 'crate'
                ? 'rgba(125, 211, 252, 0.45)'
                : 'rgba(253, 224, 71, 0.45)';
          ctx.beginPath();
          ctx.moveTo(pk.x, pk.y);
          ctx.lineTo(w.player.x, w.player.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    this.drawPickups(ctx, w.pickups, w.worldId, w.time);
    if (w.phase === 'playing' && w.rescue) drawRescue(ctx, w.rescue, w.player, w.time);
    this.drawEnemyTelegraphs(ctx, w.enemies, w.worldId);
    this.drawEnemies(ctx, w.enemies, w.worldId, w.time);
    this.drawProjectiles(ctx, w.projectiles);
    this.drawPlayer(
      ctx,
      w.player,
      w.worldId,
      engine.cosmetics ?? DEFAULT_COSMETICS,
      w.phase === 'playing',
      w.time,
      w.combo,
      w.combo > 1 ? Math.max(0, Math.min(1, w.comboTimer / PLAYER_CONSTANTS.comboDuration)) : 0,
      engine.broadsideCharge >= 100,
      getEffectivePlayerMoveStats(w.player, engine.blessingRanks.gale_sails).dashCooldown,
      engine.blessingRanks.twin_cannon
    );
    // Crisp nautical pointer aim reticle during active mouse play
    if (w.phase === 'playing' && engine.input.pointerActive) {
      const rx = engine.input.pointerWorldX;
      const ry = engine.input.pointerWorldY;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.strokeStyle = '#162932';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = engine.broadsideCharge >= 100 ? '#FDE047' : '#F6FBF9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.moveTo(-15, 0);
      ctx.lineTo(-6, 0);
      ctx.moveTo(6, 0);
      ctx.lineTo(15, 0);
      ctx.moveTo(0, -15);
      ctx.lineTo(0, -6);
      ctx.moveTo(0, 6);
      ctx.lineTo(0, 15);
      ctx.stroke();
      ctx.fillStyle = '#F0B446';
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    this.drawHazards(ctx, w.hazards, w.worldId, w.time, 'air');
    this.drawParticles(ctx, engine, 'fg');
    this.drawFloatingTexts(ctx, engine);
    if (isArctic) {
      this.drawSnowfall(ctx, arena.width, arena.height, w.time);
    } else if (isSwamp) {
      this.drawFireflies(ctx, arena.width, arena.height, arena.wallThickness, w.time);
    } else {
      this.drawGulls(ctx, arena.width, arena.height, w.time);
    }

    ctx.restore();

    // Off-screen threat arrows when zoomed in on portrait mobile/tablet
    if (w.phase === 'playing' && scaledW > cssWidth + 10) {
      this.drawOffscreenIndicators(ctx, w.enemies, w.worldId, offsetX, offsetY, scale, cssWidth, cssHeight, scaledH, w.time);
    }
    if (w.phase === 'playing' && w.rescue && !engine.draftChoices.length && w.player.hp > 0) {
      drawRescueLabel(ctx, w.rescue, engine.locale, this.transform);
    }
  }

  private drawOffscreenIndicators(
    ctx: CanvasRenderingContext2D,
    enemies: Enemy[],
    worldId: WorldId,
    offsetX: number,
    offsetY: number,
    scale: number,
    cssWidth: number,
    _cssHeight: number,
    scaledH: number,
    time: number
  ): void {
    const minY = Math.max(20, offsetY + 34);
    const maxY = Math.min(_cssHeight - 20, offsetY + scaledH - 34);
    const pulse = 0.8 + Math.sin(time * 7) * 0.2;

    ctx.save();
    for (const enemy of enemies) {
      const sx = offsetX + enemy.x * scale;
      const isLeft = sx < 10;
      const isRight = sx > cssWidth - 10;
      if (!isLeft && !isRight) continue;

      const sy = Math.max(minY, Math.min(maxY, offsetY + enemy.y * scale));
      const isBoss = isBossKind(enemy.kind);
      const ax = isLeft ? 16 : cssWidth - 16;
      const dir = isLeft ? -1 : 1;
      const sz = isBoss ? 11 : 7.5;

      ctx.globalAlpha = isBoss ? 1 : 0.85 * pulse;
      ctx.fillStyle = isBoss
        ? '#F0B446'
        : worldId === 'arctic'
          ? '#38BDF8'
          : worldId === 'swamp'
            ? '#A3E635'
            : '#E65345';
      ctx.strokeStyle = '#162932';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ax + dir * sz, sy);
      ctx.lineTo(ax - dir * sz * 0.55, sy - sz * 0.78);
      ctx.lineTo(ax - dir * sz * 0.25, sy);
      ctx.lineTo(ax - dir * sz * 0.55, sy + sz * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawAnimatedWaterDetails(
    ctx: CanvasRenderingContext2D,
    worldId: WorldId,
    width: number,
    height: number,
    wall: number,
    time: number
  ): void {
    const isSwamp = worldId === 'swamp';
    const isArctic = worldId === 'arctic';
    ctx.save();
    ctx.strokeStyle = isArctic
      ? 'rgba(224, 242, 254, 0.11)'
      : isSwamp
        ? 'rgba(190, 242, 100, 0.06)'
        : 'rgba(218, 250, 248, 0.08)';
    ctx.lineWidth = 3;
    const step = 88;
    const drift = (time * (isArctic ? 18 : isSwamp ? 9 : 14)) % step;
    for (let y = wall + 12 + drift; y < height - wall - 12; y += step) {
      ctx.beginPath();
      for (let x = wall + 8; x <= width - wall - 8; x += 64) {
        const yy = y + Math.sin(x * 0.014 + time * 1.1 + y * 0.025) * 4.5;
        if (x === wall + 8) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }

    // Glints, sunlit caustic shimmer, or drifting marsh bubbles
    if (!isSwamp) {
      if (!isArctic) {
        // Soft shimmering sunlit aqua patches drifting naturally across Pirate Cove
        for (let i = 0; i < 6; i++) {
          const cx = wall + 120 + ((i * 190 + Math.sin(time * 0.4 + i) * 32) % (width - wall * 2 - 220));
          const cy = wall + 100 + ((i * 130 + Math.cos(time * 0.35 + i * 1.4) * 26) % (height - wall * 2 - 180));
          const r = 34 + Math.sin(time * 1.3 + i) * 7;
          ctx.fillStyle = 'rgba(210, 255, 248, 0.045)';
          ctx.beginPath();
          ctx.ellipse(cx, cy, r * 1.55, r * 0.72, 0.25, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(240, 255, 252, 0.04)';
          ctx.beginPath();
          ctx.ellipse(cx - 4, cy - 2, r * 0.85, r * 0.36, 0.25, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = isArctic ? 'rgba(240, 249, 255, 0.24)' : 'rgba(244, 254, 252, 0.16)';
      for (let i = 0; i < (isArctic ? 18 : 14); i++) {
        const gx = wall + 60 + ((i * 197 + 41) % (width - wall * 2 - 120));
        const gy = wall + 55 + ((i * 139 + 29) % (height - wall * 2 - 110));
        const pulse = Math.sin(time * 2.1 + i * 1.7);
        if (pulse > 0.3) {
          const r = (pulse - 0.3) * 4.2;
          ctx.beginPath();
          ctx.ellipse(gx, gy, r * 2.1, r * 0.65, -0.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else {
      ctx.strokeStyle = 'rgba(190, 242, 100, 0.16)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 7; i++) {
        const bx = wall + 90 + ((i * 181 + 37) % (width - wall * 2 - 180));
        const by = wall + 80 + ((i * 127 + 61) % (height - wall * 2 - 160));
        const phase = (time * 0.55 + i * 0.31) % 1;
        ctx.beginPath();
        ctx.arc(bx, by, 3 + phase * 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Shoreline foam / moss / frost ripple pulse
    const foamPulse = 4.2 + Math.sin(time * 2.0) * 1.6;
    ctx.strokeStyle = isArctic
      ? 'rgba(186, 230, 253, 0.28)'
      : isSwamp
        ? 'rgba(132, 204, 22, 0.18)'
        : 'rgba(234, 251, 249, 0.24)';
    ctx.lineWidth = foamPulse;
    ctx.strokeRect(
      wall + foamPulse * 0.5,
      wall + foamPulse * 0.5,
      width - wall * 2 - foamPulse,
      height - wall * 2 - foamPulse
    );
    ctx.restore();
  }

  private drawSnowfall(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number
  ): void {
    ctx.save();
    for (let i = 0; i < 28; i++) {
      const fx = ((i * 173 + time * (26 + (i % 5) * 7)) % (width + 40)) - 20;
      const fy = ((i * 119 + time * (42 + (i % 4) * 10)) % (height + 40)) - 20;
      const r = 1.6 + (i % 3) * 1.0;
      ctx.fillStyle = `rgba(240, 249, 255, ${0.42 + (i % 4) * 0.12})`;
      ctx.beginPath();
      ctx.arc(fx, fy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCornerLanterns(
    ctx: CanvasRenderingContext2D,
    worldId: WorldId,
    width: number,
    height: number,
    wall: number,
    time: number
  ): void {
    const isSwamp = worldId === 'swamp';
    const isArctic = worldId === 'arctic';
    const corners = [
      { x: wall * 0.5, y: wall * 0.5 },
      { x: width - wall * 0.5, y: wall * 0.5 },
      { x: wall * 0.5, y: height - wall * 0.5 },
      { x: width - wall * 0.5, y: height - wall * 0.5 },
    ];
    for (let i = 0; i < corners.length; i++) {
      const c = corners[i];
      const haloR = 28 + Math.sin(time * 2.1 + i * 1.5) * 4;
      ctx.fillStyle = isArctic
        ? 'rgba(56, 189, 248, 0.24)'
        : isSwamp
          ? 'rgba(217, 249, 157, 0.2)'
          : 'rgba(253, 224, 130, 0.16)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isArctic ? '#1E3A5F' : isSwamp ? '#2D271E' : '#36454C';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isArctic ? '#7DD3FC' : isSwamp ? '#D9F99D' : '#E8B04B';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isArctic ? '#F0F9FF' : '#FFFBE6';
      ctx.beginPath();
      ctx.arc(c.x - 2, c.y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawDashAfterimages(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const list = engine.dashAfterimages;
    const tint = getWakeOption(engine.cosmetics?.wake ?? 'foam', engine.world.worldId).spark;
    for (let i = 0; i < list.length; i++) {
      const img = list[i];
      if (!img.active) continue;
      const ratio = img.life / img.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.42;
      ctx.translate(img.x, img.y);
      ctx.rotate(img.angle);
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(27, 0);
      ctx.quadraticCurveTo(8, 15, -19, 12);
      ctx.lineTo(-22, -12);
      ctx.quadraticCurveTo(8, -15, 27, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  private drawHazards(
    ctx: CanvasRenderingContext2D,
    hazards: HazardZone[],
    worldId: WorldId,
    time: number,
    pass: 'ground' | 'air'
  ): void {
    const isSwamp = worldId === 'swamp';
    const isArctic = worldId === 'arctic';
    for (let i = 0; i < hazards.length; i++) {
      const hz = hazards[i];
      if (pass === 'ground') {
        ctx.save();
        if (!hz.exploded) {
          const progress = 1 - Math.max(0, hz.telegraphTimer / hz.telegraphDuration);
          ctx.fillStyle = isArctic
            ? `rgba(56, 189, 248, ${0.15 + progress * 0.25})`
            : isSwamp
              ? `rgba(163, 230, 53, ${0.14 + progress * 0.24})`
              : `rgba(230, 83, 69, ${0.14 + progress * 0.25})`;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isArctic ? '#38BDF8' : isSwamp ? '#A3E635' : '#E65345';
          ctx.lineWidth = 2.6;
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -time * 32;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.strokeStyle = '#FFF5F5';
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius * (1 - progress * 0.92), 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = isArctic ? '#38BDF8' : isSwamp ? '#84CC16' : '#E65345';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF5D1';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const fade = Math.max(0, hz.activeTimer / 0.24);
          ctx.fillStyle = isArctic
            ? `rgba(186, 230, 253, ${fade * 0.78})`
            : isSwamp
              ? `rgba(217, 249, 157, ${fade * 0.72})`
              : `rgba(255, 245, 235, ${fade * 0.7})`;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius * (1.08 - fade * 0.14), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (!hz.exploded) {
        const progress = 1 - Math.max(0, hz.telegraphTimer / hz.telegraphDuration);
        const sx = hz.originX + (hz.x - hz.originX) * progress;
        const sy = hz.originY + (hz.y - hz.originY) * progress;
        const arcHeight = Math.sin(progress * Math.PI) * 115;

        ctx.save();
        ctx.fillStyle = 'rgba(7, 36, 48, 0.28)';
        ctx.beginPath();
        ctx.ellipse(sx, sy, 6 + (1 - Math.sin(progress * Math.PI)) * 5, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        const shellScale = 1 + Math.sin(progress * Math.PI) * 0.55;
        ctx.translate(sx, sy - arcHeight);
        ctx.scale(shellScale, shellScale);
        ctx.fillStyle = isArctic ? '#0C4A6E' : isSwamp ? '#365314' : '#1E293B';
        ctx.beginPath();
        ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isArctic ? '#67E8F9' : isSwamp ? '#A3E635' : '#F97316';
        ctx.beginPath();
        ctx.arc(2.5, -2, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(1.5, -3, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawEnemyTelegraphs(ctx: CanvasRenderingContext2D, enemies: Enemy[], worldId: WorldId): void {
    const isArctic = worldId === 'arctic';
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.kind === 'squid' && e.state === 'telegraph') {
        drawSquidWarning(ctx, e, worldId);
      } else if ((e.kind === 'rammer' || isBossKind(e.kind)) && e.state === 'telegraph') {
        ctx.save();
        const len = isBossKind(e.kind) ? 380 : 300;
        const ex = e.x + e.chargeDirX * len;
        const ey = e.y + e.chargeDirY * len;

        ctx.strokeStyle = 'rgba(230, 83, 69, 0.26)';
        ctx.lineWidth = e.radius * 1.3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = '#FFE4E1';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'gunner' && e.state === 'telegraph') {
        ctx.save();
        const len = 290;
        const ex = e.x + Math.cos(e.angle) * len;
        const ey = e.y + Math.sin(e.angle) * len;
        const spec = ENEMY_SPECS.gunner.telegraphDuration;
        const progress = 1 - Math.max(0, e.stateTimer / spec);

        ctx.strokeStyle = isArctic
          ? `rgba(103, 232, 249, ${0.2 + progress * 0.36})`
          : worldId === 'swamp'
            ? `rgba(163, 230, 53, ${0.2 + progress * 0.36})`
            : `rgba(251, 146, 60, ${0.18 + progress * 0.34})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(e.angle) * (e.radius + 6), e.y + Math.sin(e.angle) * (e.radius + 6));
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if ((e.kind === 'drifter' || e.kind === 'viper') && e.state === 'telegraph') {
        // Short fierce lunge dart arrow before raider/croc/viper/shark/orca/leopard seal snaps forward
        const isSwamp = worldId === 'swamp';
        ctx.save();
        const len = e.kind === 'viper' ? 132 : 115;
        const ex = e.x + e.chargeDirX * len;
        const ey = e.y + e.chargeDirY * len;
        ctx.strokeStyle =
          e.kind === 'viper'
            ? isArctic
              ? 'rgba(56, 189, 248, 0.42)'
              : isSwamp
                ? 'rgba(74, 222, 128, 0.36)'
                : 'rgba(148, 163, 184, 0.44)'
            : isArctic
              ? 'rgba(186, 230, 253, 0.4)'
              : 'rgba(253, 224, 130, 0.36)';
        ctx.lineWidth = e.kind === 'viper' ? 9 : 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle =
          e.kind === 'viper'
            ? isArctic
              ? '#BAE6FD'
              : isSwamp
                ? '#BBF7D0'
                : '#F1F5F9'
            : isArctic
              ? '#E0F2FE'
              : '#FEF08A';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'bomber' && e.state === 'telegraph') {
        // Pulsing explosive fuse blast radius circle
        ctx.save();
        const blastR = getBomberBlastRadius(worldId);
        const progress = 1 - Math.max(0, e.stateTimer / ENEMY_SPECS.bomber.telegraphDuration);
        ctx.fillStyle = `rgba(249, 115, 22, ${0.14 + progress * 0.24})`;
        ctx.beginPath();
        ctx.arc(e.x, e.y, blastR, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#FDBA74';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, blastR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = '#FFFBEB';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(e.x, e.y, blastR * progress, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (e.kind === 'bruiser' && e.state === 'telegraph') {
        // Wide 3-way fan sighting lines before heavy volley
        ctx.save();
        const len = 260;
        ctx.strokeStyle = isArctic
          ? 'rgba(103, 232, 249, 0.38)'
          : worldId === 'swamp'
            ? 'rgba(163, 230, 53, 0.36)'
            : 'rgba(245, 158, 11, 0.34)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 7]);
        for (const off of [-0.28, 0, 0.28]) {
          const a = e.angle + off;
          ctx.beginPath();
          ctx.moveTo(e.x + Math.cos(a) * (e.radius + 5), e.y + Math.sin(a) * (e.radius + 5));
          ctx.lineTo(e.x + Math.cos(a) * len, e.y + Math.sin(a) * len);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'corsair' && e.state === 'telegraph') {
        ctx.save();
        const len = 250;
        const px = -Math.sin(e.angle) * 7;
        const py = Math.cos(e.angle) * 7;
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.36)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 6]);
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(e.x + px * side, e.y + py * side);
          ctx.lineTo(e.x + px * side + Math.cos(e.angle) * len, e.y + py * side + Math.sin(e.angle) * len);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'shaman' && e.state === 'telegraph') {
        ctx.save();
        ctx.strokeStyle = 'rgba(163, 230, 53, 0.42)';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'cryo' && e.state === 'telegraph') {
        ctx.save();
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.42)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 6]);
        for (let k = 0; k < 4; k++) {
          const a = e.angle + (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(e.x + Math.cos(a) * (e.radius + 4), e.y + Math.sin(a) * (e.radius + 4));
          ctx.lineTo(e.x + Math.cos(a) * 185, e.y + Math.sin(a) * 185);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
  }

  private drawPickups(
    ctx: CanvasRenderingContext2D,
    pickups: Pickup[],
    worldId: WorldId,
    time: number
  ): void {
    const isSwamp = worldId === 'swamp';
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      const bob = Math.sin(pk.bobPhase) * 2.5;
      const blink = pk.life < 2.6 ? (Math.sin(time * 18) > 0 ? 1 : 0.45) : 1;

      ctx.save();
      ctx.globalAlpha = blink;
      ctx.translate(pk.x, pk.y + bob);

      const ringR = pk.radius + 5 + ((time * 14 + pk.bobPhase * 5) % 14);
      const ringA = 1 - ((time * 14 + pk.bobPhase * 5) % 14) / 14;
      const crateColor =
        pk.kind === 'crate'
          ? pk.powerUp === 'multishot'
            ? 'rgba(251, 146, 60,'
            : pk.powerUp === 'shield'
              ? 'rgba(56, 189, 248,'
              : 'rgba(45, 212, 191,'
          : null;
      ctx.strokeStyle =
        crateColor !== null
          ? `${crateColor} ${ringA * 0.65})`
          : pk.kind === 'repair'
            ? `rgba(110, 231, 183, ${ringA * 0.5})`
            : isSwamp
              ? `rgba(217, 249, 157, ${ringA * 0.55})`
              : `rgba(253, 224, 130, ${ringA * 0.55})`;
      ctx.lineWidth = pk.kind === 'crate' ? 2.4 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(7, 36, 48, 0.34)';
      ctx.beginPath();
      ctx.ellipse(4, 6, pk.radius, pk.radius * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      if (pk.kind === 'beacon') {
        if (worldId === 'arctic') {
          // Polar Aurora Beacon Crystal
          const glow = 0.28 + Math.sin(time * 5 + pk.bobPhase) * 0.12;
          ctx.fillStyle = `rgba(103, 232, 249, ${glow})`;
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius + 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(time * 0.9 + pk.bobPhase);
          ctx.fillStyle = '#082F49';
          ctx.beginPath();
          ctx.moveTo(0, -(pk.radius + 2));
          ctx.lineTo(pk.radius * 0.78, 0);
          ctx.lineTo(0, pk.radius + 2);
          ctx.lineTo(-pk.radius * 0.78, 0);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#38BDF8';
          ctx.beginPath();
          ctx.moveTo(0, -(pk.radius - 1));
          ctx.lineTo(pk.radius * 0.6, 0);
          ctx.lineTo(0, pk.radius - 1);
          ctx.lineTo(-pk.radius * 0.6, 0);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#E0F2FE';
          ctx.beginPath();
          ctx.moveTo(0, -(pk.radius - 4.5));
          ctx.lineTo(pk.radius * 0.34, 0);
          ctx.lineTo(0, pk.radius - 4.5);
          ctx.lineTo(-pk.radius * 0.34, 0);
          ctx.closePath();
          ctx.fill();
        } else if (!isSwamp) {
          // Floating pirate gold doubloon / treasure chest icon
          const glow = 0.25 + Math.sin(time * 4.5 + pk.bobPhase) * 0.1;
          ctx.fillStyle = `rgba(253, 224, 130, ${glow})`;
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius + 9, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#4A2B0A';
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius + 1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#F0B446';
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius - 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(-2, -2, pk.radius - 6, 0, Math.PI * 2);
          ctx.fill();

          // Tiny spinning star glint
          ctx.save();
          ctx.rotate(time * 1.8 + pk.bobPhase);
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const r = s % 2 === 0 ? 8.5 : 3.2;
            const a = (s * Math.PI) / 4;
            if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
            else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          // Glowing Bayou firefly jar lantern
          const glow = 0.28 + Math.sin(time * 5 + pk.bobPhase) * 0.12;
          ctx.fillStyle = `rgba(217, 249, 157, ${glow})`;
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius + 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#2B3B18';
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius + 1, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#BEF264';
          ctx.beginPath();
          ctx.arc(0, 0, pk.radius - 2.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FEFCE8';
          ctx.beginPath();
          ctx.arc(-2, -2, pk.radius - 7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pk.kind === 'crate') {
        // Floating wooden supply crate with brass brackets and power-up emblem
        const tilt = Math.sin(pk.bobPhase * 0.85) * 0.12;
        const pulse = 1 + Math.sin(time * 4.5 + pk.bobPhase) * 0.05;
        const pKind = pk.powerUp ?? 'multishot';
        const accent =
          pKind === 'multishot' ? '#FB923C' : pKind === 'shield' ? '#38BDF8' : '#2DD4BF';
        const glow =
          pKind === 'multishot'
            ? 'rgba(251, 146, 60, 0.28)'
            : pKind === 'shield'
              ? 'rgba(56, 189, 248, 0.28)'
              : 'rgba(45, 212, 191, 0.28)';

        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, pk.radius + 11, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(tilt);
        ctx.scale(pulse, pulse);

        const s = 18;
        // Dark timber outer border
        ctx.fillStyle = '#2B180A';
        ctx.beginPath();
        ctx.roundRect(-s - 1.5, -s - 1.5, (s + 1.5) * 2, (s + 1.5) * 2, 5);
        ctx.fill();

        // Warm weathered oak plank fill
        ctx.fillStyle = '#B47A42';
        ctx.beginPath();
        ctx.roundRect(-s + 1, -s + 1, (s - 1) * 2, (s - 1) * 2, 3.5);
        ctx.fill();

        // Recessed plank lines
        ctx.strokeStyle = '#6E421B';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-s + 2, -5.5);
        ctx.lineTo(s - 2, -5.5);
        ctx.moveTo(-s + 2, 5.5);
        ctx.lineTo(s - 2, 5.5);
        ctx.stroke();

        // Subtle sunlit top highlight bevel
        ctx.fillStyle = 'rgba(255, 241, 214, 0.25)';
        ctx.fillRect(-s + 2, -s + 2, (s - 2) * 2, 5);

        // Diagonal wooden strap bracing
        ctx.strokeStyle = '#7C4B20';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-s + 3, s - 3);
        ctx.lineTo(s - 3, -s + 3);
        ctx.stroke();

        // Outer timber rim frame
        ctx.strokeStyle = '#5A3414';
        ctx.lineWidth = 2.4;
        ctx.strokeRect(-s + 2, -s + 2, (s - 2) * 2, (s - 2) * 2);

        // Brass corner brackets
        ctx.fillStyle = '#F0B446';
        for (const [cx, cy] of [
          [-s + 3, -s + 3],
          [s - 3, -s + 3],
          [-s + 3, s - 3],
          [s - 3, s - 3],
        ]) {
          ctx.beginPath();
          ctx.arc(cx, cy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }

        // Painted circular badge holding the power-up icon
        ctx.fillStyle = '#182A33';
        ctx.beginPath();
        ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();

        // Crisp power-up emblem
        if (pKind === 'multishot') {
          ctx.fillStyle = '#1A120B';
          ctx.beginPath();
          ctx.arc(0, -4.4, 2.6, 0, Math.PI * 2);
          ctx.arc(-4.6, 2.8, 2.6, 0, Math.PI * 2);
          ctx.arc(4.6, 2.8, 2.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF7ED';
          ctx.beginPath();
          ctx.arc(-0.6, -5.0, 0.9, 0, Math.PI * 2);
          ctx.arc(-5.2, 2.2, 0.9, 0, Math.PI * 2);
          ctx.arc(4.0, 2.2, 0.9, 0, Math.PI * 2);
          ctx.fill();
        } else if (pKind === 'shield') {
          ctx.fillStyle = '#F0F9FF';
          ctx.strokeStyle = '#0C4A6E';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -6.2);
          ctx.lineTo(5.6, -3.6);
          ctx.lineTo(4.8, 1.8);
          ctx.quadraticCurveTo(3.2, 5.2, 0, 6.6);
          ctx.quadraticCurveTo(-3.2, 5.2, -4.8, 1.8);
          ctx.lineTo(-5.6, -3.6);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Double forward tailwind chevrons
          ctx.strokeStyle = '#0F172A';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(-4.8, -4);
          ctx.lineTo(-0.4, 0);
          ctx.lineTo(-4.8, 4);
          ctx.moveTo(0.8, -4);
          ctx.lineTo(5.2, 0);
          ctx.lineTo(0.8, 4);
          ctx.stroke();
        }
      } else {
        // Emerald repair lifebuoy
        const pulse = 1 + Math.sin(time * 4.2 + pk.bobPhase) * 0.06;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = '#064E3B';
        ctx.beginPath();
        ctx.arc(0, 0, pk.radius + 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#34D399';
        ctx.beginPath();
        ctx.arc(0, 0, pk.radius - 1.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ECFDF5';
        ctx.fillRect(-3.2, -8.5, 6.4, 17);
        ctx.fillRect(-8.5, -3.2, 17, 6.4);
      }

      ctx.restore();
    }
  }

  private drawEnemies(
    ctx: CanvasRenderingContext2D,
    enemies: Enemy[],
    worldId: WorldId,
    time: number
  ): void {
    const isSwamp = worldId === 'swamp';
    const isArctic = worldId === 'arctic';
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const bob = Math.sin(e.bobPhase) * 2.0;
      const maxDeath = isBossKind(e.kind) ? 0.78 : 0.36;
      const baseScale = e.state === 'dying' ? Math.max(0.05, e.deathTimer / maxDeath) : e.spawnScale;
      const sqX = baseScale * (1 + e.hitSquish * 0.25);
      const sqY = baseScale * (1 - e.hitSquish * 0.2);
      const flash = e.hitFlashTimer > 0;

      ctx.save();
      ctx.translate(e.x, e.y + bob);
      if (e.state === 'dying') {
        ctx.globalAlpha = Math.max(0, e.deathTimer / maxDeath);
      }
      ctx.scale(sqX, sqY);

      // Phase 2 Boss Enrage Aura below 50% HP
      if (isBossKind(e.kind) && e.state !== 'dying' && e.hp <= e.maxHp * 0.5) {
        const pulse = 1 + Math.sin(time * 9) * 0.08;
        ctx.save();
        ctx.strokeStyle =
          e.kind === 'boss_frost'
            ? 'rgba(56, 189, 248, 0.72)'
            : e.kind === 'boss_croc'
              ? 'rgba(163, 230, 53, 0.72)'
              : 'rgba(249, 115, 22, 0.78)';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.rotate(time * 2.2);
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.18 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.isMiniBoss && e.state !== 'dying') {
        // Golden-crimson crowned ring for mid-world Mini-Bosses (Wave 5, 15, 25...)
        const pulse = 1 + Math.sin(time * 7.5) * 0.06;
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([9, 6]);
        ctx.rotate(-time * 1.8);
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.16 * pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Soft cast shadow
      ctx.fillStyle = 'rgba(7, 26, 28, 0.36)';
      ctx.beginPath();
      ctx.ellipse(5, 7, e.radius * 1.1, e.radius * 0.85, e.angle, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(e.angle);

      if (drawRaider(ctx,e,worldId,flash)) {
        // The vector models below remain available while the atlas loads.
      } else if (e.kind === 'squid') {
        drawReefSquid(ctx, e, worldId, flash);
      } else if (e.kind === 'loot_skiff') {
        this.drawLootSkiff(ctx, e, flash, time);
      } else if (e.kind === 'boss_galleon') {
        this.drawBossGalleon(ctx, e, flash, time);
      } else if (e.kind === 'boss_croc') {
        this.drawCrocodile(ctx, e, flash, time, true);
      } else if (e.kind === 'boss_frost') {
        this.drawBossFrost(ctx, e, flash, time);
      } else if (e.kind === 'viper') {
        if (isArctic) {
          this.drawArcticOrca(ctx, e, flash, time);
        } else if (isSwamp) {
          this.drawViper(ctx, e, flash, time, false);
        } else {
          this.drawPirateShark(ctx, e, flash, time);
        }
      } else if (e.kind === 'corsair') {
        this.drawPirateCorsair(ctx, e, flash, time);
      } else if (e.kind === 'shaman') {
        this.drawSwampShaman(ctx, e, flash, time);
      } else if (e.kind === 'cryo') {
        this.drawArcticCryo(ctx, e, flash, time);
      } else if (isArctic) {
        if (e.kind === 'drifter') {
          this.drawArcticDrifter(ctx, e, flash, time);
        } else if (e.kind === 'gunner') {
          this.drawArcticGunner(ctx, e, flash, time);
        } else if (e.kind === 'bomber') {
          this.drawArcticBomber(ctx, e, flash, time);
        } else if (e.kind === 'bruiser') {
          this.drawArcticBruiser(ctx, e, flash, time);
        } else if (e.kind === 'rammer') {
          this.drawArcticRammer(ctx, e, flash, time);
        } else {
          this.drawArcticMortar(ctx, e, flash, time);
        }
      } else if (isSwamp) {
        if (e.kind === 'drifter') {
          this.drawCrocodile(ctx, e, flash, time, false);
        } else if (e.kind === 'gunner') {
          this.drawSwampSpitter(ctx, e, flash, time);
        } else if (e.kind === 'bomber') {
          this.drawSwampBomber(ctx, e, flash, time);
        } else if (e.kind === 'bruiser') {
          this.drawSwampBruiser(ctx, e, flash, time);
        } else if (e.kind === 'rammer') {
          this.drawCrocodile(ctx, e, flash, time, false, true);
        } else {
          this.drawSwampMortar(ctx, e, flash, time);
        }
      } else {
        if (e.kind === 'drifter') {
          this.drawPirateDrifter(ctx, e, flash, time);
        } else if (e.kind === 'gunner') {
          this.drawPirateGunner(ctx, e, flash, time);
        } else if (e.kind === 'bomber') {
          this.drawPirateBomber(ctx, e, flash, time);
        } else if (e.kind === 'bruiser') {
          this.drawPirateBruiser(ctx, e, flash, time);
        } else if (e.kind === 'mortar') {
          this.drawPirateMortar(ctx, e, flash, time);
        } else {
          this.drawPirateRammer(ctx, e, flash, time);
        }
      }

      ctx.restore();

      // Frost crystal ice-block overlay when frozen!
      if ((e.freezeTimer ?? 0) > 0 && e.state !== 'dying') {
        ctx.save();
        ctx.translate(e.x, e.y + bob);
        ctx.fillStyle = 'rgba(103, 232, 249, 0.32)';
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2.4;
        const fr = e.radius * 1.12;
        ctx.beginPath();
        ctx.roundRect(-fr, -fr * 0.9, fr * 2, fr * 1.8, 7);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-fr * 0.6, -fr * 0.5);
        ctx.lineTo(-fr * 0.1, -fr * 0.72);
        ctx.moveTo(fr * 0.3, fr * 0.6);
        ctx.lineTo(fr * 0.68, fr * 0.25);
        ctx.stroke();
        ctx.restore();
      }

      // Crisp floating mini HP bar beneath damaged multi-HP enemies
      if (e.state !== 'dying' && !isBossKind(e.kind) && e.hp < e.maxHp && e.maxHp >= 3) {
        const bw = Math.max(26, e.radius * 1.45);
        const bh = 4.5;
        const bx = e.x - bw / 2;
        const by = e.y + bob + e.radius + 9;
        const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
        ctx.save();
        ctx.fillStyle = 'rgba(7, 24, 32, 0.85)';
        ctx.beginPath();
        ctx.roundRect(bx - 1, by - 1, bw + 2, bh + 2, 3);
        ctx.fill();
        ctx.fillStyle =
          e.kind === 'loot_skiff'
            ? '#FDE047'
            : e.isMiniBoss
              ? '#FACC15'
              : (e.freezeTimer ?? 0) > 0
                ? '#38BDF8'
                : '#EF4444';
        ctx.beginPath();
        ctx.roundRect(bx, by, Math.max(2, bw * ratio), bh, 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawLootSkiff(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    const pulse = 1 + Math.sin(time * 8) * 0.08;
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 1.28 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = flash ? '#FFFFFF' : '#451A03';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.quadraticCurveTo(8, 16, -20, 14);
    ctx.lineTo(-22, -14);
    ctx.quadraticCurveTo(8, -16, 26, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#D97706';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(7, 13, -17, 11);
    ctx.lineTo(-19, -11);
    ctx.quadraticCurveTo(7, -13, 22, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#FDE047';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 12, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();

    const billow = 6 + Math.sin(time * 7) * 1.4;
    ctx.fillStyle = flash ? '#FFFFFF' : '#FFFBEB';
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(4, -15);
    ctx.quadraticCurveTo(4 + billow + 8, 0, 4, 15);
    ctx.quadraticCurveTo(2, 0, 4, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(8, -3.5);
      ctx.lineTo(5, 0);
      ctx.lineTo(8, 3.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawPools(ctx: CanvasRenderingContext2D, pools: ActivePool[], time: number): void {
    for (let i = 0; i < pools.length; i++) {
      const pool = pools[i];
      const fade = Math.min(1, pool.life / Math.min(1.0, pool.maxLife));
      const pulse = 1 + Math.sin(time * 5 + pool.id) * 0.035;
      ctx.save();
      ctx.globalAlpha = fade * 0.85;
      ctx.translate(pool.x, pool.y);
      ctx.scale(pulse, pulse);

      if (pool.kind === 'venom') {
        ctx.fillStyle = 'rgba(132, 204, 22, 0.24)';
        ctx.beginPath();
        ctx.arc(0, 0, pool.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(190, 242, 100, 0.65)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([10, 6]);
        ctx.rotate(time * 0.45);
        ctx.beginPath();
        ctx.arc(0, 0, pool.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        for (let b = 0; b < 4; b++) {
          const ba = b * 1.57 + time * 0.8;
          const br = pool.radius * (0.35 + ((b * 0.19) % 0.45));
          const bp = (time * 1.4 + b * 0.4) % 1;
          ctx.strokeStyle = `rgba(217, 249, 157, ${(1 - bp) * 0.7})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(Math.cos(ba) * br, Math.sin(ba) * br, 3 + bp * 9, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.beginPath();
        ctx.arc(0, 0, pool.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const a = (p * Math.PI) / 4 + time * 0.2;
          const r = pool.radius * (p % 2 === 0 ? 1.02 : 0.88);
          if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawSeaProps(ctx: CanvasRenderingContext2D, props: SeaProp[], time: number): void {
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      const bob = Math.sin(prop.bobPhase) * 2.2;
      const flash = prop.hitFlashTimer > 0;
      ctx.save();
      ctx.translate(prop.x, prop.y + bob);

      const ringR = prop.radius + 4 + ((time * 12 + prop.id * 3) % 10);
      const ringA = 1 - ((time * 12 + prop.id * 3) % 10) / 10;
      ctx.strokeStyle =
        prop.kind === 'keg'
          ? `rgba(249, 115, 22, ${ringA * 0.5})`
          : prop.kind === 'venom_pod'
            ? `rgba(163, 230, 53, ${ringA * 0.52})`
            : `rgba(103, 232, 249, ${ringA * 0.58})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = 'rgba(7, 26, 28, 0.34)';
      ctx.beginPath();
      ctx.ellipse(3, 5, prop.radius, prop.radius * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();

      if (prop.kind === 'keg') {
        // Sizzling curved powder fuse peeking from top-right of the barrel
        ctx.strokeStyle = '#D6C7B2';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(6, -prop.radius + 4);
        ctx.quadraticCurveTo(13, -prop.radius - 4, 17, -prop.radius + 1);
        ctx.stroke();
        const sparkR = 2.8 + Math.sin(time * 22 + prop.id) * 1.1;
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(17, -prop.radius + 1, sparkR * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(17, -prop.radius + 1, sparkR * 0.65, 0, Math.PI * 2);
        ctx.fill();

        // Dark outer rim
        ctx.fillStyle = flash ? '#FFFFFF' : '#2B1508';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius + 1.5, 0, Math.PI * 2);
        ctx.fill();
        // Rich oak barrel body
        ctx.fillStyle = flash ? '#FFFFFF' : '#92400E';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius - 1, 0, Math.PI * 2);
        ctx.fill();
        // Radial oak stave seams
        if (!flash) {
          ctx.strokeStyle = '#451A03';
          ctx.lineWidth = 1.4;
          for (let st = 0; st < 8; st++) {
            const sa = (st * Math.PI) / 4;
            ctx.beginPath();
            ctx.moveTo(Math.cos(sa) * 5.5, Math.sin(sa) * 5.5);
            ctx.lineTo(Math.cos(sa) * (prop.radius - 1.5), Math.sin(sa) * (prop.radius - 1.5));
            ctx.stroke();
          }
        }
        // Bold crimson hazard iron hoop
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius - 4.2, 0, Math.PI * 2);
        ctx.stroke();
        // Brass skull-spark center emblem
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(0, 0, 3.8 + Math.sin(time * 14 + prop.id) * 0.9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(-0.9, -0.9, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (prop.kind === 'venom_pod') {
        ctx.fillStyle = flash ? '#FFFFFF' : '#142913';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius + 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = flash ? '#FFFFFF' : '#4D7C0F';
        ctx.beginPath();
        ctx.arc(0, 0, prop.radius - 1, 0, Math.PI * 2);
        ctx.fill();
        const pustule = 1 + Math.sin(time * 5 + prop.id) * 0.14;
        ctx.fillStyle = '#A3E635';
        ctx.beginPath();
        ctx.arc(-4, -3, 5 * pustule, 0, Math.PI * 2);
        ctx.arc(4.5, 2, 4.2 * pustule, 0, Math.PI * 2);
        ctx.arc(-1, 5, 3.6 * pustule, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEFCE8';
        ctx.beginPath();
        ctx.arc(-5, -4, 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.rotate(time * 0.4 + prop.id);
        ctx.fillStyle = flash ? '#FFFFFF' : '#082F49';
        ctx.beginPath();
        for (let p = 0; p < 6; p++) {
          const a = (p * Math.PI) / 3;
          const r = prop.radius + (p % 2 === 0 ? 3 : -1);
          if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = flash ? '#FFFFFF' : '#22D3EE';
        ctx.beginPath();
        for (let p = 0; p < 6; p++) {
          const a = (p * Math.PI) / 3;
          const r = prop.radius - (p % 2 === 0 ? 0 : 4);
          if (p === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ECFEFF';
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawMines(ctx: CanvasRenderingContext2D, mines: WaterMine[], time: number): void {
    for (let i = 0; i < mines.length; i++) {
      const m = mines[i];
      const armed = m.armedTimer <= 0;
      const blink = Math.sin(time * 12 + m.id) > 0;
      ctx.save();
      ctx.translate(m.x, m.y + Math.sin(m.bobPhase) * 1.5);
      if (armed) {
        ctx.strokeStyle = blink ? 'rgba(192, 132, 252, 0.55)' : 'rgba(192, 132, 252, 0.25)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, m.radius + 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#1E1B4B';
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3 + time * 0.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (m.radius + 1.5), Math.sin(a) * (m.radius + 1.5), 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = armed ? (blink ? '#E879F9' : '#9333EA') : '#64748B';
      ctx.beginPath();
      ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawPirateDrifter(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Pirate Raider Sloop with oak hull, striped billowing sail, & bowsprit
    const r = e.radius;
    // Bowsprit spar
    ctx.strokeStyle = flash ? '#FFFFFF' : '#5C3A21';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(r * 0.6, 0);
    ctx.lineTo(r + 8, 0);
    ctx.stroke();

    // Hull outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#241710';
    ctx.beginPath();
    ctx.moveTo(r + 3, 0);
    ctx.quadraticCurveTo(4, r * 0.92, -r, r * 0.68);
    ctx.lineTo(-r, -r * 0.68);
    ctx.quadraticCurveTo(4, -r * 0.92, r + 3, 0);
    ctx.closePath();
    ctx.fill();

    // Dark oak hull planks
    ctx.fillStyle = flash ? '#FFFFFF' : '#7C4D2B';
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.quadraticCurveTo(3, r * 0.72, -r + 3, r * 0.52);
    ctx.lineTo(-r + 3, -r * 0.52);
    ctx.quadraticCurveTo(3, -r * 0.72, r, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Deck plank line
      ctx.strokeStyle = '#4A2C16';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r + 4, 0);
      ctx.lineTo(r - 4, 0);
      ctx.stroke();

      // Tiny black bow cannon
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(r * 0.45, -2.5, 9, 5);

      // Billowing white & crimson striped pirate sail
      const billow = 7 + Math.sin(time * 5 + e.id) * 1.4;
      ctx.fillStyle = '#F8F5EC';
      ctx.beginPath();
      ctx.moveTo(-3, -14);
      ctx.quadraticCurveTo(billow + 8, 0, -3, 14);
      ctx.quadraticCurveTo(-2, 0, -3, -14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#241710';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Crimson stripe across sail
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-1.5, -4, 7.5, 8);

      // Center mast cap
      ctx.fillStyle = '#3B2314';
      ctx.beginPath();
      ctx.arc(-3, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPirateGunner(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Corsair Gunboat: slate-teal reinforced hull, twin brass cannon turret, indigo/amber sail
    const r = e.radius;
    const tele = e.state === 'telegraph';

    // Hull outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#111C24';
    ctx.beginPath();
    ctx.moveTo(r + 4, 0);
    ctx.quadraticCurveTo(6, r * 0.98, -r, r * 0.78);
    ctx.lineTo(-r - 2, -r * 0.78);
    ctx.quadraticCurveTo(6, -r * 0.98, r + 4, 0);
    ctx.closePath();
    ctx.fill();

    // Slate-blue gunship hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#9A3412' : '#2C4A5E';
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.quadraticCurveTo(5, r * 0.76, -r + 3, r * 0.58);
    ctx.lineTo(-r + 2, -r * 0.58);
    ctx.quadraticCurveTo(5, -r * 0.76, r, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Teak inner firing deck
      ctx.fillStyle = '#8C5B32';
      ctx.beginPath();
      ctx.roundRect(-r + 7, -r * 0.42, r * 1.15, r * 0.84, 5);
      ctx.fill();

      // Aft mast with indigo/amber gunner sail
      const billow = 5 + Math.sin(time * 5.8 + e.id) * 1.3;
      ctx.fillStyle = '#1E3A8A';
      ctx.beginPath();
      ctx.moveTo(-7, -14);
      ctx.quadraticCurveTo(-7 + billow + 6, 0, -7, 14);
      ctx.quadraticCurveTo(-8, 0, -7, -14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#111C24';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-6, -3.5, 6, 7);

      // Forward heavy brass cannon barrel
      ctx.fillStyle = '#111827';
      ctx.fillRect(2, -5.5, r + 5, 4.2);
      ctx.fillRect(2, 1.3, r + 5, 4.2);
      ctx.fillStyle = tele ? '#FDBA74' : '#EAB308';
      ctx.fillRect(4, -4.6, r + 2, 2.2);
      ctx.fillRect(4, 2.2, r + 2, 2.2);

      // Turret cap
      ctx.fillStyle = '#1F2937';
      ctx.beginPath();
      ctx.arc(3, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tele ? '#FB923C' : '#F0B446';
      ctx.beginPath();
      ctx.arc(3, 0, 3.8, 0, Math.PI * 2);
      ctx.fill();

      // Glowing muzzle flare right before firing
      if (tele) {
        const pulse = 5 + Math.sin(time * 32) * 2.2;
        ctx.fillStyle = 'rgba(251, 146, 60, 0.55)';
        ctx.beginPath();
        ctx.arc(r + 7, 0, pulse + 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFBEB';
        ctx.beginPath();
        ctx.arc(r + 7, 0, pulse * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawPirateBomber(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Explosive Powder Keg Fireship with burning crimson kegs & pulsing fuse
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const swell = tele ? 1 + Math.sin(time * 34) * 0.14 : 1;

    ctx.save();
    ctx.scale(swell, swell);

    // Hull outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#1A0F0A';
    ctx.beginPath();
    ctx.moveTo(r + 2, 0);
    ctx.quadraticCurveTo(4, r * 0.92, -r, r * 0.72);
    ctx.lineTo(-r, -r * 0.72);
    ctx.quadraticCurveTo(4, -r * 0.92, r + 2, 0);
    ctx.closePath();
    ctx.fill();

    // Charred ember-stained oak hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#EA580C' : '#572816';
    ctx.beginPath();
    ctx.moveTo(r - 1, 0);
    ctx.quadraticCurveTo(3, r * 0.7, -r + 3, r * 0.54);
    ctx.lineTo(-r + 3, -r * 0.54);
    ctx.quadraticCurveTo(3, -r * 0.7, r - 1, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Trio of bright red gunpowder kegs lashed on deck
      for (const [kx, ky] of [
        [2, 0],
        [-7, -5.5],
        [-7, 5.5],
      ]) {
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(kx, ky, 5.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = tele ? '#FEF08A' : '#DC2626';
        ctx.beginPath();
        ctx.arc(kx, ky, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(kx - 4, ky - 0.9, 8, 1.8);
      }

      // Live sputtering fuse spark on bow
      const sp = 4.5 + Math.sin(time * 28 + e.id) * 1.8;
      ctx.fillStyle = 'rgba(251, 146, 60, 0.75)';
      ctx.beginPath();
      ctx.arc(r - 1, 0, sp + 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(r - 1, 0, sp * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawPirateBruiser(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Heavy Armored Broadside Brig with dual sails, iron plating & triple forward cannons
    const r = e.radius;
    const tele = e.state === 'telegraph';

    // Outer heavy iron outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#111318';
    ctx.beginPath();
    ctx.moveTo(r + 5, 0);
    ctx.quadraticCurveTo(8, r * 0.92, -r, r * 0.78);
    ctx.lineTo(-r - 3, -r * 0.78);
    ctx.quadraticCurveTo(8, -r * 0.92, r + 5, 0);
    ctx.closePath();
    ctx.fill();

    // Reinforced dark walnut hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#7C2D12' : '#432B1D';
    ctx.beginPath();
    ctx.moveTo(r + 1, 0);
    ctx.quadraticCurveTo(6, r * 0.76, -r + 3, r * 0.64);
    ctx.lineTo(-r + 1, -r * 0.64);
    ctx.quadraticCurveTo(6, -r * 0.76, r + 1, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Iron side armor plates
      ctx.fillStyle = '#475569';
      ctx.fillRect(-10, -r * 0.72, 20, 4.5);
      ctx.fillRect(-10, r * 0.72 - 4.5, 20, 4.5);

      // Triple bow cannon barrels
      ctx.fillStyle = '#0F172A';
      for (const cy of [-9, 0, 9]) {
        ctx.fillRect(r - 7, cy - 2.4, 15, 4.8);
        ctx.fillStyle = tele ? '#FDBA74' : '#F59E0B';
        ctx.fillRect(r - 5, cy - 1.1, 11, 2.2);
        ctx.fillStyle = '#0F172A';
      }

      // Twin wide amber-gold sails
      const billow = 7 + Math.sin(time * 4.8 + e.id) * 1.5;
      for (const [mx, hw] of [
        [-11, 20],
        [4, 15],
      ]) {
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.moveTo(mx, -hw);
        ctx.quadraticCurveTo(mx + billow + 8, 0, mx, hw);
        ctx.quadraticCurveTo(mx - 2, 0, mx, -hw);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#1F2937';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = '#B45309';
        ctx.fillRect(mx + 1, -4, 6, 8);
      }

      if (tele) {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.48)';
        ctx.beginPath();
        ctx.arc(r + 6, 0, 10 + Math.sin(time * 30) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawPirateMortar(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Broadside Pirate Mortar Raft with heavy oak barrels & crow's-nest
    const tele = e.state === 'telegraph';
    const r = e.radius;

    // Crossed timber raft logs
    ctx.fillStyle = flash ? '#FFFFFF' : '#241710';
    ctx.beginPath();
    ctx.roundRect(-r, -r * 0.85, r * 2, r * 1.7, 7);
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#6E472B';
    ctx.beginPath();
    ctx.roundRect(-r + 3, -r * 0.72, r * 2 - 6, r * 1.44, 5);
    ctx.fill();

    if (!flash) {
      // Deck plank stripes
      ctx.strokeStyle = '#3E2716';
      ctx.lineWidth = 1.8;
      for (let py = -12; py <= 12; py += 8) {
        ctx.beginPath();
        ctx.moveTo(-r + 4, py);
        ctx.lineTo(r - 4, py);
        ctx.stroke();
      }
      // Corner iron banding
      ctx.fillStyle = '#334155';
      ctx.fillRect(-r + 4, -r * 0.72, 6, 6);
      ctx.fillRect(r - 10, -r * 0.72, 6, 6);
      ctx.fillRect(-r + 4, r * 0.72 - 6, 6, 6);
      ctx.fillRect(r - 10, r * 0.72 - 6, 6, 6);

      // Pair of stubby side cannons
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-6, -r - 2, 12, 6);
      ctx.fillRect(-6, r - 4, 12, 6);
    }

    // Center brass mortar cannon ring
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#FF7833' : '#C98A2B';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? '#FFFFFF' : '#241710';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    const coreR = tele ? 7.6 + Math.sin(time * 28) * 1.4 : 6;
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#FEF08A' : '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, coreR, 0, Math.PI * 2);
    ctx.fill();

    // Small skull pennant spinning gently on mast
    if (!flash && !tele) {
      ctx.save();
      ctx.rotate(time * 2.2 + e.id);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(0, -2, 12, 4);
      ctx.restore();
    }
  }

  private drawPirateRammer(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Sleek dark-mahogany Corsair Cutter with jagged iron ram & crimson sail
    const tele = e.state === 'telegraph';
    const charging = e.state === 'attack';
    const r = e.radius;

    if (charging) {
      ctx.fillStyle = 'rgba(255, 190, 120, 0.48)';
      ctx.beginPath();
      ctx.moveTo(-r + 4, 0);
      ctx.lineTo(-r - 24, 11);
      ctx.lineTo(-r - 24, -11);
      ctx.closePath();
      ctx.fill();
    }

    // Sharp iron bow ram spike
    ctx.fillStyle = flash ? '#FFFFFF' : '#94A3B8';
    ctx.beginPath();
    ctx.moveTo(r + 13, 0);
    ctx.lineTo(r - 2, -5.5);
    ctx.lineTo(r - 2, 5.5);
    ctx.closePath();
    ctx.fill();

    // Dark hull outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#18100C';
    ctx.beginPath();
    ctx.moveTo(r + 4, 0);
    ctx.quadraticCurveTo(4, r * 0.88, -r, r * 0.65);
    ctx.lineTo(-r + 3, 0);
    ctx.lineTo(-r, -r * 0.65);
    ctx.quadraticCurveTo(4, -r * 0.88, r + 4, 0);
    ctx.closePath();
    ctx.fill();

    // Mahogany hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#B91C1C' : '#4A251B';
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.quadraticCurveTo(3, r * 0.68, -r + 4, r * 0.48);
    ctx.lineTo(-r + 6, 0);
    ctx.lineTo(-r + 4, -r * 0.48);
    ctx.quadraticCurveTo(3, -r * 0.68, r, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Swept crimson triangular pirate sail
      const billow = 6.5 + Math.sin(time * 7 + e.id) * 1.4;
      ctx.fillStyle = tele || charging ? '#EF4444' : '#991B1B';
      ctx.beginPath();
      ctx.moveTo(-2, -14);
      ctx.quadraticCurveTo(billow + 9, 0, -2, 14);
      ctx.quadraticCurveTo(-1, 0, -2, -14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#18100C';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Golden mast & glowing stern lanterns
      ctx.fillStyle = '#F0B446';
      ctx.beginPath();
      ctx.arc(-2, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(-r + 5, -5.5, 2.2, 0, Math.PI * 2);
      ctx.arc(-r + 5, 5.5, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBossGalleon(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Captain Ironbeard's colossal Flagship Galleon — crimson & gold skull flagship!
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const charging = e.state === 'attack';
    const enraged = e.hp <= e.maxHp * 0.5;
    const pulse = Math.sin(time * (enraged ? 11 : 7));

    if (!flash) {
      // Warm brass/ember command aura beneath the flagship
      const auraR = r * (charging ? 1.44 : tele ? 1.34 : 1.18) + pulse * 3;
      ctx.fillStyle = enraged
        ? 'rgba(249, 115, 22, 0.22)'
        : tele
          ? 'rgba(250, 204, 21, 0.24)'
          : 'rgba(217, 119, 6, 0.14)';
      ctx.beginPath();
      ctx.ellipse(0, 0, auraR * 1.24, auraR * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (charging) {
      ctx.fillStyle = enraged ? 'rgba(251, 146, 60, 0.52)' : 'rgba(253, 224, 130, 0.48)';
      ctx.beginPath();
      ctx.moveTo(-r + 4, 0);
      ctx.lineTo(-r - 48 - Math.sin(time * 28) * 8, 30);
      ctx.lineTo(-r - 48 - Math.sin(time * 28) * 8, -30);
      ctx.closePath();
      ctx.fill();
    }

    // Ornate golden bowsprit ram with blazing figurehead tip
    ctx.strokeStyle = flash ? '#FFFFFF' : '#1C1009';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.62, 0);
    ctx.lineTo(r + 28, 0);
    ctx.stroke();
    ctx.strokeStyle = flash ? '#FFFFFF' : '#F59E0B';
    ctx.lineWidth = 5.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.62, 0);
    ctx.lineTo(r + 27, 0);
    ctx.stroke();

    if (!flash) {
      // Brass ram spearhead + ember glow
      ctx.fillStyle = enraged ? '#FB923C' : '#FDE047';
      ctx.beginPath();
      ctx.moveTo(r + 36, 0);
      ctx.lineTo(r + 16, -9);
      ctx.lineTo(r + 20, 0);
      ctx.lineTo(r + 16, 9);
      ctx.closePath();
      ctx.fill();
    }

    // Heavy iron-bound outer hull silhouette
    ctx.fillStyle = flash ? '#FFFFFF' : '#160E0A';
    ctx.beginPath();
    ctx.moveTo(r + 14, 0);
    ctx.quadraticCurveTo(r * 0.36, r * 0.9, -r + 4, r * 0.76);
    ctx.lineTo(-r - 6, r * 0.6);
    ctx.lineTo(-r - 6, -r * 0.6);
    ctx.lineTo(-r + 4, -r * 0.76);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.9, r + 14, 0);
    ctx.closePath();
    ctx.fill();

    // Rich mahogany hull planks
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#991B1B' : enraged ? '#4A1D12' : '#5C311B';
    ctx.beginPath();
    ctx.moveTo(r + 7, 0);
    ctx.quadraticCurveTo(r * 0.32, r * 0.76, -r + 6, r * 0.64);
    ctx.lineTo(-r, r * 0.49);
    ctx.lineTo(-r, -r * 0.49);
    ctx.lineTo(-r + 6, -r * 0.64);
    ctx.quadraticCurveTo(r * 0.32, -r * 0.76, r + 7, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Recessed warm teak upper deck & plank lines
      ctx.fillStyle = '#7C4525';
      ctx.beginPath();
      ctx.moveTo(r - 3, 0);
      ctx.quadraticCurveTo(r * 0.25, r * 0.56, -r + 12, r * 0.46);
      ctx.lineTo(-r + 12, -r * 0.46);
      ctx.quadraticCurveTo(r * 0.25, -r * 0.56, r - 3, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(28, 16, 9, 0.42)';
      ctx.lineWidth = 1.4;
      for (const py of [-18, -9, 0, 9, 18]) {
        ctx.beginPath();
        ctx.moveTo(-r + 14, py);
        ctx.lineTo(r * 0.78 - Math.abs(py) * 0.75, py);
        ctx.stroke();
      }

      // Gold gunwale trim rail
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2.6;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r * 0.62, side * r * 0.42);
        ctx.quadraticCurveTo(0, side * r * 0.71, -r + 12, side * r * 0.58);
        ctx.stroke();
      }

      // Ornate raised quarterdeck stern balcony + twin glowing lanterns
      ctx.fillStyle = '#B45309';
      ctx.strokeStyle = '#160E0A';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(-r + 1, -r * 0.48, 14, r * 0.96, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-r + 3, -r * 0.42, 4, r * 0.84);

      for (const ly of [-17, 17]) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
        ctx.beginPath();
        ctx.arc(-r + 1, ly, 9 + pulse * 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(-r + 1, ly, 4.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Side broadside heavy cannons (4 per side) with flashing ember tips on telegraph
      for (const cx of [-22, -7, 8, 22]) {
        for (const side of [-1, 1]) {
          const cy = side * (r * 0.66);
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(cx - 4, side > 0 ? cy - 2 : cy - 10, 8, 12);
          ctx.fillStyle = '#475569';
          ctx.fillRect(cx - 2.4, side > 0 ? cy - 1 : cy - 8.5, 4.8, 9.5);
          if (tele || enraged) {
            ctx.fillStyle = tele ? '#FEF08A' : '#FB923C';
            ctx.beginPath();
            ctx.arc(cx, side > 0 ? cy + 9.5 : cy - 9.5, tele ? 3.4 : 2.3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // Twin billowing black-and-crimson skull sails with wooden yardarms
      const billow = 13 + Math.sin(time * 4.5) * 2.4;
      for (const mx of [-17, 14]) {
        const halfW = mx > 0 ? 28 : 35;
        ctx.strokeStyle = '#160E0A';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(mx, -halfW - 2);
        ctx.lineTo(mx, halfW + 2);
        ctx.stroke();

        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.moveTo(mx, -halfW);
        ctx.quadraticCurveTo(mx + billow + 11, 0, mx, halfW);
        ctx.quadraticCurveTo(mx - 4, 0, mx, -halfW);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = enraged ? '#F97316' : '#DC2626';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        // Bold crimson stripe across sail
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(mx + 2, -halfW * 0.58);
        ctx.quadraticCurveTo(mx + billow * 0.8 + 4, 0, mx + 2, halfW * 0.58);
        ctx.stroke();

        // Iconic skull & crossbones emblem
        const sx = mx + billow * 0.48 + 1.5;
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - 5.5, -5.5);
        ctx.lineTo(sx + 5.5, 5.5);
        ctx.moveTo(sx + 5.5, -5.5);
        ctx.lineTo(sx - 5.5, 5.5);
        ctx.stroke();
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(sx, 0, mx > 0 ? 5.2 : 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(sx + 1.6, -2.1, 1.5, 0, Math.PI * 2);
        ctx.arc(sx + 1.6, 2.1, 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Gold mast finial
        ctx.fillStyle = '#FDE047';
        ctx.beginPath();
        ctx.arc(mx, 0, 4.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rippling crimson captain pennant from aft mast
      const w1 = Math.sin(time * 8.5) * 4.5;
      const w2 = Math.sin(time * 8.5 - 1.3) * 6.5;
      ctx.fillStyle = enraged ? '#FB923C' : '#DC2626';
      ctx.beginPath();
      ctx.moveTo(-17, 0);
      ctx.quadraticCurveTo(-36, w1 - 5.5, -56, w2);
      ctx.quadraticCurveTo(-36, w1 + 5.5, -17, 0);
      ctx.closePath();
      ctx.fill();
    }
  }

  private drawPirateShark(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Pirate Cove sea predator: Hammerhead Reef Shark! Sleek, fast lunger with sweeping tail & wide T-head.
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const wag = Math.sin(time * 13 + e.id) * 9;
    const outline = flash ? '#FFFFFF' : '#0B1726';
    const body = flash ? '#FFFFFF' : tele ? '#475569' : '#334E68';
    const highlight = flash ? '#FFFFFF' : '#7B95AD';
    const belly = flash ? '#FFFFFF' : '#DCE7F1';

    ctx.save();
    ctx.scale(r / 20, r / 20);

    // Sweeping crescent caudal tail fin
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.moveTo(-16, wag * 0.25);
    ctx.quadraticCurveTo(-28, wag * 0.7 - 12, -33, wag - 13);
    ctx.quadraticCurveTo(-26, wag * 0.65, -24, wag * 0.65);
    ctx.quadraticCurveTo(-28, wag * 0.7 + 12, -33, wag + 13);
    ctx.quadraticCurveTo(-26, wag * 0.7 + 6, -16, wag * 0.25);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-14, wag * 0.2);
    ctx.quadraticCurveTo(-26, wag * 0.7 - 9, -30, wag - 10);
    ctx.quadraticCurveTo(-23, wag * 0.65, -21, wag * 0.65);
    ctx.quadraticCurveTo(-26, wag * 0.7 + 9, -30, wag + 10);
    ctx.quadraticCurveTo(-23, wag * 0.7 + 4, -14, wag * 0.2);
    ctx.closePath();
    ctx.fill();

    // Swept pectoral fins
    for (const side of [-1, 1]) {
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(4, side * 7);
      ctx.quadraticCurveTo(-4, side * 19, -12, side * 16);
      ctx.quadraticCurveTo(-6, side * 10, -5, side * 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.moveTo(2, side * 6.5);
      ctx.quadraticCurveTo(-4, side * 16, -9.5, side * 13.5);
      ctx.quadraticCurveTo(-5, side * 9, -4, side * 6);
      ctx.closePath();
      ctx.fill();
    }

    // Streamlined torpedo torso
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.moveTo(19, 0);
    ctx.quadraticCurveTo(6, -11.5, -20, wag * 0.25 - 4.2);
    ctx.lineTo(-20, wag * 0.25 + 4.2);
    ctx.quadraticCurveTo(6, 11.5, 19, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.quadraticCurveTo(5, -9, -18, wag * 0.22 - 2.8);
    ctx.lineTo(-18, wag * 0.22 + 2.8);
    ctx.quadraticCurveTo(5, 9, 17, 0);
    ctx.closePath();
    ctx.fill();

    // Wide Hammerhead T-cephalofoil snout
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.roundRect(14, -15.5, 9.5, 31, 4.5);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(15.5, -13.5, 6.5, 27, 3.2);
    ctx.fill();

    if (!flash) {
      // Sunlit slate dorsal highlight & pale underside edge
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.ellipse(2, -1.5, 12, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = belly;
      ctx.beginPath();
      ctx.ellipse(18.8, 0, 2.2, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gill slits
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.4;
      for (const side of [-1, 1]) {
        for (const gx of [4, 7, 10]) {
          ctx.beginPath();
          ctx.moveTo(gx, side * 5.2);
          ctx.lineTo(gx - 1.5, side * 8.2);
          ctx.stroke();
        }
      }

      // Iconic curved dorsal fin ridge
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.quadraticCurveTo(-3, -6, -9, -1);
      ctx.quadraticCurveTo(-3, 2, 5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.quadraticCurveTo(-2.5, -3.5, -7, -0.5);
      ctx.quadraticCurveTo(-2.5, 1, 3, 0);
      ctx.closePath();
      ctx.fill();

      // Eyes at far hammerhead tips (glowing fierce red-orange on telegraph)
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#0B1726';
        ctx.beginPath();
        ctx.arc(20, side * 12.6, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = tele ? '#F87171' : '#FDE047';
        ctx.beginPath();
        ctx.arc(20.6, side * 12.8, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawPirateCorsair(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Pirate Cove unique: Twin-Flintlock Brig (agile navy-and-gold strafer with parallel cannons!)
    const r = e.radius;
    const tele = e.state === 'telegraph';

    // Hull outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.beginPath();
    ctx.moveTo(r + 5, 0);
    ctx.quadraticCurveTo(4, r * 0.9, -r - 2, r * 0.62);
    ctx.lineTo(-r - 2, -r * 0.62);
    ctx.quadraticCurveTo(4, -r * 0.9, r + 5, 0);
    ctx.closePath();
    ctx.fill();

    // Sleek navy brig hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#7C2D12' : '#1E3A5F';
    ctx.beginPath();
    ctx.moveTo(r + 1, 0);
    ctx.quadraticCurveTo(3, r * 0.72, -r + 2, r * 0.48);
    ctx.lineTo(-r + 2, -r * 0.48);
    ctx.quadraticCurveTo(3, -r * 0.72, r + 1, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Gold trim deck stripe
      ctx.fillStyle = '#B47B3D';
      ctx.beginPath();
      ctx.roundRect(-r + 7, -r * 0.34, r * 1.15, r * 0.68, 4);
      ctx.fill();

      // Parallel twin flintlock barrels extending forward
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, side * 6.8 - 2.6, r + 7, 5.2);
        ctx.fillStyle = tele ? '#FDBA74' : '#FDE047';
        ctx.fillRect(2, side * 6.8 - 1.3, r + 3, 2.6);
      }

      // Swept gold-and-navy corsair sail
      const billow = 6 + Math.sin(time * 6.5 + e.id) * 1.3;
      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.moveTo(-4, -15);
      ctx.quadraticCurveTo(-4 + billow + 8, 0, -4, 15);
      ctx.quadraticCurveTo(-5, 0, -4, -15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = '#1D4ED8';
      ctx.fillRect(-2, -3.5, 6.5, 7);

      if (tele) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.beginPath();
        ctx.arc(r + 8, -6.8, 5, 0, Math.PI * 2);
        ctx.arc(r + 8, 6.8, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawSwampMortar(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Remodeled Bayou Bastion: octagonal lashed cypress log fort with heavy riveted brass mortar cauldron!
    const tele = e.state === 'telegraph';
    const r = e.radius;

    // Outer dark shadow timber frame
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E160D';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const x = Math.cos(a) * (r + 3);
      const y = Math.sin(a) * (r + 3);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // Weathered cypress log deck
    ctx.fillStyle = flash ? '#FFFFFF' : '#5B4026';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + Math.PI / 8;
      const x = Math.cos(a) * (r - 1);
      const y = Math.sin(a) * (r - 1);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Deck plank grooves
      ctx.strokeStyle = '#332214';
      ctx.lineWidth = 1.6;
      for (let py = -12; py <= 12; py += 6) {
        ctx.beginPath();
        ctx.moveTo(-r + 6, py);
        ctx.lineTo(r - 6, py);
        ctx.stroke();
      }

      // Iron corner mooring posts & rope coils
      ctx.fillStyle = '#334155';
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4), 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#B48A5A';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4), 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
      }

      // Four brass cannon struts anchoring the central mortar
      ctx.strokeStyle = '#854D0E';
      ctx.lineWidth = 3.2;
      for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
        ctx.stroke();
      }

      // Subtle moss tufts draped on corners
      ctx.fillStyle = '#4D7C0F';
      ctx.beginPath();
      ctx.arc(-r + 8, -9, 4.5, 0, Math.PI * 2);
      ctx.arc(r - 8, 10, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Heavy riveted brass mortar barrel collar
    const puff = tele ? 1 + Math.sin(time * 26) * 0.14 : 1;
    ctx.save();
    ctx.scale(puff, puff);
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E293B';
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#F97316' : '#B47B2B';
    ctx.beginPath();
    ctx.arc(0, 0, 11.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#142416';
    ctx.beginPath();
    ctx.arc(0, 0, 7.8, 0, Math.PI * 2);
    ctx.fill();

    // Glowing alchemical charge core inside barrel
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#FEF08A' : '#84CC16';
    ctx.beginPath();
    ctx.arc(0, 0, tele ? 6.2 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSwampSpitter(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Remodeled Bayou Gunboat: sleek mahogany swamp pirogue with twin brass swivel cannons & moss canopy!
    const r = e.radius;
    const tele = e.state === 'telegraph';

    // Hull outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#1A120A';
    ctx.beginPath();
    ctx.moveTo(r + 6, 0);
    ctx.quadraticCurveTo(5, r * 0.84, -r - 2, r * 0.56);
    ctx.lineTo(-r - 4, 0);
    ctx.lineTo(-r - 2, -r * 0.56);
    ctx.quadraticCurveTo(5, -r * 0.84, r + 6, 0);
    ctx.closePath();
    ctx.fill();

    // Dark mahogany bayou hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#713F12' : '#53351F';
    ctx.beginPath();
    ctx.moveTo(r + 2, 0);
    ctx.quadraticCurveTo(4, r * 0.68, -r + 2, r * 0.44);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-r + 2, -r * 0.44);
    ctx.quadraticCurveTo(4, -r * 0.68, r + 2, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Inner weathered plank deck
      ctx.fillStyle = '#7A5434';
      ctx.beginPath();
      ctx.roundRect(-r + 6, -r * 0.36, r * 1.15, r * 0.72, 5);
      ctx.fill();

      // Rear swamp lantern glow
      ctx.fillStyle = 'rgba(190, 242, 100, 0.32)';
      ctx.beginPath();
      ctx.arc(-r + 4, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D9F99D';
      ctx.beginPath();
      ctx.arc(-r + 4, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Twin mounted brass cannons forward
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(2, -6.2, r + 5, 4.4);
      ctx.fillRect(2, 1.8, r + 5, 4.4);
      ctx.fillStyle = tele ? '#FEF08A' : '#CA8A04';
      ctx.fillRect(4, -5.2, r + 1.5, 2.2);
      ctx.fillRect(4, 2.8, r + 1.5, 2.2);

      // Olive canvas gunner turret canopy
      ctx.fillStyle = '#1E3520';
      ctx.beginPath();
      ctx.arc(-1, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4D7C0F';
      ctx.beginPath();
      ctx.arc(-1, 0, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D9F99D';
      ctx.beginPath();
      ctx.arc(-1, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();

      if (tele) {
        const pulse = 5 + Math.sin(time * 30) * 2;
        ctx.fillStyle = 'rgba(163, 230, 53, 0.55)';
        ctx.beginPath();
        ctx.arc(r + 8, 0, pulse + 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEFCE8';
        ctx.beginPath();
        ctx.arc(r + 8, 0, pulse * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawSwampBomber(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Remodeled Bayou Powder Barge: ribbed oak barge loaded with iron-bound glowing green alchemist kegs!
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const swell = tele ? 1 + Math.sin(time * 34) * 0.14 : 1;

    ctx.save();
    ctx.scale(swell, swell);

    ctx.fillStyle = flash ? '#FFFFFF' : '#18130C';
    ctx.beginPath();
    ctx.roundRect(-r, -r * 0.78, r * 2 + 2, r * 1.56, 8);
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#65A30D' : '#4B3621';
    ctx.beginPath();
    ctx.roundRect(-r + 3, -r * 0.64, r * 2 - 4, r * 1.28, 6);
    ctx.fill();

    if (!flash) {
      // Strapped alchemist barrels
      for (const [kx, ky] of [
        [3.5, 0],
        [-7, -6],
        [-7, 6],
      ]) {
        ctx.fillStyle = '#142416';
        ctx.beginPath();
        ctx.arc(kx, ky, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = tele ? '#FEF08A' : '#84CC16';
        ctx.beginPath();
        ctx.arc(kx, ky, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.fillRect(kx - 4.5, ky - 0.9, 9, 1.8);
      }

      // Bow spark lantern fuse
      const sp = 4.6 + Math.sin(time * 28 + e.id) * 1.8;
      ctx.fillStyle = 'rgba(190, 242, 100, 0.75)';
      ctx.beginPath();
      ctx.arc(r, 0, sp + 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFBEB';
      ctx.beginPath();
      ctx.arc(r, 0, sp * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawSwampBruiser(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Remodeled Bayou Ironclad: heavy riveted swamp gunboat with stern paddlewheel, brass smokestack & triple cannons!
    const r = e.radius;
    const tele = e.state === 'telegraph';

    if (!flash) {
      // Churning wooden stern paddlewheel
      const wheelAnim = Math.sin(time * 18 + e.id) * 1.6;
      ctx.fillStyle = '#3B2314';
      ctx.fillRect(-r - 7, -14 + wheelAnim, 8, 28);
      ctx.strokeStyle = '#92400E';
      ctx.lineWidth = 2;
      for (let py = -12; py <= 12; py += 6) {
        ctx.beginPath();
        ctx.moveTo(-r - 7, py + wheelAnim);
        ctx.lineTo(-r + 1, py + wheelAnim);
        ctx.stroke();
      }
    }

    // Thick armored iron outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F1A14';
    ctx.beginPath();
    ctx.moveTo(r + 5, 0);
    ctx.quadraticCurveTo(r * 0.4, r * 0.88, -r + 2, r * 0.74);
    ctx.lineTo(-r, -r * 0.74);
    ctx.quadraticCurveTo(r * 0.4, -r * 0.88, r + 5, 0);
    ctx.closePath();
    ctx.fill();

    // Moss-iron casemate hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#3F6212' : '#2D4739';
    ctx.beginPath();
    ctx.moveTo(r + 1, 0);
    ctx.quadraticCurveTo(r * 0.35, r * 0.72, -r + 4, r * 0.6);
    ctx.lineTo(-r + 2, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.35, -r * 0.72, r + 1, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Brass side armor rails
      ctx.fillStyle = '#92400E';
      ctx.fillRect(-10, -r * 0.66, 22, 4);
      ctx.fillRect(-10, r * 0.66 - 4, 22, 4);

      // Triple brass forward artillery barrels
      for (const py of [-9.5, 0, 9.5]) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(r - 8, py - 2.6, 15, 5.2);
        ctx.fillStyle = tele ? '#FEF08A' : '#CA8A04';
        ctx.fillRect(r - 6, py - 1.2, 11, 2.4);
      }

      // Central iron smokestack funnel
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(-5, 0, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.arc(-5, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.arc(-5, 0, 2.8, 0, Math.PI * 2);
      ctx.fill();

      if (tele) {
        ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
        ctx.beginPath();
        ctx.arc(r + 6, 0, 11 + Math.sin(time * 30) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawSwampShaman(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Bayou Swamp unique: Voodoo Lantern Skiff — heals nearby allies & fires 3-way toxic bolts!
    const r = e.radius;
    const tele = e.state === 'telegraph';

    if (!flash) {
      // Subtle pulsing emerald spirit healing ring
      const auraR = r + 10 + Math.sin(time * 5 + e.id) * 4;
      ctx.strokeStyle = 'rgba(163, 230, 53, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Long cypress skiff outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#141B10';
    ctx.beginPath();
    ctx.moveTo(r + 6, 0);
    ctx.quadraticCurveTo(4, r * 0.72, -r - 4, r * 0.42);
    ctx.lineTo(-r - 6, 0);
    ctx.lineTo(-r - 4, -r * 0.42);
    ctx.quadraticCurveTo(4, -r * 0.72, r + 6, 0);
    ctx.closePath();
    ctx.fill();

    // Aged swampwood hull
    ctx.fillStyle = flash ? '#FFFFFF' : '#3C2F21';
    ctx.beginPath();
    ctx.moveTo(r + 2, 0);
    ctx.quadraticCurveTo(3, r * 0.56, -r, r * 0.32);
    ctx.lineTo(-r - 2, 0);
    ctx.lineTo(-r, -r * 0.32);
    ctx.quadraticCurveTo(3, -r * 0.56, r + 2, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Hanging emerald hex lanterns port & starboard
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-2, side * 12 - 2, 4, 4);
        ctx.fillStyle = tele ? '#FEF08A' : '#84CC16';
        ctx.beginPath();
        ctx.arc(0, side * 14.5, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Carved ivory mask & feathered crown at center
      ctx.fillStyle = '#F5F5DC';
      ctx.beginPath();
      ctx.arc(1, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#14532D';
      ctx.beginPath();
      ctx.arc(3.5, -2.5, 1.8, 0, Math.PI * 2);
      ctx.arc(3.5, 2.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Radiant brazier orb ahead of mask
      ctx.fillStyle = tele ? '#FEF08A' : '#A3E635';
      ctx.beginPath();
      ctx.arc(r - 2, 0, 4.5 + Math.sin(time * 9 + e.id) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawViper(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number,
    isArctic: boolean
  ): void {
    // Articulated venomous Bayou Viper (or Frost Serpent in Antarctica) with undulating body & hood!
    const outline = flash ? '#FFFFFF' : isArctic ? '#082032' : '#0E1F14';
    const base = flash ? '#FFFFFF' : isArctic ? '#0284C7' : '#2E7D32';
    const pattern = flash ? '#FFFFFF' : isArctic ? '#BAE6FD' : '#A3E635';
    const hoodCol = flash ? '#FFFFFF' : isArctic ? '#38BDF8' : '#1B5E20';
    const tongue = isArctic ? '#E0F2FE' : '#EF4444';
    const waveSpeed = e.state === 'attack' ? 18 : 10;

    // Flickering forked tongue at snout
    if (!flash && Math.sin(time * 12 + e.id) > -0.2) {
      const tLen = 10 + Math.sin(time * 24 + e.id) * 3;
      ctx.strokeStyle = tongue;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(14 + tLen, 0);
      ctx.moveTo(14 + tLen, 0);
      ctx.lineTo(18 + tLen, -3.5);
      ctx.moveTo(14 + tLen, 0);
      ctx.lineTo(18 + tLen, 3.5);
      ctx.stroke();
    }

    // Multi-segment undulating serpentine body from tail to neck
    const segments = 6;
    for (let i = segments; i >= 1; i--) {
      const sx = 6 - i * 8.2;
      const sy = Math.sin(time * waveSpeed + e.id - i * 0.9) * (3.2 + i * 1.15);
      const sr = Math.max(3.6, 10.2 - i * 1.05);
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.arc(sx, sy, sr + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
      if (!flash) {
        ctx.fillStyle = pattern;
        ctx.beginPath();
        ctx.moveTo(sx + sr * 0.45, sy);
        ctx.lineTo(sx, sy - sr * 0.42);
        ctx.lineTo(sx - sr * 0.45, sy);
        ctx.lineTo(sx, sy + sr * 0.42);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Flared cobra/serpent hood
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.ellipse(5, 0, 12.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = hoodCol;
    ctx.beginPath();
    ctx.ellipse(5, 0, 10.2, 11.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Diamond head
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(8, -8.5);
    ctx.lineTo(1, 0);
    ctx.lineTo(8, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.moveTo(15.5, 0);
    ctx.lineTo(8.5, -6.2);
    ctx.lineTo(3.2, 0);
    ctx.lineTo(8.5, 6.2);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Glowing slit reptile eyes
      ctx.fillStyle = isArctic ? '#ECFEFF' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(10.5, -4, 2.3, 0, Math.PI * 2);
      ctx.arc(10.5, 4, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(10.2, -5.2, 1.3, 2.4);
      ctx.fillRect(10.2, 2.8, 1.3, 2.4);
    }
  }

  private drawArcticOrca(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Antarctic Drift apex predator: Killer Whale (Orca) — iconic black-and-white countershading,
    // sweeping horizontal tail fluke, tall dorsal fin, white eye-patches & chilly lunge bite!
    const r = e.radius;
    const wag = Math.sin(time * 9.5 + e.id * 1.4) * 5.5;
    const tele = e.state === 'telegraph';
    const lunging = e.state === 'attack';

    ctx.save();
    // Foaming icy wake burst when lunging
    if (lunging && !flash) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.56)';
      ctx.beginPath();
      ctx.moveTo(-r + 2, 0);
      ctx.lineTo(-r - 28, 12);
      ctx.lineTo(-r - 28, -12);
      ctx.closePath();
      ctx.fill();
    }

    // Broad sweeping horizontal tail fluke
    const tailX = -r - 8;
    ctx.fillStyle = flash ? '#FFFFFF' : '#0B1320';
    ctx.beginPath();
    ctx.moveTo(-r + 6, wag * 0.2);
    ctx.quadraticCurveTo(tailX + 2, wag - 15, tailX - 5, wag - 18);
    ctx.quadraticCurveTo(tailX + 1, wag, tailX - 5, wag + 18);
    ctx.quadraticCurveTo(tailX + 2, wag + 15, -r + 6, wag * 0.2);
    ctx.closePath();
    ctx.fill();

    // Paired muscular pectoral flippers
    const finSwing = Math.sin(time * 6 + e.id) * 2.5;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(2, side * (r * 0.52));
      ctx.rotate(side * (0.62 + finSwing * 0.04));
      ctx.fillStyle = flash ? '#FFFFFF' : '#0B1320';
      ctx.beginPath();
      ctx.ellipse(-2, side * 5, 11, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!flash) {
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.ellipse(0, side * 4, 6, 2.2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Streamlined torpedo Orca body silhouette
    ctx.fillStyle = flash ? '#FFFFFF' : '#050B14';
    ctx.beginPath();
    ctx.moveTo(r + 14, 0);
    ctx.quadraticCurveTo(r * 0.35, r * 0.88, -r - 4, wag * 0.25);
    ctx.quadraticCurveTo(r * 0.35, -r * 0.88, r + 14, 0);
    ctx.closePath();
    ctx.fill();

    // Inner glossy charcoal dorsal coat
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#0F1E33' : '#111827';
    ctx.beginPath();
    ctx.moveTo(r + 11, 0);
    ctx.quadraticCurveTo(r * 0.25, r * 0.72, -r + 2, wag * 0.25);
    ctx.quadraticCurveTo(r * 0.25, -r * 0.72, r + 11, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Crisp white underbelly flank glimpses & iconic post-ocular white eye patches!
      ctx.fillStyle = '#F0F9FF';
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(r * 0.38, side * (r * 0.42));
        ctx.rotate(side * -0.22);
        ctx.beginPath();
        ctx.ellipse(0, 0, 7.2, 3.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Pale grey saddle patch right behind the dorsal fin
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(-6, 0, 6.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Snapping white jaw teeth glimpse during telegraph/lunge
      if (tele || lunging) {
        ctx.fillStyle = '#ECFEFF';
        ctx.beginPath();
        ctx.moveTo(r + 12, 0);
        ctx.lineTo(r + 5, -4.5);
        ctx.lineTo(r + 5, 4.5);
        ctx.closePath();
        ctx.fill();
      }

      // Tall curved signature Orca dorsal fin slicing the water
      ctx.fillStyle = '#050B14';
      ctx.beginPath();
      ctx.moveTo(5, -2.6);
      ctx.quadraticCurveTo(-5, 0, -10, 0);
      ctx.quadraticCurveTo(-5, 0, 5, 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(1, -0.8, 5, 1.4, -0.1, 0, Math.PI * 2);
      ctx.fill();

      // Glinting arctic predator eyes
      ctx.fillStyle = tele ? '#38BDF8' : '#020617';
      ctx.beginPath();
      ctx.arc(r * 0.68, -r * 0.28, 2.1, 0, Math.PI * 2);
      ctx.arc(r * 0.68, r * 0.28, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawArcticDrifter(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Antarctic Drift chaser: Spotted Leopard Seal — agile swimming predator with dark leopard spots & whiskered snout!
    const r = e.radius;
    const sway = Math.sin(time * 9 + e.id * 1.7) * 4.2;
    const lunging = e.state === 'attack';

    ctx.save();
    if (lunging && !flash) {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.5)';
      ctx.beginPath();
      ctx.moveTo(-r + 4, 0);
      ctx.lineTo(-r - 18, 9);
      ctx.lineTo(-r - 18, -9);
      ctx.closePath();
      ctx.fill();
    }

    // Fanning rear hind flippers
    ctx.fillStyle = flash ? '#FFFFFF' : '#334155';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-r + 4, sway * 0.25);
      ctx.quadraticCurveTo(-r - 6, sway + side * 8, -r - 11, sway + side * 5);
      ctx.quadraticCurveTo(-r - 4, sway + side * 1, -r + 4, sway * 0.25);
      ctx.closePath();
      ctx.fill();
    }

    // Sleek front pectoral flippers
    const paddle = Math.sin(time * 8 + e.id) * 0.25;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(4, side * (r * 0.54));
      ctx.rotate(side * (0.7 + paddle));
      ctx.fillStyle = flash ? '#FFFFFF' : '#475569';
      ctx.beginPath();
      ctx.ellipse(-1, side * 3, 8.5, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dark ink outline + silver-grey streamlined seal body
    ctx.fillStyle = flash ? '#FFFFFF' : '#0F172A';
    ctx.beginPath();
    ctx.ellipse(0, sway * 0.12, r + 5, r * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#64748B';
    ctx.beginPath();
    ctx.ellipse(0, sway * 0.12, r + 2.5, r * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!flash) {
      // Pale frosty underside flank sheen
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.ellipse(2, sway * 0.12, r * 0.72, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Distinctive dark leopard spots along the coat
      ctx.fillStyle = '#1E293B';
      for (const [sx, sy, sr] of [
        [-9, -3.5, 2.2],
        [-3, 3.2, 2.4],
        [3, -4, 1.9],
        [-12, 2.2, 1.8],
        [7, 2.4, 1.7],
      ]) {
        ctx.beginPath();
        ctx.arc(sx, sy + sway * 0.1, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Snout nose & crisp white whiskers
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(r + 2.2, 0, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.8)';
      ctx.lineWidth = 1;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r + 1, side * 2);
        ctx.lineTo(r + 5.5, side * 6.5);
        ctx.stroke();
      }

      // Glossy dark predator eyes
      ctx.fillStyle = '#020617';
      ctx.beginPath();
      ctx.arc(r * 0.62, -4.5, 2.1, 0, Math.PI * 2);
      ctx.arc(r * 0.62, 4.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(r * 0.66, -5, 0.8, 0, Math.PI * 2);
      ctx.arc(r * 0.66, 4, 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawArcticGunner(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    const r = e.radius;
    const tele = e.state === 'telegraph';

    ctx.fillStyle = flash ? '#FFFFFF' : '#082032';
    ctx.beginPath();
    ctx.moveTo(r + 5, 0);
    ctx.quadraticCurveTo(6, r * 0.95, -r, r * 0.75);
    ctx.lineTo(-r - 2, -r * 0.75);
    ctx.quadraticCurveTo(6, -r * 0.95, r + 5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#0369A1' : '#334155';
    ctx.beginPath();
    ctx.moveTo(r + 1, 0);
    ctx.quadraticCurveTo(5, r * 0.76, -r + 3, r * 0.56);
    ctx.lineTo(-r + 2, -r * 0.56);
    ctx.quadraticCurveTo(5, -r * 0.76, r + 1, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.roundRect(-r + 8, -r * 0.36, r, r * 0.72, 4);
      ctx.fill();

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(2, -5.2, r + 5, 4);
      ctx.fillRect(2, 1.2, r + 5, 4);
      ctx.fillStyle = tele ? '#ECFEFF' : '#38BDF8';
      ctx.fillRect(4, -4.2, r + 2, 2);
      ctx.fillRect(4, 2.2, r + 2, 2);

      ctx.fillStyle = '#0C4A6E';
      ctx.beginPath();
      ctx.arc(2, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#67E8F9';
      ctx.beginPath();
      ctx.arc(2, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      if (tele) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.58)';
        ctx.beginPath();
        ctx.arc(r + 8, 0, 8 + Math.sin(time * 30) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawArcticBomber(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const swell = tele ? 1 + Math.sin(time * 34) * 0.14 : 1;

    ctx.save();
    ctx.scale(swell, swell);
    // Spiked cryo sea-mine barge
    ctx.fillStyle = flash ? '#FFFFFF' : '#082032';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + time * 0.6;
      const rr = i % 2 === 0 ? r + 6 : r - 1;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#7DD3FC' : '#0C4A6E';
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2);
    ctx.fill();

    if (!flash) {
      ctx.fillStyle = tele ? '#FFFFFF' : '#38BDF8';
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.arc(-2, -2, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawArcticBruiser(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    const r = e.radius;
    const tele = e.state === 'telegraph';

    ctx.fillStyle = flash ? '#FFFFFF' : '#081826';
    ctx.beginPath();
    ctx.moveTo(r + 6, 0);
    ctx.quadraticCurveTo(8, r * 0.94, -r, r * 0.78);
    ctx.lineTo(-r - 3, -r * 0.78);
    ctx.quadraticCurveTo(8, -r * 0.94, r + 6, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#075985' : '#1E293B';
    ctx.beginPath();
    ctx.moveTo(r + 2, 0);
    ctx.quadraticCurveTo(6, r * 0.78, -r + 3, r * 0.62);
    ctx.lineTo(-r + 1, -r * 0.62);
    ctx.quadraticCurveTo(6, -r * 0.78, r + 2, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Frosted steel side shields
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(-10, -r * 0.74, 20, 4.8);
      ctx.fillRect(-10, r * 0.74 - 4.8, 20, 4.8);

      // Triple cryo cannons
      for (const cy of [-9.5, 0, 9.5]) {
        ctx.fillStyle = '#0F172A';
        ctx.fillRect(r - 8, cy - 2.6, 15, 5.2);
        ctx.fillStyle = tele ? '#ECFEFF' : '#22D3EE';
        ctx.fillRect(r - 6, cy - 1.2, 11, 2.4);
      }

      // Twin icy sails
      const billow = 7 + Math.sin(time * 5 + e.id) * 1.4;
      for (const [mx, hw] of [
        [-11, 19],
        [4, 14],
      ]) {
        ctx.fillStyle = '#F0F9FF';
        ctx.beginPath();
        ctx.moveTo(mx, -hw);
        ctx.quadraticCurveTo(mx + billow + 8, 0, mx, hw);
        ctx.quadraticCurveTo(mx - 2, 0, mx, -hw);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
  }

  private drawArcticMortar(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    const r = e.radius;
    const tele = e.state === 'telegraph';

    // Ice bastion octagon
    ctx.fillStyle = flash ? '#FFFFFF' : '#082032';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * (r + 3);
      const y = Math.sin(a) * (r + 3);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#BAE6FD';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * (r - 1);
      const y = Math.sin(a) * (r - 1);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    const puff = tele ? 1 + Math.sin(time * 26) * 0.14 : 1;
    ctx.save();
    ctx.scale(puff, puff);
    ctx.fillStyle = flash ? '#FFFFFF' : '#0C4A6E';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#ECFEFF' : '#22D3EE';
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawArcticRammer(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Antarctic Drift charging brute: Tusked Bull Walrus — massive blubber silhouette & ivory charging tusks!
    const r = e.radius;
    const charging = e.state === 'attack';
    const sway = Math.sin(time * 7.5 + e.id) * 3;

    ctx.save();
    if (charging && !flash) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-r + 4, 0);
      ctx.lineTo(-r - 28, 14);
      ctx.lineTo(-r - 28, -14);
      ctx.closePath();
      ctx.fill();
    }

    // Twin massive curved ivory tusks!
    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#FFFFFF' : '#1E1610';
      ctx.beginPath();
      ctx.moveTo(r + 2, side * 5);
      ctx.lineTo(r + 20, side * 9);
      ctx.lineTo(r + 2, side * 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = flash ? '#FFFFFF' : '#FEF3C7';
      ctx.beginPath();
      ctx.moveTo(r + 1, side * 6.4);
      ctx.lineTo(r + 17.5, side * 8.8);
      ctx.lineTo(r + 1, side * 10.6);
      ctx.closePath();
      ctx.fill();
    }

    // Rear tail flippers
    ctx.fillStyle = flash ? '#FFFFFF' : '#3E2F28';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(-r - 3, sway + side * 6, 8, 4, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Heavy front paddle flippers
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(3, side * (r * 0.72));
      ctx.rotate(side * 0.55);
      ctx.fillStyle = flash ? '#FFFFFF' : '#2C211C';
      ctx.beginPath();
      ctx.ellipse(-2, side * 3, 11, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dark outline + broad warm-brown walrus body
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E1612';
    ctx.beginPath();
    ctx.ellipse(-1, 0, r + 4, r * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : '#6B4F3F';
    ctx.beginPath();
    ctx.ellipse(-1, 0, r + 1, r * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!flash) {
      // Wrinkled shoulders / blubber fold highlight
      ctx.fillStyle = '#8B6B56';
      ctx.beginPath();
      ctx.ellipse(-3, 0, r * 0.62, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();

      // Broad bristled pale muzzle cushion
      ctx.fillStyle = '#B08D72';
      ctx.beginPath();
      ctx.ellipse(r - 4, 0, 7.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Whisker bristles
      ctx.strokeStyle = '#FEF3C7';
      ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(r + 2, side * 4);
        ctx.lineTo(r + 8, side * 12);
        ctx.moveTo(r, side * 6);
        ctx.lineTo(r + 4, side * 14);
        ctx.stroke();
      }

      // Fierce eyes
      ctx.fillStyle = '#0F0B09';
      ctx.beginPath();
      ctx.arc(r * 0.45, -7, 2.3, 0, Math.PI * 2);
      ctx.arc(r * 0.45, 7, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawArcticCryo(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Antarctic Drift unique: Cryo-Prism Citadel — faceted floating ice fortress with spinning shards!
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const pulse = Math.sin(time * 8 + e.id);

    ctx.save();
    // Outer rotating frost-rune ring when charging
    if (tele && !flash) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r + 10 + pulse * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Orbiting miniature frost satellite shards
    if (!flash) {
      for (let s = 0; s < 3; s++) {
        const oa = time * 2.4 + (s * Math.PI * 2) / 3 + e.id;
        const ox = Math.cos(oa) * (r + 8);
        const oy = Math.sin(oa) * (r + 8);
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(oa + Math.PI / 4);
        ctx.fillStyle = '#0C4A6E';
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(0, -3.5);
        ctx.lineTo(-5, 0);
        ctx.lineTo(0, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#A5F3FC';
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(0, -2);
        ctx.lineTo(-3.2, 0);
        ctx.lineTo(0, 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Outer jagged floating glacier shelf
    ctx.fillStyle = flash ? '#FFFFFF' : '#082F49';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + time * 0.45;
      const rr = r + (i % 2 === 0 ? 5.5 : -0.5);
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    // Faceted pale blue crystal deck
    ctx.fillStyle = flash ? '#FFFFFF' : '#7DD3FC';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + time * 0.45;
      const rr = r - 3.5;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Sunlit upper-left bevel facet
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3 + time * 0.45 + Math.PI;
        ctx.lineTo(Math.cos(a) * (r - 4.5), Math.sin(a) * (r - 4.5));
      }
      ctx.closePath();
      ctx.fill();

      // Four glowing cardinal crystal emitter prongs
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = '#082F49';
        ctx.beginPath();
        ctx.moveTo(r + 8.5, 0);
        ctx.lineTo(5, -5.8);
        ctx.lineTo(5, 5.8);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = tele ? '#FFFFFF' : '#0EA5E9';
        ctx.beginPath();
        ctx.moveTo(r + 6, 0);
        ctx.lineTo(6.5, -3.6);
        ctx.lineTo(6.5, 3.6);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ECFEFF';
        ctx.beginPath();
        ctx.moveTo(r + 4, 0);
        ctx.lineTo(8, -1.6);
        ctx.lineTo(8, 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Radiant prism core
      ctx.fillStyle = 'rgba(34, 211, 238, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, 12.5 + pulse * 1.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tele ? '#FFFFFF' : '#22D3EE';
      ctx.beginPath();
      ctx.arc(0, 0, 8.2 + pulse * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.arc(-2, -2, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBossFrost(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // King Nanook: colossal swimming Armored Polar War-Bear Leviathan!
    // Broad snowy fur torso, massive sweeping clawed paws, jagged glacial ice shoulder
    // pauldrons & crown, roaring fanged jaws, and glowing aurora eyes!
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const charging = e.state === 'attack';
    const enraged = e.hp <= e.maxHp * 0.5;
    const pulse = Math.sin(time * (enraged ? 11 : 7));
    const swim = Math.sin(time * (charging ? 14 : 6.2) + e.id);
    const jaw = Math.max(tele ? 0.52 : charging ? 0.85 : 0.14, Math.min(1, e.jawOpen));

    const ink = flash ? '#FFFFFF' : '#0B1D30';
    const furMain = flash ? '#FFFFFF' : tele ? '#E0F2FE' : '#F4F9FF';
    const furShade = flash ? '#FFFFFF' : '#BDD5EA';
    const furMane = flash ? '#FFFFFF' : enraged ? '#E9D5FF' : '#DCECFB';
    const iceDark = flash ? '#FFFFFF' : enraged ? '#6D28D9' : '#0284C7';
    const iceMid = flash ? '#FFFFFF' : enraged ? '#C084FC' : '#38BDF8';
    const iceLight = flash ? '#FFFFFF' : enraged ? '#F5D0FE' : '#BAE6FD';
    const eyeCol = enraged ? '#F472B6' : '#22D3EE';

    // Aurora frost aura underneath the leviathan bear
    if (!flash) {
      const auraR = r * (charging ? 1.52 : tele ? 1.44 : 1.24) + pulse * 4;
      ctx.fillStyle = enraged
        ? 'rgba(192, 132, 252, 0.24)'
        : tele
          ? 'rgba(56, 189, 248, 0.28)'
          : 'rgba(125, 211, 252, 0.16)';
      ctx.beginPath();
      ctx.ellipse(-2, 0, auraR * 1.18, auraR * 0.94, 0, 0, Math.PI * 2);
      ctx.fill();

      if (tele) {
        ctx.strokeStyle = enraged ? 'rgba(244, 114, 182, 0.86)' : 'rgba(125, 211, 252, 0.9)';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.ellipse(0, 0, r + 24, r + 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Roaring glacial wake plume while lunging/charging
    if (charging) {
      for (const side of [-1, 1]) {
        const sy = side * (r * 0.44);
        ctx.fillStyle = enraged ? 'rgba(216, 180, 254, 0.6)' : 'rgba(186, 230, 253, 0.62)';
        ctx.beginPath();
        ctx.moveTo(-r + 6, sy - 11);
        ctx.lineTo(-r - 58 - Math.sin(time * 26 + side) * 10, sy + side * 8);
        ctx.lineTo(-r + 6, sy + 11);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.save();
    ctx.scale(r / 56, r / 56);

    // Trailing sturdy hind swimming paws
    for (const side of [-1, 1]) {
      const kick = Math.sin(time * (charging ? 14 : 6.2) + e.id + (side > 0 ? Math.PI : 0)) * 7;
      ctx.save();
      ctx.translate(-34 + kick * 0.55, side * 31);
      ctx.rotate(side * (0.45 + kick * 0.025));
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = furShade;
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 9.8, 0, 0, Math.PI * 2);
      ctx.fill();
      // Thick claws
      if (!flash) {
        ctx.fillStyle = '#0F172A';
        for (const cy of [-6, -2, 2, 6]) {
          ctx.beginPath();
          ctx.moveTo(-16, cy - 1.5);
          ctx.lineTo(-24, cy);
          ctx.lineTo(-16, cy + 1.5);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Stubby fluffy polar tail
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(-50, swim * 2.2, 11.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.arc(-49, swim * 2.2, 8.2, 0, Math.PI * 2);
    ctx.fill();

    // Massive sweeping front clawed paws (hero silhouette!)
    for (const side of [-1, 1]) {
      const stroke = Math.sin(time * (charging ? 15 : 6.5) + e.id + (side > 0 ? 0 : Math.PI));
      const px = (charging ? 28 : 20) + stroke * 10;
      const py = side * (46 + stroke * 3);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(side * (charging ? 0.25 : 0.42 - stroke * 0.14));

      // Outer paw arm
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 30, 16.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.ellipse(-6, 0, 26, 12.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ice-crystal gauntlet bracer on forearm
      if (!flash) {
        ctx.fillStyle = iceDark;
        ctx.beginPath();
        ctx.moveTo(-16, -side * 10);
        ctx.lineTo(2, -side * 12);
        ctx.lineTo(5, side * 12);
        ctx.lineTo(-14, side * 10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = iceMid;
        ctx.beginPath();
        ctx.moveTo(-13, -side * 7);
        ctx.lineTo(-1, -side * 9);
        ctx.lineTo(1, side * 8);
        ctx.lineTo(-11, side * 7);
        ctx.closePath();
        ctx.fill();

        // Giant curved obsidian/frost claws!
        for (const cy of [-9.5, -3.2, 3.2, 9.5]) {
          ctx.fillStyle = '#0F172A';
          ctx.beginPath();
          ctx.moveTo(15, cy - 2.6);
          ctx.lineTo(31, cy + side * 1.4);
          ctx.lineTo(16, cy + 2.6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = iceLight;
          ctx.beginPath();
          ctx.moveTo(17, cy - 1.1);
          ctx.lineTo(27.5, cy + side * 1);
          ctx.lineTo(17, cy + 0.9);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Broad muscular bear body with thick fur ruff
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 48, 39, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = furShade;
    ctx.beginPath();
    ctx.ellipse(-6, 0, 43.5, 34.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 38, 29.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Jagged dorsal fur tufts along lower back
    if (!flash) {
      ctx.fillStyle = furMain;
      for (const tx of [-38, -26, -14]) {
        ctx.beginPath();
        ctx.moveTo(tx + 7, 0);
        ctx.lineTo(tx - 6, -14);
        ctx.lineTo(tx - 4, 0);
        ctx.lineTo(tx - 6, 14);
        ctx.closePath();
        ctx.fill();
      }

      // Armored glacial ice shoulder pauldrons & jagged back spikes
      for (const side of [-1, 1]) {
        // Outer dark ice bevel
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.moveTo(14, side * 16);
        ctx.lineTo(8, side * 42);
        ctx.lineTo(-14, side * 44);
        ctx.lineTo(-28, side * 26);
        ctx.lineTo(-16, side * 14);
        ctx.closePath();
        ctx.fill();

        // Mid glowing glacial plate
        ctx.fillStyle = iceDark;
        ctx.beginPath();
        ctx.moveTo(11, side * 18);
        ctx.lineTo(5, side * 38);
        ctx.lineTo(-12, side * 39);
        ctx.lineTo(-23, side * 25);
        ctx.lineTo(-14, side * 17);
        ctx.closePath();
        ctx.fill();

        // Crisp bright crystal facet
        ctx.fillStyle = iceMid;
        ctx.beginPath();
        ctx.moveTo(8, side * 20);
        ctx.lineTo(3, side * 34);
        ctx.lineTo(-10, side * 29);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = iceLight;
        ctx.beginPath();
        ctx.moveTo(6, side * 21);
        ctx.lineTo(2, side * 29);
        ctx.lineTo(-4, side * 24);
        ctx.closePath();
        ctx.fill();
      }

      // Central spine frost crest crystals
      for (const [cx, cw, ch] of [
        [-24, 9, 10],
        [-10, 12, 13],
        [4, 10, 11],
      ]) {
        ctx.fillStyle = ink;
        ctx.beginPath();
        ctx.moveTo(cx + cw, 0);
        ctx.lineTo(cx, -ch);
        ctx.lineTo(cx - cw, 0);
        ctx.lineTo(cx, ch);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = enraged ? '#E879F9' : '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(cx + cw * 0.72, 0);
        ctx.lineTo(cx, -ch * 0.68);
        ctx.lineTo(cx - cw * 0.72, 0);
        ctx.lineTo(cx, ch * 0.68);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ECFEFF';
        ctx.beginPath();
        ctx.arc(cx + 1, -1, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Thick snowy neck mane ruff
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(22, 0, 24, 29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = furMane;
    ctx.beginPath();
    ctx.ellipse(22, 0, 20.5, 25.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Roaring open fanged maw & broad bear snout
    if (jaw > 0.1 && !flash) {
      ctx.fillStyle = '#7F1D1D';
      ctx.beginPath();
      ctx.ellipse(46, 0, 12 + jaw * 8, 12 + jaw * 6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Glowing frost breath throat core when telegraphing/charging
      if (tele || charging) {
        ctx.fillStyle = enraged ? '#F5D0FE' : '#A5F3FC';
        ctx.beginPath();
        ctx.ellipse(47, 0, 7 + jaw * 5, 7 + jaw * 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sharp white canine fangs!
      ctx.fillStyle = '#FFFFFF';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(50, side * 12.5);
        ctx.lineTo(59, side * 8.2);
        ctx.lineTo(48, side * 7.2);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Rounded furry polar bear ears
    for (const side of [-1, 1]) {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(24, side * 21, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.arc(24, side * 21, 6.8, 0, Math.PI * 2);
      ctx.fill();
      if (!flash) {
        ctx.fillStyle = '#93C5FD';
        ctx.beginPath();
        ctx.arc(25, side * 21, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Broad royal Polar Bear skull
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(34, 0, 21.5, 21.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.ellipse(34, 0, 18.2, 18.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Extended stout bear muzzle
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(51, 0, 13.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = furMain;
    ctx.beginPath();
    ctx.ellipse(50, 0, 10.8, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!flash) {
      // Big dark leathery nose
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(57, 0, 5.2, 6.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(55.6, -2, 1.8, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Sleek jagged glacial War-King Crown seated neatly across brow ridge
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(28, -12.5);
      ctx.lineTo(22, -16);
      ctx.lineTo(26.5, -6.5);
      ctx.lineTo(19, -5.5);
      ctx.lineTo(25.5, 0);
      ctx.lineTo(19, 5.5);
      ctx.lineTo(26.5, 6.5);
      ctx.lineTo(22, 16);
      ctx.lineTo(28, 12.5);
      ctx.lineTo(33.5, 9.5);
      ctx.lineTo(33.5, -9.5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = iceMid;
      ctx.beginPath();
      ctx.moveTo(28.5, -10.2);
      ctx.lineTo(24.5, -13);
      ctx.lineTo(28, -5.2);
      ctx.lineTo(22, -4);
      ctx.lineTo(27.5, 0);
      ctx.lineTo(22, 4);
      ctx.lineTo(28, 5.2);
      ctx.lineTo(24.5, 13);
      ctx.lineTo(28.5, 10.2);
      ctx.lineTo(32, 7.6);
      ctx.lineTo(32, -7.6);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ECFEFF';
      ctx.beginPath();
      ctx.arc(30, 0, 2.9 + pulse * 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Fierce glowing aurora eyes + thick angry brow scar
      for (const side of [-1, 1]) {
        ctx.fillStyle = '#0B1D30';
        ctx.beginPath();
        ctx.arc(40.5, side * 9.5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyeCol;
        ctx.beginPath();
        ctx.arc(41.5, side * 9.5, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(42.5, side * 8.6, 1.3, 0, Math.PI * 2);
        ctx.fill();

        // Heavy angled angry eyebrow
        ctx.strokeStyle = '#0B1D30';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(36.5, side * 14);
        ctx.lineTo(44, side * 5.8);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawCrocodile(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number,
    isBoss: boolean,
    isAmbush = false
  ): void {
    // Articulated top-down crocodile/alligator with undulating tail & snapping toothed jaws!
    // King Snapjaw (isBoss) sports golden armored crown ridges, glowing amber eyes & swamp aura.
    const r = e.radius;
    const scale = isBoss ? 1.0 : isAmbush ? 0.56 : 0.48;
    const wag = Math.sin(time * (isBoss ? 6.5 : 8.5) + e.id) * 14;
    const jaw = Math.max(0, Math.min(1, e.jawOpen));
    const tele = e.state === 'telegraph';
    const enraged = isBoss && e.hp <= e.maxHp * 0.5;

    const bodyColor = flash
      ? '#FFFFFF'
      : isBoss
        ? enraged
          ? '#1F3A22'
          : '#1A4731'
        : isAmbush
          ? '#2F4E32'
          : '#3F6B36';
    const ridgeColor = flash
      ? '#FFFFFF'
      : isBoss
        ? '#F59E0B'
        : isAmbush
          ? '#1E3520'
          : '#2A4B23';
    const outline = flash ? '#FFFFFF' : '#0E1F14';

    ctx.save();
    ctx.scale(scale, scale);

    // Murky emerald aura ring beneath King Snapjaw
    if (isBoss && !flash) {
      const pulse = Math.sin(time * 8) * 3;
      ctx.fillStyle = enraged
        ? 'rgba(163, 230, 53, 0.22)'
        : tele
          ? 'rgba(250, 204, 21, 0.24)'
          : 'rgba(52, 211, 153, 0.14)';
      ctx.beginPath();
      ctx.ellipse(-6, 0, 68 + pulse, 44 + pulse * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Undulating segmented tail
    ctx.strokeStyle = outline;
    ctx.lineWidth = isBoss ? 25 : 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-48, wag * 0.7, -86, -wag);
    ctx.stroke();

    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = isBoss ? 18 : 16;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-48, wag * 0.7, -86, -wag);
    ctx.stroke();

    // Tail spine spikes for King Snapjaw
    if (isBoss && !flash) {
      ctx.fillStyle = ridgeColor;
      for (const t of [0.22, 0.45, 0.68, 0.88]) {
        const tx = -18 * (1 - t) * (1 - t) + 2 * (-48) * (1 - t) * t + (-86) * t * t;
        const ty = 2 * wag * 0.7 * (1 - t) * t + (-wag) * t * t;
        ctx.beginPath();
        ctx.arc(tx, ty, 5.2 * (1 - t * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Four swimming webbed legs
    const legSwing = Math.sin(time * 9 + e.id) * 4;
    const legs: Array<[number, number, number]> = [
      [10, -25 + legSwing * 0.5, -0.4],
      [10, 25 - legSwing * 0.5, 0.4],
      [-18, -23 - legSwing * 0.5, -0.7],
      [-18, 23 + legSwing * 0.5, 0.7],
    ];
    for (const [lx, ly, lr] of legs) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(lr);
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.ellipse(0, 0, isBoss ? 16 : 14, isBoss ? 8.5 : 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, isBoss ? 12.5 : 11, isBoss ? 6 : 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Thick armored torso
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.ellipse(-4, 0, isBoss ? 35 : 32, isBoss ? 24.5 : 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(-4, 0, isBoss ? 30.5 : 28, isBoss ? 20.5 : 18.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dorsal scute armor spikes (gilded royal armor plates for King Snapjaw!)
    if (!flash) {
      for (const sx of [-24, -12, 0, 12]) {
        if (isBoss) {
          ctx.fillStyle = '#0E1F14';
          ctx.beginPath();
          ctx.roundRect(sx - 5.5, -13, 11, 26, 4);
          ctx.fill();
          ctx.fillStyle = ridgeColor;
          ctx.beginPath();
          ctx.roundRect(sx - 3.6, -10.5, 7.2, 21, 3);
          ctx.fill();
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(sx, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = ridgeColor;
          ctx.beginPath();
          ctx.arc(sx, 0, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Animated snapping jaws (lower + upper snout split by jaw angle!)
    const mouthAngle = 0.08 + jaw * 0.46;
    if (jaw > 0.08 && !flash) {
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(56, -Math.sin(mouthAngle) * 40);
      ctx.lineTo(56, Math.sin(mouthAngle) * 40);
      ctx.closePath();
      ctx.fill();
    }

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(16, side * 3);
      ctx.rotate(side * mouthAngle);
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.roundRect(-2, -6.8, isBoss ? 47 : 44, 13.6, 6);
      ctx.fill();
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(0, -4.6, isBoss ? 43 : 40, 9.2, 5);
      ctx.fill();

      // Sharp white jagged teeth along inside edge!
      if (!flash && jaw > 0.05) {
        ctx.fillStyle = '#FEFCE8';
        for (let tx = 10; tx <= (isBoss ? 38 : 34); tx += 7.5) {
          ctx.beginPath();
          ctx.moveTo(tx - 2.6, -side * 3.5);
          ctx.lineTo(tx, -side * 10.5);
          ctx.lineTo(tx + 2.6, -side * 3.5);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Golden alligator king crown crest on King Snapjaw's brow
    if (isBoss && !flash) {
      ctx.fillStyle = '#0E1F14';
      ctx.beginPath();
      ctx.moveTo(13, -12);
      ctx.lineTo(4, -15);
      ctx.lineTo(10, -5);
      ctx.lineTo(1, 0);
      ctx.lineTo(10, 5);
      ctx.lineTo(4, 15);
      ctx.lineTo(13, 12);
      ctx.lineTo(18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(12.5, -9);
      ctx.lineTo(6.5, -11.5);
      ctx.lineTo(11, -3.5);
      ctx.lineTo(4.5, 0);
      ctx.lineTo(11, 3.5);
      ctx.lineTo(6.5, 11.5);
      ctx.lineTo(12.5, 9);
      ctx.lineTo(15.5, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Bulging fierce glowing yellow/amber reptile eyes
    if (!flash) {
      for (const side of [-1, 1]) {
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(16, side * 12.5, isBoss ? 7.2 : 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isBoss ? (enraged ? '#FB923C' : '#FDE047') : '#FEF08A';
        ctx.beginPath();
        ctx.arc(16.6, side * 12.5, isBoss ? 5.2 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141414';
        ctx.fillRect(16, side * 12.5 - 2.8, 2.3, 5.6);
      }
    }

    ctx.restore();
    void r;
  }

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: GameEngine['world']['projectiles']
  ): void {
    for (let i = 0; i < projectiles.length; i++) {
      const pr = projectiles[i];
      ctx.save();
      const angle = Math.atan2(pr.vy, pr.vx);
      ctx.translate(pr.x, pr.y);
      ctx.rotate(angle);

      if (pr.fromPlayer) {
        const isBroad = Boolean(pr.isBroadside);
        const isCrit = Boolean(pr.isCrit);
        ctx.fillStyle = isBroad
          ? 'rgba(253, 224, 71, 0.48)'
          : isCrit
            ? 'rgba(251, 146, 60, 0.44)'
            : 'rgba(253, 224, 130, 0.35)';
        ctx.beginPath();
        ctx.ellipse(isBroad ? -10 : -6, 0, isBroad ? 20 : isCrit ? 15 : 12, isBroad ? 9 : isCrit ? 7.2 : 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isBroad ? '#3B1E04' : isCrit ? '#451A03' : '#4A2E07';
        ctx.beginPath();
        ctx.ellipse(0, 0, isBroad ? 13 : isCrit ? 11.2 : 9.5, isBroad ? 9.2 : isCrit ? 7.6 : 6.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isBroad ? '#FDE047' : isCrit ? '#FB923C' : '#FDE68A';
        ctx.beginPath();
        ctx.ellipse(1, 0, isBroad ? 10 : isCrit ? 8.6 : 7.2, isBroad ? 6.8 : isCrit ? 5.4 : 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(2.5, -0.5, isBroad ? 5.2 : isCrit ? 4.4 : 3.5, isBroad ? 3.2 : 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // High-contrast enemy cannonball (Cove), venom orb (Swamp), or faceted crystal frost spear (Arctic)
        const isArcticShot = Boolean(pr.isArctic);
        const isSwampShot = Boolean(pr.isSwamp) && !isArcticShot;
        if (isArcticShot) {
          ctx.fillStyle = 'rgba(56, 189, 248, 0.42)';
          ctx.beginPath();
          ctx.moveTo(pr.radius + 4, 0);
          ctx.lineTo(-pr.radius * 2.8, -pr.radius * 0.72);
          ctx.lineTo(-pr.radius * 2.2, 0);
          ctx.lineTo(-pr.radius * 2.8, pr.radius * 0.72);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#082F49';
          ctx.beginPath();
          ctx.moveTo(pr.radius + 6, 0);
          ctx.lineTo(-1, -pr.radius - 1.5);
          ctx.lineTo(-pr.radius - 4.5, 0);
          ctx.lineTo(-1, pr.radius + 1.5);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#22D3EE';
          ctx.beginPath();
          ctx.moveTo(pr.radius + 3.5, 0);
          ctx.lineTo(-1, -pr.radius + 0.5);
          ctx.lineTo(-pr.radius - 2, 0);
          ctx.lineTo(-1, pr.radius - 0.5);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#ECFEFF';
          ctx.beginPath();
          ctx.moveTo(pr.radius + 1.5, 0);
          ctx.lineTo(-1, -pr.radius * 0.48);
          ctx.lineTo(-pr.radius * 0.7, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = isSwampShot
            ? 'rgba(132, 204, 22, 0.4)'
            : 'rgba(239, 68, 68, 0.4)';
          ctx.beginPath();
          ctx.ellipse(-7, 0, 16, 8, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isSwampShot ? '#142913' : '#1F1010';
          ctx.beginPath();
          ctx.arc(0, 0, pr.radius + 2.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isSwampShot ? '#84CC16' : '#EF4444';
          ctx.beginPath();
          ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isSwampShot ? '#FEF9C3' : '#FDE047';
          ctx.beginPath();
          ctx.arc(1.5, -1, pr.radius * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: Player,
    worldId: WorldId,
    cosmetics: BoatCosmetics,
    showDiegeticArc: boolean,
    time: number,
    combo = 1,
    comboProgress = 0,
    broadsideReady = false,
    effectiveDashCooldown = PLAYER_CONSTANTS.dashCooldown,
    twinCannonRank = 0
  ): void {
    // Rotating golden compass halo when Harbor Broadside barrage is charged and ready
    if (showDiegeticArc && broadsideReady) {
      const pulse = 0.72 + Math.sin(time * 7) * 0.24;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(time * 1.4);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse * 0.72})`;
      ctx.lineWidth = 2.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 34 + Math.sin(time * 6) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const r = 34 + Math.sin(time * 6) * 2;
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Diegetic Wake Dash recharge arc right underneath the pirate sloop
    if (showDiegeticArc && p.dashCooldown > 0) {
      const ratio = Math.max(0, Math.min(1, 1 - p.dashCooldown / Math.max(0.2, effectiveDashCooldown)));
      ctx.save();
      ctx.strokeStyle = 'rgba(232, 248, 245, 0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 29, -Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();

      ctx.strokeStyle = '#FDE68A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 29, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle glowing world-space combo chain arc orbiting around the player hull
    if (showDiegeticArc && combo > 1 && comboProgress > 0.01) {
      const tier = getComboTier(combo);
      const start = -Math.PI * 0.5;
      const end = start + Math.PI * 2 * comboProgress;
      const arcR = 40;
      ctx.save();
      // Soft halo under arc
      ctx.strokeStyle = tier.color;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 6.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(p.x, p.y, arcR, start, end);
      ctx.stroke();

      // Crisp bright progress rim
      ctx.globalAlpha = 0.88;
      ctx.strokeStyle = tier.endColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, arcR, start, end);
      ctx.stroke();

      // Glowing spark flare at the leading tip of the world-space arc
      const tx = p.x + Math.cos(end) * arcR;
      const ty = p.y + Math.sin(end) * arcR;
      const pulse = 3.8 + Math.sin(time * 16) * 1.1;
      ctx.globalAlpha = 0.65;
      ctx.fillStyle = tier.color;
      ctx.beginPath();
      ctx.arc(tx, ty, pulse * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(tx, ty, pulse * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.invulnTimer > 0 && p.dashTimer <= 0 && Math.floor(time * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    const flash = p.hitFlashTimer > 0;
    const dashing = p.dashTimer > 0;

    // Soft cast shadow
    ctx.save();
    ctx.translate(5, 7);
    ctx.rotate(p.angle);
    ctx.scale(p.squashX, p.squashY);
    ctx.fillStyle = 'rgba(7, 26, 28, 0.42)';
    ctx.beginPath();
    ctx.moveTo(27, 0);
    ctx.quadraticCurveTo(8, 15.5, -19, 13);
    ctx.lineTo(-21, -13);
    ctx.quadraticCurveTo(8, -15.5, 27, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Player Corsair Pirate Sloop hull
    ctx.save();
    ctx.rotate(p.angle);
    ctx.scale(p.squashX, p.squashY);

    if (dashing) {
      // Outer translucent sea-foam bow wave chevron
      ctx.fillStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.beginPath();
      ctx.moveTo(39, 0);
      ctx.quadraticCurveTo(10, 21, -33, 24);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-33, -24);
      ctx.quadraticCurveTo(10, -21, 39, 0);
      ctx.closePath();
      ctx.fill();

      // Inner bright sunlit slipstream edge
      ctx.fillStyle = 'rgba(255, 251, 235, 0.72)';
      ctx.beginPath();
      ctx.moveTo(33, 0);
      ctx.quadraticCurveTo(10, 14, -27, 15);
      ctx.lineTo(-18, 0);
      ctx.lineTo(-27, -15);
      ctx.quadraticCurveTo(10, -14, 33, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Player Corsair Pirate Sloop hull (customized via BoatCosmetics)
    drawBoatHullAndRig(ctx, cosmetics, time, {
      flash,
      speedBoost: p.speedTimer > 0,
    });

    ctx.restore();

    // Subtle brass aim dots when playing (fan to match actual Twin Broadsides & Triple Shot volley!)
    if (showDiegeticArc) {
      ctx.save();
      ctx.rotate(p.aimAngle);
      ctx.fillStyle =
        p.multiShotTimer > 0 ? 'rgba(253, 186, 116, 0.72)' : 'rgba(253, 224, 130, 0.55)';
      const aimOffsets = getVolleyOffsets(p.multiShotTimer > 0, twinCannonRank);
      for (const ao of aimOffsets) {
        ctx.save();
        ctx.rotate(ao);
        ctx.beginPath();
        ctx.arc(36, 0, 2, 0, Math.PI * 2);
        ctx.arc(48, 0, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // Rotating brass swivel cannon turret
    ctx.save();
    ctx.rotate(p.aimAngle);
    const recoilOffset = -p.fireRecoil * 4.5;
    if (p.multiShotTimer > 0) {
      // Glowing side mini-barrels for Triple-Shot mode
      ctx.fillStyle = '#FB923C';
      ctx.beginPath();
      ctx.arc(10, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1F2937';
      ctx.save();
      ctx.rotate(-0.19);
      ctx.fillRect(4 + recoilOffset, -7.2, 15, 4.4);
      ctx.restore();
      ctx.save();
      ctx.rotate(0.19);
      ctx.fillRect(4 + recoilOffset, 2.8, 15, 4.4);
      ctx.restore();
    }
    const trim = getTrimOption(cosmetics.trim);
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(4 + recoilOffset, -4, 17, 8);
    ctx.fillStyle = p.multiShotTimer > 0 ? '#FDBA74' : trim.metal;
    ctx.fillRect(6 + recoilOffset, -2.3, 13, 4.6);

    if (p.fireRecoil > 0.45) {
      ctx.fillStyle = p.multiShotTimer > 0 ? '#FED7AA' : '#FEF9C3';
      ctx.beginPath();
      ctx.ellipse(25 + recoilOffset, 0, 8 * p.fireRecoil, 5 * p.fireRecoil, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#24353D';
    ctx.beginPath();
    ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim.metal;
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim.highlight;
    ctx.beginPath();
    ctx.arc(-1.2, -1.2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Luminous rotating aqua invincibility shield dome
    if (p.shieldTimer > 0) {
      const warnBlink = p.shieldTimer < 1.8 ? (Math.sin(time * 20) > 0 ? 0.95 : 0.4) : 1;
      const pulse = 1 + Math.sin(time * 6) * 0.04;
      const r = 34 * pulse;
      ctx.save();
      ctx.globalAlpha = warnBlink;

      // Soft inner dome glow
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Crisp outer rim
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating segmented shimmer arcs
      ctx.rotate(time * 2.1);
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const start = i * ((Math.PI * 2) / 3);
        ctx.beginPath();
        ctx.arc(0, 0, r - 4, start, start + 0.72);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Visible swirling venom / frost slow ring when bitten by viper or frost serpent
    if (p.slowTimer > 0) {
      ctx.save();
      ctx.rotate(-time * 3.1);
      ctx.strokeStyle =
        worldId === 'arctic' ? 'rgba(56, 189, 248, 0.85)' : 'rgba(74, 222, 128, 0.78)';
      ctx.lineWidth = 3.2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 29, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    engine: GameEngine,
    layer: 'wake' | 'fg'
  ): void {
    const list = engine.particles;
    ctx.save();
    for (let i = 0; i < list.length; i++) {
      const pt = list[i];
      if (!pt.active) continue;
      const isUnderlay = pt.kind === 'wake' || pt.kind === 'ring';
      if (layer === 'wake' && !isUnderlay) continue;
      if (layer === 'fg' && isUnderlay) continue;

      const t = 1 - pt.life / pt.maxLife;
      const size = pt.size + (pt.endSize - pt.size) * t;
      const alpha = pt.alpha * (1 - t);
      if (alpha <= 0.01) continue;

      ctx.globalAlpha = alpha;
      if (pt.kind === 'ring') {
        const rr = Math.max(1, size);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1, 4.2 * (1 - t));
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, rr, 0, Math.PI * 2);
        ctx.stroke();
        if (rr > 14) {
          ctx.globalAlpha = alpha * 0.55;
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = Math.max(0.8, 1.5 * (1 - t));
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, rr * 0.88, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (pt.kind === 'bubble') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, size), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pt.x - size * 0.3, pt.y - size * 0.3, Math.max(0.6, size * 0.24), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'droplet') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.atan2(pt.vy, pt.vx));
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(size * 1.6, 0);
        ctx.quadraticCurveTo(0, size * 0.72, -size * 1.2, 0);
        ctx.quadraticCurveTo(0, -size * 0.72, size * 1.6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(size * 0.35, -size * 0.14, Math.max(0.6, size * 0.26), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pt.kind === 'smoke') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, size), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'debris') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = '#1C1410';
        ctx.fillRect(-size * 1.25 - 1, -size * 0.38 - 1, size * 2.5 + 2, size * 0.76 + 2);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-size * 1.25, -size * 0.38, size * 2.5, size * 0.76);
        ctx.restore();
      } else if (pt.kind === 'flash') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        for (let s = 0; s < 12; s++) {
          const r = s % 2 === 0 ? size * 1.35 : size * 0.48;
          const a = (s * Math.PI) / 6;
          if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (pt.kind === 'confetti') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(-size * 0.9, -size * 0.45, size * 1.8, size * 0.9);
        ctx.restore();
      } else if (pt.kind === 'star') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        for (let s = 0; s < 8; s++) {
          const r = s % 2 === 0 ? size * 1.25 : size * 0.42;
          const a = (s * Math.PI) / 4;
          if (s === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (pt.kind === 'spark') {
        ctx.save();
        ctx.fillStyle = pt.color;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.atan2(pt.vy, pt.vx));
        ctx.fillRect(-size * 1.3, -size * 0.45, size * 2.6, size * 0.9);
        ctx.restore();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.5, size), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const list = engine.floatingTexts;
    for (let i = 0; i < list.length; i++) {
      const ft = list[i];
      if (!ft.active) continue;
      const t = 1 - ft.life / ft.maxLife;
      const alpha = t < 0.72 ? 1 : (1 - t) / 0.28;
      const pop = t < 0.16 ? 0.6 + (t / 0.16) * 0.68 : t < 0.3 ? 1.28 - ((t - 0.16) / 0.14) * 0.28 : 1;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(ft.x, ft.y);
      ctx.rotate(ft.tilt * (1 - t));
      ctx.scale(pop, pop);
      ctx.font = `400 ${Math.round(19 * ft.scale)}px "Paytone One", "Rubik", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(7, 28, 38, 0.94)';
      ctx.lineWidth = 5.2;
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, 0, 1.5);
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  private drawFireflies(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    wall: number,
    time: number
  ): void {
    // Soft glowing marsh fireflies drifting over the Bayou Swamp
    for (let i = 0; i < 8; i++) {
      const fx = wall + 90 + ((i * 157 + 60) % (width - wall * 2 - 180)) + Math.sin(time * 0.9 + i * 2.1) * 28;
      const fy = wall + 75 + ((i * 113 + 45) % (height - wall * 2 - 150)) + Math.cos(time * 0.7 + i * 1.6) * 22;
      const glow = 0.35 + Math.sin(time * 3.1 + i * 1.9) * 0.3;
      if (glow <= 0.1) continue;
      ctx.fillStyle = `rgba(217, 249, 157, ${glow * 0.35})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(254, 252, 232, ${glow})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGulls(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    time: number
  ): void {
    const gulls = [
      { cx: width * 0.36, cy: height * 0.36, r: 220, speed: 0.24, phase: 0.4 },
      { cx: width * 0.68, cy: height * 0.58, r: 190, speed: -0.19, phase: 2.6 },
    ];
    for (const g of gulls) {
      const a = time * g.speed + g.phase;
      const x = g.cx + Math.cos(a) * g.r;
      const y = g.cy + Math.sin(a) * g.r * 0.68;
      const heading = Math.atan2(
        Math.cos(a) * g.r * 0.68 * g.speed,
        -Math.sin(a) * g.r * g.speed
      );
      const wing = Math.sin(time * 5.2 + g.phase) * 3.2;

      ctx.save();
      ctx.translate(x + 28, y + 36);
      ctx.rotate(heading);
      ctx.strokeStyle = 'rgba(7, 36, 48, 0.14)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -10 + wing);
      ctx.quadraticCurveTo(3, -3, 0, 0);
      ctx.quadraticCurveTo(3, 3, -4, 10 - wing);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);
      ctx.strokeStyle = 'rgba(248, 252, 251, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -11 + wing);
      ctx.quadraticCurveTo(3, -4, 0, 0);
      ctx.quadraticCurveTo(3, 4, -5, 11 - wing);
      ctx.stroke();
      ctx.restore();
    }
  }
}
