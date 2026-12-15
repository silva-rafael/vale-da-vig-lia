import {
  MAP_COLS,
  MAP_ROWS,
  TILE_SIZE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getTileAt,
} from './constants.ts';

function hash2D(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

/** Pre-renders the entire 48x36 pixel-art valley ground layer onto an offscreen canvas */
export function buildGroundCanvas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH;
  canvas.height = WORLD_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const px = 2; // 2x2 crisp pixel cluster scale on a 32x32 tile -> 16x16 logical pixels per tile

  for (let gy = 0; gy < MAP_ROWS; gy++) {
    for (let gx = 0; gx < MAP_COLS; gx++) {
      const tile = getTileAt(gx, gy);
      const tx = gx * TILE_SIZE;
      const ty = gy * TILE_SIZE;
      const r = hash2D(gx, gy);

      if (tile === 'grass') {
        // Base rich meadow green
        ctx.fillStyle = r < 0.33 ? '#3b6e3c' : r < 0.72 ? '#3f7540' : '#376738';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);

        // Subtle pixel grass tufts & wildflowers
        if (r > 0.65) {
          ctx.fillStyle = '#52944b';
          ctx.fillRect(tx + 6, ty + 10, px, px * 2);
          ctx.fillRect(tx + 10, ty + 12, px, px);
        }
        if (r < 0.22) {
          ctx.fillStyle = '#2d5730';
          ctx.fillRect(tx + 18, ty + 20, px * 2, px);
        }
        if (r > 0.91) {
          // Tiny yellow/white pixel wildflower
          ctx.fillStyle = r > 0.955 ? '#fde047' : '#f8fafc';
          ctx.fillRect(tx + 20, ty + 8, px, px);
          ctx.fillStyle = '#2d5730';
          ctx.fillRect(tx + 20, ty + 10, px, px);
        }
      } else if (tile === 'dirt') {
        ctx.fillStyle = r < 0.5 ? '#8a6240' : '#7f5939';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
        // Dirt pebbles
        ctx.fillStyle = '#9c734e';
        ctx.fillRect(tx + 6, ty + 8, px * 2, px);
        ctx.fillStyle = '#68472c';
        ctx.fillRect(tx + 20, ty + 22, px, px);
        if (r > 0.6) {
          ctx.fillStyle = '#a37b56';
          ctx.fillRect(tx + 14, ty + 14, px, px);
        }
      } else if (tile === 'stone_floor') {
        ctx.fillStyle = '#5f6775';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
        // Cobblestone blocks
        ctx.fillStyle = '#717a8a';
        ctx.fillRect(tx + 2, ty + 2, 12, 12);
        ctx.fillRect(tx + 18, ty + 2, 12, 12);
        ctx.fillRect(tx + 2, ty + 18, 12, 12);
        ctx.fillRect(tx + 18, ty + 18, 12, 12);
        ctx.fillStyle = '#474f5c';
        ctx.fillRect(tx + 2, ty + 14, 12, 2);
        ctx.fillRect(tx + 18, ty + 30, 12, 2);
      } else if (tile === 'water') {
        ctx.fillStyle = '#1e4a73';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
        ctx.fillStyle = '#275c8c';
        ctx.fillRect(tx + 4, ty + 6, 10, 2);
        ctx.fillRect(tx + 16, ty + 20, 10, 2);
        // Bank edge highlight if adjacent to land
        if (getTileAt(gx, gy - 1) !== 'water') {
          ctx.fillStyle = '#5c4632';
          ctx.fillRect(tx, ty, TILE_SIZE, 4);
        }
        if (getTileAt(gx, gy + 1) !== 'water') {
          ctx.fillStyle = '#5c4632';
          ctx.fillRect(tx, ty + TILE_SIZE - 4, TILE_SIZE, 4);
        }
        if (getTileAt(gx - 1, gy) !== 'water') {
          ctx.fillStyle = '#5c4632';
          ctx.fillRect(tx, ty, 4, TILE_SIZE);
        }
        if (getTileAt(gx + 1, gy) !== 'water') {
          ctx.fillStyle = '#5c4632';
          ctx.fillRect(tx + TILE_SIZE - 4, ty, 4, TILE_SIZE);
        }
      } else if (tile === 'bridge') {
        ctx.fillStyle = '#1e4a73';
        ctx.fillRect(tx, ty, TILE_SIZE, TILE_SIZE);
        // Wooden bridge planks
        ctx.fillStyle = '#7c512c';
        ctx.fillRect(tx, ty + 2, TILE_SIZE, TILE_SIZE - 4);
        ctx.fillStyle = '#9b693c';
        for (let p = 2; p < TILE_SIZE - 2; p += 6) {
          ctx.fillRect(tx + p, ty + 4, 4, TILE_SIZE - 8);
        }
        ctx.fillStyle = '#523218';
        ctx.fillRect(tx, ty + 2, TILE_SIZE, 3);
        ctx.fillRect(tx, ty + TILE_SIZE - 5, TILE_SIZE, 3);
      }
    }
  }

  return canvas;
}

