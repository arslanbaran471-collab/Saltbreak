import { GameEngine } from './engine';
import { getComboTier, isBossKind, PLAYER_CONSTANTS } from './rules';
import { Enemy, HazardZone, Pickup, Player, WorldId } from './types';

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
      if (worldId === 'swamp') {
        this.paintSwampBackdrop(bctx, width, height, wall);
      } else {
        this.paintCoveBackdrop(bctx, width, height, wall);
      }
    }
    this.backdropCanvas = c;
    this.backdropKey = key;
    return c;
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
        targetScale = Math.min(0.95, pScaleY * 0.56, Math.max(fitScale, cssWidth / 560));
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
    ctx.fillStyle = isSwamp ? '#113026' : '#0C4658';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    // Subtle outer swell lines
    ctx.save();
    ctx.strokeStyle = isSwamp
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
    ctx.restore();

    // Camera trauma shake
    const shakeMag = w.trauma * w.trauma * 11;
    const shakeX = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() * 2 - 1) * shakeMag : 0;

    ctx.save();
    ctx.translate(offsetX + shakeX, offsetY + shakeY);
    ctx.scale(scale, scale);

    const backdrop = this.ensureBackdrop(w.worldId, arena.width, arena.height, arena.wallThickness);
    ctx.drawImage(backdrop, 0, 0);

    this.drawAnimatedWaterDetails(ctx, w.worldId, arena.width, arena.height, arena.wallThickness, w.time);
    this.drawCornerLanterns(ctx, w.worldId, arena.width, arena.height, arena.wallThickness, w.time);
    this.drawHazards(ctx, w.hazards, w.worldId, w.time, 'ground');
    this.drawParticles(ctx, engine, 'wake');
    this.drawDashAfterimages(ctx, engine);
    this.drawPickups(ctx, w.pickups, w.worldId, w.time);
    this.drawEnemyTelegraphs(ctx, w.enemies);
    this.drawEnemies(ctx, w.enemies, w.worldId, w.time);
    this.drawProjectiles(ctx, w.projectiles);
    this.drawPlayer(
      ctx,
      w.player,
      w.phase === 'playing',
      w.time,
      w.combo,
      w.combo > 1 ? Math.max(0, Math.min(1, w.comboTimer / PLAYER_CONSTANTS.comboDuration)) : 0
    );
    this.drawHazards(ctx, w.hazards, w.worldId, w.time, 'air');
    this.drawParticles(ctx, engine, 'fg');
    this.drawFloatingTexts(ctx, engine);
    if (isSwamp) {
      this.drawFireflies(ctx, arena.width, arena.height, arena.wallThickness, w.time);
    } else {
      this.drawGulls(ctx, arena.width, arena.height, w.time);
    }

    ctx.restore();

    // Off-screen threat arrows when zoomed in on portrait mobile/tablet
    if (w.phase === 'playing' && scaledW > cssWidth + 10) {
      this.drawOffscreenIndicators(ctx, w.enemies, w.worldId, offsetX, offsetY, scale, cssWidth, cssHeight, scaledH, w.time);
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
      ctx.fillStyle = isBoss ? '#F0B446' : worldId === 'swamp' ? '#A3E635' : '#E65345';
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
    ctx.save();
    ctx.strokeStyle = isSwamp
      ? 'rgba(190, 242, 100, 0.06)'
      : 'rgba(218, 250, 248, 0.08)';
    ctx.lineWidth = 3;
    const step = 88;
    const drift = (time * (isSwamp ? 9 : 14)) % step;
    for (let y = wall + 12 + drift; y < height - wall - 12; y += step) {
      ctx.beginPath();
      for (let x = wall + 8; x <= width - wall - 8; x += 64) {
        const yy = y + Math.sin(x * 0.014 + time * 1.1 + y * 0.025) * 4.5;
        if (x === wall + 8) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }

    // Glints or drifting marsh bubbles
    if (!isSwamp) {
      ctx.fillStyle = 'rgba(244, 254, 252, 0.16)';
      for (let i = 0; i < 12; i++) {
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
      for (let i = 0; i < 6; i++) {
        const bx = wall + 90 + ((i * 181 + 37) % (width - wall * 2 - 180));
        const by = wall + 80 + ((i * 127 + 61) % (height - wall * 2 - 160));
        const phase = (time * 0.55 + i * 0.31) % 1;
        ctx.beginPath();
        ctx.arc(bx, by, 3 + phase * 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Shoreline foam / moss ripple pulse
    const foamPulse = 4.2 + Math.sin(time * 2.0) * 1.6;
    ctx.strokeStyle = isSwamp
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

  private drawCornerLanterns(
    ctx: CanvasRenderingContext2D,
    worldId: WorldId,
    width: number,
    height: number,
    wall: number,
    time: number
  ): void {
    const isSwamp = worldId === 'swamp';
    const corners = [
      { x: wall * 0.5, y: wall * 0.5 },
      { x: width - wall * 0.5, y: wall * 0.5 },
      { x: wall * 0.5, y: height - wall * 0.5 },
      { x: width - wall * 0.5, y: height - wall * 0.5 },
    ];
    for (let i = 0; i < corners.length; i++) {
      const c = corners[i];
      const haloR = 28 + Math.sin(time * 2.1 + i * 1.5) * 4;
      ctx.fillStyle = isSwamp
        ? 'rgba(217, 249, 157, 0.2)'
        : 'rgba(253, 224, 130, 0.16)';
      ctx.beginPath();
      ctx.arc(c.x, c.y, haloR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSwamp ? '#2D271E' : '#36454C';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSwamp ? '#D9F99D' : '#E8B04B';
      ctx.beginPath();
      ctx.arc(c.x, c.y, 8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFBE6';
      ctx.beginPath();
      ctx.arc(c.x - 2, c.y - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawDashAfterimages(ctx: CanvasRenderingContext2D, engine: GameEngine): void {
    const list = engine.dashAfterimages;
    for (let i = 0; i < list.length; i++) {
      const img = list[i];
      if (!img.active) continue;
      const ratio = img.life / img.maxLife;
      ctx.save();
      ctx.globalAlpha = ratio * 0.42;
      ctx.translate(img.x, img.y);
      ctx.rotate(img.angle);
      ctx.fillStyle = '#FDE68A';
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
    for (let i = 0; i < hazards.length; i++) {
      const hz = hazards[i];
      if (pass === 'ground') {
        ctx.save();
        if (!hz.exploded) {
          const progress = 1 - Math.max(0, hz.telegraphTimer / hz.telegraphDuration);
          ctx.fillStyle = isSwamp
            ? `rgba(163, 230, 53, ${0.14 + progress * 0.24})`
            : `rgba(230, 83, 69, ${0.14 + progress * 0.25})`;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = isSwamp ? '#A3E635' : '#E65345';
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

          ctx.fillStyle = isSwamp ? '#84CC16' : '#E65345';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF5D1';
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const fade = Math.max(0, hz.activeTimer / 0.24);
          ctx.fillStyle = isSwamp
            ? `rgba(217, 249, 157, ${fade * 0.72})`
            : `rgba(255, 245, 235, ${fade * 0.7})`;
          ctx.beginPath();
          ctx.arc(hz.x, hz.y, hz.radius * (1.08 - fade * 0.14), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (!hz.exploded) {
        // Arcing iron cannonball (Cove) or glowing spore glob (Swamp)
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
        ctx.fillStyle = isSwamp ? '#365314' : '#1E293B';
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isSwamp ? '#A3E635' : '#F97316';
        ctx.beginPath();
        ctx.arc(2.5, -2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FEF3C7';
        ctx.beginPath();
        ctx.arc(1.5, -3, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawEnemyTelegraphs(ctx: CanvasRenderingContext2D, enemies: Enemy[]): void {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if ((e.kind === 'rammer' || isBossKind(e.kind)) && e.state === 'telegraph') {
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
        const spec = 0.56;
        const progress = 1 - Math.max(0, e.stateTimer / spec);

        ctx.strokeStyle = `rgba(251, 146, 60, ${0.18 + progress * 0.34})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(e.x + Math.cos(e.angle) * (e.radius + 6), e.y + Math.sin(e.angle) * (e.radius + 6));
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (e.kind === 'drifter' && e.state === 'telegraph') {
        // Short fierce lunge dart arrow before raider/croc snaps forward
        ctx.save();
        const len = 115;
        const ex = e.x + e.chargeDirX * len;
        const ey = e.y + e.chargeDirY * len;
        ctx.strokeStyle = 'rgba(253, 224, 130, 0.36)';
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.strokeStyle = '#FEF08A';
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
        const blastR = 96;
        const progress = 1 - Math.max(0, e.stateTimer / 0.65);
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
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.34)';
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
        if (!isSwamp) {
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

      // Soft cast shadow
      ctx.fillStyle = 'rgba(7, 26, 28, 0.36)';
      ctx.beginPath();
      ctx.ellipse(5, 7, e.radius * 1.1, e.radius * 0.85, e.angle, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(e.angle);

      if (e.kind === 'boss_galleon') {
        this.drawBossGalleon(ctx, e, flash, time);
      } else if (e.kind === 'boss_croc') {
        this.drawCrocodile(ctx, e, flash, time, true);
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
    // Captain Ironbeard's colossal Flagship Galleon!
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const charging = e.state === 'attack';

    if (charging) {
      ctx.fillStyle = 'rgba(253, 224, 130, 0.45)';
      ctx.beginPath();
      ctx.moveTo(-r + 4, 0);
      ctx.lineTo(-r - 36, 26);
      ctx.lineTo(-r - 36, -26);
      ctx.closePath();
      ctx.fill();
    }

    // Golden bowsprit & ram
    ctx.strokeStyle = flash ? '#FFFFFF' : '#EAB308';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(r * 0.65, 0);
    ctx.lineTo(r + 22, 0);
    ctx.stroke();

    // Heavy black-iron outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#160E0A';
    ctx.beginPath();
    ctx.moveTo(r + 10, 0);
    ctx.quadraticCurveTo(r * 0.35, r * 0.85, -r + 4, r * 0.72);
    ctx.lineTo(-r - 4, r * 0.56);
    ctx.lineTo(-r - 4, -r * 0.56);
    ctx.lineTo(-r + 4, -r * 0.72);
    ctx.quadraticCurveTo(r * 0.35, -r * 0.85, r + 10, 0);
    ctx.closePath();
    ctx.fill();

    // Dark mahogany broad hull
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#991B1B' : '#5C311B';
    ctx.beginPath();
    ctx.moveTo(r + 4, 0);
    ctx.quadraticCurveTo(r * 0.3, r * 0.72, -r + 6, r * 0.6);
    ctx.lineTo(-r + 1, r * 0.46);
    ctx.lineTo(-r + 1, -r * 0.46);
    ctx.lineTo(-r + 6, -r * 0.6);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.72, r + 4, 0);
    ctx.closePath();
    ctx.fill();

    if (!flash) {
      // Gold stern trim balcony
      ctx.fillStyle = '#D97706';
      ctx.fillRect(-r + 1, -r * 0.46, 11, r * 0.92);
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(-r + 2, -16, 4.5, 0, Math.PI * 2);
      ctx.arc(-r + 2, 16, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Side broadside cannons (3 per side)
      ctx.fillStyle = '#1E293B';
      for (const cx of [-16, 0, 16]) {
        ctx.fillRect(cx - 3.5, -r * 0.78, 7, 10);
        ctx.fillRect(cx - 3.5, r * 0.78 - 10, 7, 10);
      }

      // Twin fuller billowing black/crimson skull sails
      const billow = 12 + Math.sin(time * 4.5) * 2.2;
      for (const mx of [-15, 13]) {
        const halfW = mx > 0 ? 27 : 34;
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.moveTo(mx, -halfW);
        ctx.quadraticCurveTo(mx + billow + 10, 0, mx, halfW);
        ctx.quadraticCurveTo(mx - 4, 0, mx, -halfW);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#DC2626';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Skull mark on fore & main sail
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(mx + billow * 0.45 + 1.5, 0, mx > 0 ? 5.2 : 6.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#18181B';
        ctx.beginPath();
        ctx.arc(mx + billow * 0.45 + 2.8, -2, 1.4, 0, Math.PI * 2);
        ctx.arc(mx + billow * 0.45 + 2.8, 2, 1.4, 0, Math.PI * 2);
        ctx.fill();

        // Mast cap
        ctx.fillStyle = '#EAB308';
        ctx.beginPath();
        ctx.arc(mx, 0, 4.5, 0, Math.PI * 2);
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
    // Mossy log raft with puffing spore bulb cannon
    const tele = e.state === 'telegraph';
    const r = e.radius;
    ctx.fillStyle = flash ? '#FFFFFF' : '#241C13';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#4E5B32';
    ctx.beginPath();
    ctx.arc(0, 0, r - 2.5, 0, Math.PI * 2);
    ctx.fill();

    const puff = tele ? 1 + Math.sin(time * 24) * 0.2 : 1;
    ctx.save();
    ctx.scale(puff, puff);
    ctx.fillStyle = flash ? '#FFFFFF' : '#365314';
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#FEF08A' : '#A3E635';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawSwampSpitter(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number
  ): void {
    // Bayou Venom Spitter: mossy snapping turtle with glowing lime venom sac & snout
    const r = e.radius;
    const tele = e.state === 'telegraph';

    // Flippers
    ctx.fillStyle = flash ? '#FFFFFF' : '#1E3A24';
    for (const [fx, fy, rot] of [
      [8, -r * 0.85, -0.45],
      [8, r * 0.85, 0.45],
      [-9, -r * 0.78, -0.8],
      [-9, r * 0.78, 0.8],
    ]) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Dark shell outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#112214';
    ctx.beginPath();
    ctx.ellipse(-1, 0, r + 1.5, r * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mossy armored shell
    ctx.fillStyle = flash ? '#FFFFFF' : '#3A5E31';
    ctx.beginPath();
    ctx.ellipse(-1, 0, r - 1.5, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forward venom snout
    ctx.fillStyle = flash ? '#FFFFFF' : '#112214';
    ctx.beginPath();
    ctx.roundRect(r * 0.55, -7, 13, 14, 5);
    ctx.fill();
    ctx.fillStyle = flash ? '#FFFFFF' : '#4D7C0F';
    ctx.beginPath();
    ctx.roundRect(r * 0.55, -5, 11, 10, 4);
    ctx.fill();

    if (!flash) {
      // Glowing pulsating venom sac on back
      const sacScale = tele ? 1.2 + Math.sin(time * 28) * 0.16 : 1 + Math.sin(time * 4 + e.id) * 0.06;
      ctx.save();
      ctx.scale(sacScale, sacScale);
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.arc(-2, 0, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = tele ? '#FEF08A' : '#ECFCCB';
      ctx.beginPath();
      ctx.arc(0, -2, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Eyes
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(r * 0.72, -4.2, 2.2, 0, Math.PI * 2);
      ctx.arc(r * 0.72, 4.2, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Telegraph venom charge bubble at snout tip
      if (tele) {
        const pulse = 5 + Math.sin(time * 30) * 2;
        ctx.fillStyle = 'rgba(163, 230, 53, 0.55)';
        ctx.beginPath();
        ctx.arc(r + 8, 0, pulse + 4, 0, Math.PI * 2);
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
    // Bloated Toxic Gas Toad / Pustule Raft swelling wildly before popping
    const r = e.radius;
    const tele = e.state === 'telegraph';
    const swell = tele ? 1.1 + Math.sin(time * 32) * 0.16 : 1 + Math.sin(time * 6 + e.id) * 0.06;

    ctx.save();
    ctx.scale(swell, swell);

    ctx.fillStyle = flash ? '#FFFFFF' : '#132411';
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#D9F99D' : '#3F6212';
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    ctx.fill();

    if (!flash) {
      // Glowing volatile toxic pustules
      for (const [bx, by, br] of [
        [-5, -5, 5.5],
        [-5, 5, 5],
        [4, 0, 7.2],
      ]) {
        ctx.fillStyle = tele ? '#FEF08A' : '#A3E635';
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(bx - 1.5, by - 1.5, br * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glowing eyes
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.arc(r * 0.58, -5.5, 2.5, 0, Math.PI * 2);
      ctx.arc(r * 0.58, 5.5, 2.5, 0, Math.PI * 2);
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
    // Hulking Armored Bayou Snap-Turtle with spiked moss carapace & 3 venom ports
    const r = e.radius;
    const tele = e.state === 'telegraph';

    // Heavy flippers
    ctx.fillStyle = flash ? '#FFFFFF' : '#142917';
    for (const [fx, fy, rot] of [
      [11, -r * 0.85, -0.4],
      [11, r * 0.85, 0.4],
      [-12, -r * 0.82, -0.8],
      [-12, r * 0.82, 0.8],
    ]) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Thick shell outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#0E1C10';
    ctx.beginPath();
    ctx.ellipse(-1, 0, r + 2, r * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Moss carapace
    ctx.fillStyle = flash ? '#FFFFFF' : tele ? '#4D7C0F' : '#254224';
    ctx.beginPath();
    ctx.ellipse(-1, 0, r - 2, r * 0.76, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!flash) {
      // Spiked hexagonal dorsal armor plates
      ctx.fillStyle = '#365314';
      ctx.beginPath();
      ctx.arc(-6, 0, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#84CC16';
      ctx.beginPath();
      ctx.arc(-6, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Triple acid ports on front edge
      for (const py of [-10, 0, 10]) {
        ctx.fillStyle = '#142917';
        ctx.fillRect(r * 0.52, py - 3.6, 12, 7.2);
        ctx.fillStyle = tele ? '#FEF08A' : '#A3E635';
        ctx.beginPath();
        ctx.arc(r * 0.52 + 10, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      if (tele) {
        ctx.fillStyle = 'rgba(163, 230, 53, 0.45)';
        ctx.beginPath();
        ctx.arc(r + 6, 0, 11 + Math.sin(time * 30) * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawCrocodile(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    flash: boolean,
    time: number,
    isBoss: boolean,
    isAmbush = false
  ): void {
    // Articulated top-down crocodile with undulating tail & snapping toothed jaws!
    const r = e.radius;
    const scale = isBoss ? 1.0 : isAmbush ? 0.56 : 0.48;
    const wag = Math.sin(time * (isBoss ? 6.5 : 8.5) + e.id) * 14;
    const jaw = Math.max(0, Math.min(1, e.jawOpen));

    const bodyColor = flash
      ? '#FFFFFF'
      : isBoss
        ? '#1A4731'
        : isAmbush
          ? '#2F4E32'
          : '#3F6B36';
    const ridgeColor = flash
      ? '#FFFFFF'
      : isBoss
        ? '#EAB308'
        : isAmbush
          ? '#1E3520'
          : '#2A4B23';
    const outline = flash ? '#FFFFFF' : '#0E1F14';

    ctx.save();
    ctx.scale(scale, scale);

    // Undulating segmented tail
    ctx.strokeStyle = outline;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-48, wag * 0.7, -82, -wag);
    ctx.stroke();

    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.quadraticCurveTo(-48, wag * 0.7, -82, -wag);
    ctx.stroke();

    // Four swimming webbed legs
    const legSwing = Math.sin(time * 9 + e.id) * 4;
    ctx.fillStyle = outline;
    const legs: Array<[number, number, number]> = [
      [10, -24 + legSwing * 0.5, -0.4],
      [10, 24 - legSwing * 0.5, 0.4],
      [-18, -22 - legSwing * 0.5, -0.7],
      [-18, 22 + legSwing * 0.5, 0.7],
    ];
    for (const [lx, ly, lr] of legs) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(lr);
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Thick armored torso
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 32, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 28, 18.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dorsal scute armor spikes (golden crown spikes for King Snapjaw!)
    if (!flash) {
      ctx.fillStyle = ridgeColor;
      for (const sx of [-22, -10, 2, 13]) {
        ctx.beginPath();
        ctx.arc(sx, 0, isBoss ? 5.8 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        if (isBoss) {
          ctx.beginPath();
          ctx.arc(sx, -8, 3.2, 0, Math.PI * 2);
          ctx.arc(sx, 8, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Animated snapping jaws (lower + upper snout split by jaw angle!)
    const mouthAngle = 0.08 + jaw * 0.44;
    // Red inner maw when jaws open
    if (jaw > 0.08 && !flash) {
      ctx.fillStyle = '#991B1B';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(54, -Math.sin(mouthAngle) * 38);
      ctx.lineTo(54, Math.sin(mouthAngle) * 38);
      ctx.closePath();
      ctx.fill();
    }

    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(16, side * 3);
      ctx.rotate(side * mouthAngle);
      // Jaw outline
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.roundRect(-2, -6.5, 44, 13, 6);
      ctx.fill();
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.roundRect(0, -4.5, 40, 9, 5);
      ctx.fill();

      // White jagged teeth along inside edge!
      if (!flash && jaw > 0.05) {
        ctx.fillStyle = '#FEFCE8';
        for (let tx = 10; tx <= 34; tx += 8) {
          ctx.beginPath();
          ctx.moveTo(tx - 2.4, -side * 3.5);
          ctx.lineTo(tx, -side * 9.5);
          ctx.lineTo(tx + 2.4, -side * 3.5);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Bulging fierce yellow reptile eyes
    if (!flash) {
      for (const side of [-1, 1]) {
        ctx.fillStyle = outline;
        ctx.beginPath();
        ctx.arc(16, side * 12, isBoss ? 6.5 : 5.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = isBoss ? '#FDE047' : '#FEF08A';
        ctx.beginPath();
        ctx.arc(16.5, side * 12, isBoss ? 4.8 : 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#141414';
        ctx.fillRect(16, side * 12 - 2.5, 2.2, 5);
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
        ctx.fillStyle = 'rgba(253, 224, 130, 0.35)';
        ctx.beginPath();
        ctx.ellipse(-6, 0, 12, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#4A2E07';
        ctx.beginPath();
        ctx.ellipse(0, 0, 9.5, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.ellipse(1, 0, 7.2, 4.2, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(2.5, -0.5, 3.5, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // High-contrast enemy cannonball (Cove) or venom orb (Bayou Swamp)
        const isSwampShot = Boolean(pr.isSwamp);
        ctx.fillStyle = isSwampShot ? 'rgba(132, 204, 22, 0.38)' : 'rgba(239, 68, 68, 0.38)';
        ctx.beginPath();
        ctx.ellipse(-6, 0, 14, 7.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isSwampShot ? '#142913' : '#1F1010';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius + 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isSwampShot ? '#84CC16' : '#EF4444';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isSwampShot ? '#FEF9C3' : '#FDE047';
        ctx.beginPath();
        ctx.arc(1.5, -1, pr.radius * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: Player,
    showDiegeticArc: boolean,
    time: number,
    combo = 1,
    comboProgress = 0
  ): void {
    // Diegetic Wake Dash recharge arc right underneath the pirate sloop
    if (showDiegeticArc && p.dashCooldown > 0) {
      const ratio = 1 - p.dashCooldown / PLAYER_CONSTANTS.dashCooldown;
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

    // Golden bowsprit spar at bow
    if (!flash) {
      ctx.strokeStyle = '#EAB308';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(31, 0);
      ctx.stroke();
    }

    // Dark hull outline
    ctx.fillStyle = flash ? '#FFFFFF' : '#1A120B';
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.quadraticCurveTo(8, 16, -18, 13.5);
    ctx.lineTo(-22, -13.5);
    ctx.quadraticCurveTo(8, -16, 26, 0);
    ctx.closePath();
    ctx.fill();

    // Rich mahogany outer gunwale
    ctx.fillStyle = flash ? '#FFFFFF' : '#7C4321';
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.quadraticCurveTo(7, 12.6, -16, 10.6);
    ctx.lineTo(-19, -10.6);
    ctx.quadraticCurveTo(7, -12.6, 22, 0);
    ctx.closePath();
    ctx.fill();

    // Warm golden teak inner deck
    ctx.fillStyle = flash ? '#FFFFFF' : '#D99B52';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.quadraticCurveTo(4, 8.8, -13, 7.6);
    ctx.lineTo(-15, -7.6);
    ctx.quadraticCurveTo(4, -8.8, 15, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp billowed ivory mainsail with turquoise captain's stripe
    if (!flash) {
      const billow = 7 + Math.sin(time * 5.2) * 1.4;
      ctx.fillStyle = '#F6FBF9';
      ctx.beginPath();
      ctx.moveTo(3, -15);
      ctx.quadraticCurveTo(3 + billow + 8, 0, 3, 15);
      ctx.quadraticCurveTo(2, 0, 3, -15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1A120B';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      ctx.fillStyle = '#0284C7';
      ctx.fillRect(5, -4.5, 6.5, 9);

      // Animated fluttering crimson pirate pennant waving in stern wind
      const wave = Math.sin(time * 13) * 2.5;
      ctx.fillStyle = '#E65345';
      ctx.beginPath();
      ctx.moveTo(-18, -2.5);
      ctx.quadraticCurveTo(-25, -4 + wave, -32, wave * 1.15);
      ctx.quadraticCurveTo(-25, 3.5 + wave, -18, 2.5);
      ctx.closePath();
      ctx.fill();
    }

    // Mint tailwind speed ribbons when Speed Boost is active
    if (p.speedTimer > 0 && !flash) {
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

    ctx.restore();

    // Subtle brass aim dots when playing (fan to 3 dots during Triple Shot)
    if (showDiegeticArc) {
      ctx.save();
      ctx.rotate(p.aimAngle);
      ctx.fillStyle =
        p.multiShotTimer > 0 ? 'rgba(253, 186, 116, 0.72)' : 'rgba(253, 224, 130, 0.55)';
      const aimOffsets = p.multiShotTimer > 0 ? [-0.19, 0, 0.19] : [0];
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
    ctx.fillStyle = '#1F2937';
    ctx.fillRect(4 + recoilOffset, -4, 17, 8);
    ctx.fillStyle = p.multiShotTimer > 0 ? '#FDBA74' : '#F0B446';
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
    ctx.fillStyle = '#F0B446';
    ctx.beginPath();
    ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFF5D1';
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
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = Math.max(1, 3.8 * (1 - t));
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1, size), 0, Math.PI * 2);
        ctx.stroke();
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
      ctx.font = `800 ${Math.round(18 * ft.scale)}px "Fraunces", "Plus Jakarta Sans", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(7, 36, 48, 0.92)';
      ctx.lineWidth = 4.6;
      ctx.lineJoin = 'round';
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
