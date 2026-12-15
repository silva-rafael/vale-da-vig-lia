import {
  BUILDING_LIGHT_RADIUS,
  HEARTH_X,
  HEARTH_Y,
  HERO_CLASSES,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.ts';
import {
  buildGroundCanvas,
  drawBuildingSprite,
  drawBushSprite,
  drawCrystalSprite,
  drawHeroSprite,
  drawMonsterSprite,
  drawRockSprite,
  drawTreeSprite,
  drawVillagerSprite,
} from './pixelSprites.ts';
import { canPlaceBuilding } from './simulation.ts';
import type { BuildableType, SimEvent, WorldState } from './types.ts';

type Particle = {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

type FloatingText = {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
};

export class WorldRenderer {
  private groundCanvas: HTMLCanvasElement;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;

  private camX = HEARTH_X;
  private camY = HEARTH_Y;
  private camZoom = 2;
  private shakeTime = 0;
  private shakeMag = 0;

  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private time = 0;

  constructor() {
    this.groundCanvas = buildGroundCanvas();
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
    for (let i = 0; i < 160; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 1,
        size: 3,
        color: '#ffffff',
      });
    }
  }

  public addShake(mag: number, duration = 0.14): void {
    this.shakeMag = Math.max(this.shakeMag, mag);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public spawnBurst(x: number, y: number, color: string, count = 8, speed = 85): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const ang = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.6;
        const spd = speed * (0.45 + Math.random() * 0.75);
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd - 20;
        p.life = 0.28 + Math.random() * 0.25;
        p.maxLife = p.life;
        p.size = Math.random() > 0.5 ? 4 : 3;
        p.color = color;
        spawned += 1;
      }
    }
  }

  public addFloatingText(x: number, y: number, text: string, color = '#ffffff'): void {
    if (this.floatingTexts.length > 35) this.floatingTexts.shift();
    this.floatingTexts.push({
      x,
      y,
      vy: -28,
      life: 0.75,
      maxLife: 0.75,
      text,
      color,
    });
  }

  public processSimEvents(events: SimEvent[]): void {
    for (const ev of events) {
      if (ev.kind === 'chop') {
        this.spawnBurst(ev.x, ev.y, '#a16207', 7, 75);
        this.spawnBurst(ev.x, ev.y - 12, '#4ade80', 5, 65);
        if (ev.text) this.addFloatingText(ev.x, ev.y - 10, ev.text, ev.color ?? '#fbbf24');
      } else if (ev.kind === 'mine') {
        this.spawnBurst(ev.x, ev.y, '#94a3b8', 8, 90);
        if (ev.text) this.addFloatingText(ev.x, ev.y - 10, ev.text, ev.color ?? '#e2e8f0');
      } else if (ev.kind === 'forage') {
        this.spawnBurst(ev.x, ev.y, '#fb7185', 6, 65);
        if (ev.text) this.addFloatingText(ev.x, ev.y - 8, ev.text, ev.color ?? '#fda4af');
      } else if (ev.kind === 'hit') {
        this.spawnBurst(ev.x, ev.y, ev.heavy ? '#ef4444' : '#fde047', ev.heavy ? 12 : 6, 110);
        if (ev.heavy) this.addShake(4.5, 0.16);
        if (ev.text) this.addFloatingText(ev.x, ev.y, ev.text, ev.color ?? '#ffffff');
      } else if (ev.kind === 'build') {
        this.spawnBurst(ev.x, ev.y, '#f59e0b', 10, 95);
        this.addShake(2.5, 0.1);
        if (ev.text) this.addFloatingText(ev.x, ev.y - 18, `+ ${ev.text}`, '#fde047');
      } else if (ev.kind === 'repair' || ev.kind === 'heal') {
        this.spawnBurst(ev.x, ev.y, '#4ade80', 8, 70);
        if (ev.text) this.addFloatingText(ev.x, ev.y - 12, ev.text, ev.color ?? '#4ade80');
      } else if (ev.kind === 'levelup' || ev.kind === 'upgrade') {
        this.spawnBurst(ev.x, ev.y, '#fde047', 16, 120);
        if (ev.text) this.addFloatingText(ev.x, ev.y - 20, ev.text, '#fde047');
      } else if (ev.kind === 'pickup') {
        if (ev.text) this.addFloatingText(ev.x, ev.y - 8, ev.text, ev.color ?? '#38bdf8');
      }
    }
  }

  public screenToWorld(
    screenX: number,
    screenY: number,
    canvasWidth: number,
    canvasHeight: number
  ): { wx: number; wy: number } {
    const wx = (screenX - canvasWidth / 2) / this.camZoom + this.camX;
    const wy = (screenY - canvasHeight / 2) / this.camZoom + this.camY;
    return { wx, wy };
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    world: WorldState,
    localPlayerIds: string[],
    selectedBuild: BuildableType | null,
    hoverGrid: { gx: number; gy: number } | null,
    dt: number
  ): void {
    this.time += dt;

    // Update particles & floating texts
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
      }
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    // Ambient Hearth embers
    if (Math.random() < 0.25) {
      this.spawnBurst(HEARTH_X + (Math.random() - 0.5) * 10, HEARTH_Y - 8, '#fb923c', 1, 22);
    }

    // Camera framing (supports solo, online single-focus, or local co-op midpoint + smart zoom)
    const tracked = world.players.filter((p) => localPlayerIds.includes(p.id));
    let targetCamX = HEARTH_X;
    let targetCamY = HEARTH_Y;
    const baseZoom = Math.min(width, height) < 640 ? 1.55 : 2.05;
    let targetZoom = baseZoom;

    if (tracked.length === 1) {
      targetCamX = tracked[0].x;
      targetCamY = tracked[0].y;
    } else if (tracked.length >= 2) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let sumX = 0;
      let sumY = 0;
      for (const tp of tracked) {
        sumX += tp.x;
        sumY += tp.y;
        if (tp.x < minX) minX = tp.x;
        if (tp.x > maxX) maxX = tp.x;
        if (tp.y < minY) minY = tp.y;
        if (tp.y > maxY) maxY = tp.y;
      }
      targetCamX = sumX / tracked.length;
      targetCamY = sumY / tracked.length;
      const spanX = maxX - minX + 260;
      const spanY = maxY - minY + 220;
      const fitZoom = Math.min(width / spanX, height / spanY);
      targetZoom = Math.max(1.05, Math.min(baseZoom, fitZoom));
    }

    const lerp = Math.min(1, dt * 8);
    this.camX += (targetCamX - this.camX) * lerp;
    this.camY += (targetCamY - this.camY) * lerp;
    this.camZoom += (targetZoom - this.camZoom) * lerp;

    // Clamp camera inside world bounds if viewport smaller than world
    const halfViewW = width / (2 * this.camZoom);
    const halfViewH = height / (2 * this.camZoom);
    if (halfViewW * 2 < WORLD_WIDTH) {
      this.camX = Math.max(halfViewW, Math.min(WORLD_WIDTH - halfViewW, this.camX));
    } else {
      this.camX = WORLD_WIDTH / 2;
    }
    if (halfViewH * 2 < WORLD_HEIGHT) {
      this.camY = Math.max(halfViewH, Math.min(WORLD_HEIGHT - halfViewH, this.camY));
    } else {
      this.camY = WORLD_HEIGHT / 2;
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      if (this.shakeTime <= 0) this.shakeMag = 0;
    }

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0c1824';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(Math.round(width / 2 + shakeX), Math.round(height / 2 + shakeY));
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-Math.round(this.camX), -Math.round(this.camY));

    // 1. Pre-rendered pixel-art terrain
    ctx.drawImage(this.groundCanvas, 0, 0);

    // 2. Build Mode Ghost Preview
    if (selectedBuild && hoverGrid) {
      const gx = hoverGrid.gx;
      const gy = hoverGrid.gy;
      const check = canPlaceBuilding(world, gx, gy, selectedBuild);
      const px = gx * TILE_SIZE;
      const py = gy * TILE_SIZE;
      ctx.fillStyle = check.ok ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.30)';
      ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = check.ok ? '#4ade80' : '#f87171';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 1, py + 1, TILE_SIZE - 2, TILE_SIZE - 2);
    }

    // 3. Loot drops on ground
    for (const l of world.loot) {
      const bob = Math.round(Math.sin(l.bobPhase) * 2);
      const lx = Math.round(l.x);
      const ly = Math.round(l.y + bob);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(lx - 4, Math.round(l.y) + 4, 8, 3);
      if (l.type === 'heart') {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(lx - 4, ly - 3, 8, 6);
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(lx - 2, ly - 2, 2, 2);
      } else if (l.type === 'crystal') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(lx - 3, ly - 4, 6, 8);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(lx - 1, ly - 3, 2, 4);
      } else if (l.type === 'food') {
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(lx - 3, ly - 3, 6, 6);
      } else {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(lx - 4, ly - 2, 8, 4);
      }
    }

    // 4. Y-Sorted World Drawables
    type DrawItem = { y: number; draw: () => void };
    const drawList: DrawItem[] = [];
    const isNight = world.phase === 'NIGHT';

    for (const n of world.nodes) {
      drawList.push({
        y: n.y,
        draw: () => {
          const flash = n.hitFlash > 0;
          if (n.type === 'tree') drawTreeSprite(ctx, n.x, n.y, n.variant, flash, this.time);
          else if (n.type === 'rock') drawRockSprite(ctx, n.x, n.y, flash);
          else if (n.type === 'bush') drawBushSprite(ctx, n.x, n.y, flash);
          else drawCrystalSprite(ctx, n.x, n.y, flash, this.time);
        },
      });
    }

    for (const b of world.buildings) {
      drawList.push({
        y: b.type === 'farm' ? b.y - 24 : b.y,
        draw: () =>
          drawBuildingSprite(ctx, b.type, b.x, b.y, b.hp, b.maxHp, b.hitFlash > 0, this.time, isNight),
      });
    }

    for (const v of world.villagers) {
      drawList.push({
        y: v.y,
        draw: () =>
          drawVillagerSprite(ctx, v.x, v.y, v.shirtIndex, v.walkCycle, v.state === 'return'),
      });
    }

    for (const p of world.players) {
      const cls = HERO_CLASSES[p.heroClass];
      drawList.push({
        y: p.y,
        draw: () => {
          drawHeroSprite(
            ctx,
            p.x,
            p.y,
            cls.cloakColor,
            cls.trimColor,
            p.facingX,
            p.facingY,
            p.walkCycle,
            p.attackAnim,
            p.dashTimer,
            p.hitFlash > 0,
            p.toolTier,
            p.respawnTimer > 0
          );
          // Crisp player name & mini HP bar if multiplayer or damaged
          if (world.players.length > 1 || p.hp < p.maxHp) {
            ctx.font = 'bold 8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#090d16';
            ctx.fillText(p.name, Math.round(p.x) + 1, Math.round(p.y - 22) + 1);
            ctx.fillStyle = localPlayerIds.includes(p.id) ? '#fde047' : '#e2e8f0';
            ctx.fillText(p.name, Math.round(p.x), Math.round(p.y - 22));
          }
          if (p.respawnTimer > 0) {
            ctx.font = 'bold 8px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#fca5a5';
            ctx.fillText(`${Math.ceil(p.respawnTimer)}s`, Math.round(p.x), Math.round(p.y - 12));
          }
        },
      });
    }

    for (const m of world.monsters) {
      drawList.push({
        y: m.y,
        draw: () =>
          drawMonsterSprite(
            ctx,
            m.type,
            m.x,
            m.y,
            m.hp,
            m.maxHp,
            m.state,
            m.walkCycle,
            m.hitFlash > 0,
            m.illuminated,
            this.time
          ),
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) {
      item.draw();
    }

    // 5. Projectiles
    for (const pr of world.projectiles) {
      ctx.fillStyle = pr.color;
      ctx.fillRect(Math.round(pr.x - 3), Math.round(pr.y - 3), 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(pr.x - 1), Math.round(pr.y - 1), 2, 2);
    }

    // 6. Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // 7. Floating Combat / Resource Numbers
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.fillStyle = '#090d16';
      ctx.fillText(ft.text, Math.round(ft.x) + 1, Math.round(ft.y) + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, Math.round(ft.x), Math.round(ft.y));
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 8. Atmospheric Day / Night Cycle Lighting Layer
    let darknessAlpha = 0;
    let tintColor = 'rgba(0, 0, 0, 0)';
    const progress = world.phaseTime / Math.max(1, world.phaseDuration);

    if (world.phase === 'DAWN') {
      const fade = 1 - progress;
      darknessAlpha = 0.55 * fade;
      tintColor = `rgba(251, 146, 60, ${0.14 * Math.sin(progress * Math.PI)})`;
    } else if (world.phase === 'DUSK') {
      darknessAlpha = 0.68 * progress;
      tintColor = `rgba(234, 88, 12, ${0.22 * Math.sin(progress * Math.PI)})`;
    } else if (world.phase === 'NIGHT') {
      darknessAlpha = 0.78;
    }

    if (tintColor !== 'rgba(0, 0, 0, 0)') {
      ctx.fillStyle = tintColor;
      ctx.fillRect(0, 0, width, height);
    }

    if (darknessAlpha > 0.02) {
      if (this.lightCanvas.width !== width || this.lightCanvas.height !== height) {
        this.lightCanvas.width = width;
        this.lightCanvas.height = height;
      }
      const lctx = this.lightCtx;
      lctx.clearRect(0, 0, width, height);
      lctx.fillStyle = `rgba(6, 10, 26, ${darknessAlpha.toFixed(3)})`;
      lctx.fillRect(0, 0, width, height);

      lctx.globalCompositeOperation = 'destination-out';
      const flicker = Math.sin(this.time * 11) * 4 + Math.cos(this.time * 7) * 3;

      const punchLight = (wx: number, wy: number, worldRadius: number) => {
        const sx = (wx - this.camX) * this.camZoom + width / 2 + shakeX;
        const sy = (wy - this.camY) * this.camZoom + height / 2 + shakeY;
        const sr = (worldRadius + flicker) * this.camZoom;
        if (sx + sr < 0 || sx - sr > width || sy + sr < 0 || sy - sr > height) return;
        const grad = lctx.createRadialGradient(sx, sy, sr * 0.15, sx, sy, sr);
        grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
        grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.7)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(sx, sy, sr, 0, Math.PI * 2);
        lctx.fill();
      };

      for (const b of world.buildings) {
        const r = BUILDING_LIGHT_RADIUS[b.type];
        if (r > 0) punchLight(b.x, b.y, r);
      }
      for (const p of world.players) {
        if (p.respawnTimer <= 0) {
          punchLight(p.x, p.y, 125);
        }
      }

      lctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.lightCanvas, 0, 0);

      // Draw glowing red eyes of monsters lurking in the shadows so players have fair tactical awareness!
      for (const m of world.monsters) {
        if (!m.illuminated) {
          const sx = (m.x - this.camX) * this.camZoom + width / 2 + shakeX;
          const sy = (m.y - this.camY) * this.camZoom + height / 2 + shakeY;
          ctx.fillStyle = m.type === 'wisp' ? '#c084fc' : m.type === 'golem' ? '#fb923c' : '#ef4444';
          ctx.fillRect(Math.round(sx - 4), Math.round(sy - 4), 3, 3);
          ctx.fillRect(Math.round(sx + 2), Math.round(sy - 4), 3, 3);
        }
      }
    }
  }
}