export function drawPixelShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(10, 12, 20, 0.35)';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y - h / 2), w, h);
}

export function drawTreeSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  variant: number,
  hitFlash: boolean,
  time: number
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const sway = Math.round(Math.sin(time * 2 + x * 0.05) * 1.2);

  drawPixelShadow(ctx, ix, iy + 8, 22, 8);

  if (hitFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 12, iy - 28, 24, 30);
    return;
  }

  // Trunk
  ctx.fillStyle = '#4a2e19';
  ctx.fillRect(ix - 4, iy - 4, 8, 12);
  ctx.fillStyle = '#6e4526';
  ctx.fillRect(ix - 2, iy - 4, 4, 12);

  if (variant % 2 === 0) {
    // Tiered Pine Tree
    ctx.fillStyle = '#183d25';
    ctx.fillRect(ix - 12 + sway, iy - 12, 24, 10);
    ctx.fillRect(ix - 10 + sway, iy - 20, 20, 10);
    ctx.fillRect(ix - 6 + sway, iy - 28, 12, 10);
    ctx.fillRect(ix - 2 + sway, iy - 32, 4, 4);

    ctx.fillStyle = '#255c37';
    ctx.fillRect(ix - 10 + sway, iy - 12, 18, 6);
    ctx.fillRect(ix - 8 + sway, iy - 20, 14, 6);
    ctx.fillRect(ix - 4 + sway, iy - 28, 8, 6);

    ctx.fillStyle = '#387d48';
    ctx.fillRect(ix - 8 + sway, iy - 14, 10, 3);
    ctx.fillRect(ix - 6 + sway, iy - 22, 8, 3);
    ctx.fillRect(ix - 2 + sway, iy - 29, 4, 3);
  } else {
    // Round Oak Tree
    ctx.fillStyle = '#1c4627';
    ctx.fillRect(ix - 13 + sway, iy - 24, 26, 20);
    ctx.fillRect(ix - 9 + sway, iy - 28, 18, 6);
    ctx.fillStyle = '#2d6a38';
    ctx.fillRect(ix - 11 + sway, iy - 24, 20, 14);
    ctx.fillStyle = '#48934b';
    ctx.fillRect(ix - 9 + sway, iy - 26, 12, 8);
  }
}

export function drawRockSprite(ctx: CanvasRenderingContext2D, x: number, y: number, hitFlash: boolean): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  drawPixelShadow(ctx, ix, iy + 6, 24, 8);

  if (hitFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 12, iy - 10, 24, 18);
    return;
  }

  ctx.fillStyle = '#3b4252';
  ctx.fillRect(ix - 12, iy - 6, 24, 14);
  ctx.fillRect(ix - 9, iy - 10, 18, 6);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(ix - 10, iy - 8, 18, 10);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(ix - 8, iy - 8, 10, 5);
}

export function drawBushSprite(ctx: CanvasRenderingContext2D, x: number, y: number, hitFlash: boolean): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  drawPixelShadow(ctx, ix, iy + 5, 20, 6);

  if (hitFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 10, iy - 8, 20, 14);
    return;
  }

  ctx.fillStyle = '#1b4b28';
  ctx.fillRect(ix - 10, iy - 6, 20, 12);
  ctx.fillRect(ix - 8, iy - 9, 16, 4);
  ctx.fillStyle = '#2d743c';
  ctx.fillRect(ix - 8, iy - 7, 15, 8);
  // Ruby berries
  ctx.fillStyle = '#f43f5e';
  ctx.fillRect(ix - 6, iy - 4, 3, 3);
  ctx.fillRect(ix + 2, iy - 6, 3, 3);
  ctx.fillRect(ix + 4, iy, 3, 3);
  ctx.fillStyle = '#fecdd3';
  ctx.fillRect(ix - 6, iy - 4, 1, 1);
  ctx.fillRect(ix + 2, iy - 6, 1, 1);
}

export function drawCrystalSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  hitFlash: boolean,
  time: number
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  drawPixelShadow(ctx, ix, iy + 6, 20, 7);

  if (hitFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 9, iy - 12, 18, 20);
    return;
  }

  const pulse = Math.sin(time * 4 + x) > 0;
  ctx.fillStyle = '#0c4a6e';
  ctx.fillRect(ix - 9, iy - 4, 18, 11);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(ix - 6, iy - 12, 6, 14);
  ctx.fillRect(ix + 1, iy - 9, 6, 12);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(ix - 4, iy - 10, 3, 10);
  ctx.fillRect(ix + 2, iy - 7, 3, 8);
  if (pulse) {
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(ix - 4, iy - 10, 2, 3);
  }
}

export function drawBuildingSprite(
  ctx: CanvasRenderingContext2D,
  type: string,
  x: number,
  y: number,
  hp: number,
  maxHp: number,
  hitFlash: boolean,
  time: number,
  isNight: boolean
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);

  if (hitFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ix - 15, iy - 18, 30, 32);
    return;
  }

  if (type === 'hearth') {
    drawPixelShadow(ctx, ix, iy + 8, 30, 10);
    // Stone ring
    ctx.fillStyle = '#475569';
    ctx.fillRect(ix - 14, iy - 6, 28, 16);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ix - 12, iy - 8, 24, 14);
    ctx.fillStyle = '#291c14';
    ctx.fillRect(ix - 8, iy - 4, 16, 8);

    // Logs
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ix - 7, iy - 2, 14, 4);

    // Animated pixel fire
    const f = Math.floor(time * 8) % 3;
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(ix - 6, iy - 12 - f, 12, 12);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(ix - 4, iy - 10 - (f % 2), 8, 9);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ix - 2, iy - 7, 4, 5);
  } else if (type === 'wall') {
    drawPixelShadow(ctx, ix, iy + 11, 30, 6);
    ctx.fillStyle = '#4a301a';
    ctx.fillRect(ix - 15, iy - 12, 30, 24);
    ctx.fillStyle = '#7c502b';
    ctx.fillRect(ix - 14, iy - 14, 6, 22);
    ctx.fillRect(ix - 6, iy - 14, 6, 22);
    ctx.fillRect(ix + 2, iy - 14, 6, 22);
    ctx.fillRect(ix + 10, iy - 14, 5, 22);
    // Stone base & iron band
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ix - 15, iy + 4, 30, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ix - 15, iy - 4, 30, 3);
  } else if (type === 'torch') {
    drawPixelShadow(ctx, ix, iy + 8, 12, 5);
    ctx.fillStyle = '#5c3a21';
    ctx.fillRect(ix - 2, iy - 8, 4, 18);
    ctx.fillStyle = '#334155';
    ctx.fillRect(ix - 4, iy - 11, 8, 4);
    const f = Math.floor(time * 10 + x) % 2;
    ctx.fillStyle = '#f97316';
    ctx.fillRect(ix - 3, iy - 17 - f, 6, 7);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(ix - 2, iy - 15 - f, 4, 4);
  } else if (type === 'cabin') {
    drawPixelShadow(ctx, ix, iy + 12, 32, 8);
    // Log walls
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(ix - 14, iy - 4, 28, 16);
    ctx.fillStyle = '#8b5a36';
    ctx.fillRect(ix - 12, iy - 2, 24, 12);
    // Door
    ctx.fillStyle = '#3b2110';
    ctx.fillRect(ix - 3, iy + 2, 6, 10);
    // Window (glows warmly at night!)
    ctx.fillStyle = isNight ? '#fbbf24' : '#38bdf8';
    ctx.fillRect(ix + 5, iy + 1, 5, 5);
    // Pitched shingle roof
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(ix - 16, iy - 12, 32, 9);
    ctx.fillRect(ix - 12, iy - 17, 24, 6);
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(ix - 14, iy - 11, 28, 6);
  } else if (type === 'farm') {
    // Tilled garden soil
    ctx.fillStyle = '#5c3c24';
    ctx.fillRect(ix - 14, iy - 12, 28, 24);
    ctx.fillStyle = '#3d2514';
    ctx.fillRect(ix - 12, iy - 8, 24, 3);
    ctx.fillRect(ix - 12, iy - 1, 24, 3);
    ctx.fillRect(ix - 12, iy + 6, 24, 3);
    // Golden wheat / green sprouts
    ctx.fillStyle = '#84cc16';
    for (let cx = -10; cx <= 8; cx += 6) {
      ctx.fillRect(ix + cx, iy - 11, 3, 4);
      ctx.fillRect(ix + cx, iy - 4, 3, 4);
      ctx.fillRect(ix + cx, iy + 3, 3, 4);
    }
    ctx.fillStyle = '#facc15';
    ctx.fillRect(ix - 10, iy - 11, 2, 2);
    ctx.fillRect(ix + 2, iy - 4, 2, 2);
  } else if (type === 'tower') {
    drawPixelShadow(ctx, ix, iy + 12, 28, 8);
    // Tall stone turret
    ctx.fillStyle = '#475569';
    ctx.fillRect(ix - 11, iy - 16, 22, 28);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ix - 9, iy - 14, 18, 24);
    // Battlements & wooden lookout
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ix - 13, iy - 22, 26, 8);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(ix - 11, iy - 20, 22, 4);
    // Brazier on top
    const f = Math.floor(time * 9) % 2;
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(ix - 3, iy - 27 - f, 6, 5);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(ix - 1, iy - 25 - f, 2, 3);
  } else if (type === 'forge') {
    drawPixelShadow(ctx, ix, iy + 12, 30, 8);
    // Stone workshop base
    ctx.fillStyle = '#334155';
    ctx.fillRect(ix - 14, iy - 10, 28, 22);
    ctx.fillStyle = '#475569';
    ctx.fillRect(ix - 12, iy - 8, 24, 18);
    // Chimney
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(ix + 4, iy - 20, 8, 14);
    // Glowing furnace mouth
    const glow = Math.floor(time * 6) % 2;
    ctx.fillStyle = glow ? '#ef4444' : '#f97316';
    ctx.fillRect(ix - 9, iy + 1, 8, 7);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(ix - 7, iy + 3, 4, 4);
    // Anvil
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(ix + 2, iy + 4, 7, 4);
  }

  // Health bar only when damaged
  if (hp < maxHp && hp > 0) {
    const ratio = Math.max(0, hp / maxHp);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ix - 13, iy - 26, 26, 4);
    ctx.fillStyle = ratio > 0.5 ? '#22c55e' : ratio > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(ix - 12, iy - 25, Math.round(24 * ratio), 2);
  }
}

export function drawHeroSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cloakColor: string,
  trimColor: string,
  facingX: number,
  facingY: number,
  walkCycle: number,
  attackAnim: number,
  dashTimer: number,
  hitFlash: boolean,
  toolTier: number,
  downed: boolean
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);

  if (downed) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
    ctx.fillRect(ix - 10, iy - 6, 20, 12);
    ctx.fillStyle = cloakColor;
    ctx.fillRect(ix - 8, iy - 2, 16, 6);
    ctx.fillStyle = '#fca5a5';
    ctx.fillRect(ix - 4, iy - 5, 8, 5);
    return;
  }

  drawPixelShadow(ctx, ix, iy + 9, 16, 6);

  const bob = Math.abs(Math.sin(walkCycle)) * 2;
  const stride = Math.round(Math.sin(walkCycle) * 2);

  ctx.save();
  ctx.translate(ix, iy - Math.round(bob));
  if (dashTimer > 0) {
    ctx.scale(1.18, 0.86);
  } else if (attackAnim > 0) {
    ctx.scale(1.1, 0.92);
  }

  if (hitFlash) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-7, -14, 14, 22);
    ctx.restore();
    return;
  }

  // Boots
  ctx.fillStyle = '#291c14';
  ctx.fillRect(-5, 5 + (stride > 0 ? -1 : 0), 4, 4);
  ctx.fillRect(1, 5 + (stride < 0 ? -1 : 0), 4, 4);

  // Cloak & Tunic
  ctx.fillStyle = cloakColor;
  ctx.fillRect(-7, -5, 14, 11);
  ctx.fillStyle = trimColor;
  ctx.fillRect(-5, -3, 10, 2);

  // Head
  ctx.fillStyle = '#fed7aa';
  ctx.fillRect(-5, -13, 10, 8);
  // Hood / Helmet
  ctx.fillStyle = cloakColor;
  ctx.fillRect(-6, -15, 12, 4);

  // Eyes facing direction
  const ex = Math.round(facingX * 2);
  const ey = Math.round(facingY * 1);
  ctx.fillStyle = '#0f172a';
  if (facingY >= -0.5) {
    ctx.fillRect(-3 + ex, -10 + ey, 2, 2);
    ctx.fillRect(1 + ex, -10 + ey, 2, 2);
  }

  // Sword / Tool Slash Arc
  if (attackAnim > 0) {
    const angle = Math.atan2(facingY, facingX);
    const sweep = (0.22 - attackAnim) / 0.22; // 0 -> 1
    ctx.save();
    ctx.rotate(angle + (sweep - 0.5) * 1.9);
    const bladeColor =
      toolTier >= 4 ? '#38bdf8' : toolTier === 3 ? '#fbbf24' : toolTier === 2 ? '#e2e8f0' : '#cbd5e1';
    ctx.fillStyle = bladeColor;
    ctx.fillRect(8, -2, 16, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(18, -2, 6, 2);
    ctx.restore();
  }

  ctx.restore();
}

export function drawVillagerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  shirtIndex: number,
  walkCycle: number,
  carrying: boolean
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const bob = Math.round(Math.abs(Math.sin(walkCycle)) * 1.5);
  const colors = ['#d97706', '#059669', '#0284c7', '#be123c'];

  drawPixelShadow(ctx, ix, iy + 8, 12, 5);
  ctx.fillStyle = '#3f2a1d';
  ctx.fillRect(ix - 3, iy + 4, 2, 4);
  ctx.fillRect(ix + 1, iy + 4, 2, 4);
  ctx.fillStyle = colors[shirtIndex % colors.length];
  ctx.fillRect(ix - 5, iy - 4 - bob, 10, 9);
  ctx.fillStyle = '#fed7aa';
  ctx.fillRect(ix - 4, iy - 10 - bob, 8, 6);
  ctx.fillStyle = '#451a03';
  ctx.fillRect(ix - 4, iy - 11 - bob, 8, 2);

  if (carrying) {
    ctx.fillStyle = '#b45309';
    ctx.fillRect(ix + 4, iy - 5 - bob, 5, 5);
  }
}

export function drawMonsterSprite(
  ctx: CanvasRenderingContext2D,
  type: 'wolf' | 'golem' | 'wisp',
  x: number,
  y: number,
  hp: number,
  maxHp: number,
  state: string,
  walkCycle: number,
  hitFlash: boolean,
  illuminated: boolean,
  time: number
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  const bob = Math.round(Math.sin(walkCycle) * 2);
  const isWindup = state === 'windup';

  if (type === 'wolf') {
    drawPixelShadow(ctx, ix, iy + 8, 18, 6);
    if (hitFlash) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix - 9, iy - 10, 18, 16);
    } else {
      // Shadow wolf body
      ctx.fillStyle = isWindup ? '#7f1d1d' : '#1e1b2e';
      ctx.fillRect(ix - 9, iy - 6 + bob, 18, 11);
      // Ears
      ctx.fillRect(ix - 7, iy - 11 + bob, 4, 5);
      ctx.fillRect(ix + 3, iy - 11 + bob, 4, 5);
      // Glowing eyes
      ctx.fillStyle = isWindup ? '#fef08a' : '#ef4444';
      ctx.fillRect(ix - 4, iy - 4 + bob, 3, 2);
      ctx.fillRect(ix + 2, iy - 4 + bob, 3, 2);
    }
  } else if (type === 'golem') {
    drawPixelShadow(ctx, ix, iy + 13, 26, 9);
    if (isWindup) {
      // Slam telegraph ring!
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ix, iy, 42, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (hitFlash) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix - 13, iy - 18, 26, 28);
    } else {
      ctx.fillStyle = '#1f2433';
      ctx.fillRect(ix - 13, iy - 16 + bob, 26, 26);
      ctx.fillStyle = '#333b52';
      ctx.fillRect(ix - 10, iy - 14 + bob, 20, 16);
      // Glowing obsidian core & eyes
      ctx.fillStyle = isWindup ? '#fef08a' : '#f97316';
      ctx.fillRect(ix - 5, iy - 9 + bob, 3, 3);
      ctx.fillRect(ix + 2, iy - 9 + bob, 3, 3);
      ctx.fillRect(ix - 3, iy - 2 + bob, 6, 5);
    }
  } else {
    // Wisp
    const floatY = Math.round(Math.sin(time * 5 + x * 0.1) * 4);
    drawPixelShadow(ctx, ix, iy + 12, 14, 5);
    if (hitFlash) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix - 8, iy - 12 + floatY, 16, 18);
    } else {
      ctx.fillStyle = illuminated ? '#a855f7' : '#4c1d95';
      ctx.fillRect(ix - 8, iy - 12 + floatY, 16, 16);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(ix - 5, iy - 9 + floatY, 10, 10);
      ctx.fillStyle = isWindup ? '#fef08a' : '#f8fafc';
      ctx.fillRect(ix - 2, iy - 6 + floatY, 4, 4);
    }
  }

  if (hp < maxHp) {
    const ratio = Math.max(0, hp / maxHp);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(ix - 11, iy - 22, 22, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(ix - 10, iy - 21, Math.round(20 * ratio), 2);
  }
}
