import {
  BUILDING_BLUEPRINTS,
  BUILDING_LIGHT_RADIUS,
  DAY_CYCLE_DURATIONS,
  HERO_CLASSES,
  HEARTH_GX,
  HEARTH_GY,
  HEARTH_X,
  HEARTH_Y,
  MAP_COLS,
  MAP_ROWS,
  TILE_SIZE,
  VILLAGER_NAMES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getTileAt,
  getUpgradeCost,
} from './constants.ts';
import type {
  BuildableType,
  Building,
  HeroClass,
  LootDrop,
  Monster,
  MonsterType,
  Player,
  PlayerInput,
  Projectile,
  ResourceNode,
  ResourceNodeType,
  ResourceType,
  Resources,
  SimEvent,
  Villager,
  WorldState,
} from './types.ts';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uidCounter = 1;
function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${uidCounter}`;
}

export function canAfford(res: Resources, cost: Resources): boolean {
  return (
    res.wood >= cost.wood &&
    res.stone >= cost.stone &&
    res.food >= cost.food &&
    res.crystal >= cost.crystal
  );
}

export function spendResources(res: Resources, cost: Resources): void {
  res.wood -= cost.wood;
  res.stone -= cost.stone;
  res.food -= cost.food;
  res.crystal -= cost.crystal;
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.hypot(dx, dy);
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function isTileWalkableForEntity(gx: number, gy: number, buildings: Building[], ignoreWalls = false): boolean {
  const tile = getTileAt(gx, gy);
  if (tile === 'water') return false;
  if (!ignoreWalls) {
    for (const b of buildings) {
      if (b.gx === gx && b.gy === gy && b.hp > 0) {
        if (b.type === 'hearth') return true;
        if (b.type !== 'torch' && b.type !== 'farm') {
          return false;
        }
      }
    }
  }
  return true;
}

export function createInitialWorld(seed = Math.floor(Math.random() * 1_000_000)): WorldState {
  const rng = mulberry32(seed);
  const buildings: Building[] = [
    {
      id: nextId('bld'),
      type: 'hearth',
      gx: HEARTH_GX,
      gy: HEARTH_GY,
      x: HEARTH_X,
      y: HEARTH_Y,
      hp: 400,
      maxHp: 400,
      level: 1,
      cooldown: 0,
      hitFlash: 0,
    },
    {
      id: nextId('bld'),
      type: 'torch',
      gx: HEARTH_GX - 3,
      gy: HEARTH_GY - 2,
      x: (HEARTH_GX - 3) * TILE_SIZE + TILE_SIZE / 2,
      y: (HEARTH_GY - 2) * TILE_SIZE + TILE_SIZE / 2,
      hp: 75,
      maxHp: 75,
      level: 1,
      cooldown: 0,
      hitFlash: 0,
    },
    {
      id: nextId('bld'),
      type: 'torch',
      gx: HEARTH_GX + 3,
      gy: HEARTH_GY + 2,
      x: (HEARTH_GX + 3) * TILE_SIZE + TILE_SIZE / 2,
      y: (HEARTH_GY + 2) * TILE_SIZE + TILE_SIZE / 2,
      hp: 75,
      maxHp: 75,
      level: 1,
      cooldown: 0,
      hitFlash: 0,
    },
  ];

  const villagers: Villager[] = [
    {
      id: nextId('vil'),
      name: VILLAGER_NAMES[0],
      x: HEARTH_X - 42,
      y: HEARTH_Y + 26,
      targetX: HEARTH_X - 42,
      targetY: HEARTH_Y + 26,
      state: 'idle',
      carryType: null,
      timer: 1.0,
      walkCycle: 0,
      shirtIndex: 0,
    },
    {
      id: nextId('vil'),
      name: VILLAGER_NAMES[1],
      x: HEARTH_X + 42,
      y: HEARTH_Y + 28,
      targetX: HEARTH_X + 42,
      targetY: HEARTH_Y + 28,
      state: 'idle',
      carryType: null,
      timer: 1.6,
      walkCycle: 0,
      shirtIndex: 1,
    },
  ];

  const nodes: ResourceNode[] = [];
  const spawnCluster = (type: ResourceNodeType, count: number, minDistFromHearth: number, maxDist: number) => {
    let attempts = 0;
    let placed = 0;
    while (placed < count && attempts < count * 20) {
      attempts += 1;
      const gx = 2 + Math.floor(rng() * (MAP_COLS - 4));
      const gy = 2 + Math.floor(rng() * (MAP_ROWS - 4));
      const tile = getTileAt(gx, gy);
      if (tile !== 'grass') continue;

      const x = gx * TILE_SIZE + TILE_SIZE / 2 + (rng() - 0.5) * 10;
      const y = gy * TILE_SIZE + TILE_SIZE / 2 + (rng() - 0.5) * 10;
      const dH = dist(x, y, HEARTH_X, HEARTH_Y);
      if (dH < minDistFromHearth || dH > maxDist) continue;

      let overlaps = false;
      for (const n of nodes) {
        if (dist(x, y, n.x, n.y) < 30) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const maxHp = type === 'rock' ? 50 : type === 'crystal' ? 60 : type === 'tree' ? 40 : 25;
      nodes.push({
        id: nextId('node'),
        type,
        x,
        y,
        hp: maxHp,
        maxHp,
        hitFlash: 0,
        variant: Math.floor(rng() * 3),
      });
      placed += 1;
    }
  };

  spawnCluster('tree', 56, 150, 760);
  spawnCluster('bush', 26, 130, 650);
  spawnCluster('rock', 28, 175, 760);
  spawnCluster('crystal', 12, 270, 760);

  return {
    tick: 0,
    seed,
    day: 1,
    phase: 'DAY',
    phaseTime: 0,
    phaseDuration: DAY_CYCLE_DURATIONS.DAY,
    endlessMode: false,
    victoryReached: false,
    gameOver: false,
    resources: {
      wood: 28,
      stone: 16,
      food: 16,
      crystal: 6,
    },
    populationCap: 2,
    players: [],
    villagers,
    nodes,
    buildings,
    monsters: [],
    projectiles: [],
    loot: [],
    killsTotal: 0,
    nightSpawnTimer: 0,
    monstersRemainingToSpawn: 0,
  };
}

export function addPlayerToWorld(
  world: WorldState,
  id: string,
  name: string,
  heroClass: HeroClass,
  slotOverride?: number
): Player {
  const existing = world.players.find((p) => p.id === id);
  if (existing) {
    existing.connected = true;
    return existing;
  }

  const slot = slotOverride ?? world.players.length;
  const cls = HERO_CLASSES[heroClass];
  const angle = (slot * Math.PI) / 2 + 0.5;
  const x = HEARTH_X + Math.cos(angle) * 56;
  const y = HEARTH_Y + Math.sin(angle) * 56;

  const player: Player = {
    id,
    slot,
    name: name.trim().slice(0, 14) || `Herói ${slot + 1}`,
    heroClass,
    x,
    y,
    vx: 0,
    vy: 0,
    facingX: 0,
    facingY: 1,
    hp: cls.baseHp,
    maxHp: cls.baseHp,
    stamina: 100,
    maxStamina: 100,
    level: 1,
    xp: 0,
    nextXp: 50,
    toolTier: 1,
    attackCooldown: 0,
    attackAnim: 0,
    dashCooldown: 0,
    dashTimer: 0,
    invulnTimer: 0,
    hitFlash: 0,
    respawnTimer: 0,
    walkCycle: 0,
    score: 0,
    kills: 0,
    gathered: 0,
    connected: true,
  };

  world.players.push(player);
  return player;
}

export function canPlaceBuilding(
  world: WorldState,
  gx: number,
  gy: number,
  buildingType: BuildableType
): { ok: boolean; reason?: string } {
  if (gx < 2 || gy < 2 || gx >= MAP_COLS - 2 || gy >= MAP_ROWS - 2) {
    return { ok: false, reason: 'Fora do vale' };
  }
  const tile = getTileAt(gx, gy);
  if (tile === 'water' || tile === 'bridge') {
    return { ok: false, reason: 'Terreno inválido' };
  }
  const bp = BUILDING_BLUEPRINTS[buildingType];
  if (!canAfford(world.resources, bp.cost)) {
    return { ok: false, reason: 'Recursos insuficientes' };
  }

  for (const b of world.buildings) {
    if (b.gx === gx && b.gy === gy && b.hp > 0) {
      return { ok: false, reason: 'Espaço ocupado' };
    }
  }

  const cx = gx * TILE_SIZE + TILE_SIZE / 2;
  const cy = gy * TILE_SIZE + TILE_SIZE / 2;

  for (const n of world.nodes) {
    if (dist(cx, cy, n.x, n.y) < 22) {
      return { ok: false, reason: 'Remova o recurso antes' };
    }
  }

  // Prevent locking players inside a wall on top of them
  if (bp.solid) {
    for (const p of world.players) {
      if (p.respawnTimer <= 0 && dist(cx, cy, p.x, p.y) < 20) {
        return { ok: false, reason: 'Afaste-se para construir' };
      }
    }
  }

  return { ok: true };
}

export function placeBuilding(
  world: WorldState,
  playerId: string,
  buildingType: BuildableType,
  gx: number,
  gy: number,
  events: SimEvent[]
): boolean {
  const player = world.players.find((p) => p.id === playerId);
  if (!player || player.respawnTimer > 0 || world.gameOver) return false;

  const cx = gx * TILE_SIZE + TILE_SIZE / 2;
  const cy = gy * TILE_SIZE + TILE_SIZE / 2;
  if (dist(player.x, player.y, cx, cy) > 220) return false;

  const check = canPlaceBuilding(world, gx, gy, buildingType);
  if (!check.ok) return false;

  const bp = BUILDING_BLUEPRINTS[buildingType];
  spendResources(world.resources, bp.cost);

  const b: Building = {
    id: nextId('bld'),
    type: buildingType,
    gx,
    gy,
    x: cx,
    y: cy,
    hp: bp.maxHp,
    maxHp: bp.maxHp,
    level: 1,
    cooldown: 0,
    hitFlash: 0,
  };
  world.buildings.push(b);

  if (buildingType === 'cabin') {
    world.populationCap += 2;
    for (let i = 0; i < 2; i++) {
      const idx = world.villagers.length;
      world.villagers.push({
        id: nextId('vil'),
        name: VILLAGER_NAMES[idx % VILLAGER_NAMES.length],
        x: cx + (i === 0 ? -16 : 16),
        y: cy + 20,
        targetX: cx,
        targetY: cy + 24,
        state: 'idle',
        carryType: null,
        timer: 0.8 + i * 0.5,
        walkCycle: 0,
        shirtIndex: idx % 4,
      });
    }
  }

  grantPlayerXp(player, 15, events);
  player.score += 25;
  events.push({ kind: 'build', x: cx, y: cy, text: bp.name });
  return true;
}

export function repairOrHealAction(
  world: WorldState,
  playerId: string,
  events: SimEvent[],
  buildingId?: string
): boolean {
  const player = world.players.find((p) => p.id === playerId);
  if (!player || player.respawnTimer > 0 || world.gameOver) return false;

  // 1. Check nearby damaged building
  let target: Building | undefined;
  if (buildingId) {
    target = world.buildings.find((b) => b.id === buildingId && b.hp < b.maxHp);
  } else {
    let bestDist = 76;
    for (const b of world.buildings) {
      if (b.hp > 0 && b.hp < b.maxHp) {
        const d = dist(player.x, player.y, b.x, b.y);
        if (d < bestDist) {
          bestDist = d;
          target = b;
        }
      }
    }
  }

  if (target && world.resources.wood >= 2) {
    world.resources.wood -= 2;
    if (world.resources.stone >= 1) world.resources.stone -= 1;
    target.hp = Math.min(target.maxHp, target.hp + 65);
    player.score += 10;
    events.push({ kind: 'repair', x: target.x, y: target.y, text: '+65 HP', color: '#34d399' });
    return true;
  }

  // 2. Otherwise eat food to heal player
  if (player.hp < player.maxHp && world.resources.food >= 3) {
    world.resources.food -= 3;
    player.hp = Math.min(player.maxHp, player.hp + 35);
    events.push({ kind: 'heal', x: player.x, y: player.y - 12, text: '+35 HP', color: '#4ade80' });
    return true;
  }

  return false;
}

export function upgradePlayerTool(world: WorldState, playerId: string, events: SimEvent[]): boolean {
  const player = world.players.find((p) => p.id === playerId);
  if (!player || player.respawnTimer > 0 || world.gameOver) return false;

  const hasForge = world.buildings.some((b) => b.type === 'forge' && b.hp > 0);
  if (!hasForge) return false;

  const cost = getUpgradeCost(player.toolTier);
  if (!cost || !canAfford(world.resources, cost)) return false;

  spendResources(world.resources, cost);
  player.toolTier += 1;
  player.maxHp += 15;
  player.hp = Math.min(player.maxHp, player.hp + 30);
  player.score += 60;
  events.push({
    kind: 'upgrade',
    x: player.x,
    y: player.y - 16,
    text: `Equipamento Nv.${player.toolTier}!`,
    color: '#fbbf24',
  });
  return true;
}

function grantPlayerXp(player: Player, amount: number, events: SimEvent[]): void {
  player.xp += amount;
  while (player.xp >= player.nextXp) {
    player.xp -= player.nextXp;
    player.level += 1;
    player.nextXp = Math.floor(player.nextXp * 1.45);
    player.maxHp += 15;
    player.hp = Math.min(player.maxHp, player.hp + 35);
    events.push({
      kind: 'levelup',
      x: player.x,
      y: player.y - 18,
      text: `Nível ${player.level}!`,
      color: '#fde047',
    });
  }
}

function respawnResourcesForNewDay(world: WorldState): void {
  const rng = mulberry32(world.seed + world.day * 977);
  const counts: Record<ResourceNodeType, number> = { tree: 0, rock: 0, bush: 0, crystal: 0 };
  for (const n of world.nodes) counts[n.type] += 1;

  const targets: Record<ResourceNodeType, number> = { tree: 52, rock: 26, bush: 24, crystal: 11 };
  (Object.keys(targets) as ResourceNodeType[]).forEach((type) => {
    const missing = Math.min(8, Math.max(0, targets[type] - counts[type]));
    let added = 0;
    let tries = 0;
    while (added < missing && tries < 80) {
      tries += 1;
      const gx = 2 + Math.floor(rng() * (MAP_COLS - 4));
      const gy = 2 + Math.floor(rng() * (MAP_ROWS - 4));
      if (getTileAt(gx, gy) !== 'grass') continue;
      const x = gx * TILE_SIZE + TILE_SIZE / 2;
      const y = gy * TILE_SIZE + TILE_SIZE / 2;
      if (dist(x, y, HEARTH_X, HEARTH_Y) < 190) continue;
      if (world.nodes.some((n) => dist(x, y, n.x, n.y) < 30)) continue;
      if (world.buildings.some((b) => dist(x, y, b.x, b.y) < 36)) continue;
      const maxHp = type === 'rock' ? 50 : type === 'crystal' ? 60 : type === 'tree' ? 40 : 25;
      world.nodes.push({
        id: nextId('node'),
        type,
        x,
        y,
        hp: maxHp,
        maxHp,
        hitFlash: 0,
        variant: Math.floor(rng() * 3),
      });
      added += 1;
    }
  });
}

function spawnNightMonster(world: WorldState, rng: () => number): void {
  // Spawn along outer meadow edges away from Hearth
  const side = Math.floor(rng() * 4);
  let x = HEARTH_X;
  let y = HEARTH_Y;
  if (side === 0) {
    x = 80 + rng() * (WORLD_WIDTH - 160);
    y = 74;
  } else if (side === 1) {
    x = WORLD_WIDTH - 74;
    y = 80 + rng() * (WORLD_HEIGHT - 160);
  } else if (side === 2) {
    x = 80 + rng() * (WORLD_WIDTH - 160);
    y = WORLD_HEIGHT - 74;
  } else {
    x = 74;
    y = 80 + rng() * (WORLD_HEIGHT - 160);
  }

  let type: MonsterType = 'wolf';
  const roll = rng();
  if (world.day >= 3 && roll > 0.72) {
    type = 'golem';
  } else if (world.day >= 2 && roll > 0.48) {
    type = 'wisp';
  } else if (world.day >= 2 && roll > 0.85) {
    type = 'golem';
  }

  const dayScale = 1 + (world.day - 1) * 0.22;
  const maxHp =
    type === 'golem'
      ? Math.round(95 * dayScale)
      : type === 'wisp'
        ? Math.round(45 * dayScale)
        : Math.round(42 * dayScale);
  const speed = type === 'wolf' ? 98 : type === 'wisp' ? 76 : 52;
  const damage =
    type === 'golem'
      ? Math.round(22 * (1 + (world.day - 1) * 0.12))
      : type === 'wisp'
        ? Math.round(14 * (1 + (world.day - 1) * 0.1))
        : Math.round(13 * (1 + (world.day - 1) * 0.1));

  world.monsters.push({
    id: nextId('mon'),
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    hp: maxHp,
    maxHp,
    speed,
    damage,
    state: 'chase',
    stateTimer: 0,
    targetX: HEARTH_X,
    targetY: HEARTH_Y,
    hitFlash: 0,
    walkCycle: 0,
    illuminated: false,
  });
}

function isPointIlluminated(world: WorldState, x: number, y: number): boolean {
  for (const b of world.buildings) {
    if (b.hp <= 0) continue;
    const rad = BUILDING_LIGHT_RADIUS[b.type];
    if (rad > 0 && dist(x, y, b.x, b.y) <= rad * 0.85) {
      return true;
    }
  }
  return false;
}

export function stepWorld(
  world: WorldState,
  inputs: Record<string, PlayerInput>,
  rawDt: number
): SimEvent[] {
  const events: SimEvent[] = [];
  if (world.gameOver) return events;

  const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
  world.tick += 1;

  const rng = mulberry32(world.seed + world.tick * 31 + world.day * 7);

  // 1. Day / Night Cycle Progression
  world.phaseTime += dt;
  if (world.phaseTime >= world.phaseDuration) {
    world.phaseTime -= world.phaseDuration;
    if (world.phase === 'DAWN') {
      world.phase = 'DAY';
      world.phaseDuration = DAY_CYCLE_DURATIONS.DAY;
    } else if (world.phase === 'DAY') {
      world.phase = 'DUSK';
      world.phaseDuration = DAY_CYCLE_DURATIONS.DUSK;
      events.push({ kind: 'dusk', x: HEARTH_X, y: HEARTH_Y, text: 'O crepúsculo cai...' });
    } else if (world.phase === 'DUSK') {
      world.phase = 'NIGHT';
      world.phaseDuration = Math.min(68, DAY_CYCLE_DURATIONS.NIGHT_BASE + (world.day - 1) * 5);
      const count = 4 + world.day * 3;
      world.monstersRemainingToSpawn = count;
      world.nightSpawnTimer = 1.0;
      events.push({ kind: 'night', x: HEARTH_X, y: HEARTH_Y, text: `Noite ${world.day}` });
    } else {
      // Night -> Dawn (Next Day)
      world.phase = 'DAWN';
      world.phaseDuration = DAY_CYCLE_DURATIONS.DAWN;
      world.day += 1;
      world.monstersRemainingToSpawn = 0;

      // Dawn burns remaining weak shadows gradually & triggers farm harvest
      let foodGain = 0;
      for (const b of world.buildings) {
        if (b.type === 'farm' && b.hp > 0) {
          foodGain += 8;
        }
        if (b.type === 'hearth' && b.hp > 0) {
          b.hp = Math.min(b.maxHp, b.hp + 25);
        }
      }
      if (foodGain > 0) {
        world.resources.food += foodGain;
      }

      // Revive any downed players at Dawn
      for (const p of world.players) {
        if (p.respawnTimer > 0) {
          p.respawnTimer = 0;
          p.hp = Math.round(p.maxHp * 0.75);
          p.x = HEARTH_X;
          p.y = HEARTH_Y + 40;
        } else {
          p.hp = Math.min(p.maxHp, p.hp + 20);
        }
        p.score += 50;
      }

      respawnResourcesForNewDay(world);

      if (world.day >= 6 && !world.endlessMode && !world.victoryReached) {
        world.victoryReached = true;
      }

      events.push({
        kind: 'dawn',
        x: HEARTH_X,
        y: HEARTH_Y,
        text: foodGain > 0 ? `Amanheceu! +${foodGain} Comida` : `Dia ${world.day}`,
      });
    }
  }

  // During Dawn, lingering monsters flee / burn in sunlight
  if (world.phase === 'DAWN' && world.monsters.length > 0) {
    for (let i = world.monsters.length - 1; i >= 0; i--) {
      const m = world.monsters[i];
      m.hp -= 28 * dt;
      m.hitFlash = 0.1;
      if (m.hp <= 0) {
        world.monsters.splice(i, 1);
      }
    }
  }

  // Spawn nocturnal waves during Night
  if (world.phase === 'NIGHT' && world.monstersRemainingToSpawn > 0) {
    world.nightSpawnTimer -= dt;
    if (world.nightSpawnTimer <= 0) {
      const burst = world.day >= 3 && world.monstersRemainingToSpawn >= 2 ? 2 : 1;
      for (let i = 0; i < burst; i++) {
        spawnNightMonster(world, rng);
        world.monstersRemainingToSpawn -= 1;
      }
      world.nightSpawnTimer = Math.max(1.5, 3.6 - world.day * 0.25);
    }
  }

  // 2. Update Players
  for (const p of world.players) {
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.attackCooldown > 0) p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    if (p.attackAnim > 0) p.attackAnim = Math.max(0, p.attackAnim - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);

    if (p.respawnTimer > 0) {
      p.respawnTimer = Math.max(0, p.respawnTimer - dt);
      if (p.respawnTimer <= 0) {
        p.hp = Math.round(p.maxHp * 0.7);
        p.x = HEARTH_X;
        p.y = HEARTH_Y + 42;
        p.invulnTimer = 1.5;
      }
      continue;
    }

    p.stamina = Math.min(p.maxStamina, p.stamina + 24 * dt);

    // Passive daytime cabin regen near Hearth/Cabins
    if (world.phase !== 'NIGHT') {
      if (dist(p.x, p.y, HEARTH_X, HEARTH_Y) < 95) {
        p.hp = Math.min(p.maxHp, p.hp + 3.5 * dt);
      }
    }

    const input = inputs[p.id];
    const cls = HERO_CLASSES[p.heroClass];
    let mx = input?.moveX ?? 0;
    let my = input?.moveY ?? 0;
    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }

    if (input?.dashJustPressed && p.dashCooldown <= 0 && p.stamina >= 28 && len > 0.1) {
      p.dashTimer = 0.16;
      p.dashCooldown = 0.9;
      p.invulnTimer = 0.22;
      p.stamina -= 28;
    }

    if (p.dashTimer > 0) {
      p.dashTimer = Math.max(0, p.dashTimer - dt);
    }

    const speedMul = p.dashTimer > 0 ? 2.45 : 1;
    const levelSpeedBonus = 1 + (p.level - 1) * 0.03;
    const moveSpeed = cls.baseSpeed * speedMul * levelSpeedBonus;

    p.vx = mx * moveSpeed;
    p.vy = my * moveSpeed;

    if (Math.abs(mx) > 0.08 || Math.abs(my) > 0.08) {
      p.facingX = mx;
      p.facingY = my;
      p.walkCycle += dt * (p.dashTimer > 0 ? 18 : 10);
    } else if (input?.facingX !== undefined && input?.facingY !== undefined) {
      const fl = Math.hypot(input.facingX, input.facingY);
      if (fl > 0.05) {
        p.facingX = input.facingX / fl;
        p.facingY = input.facingY / fl;
      }
    }

    // Move with axis separation & water/solid-building collision
    const nx = clamp(p.x + p.vx * dt, 36, WORLD_WIDTH - 36);
    const gxX = Math.floor(nx / TILE_SIZE);
    const gyCur = Math.floor(p.y / TILE_SIZE);
    if (isTileWalkableForEntity(gxX, gyCur, world.buildings, false)) {
      p.x = nx;
    }

    const ny = clamp(p.y + p.vy * dt, 36, WORLD_HEIGHT - 36);
    const gxCur = Math.floor(p.x / TILE_SIZE);
    const gyY = Math.floor(ny / TILE_SIZE);
    if (isTileWalkableForEntity(gxCur, gyY, world.buildings, false)) {
      p.y = ny;
    }

    // Heal / Repair action
    if (input?.healJustPressed) {
      repairOrHealAction(world, p.id, events);
    }

    // Attack / Gather action
    if (input?.attackJustPressed && p.attackCooldown <= 0) {
      p.attackCooldown = 0.34;
      p.attackAnim = 0.22;
      const fx = p.facingX || 0;
      const fy = p.facingY || 1;
      const reach = 56 + p.toolTier * 4;
      const attackDmg = 16 + cls.attackBonus + (p.toolTier - 1) * 7 + (p.level - 1) * 2;
      const gatherDmg = 14 + (p.toolTier - 1) * 7 + (p.heroClass === 'ranger' ? 4 : 0);

      let hitMonster = false;
      for (let i = world.monsters.length - 1; i >= 0; i--) {
        const m = world.monsters[i];
        const dx = m.x - p.x;
        const dy = m.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d <= reach + (m.type === 'golem' ? 14 : 6)) {
          const dot = d > 0.1 ? (dx * fx + dy * fy) / d : 1;
          if (dot > -0.15 || d < 28) {
            hitMonster = true;
            const bonus = m.illuminated ? 1.3 : 1;
            const dmg = Math.round(attackDmg * bonus);
            m.hp -= dmg;
            m.hitFlash = 0.14;
            const push = m.type === 'golem' ? 14 : 26;
            if (d > 0.1) {
              m.x = clamp(m.x + (dx / d) * push, 40, WORLD_WIDTH - 40);
              m.y = clamp(m.y + (dy / d) * push, 40, WORLD_HEIGHT - 40);
            }
            events.push({
              kind: 'hit',
              x: m.x,
              y: m.y - 12,
              text: `-${dmg}`,
              color: m.illuminated ? '#fde047' : '#ffffff',
              heavy: m.hp <= 0,
            });

            if (m.hp <= 0) {
              world.monsters.splice(i, 1);
              p.kills += 1;
              world.killsTotal += 1;
              p.score += m.type === 'golem' ? 80 : 35;
              grantPlayerXp(p, m.type === 'golem' ? 32 : 16, events);

              // Drop crystal & occasional heart/food
              world.loot.push({
                id: nextId('loot'),
                type: 'crystal',
                amount: m.type === 'golem' ? 4 : m.type === 'wisp' ? 3 : 2,
                x: m.x + (rng() - 0.5) * 14,
                y: m.y + (rng() - 0.5) * 14,
                life: 35,
                bobPhase: rng() * 6.28,
              });
              if (rng() < 0.35) {
                world.loot.push({
                  id: nextId('loot'),
                  type: rng() < 0.5 ? 'heart' : 'food',
                  amount: rng() < 0.5 ? 20 : 3,
                  x: m.x + (rng() - 0.5) * 16,
                  y: m.y + (rng() - 0.5) * 16,
                  life: 30,
                  bobPhase: rng() * 6.28,
                });
              }
            }
          }
        }
      }

      // Gather nearest resource node in front (even if a monster wasn't hit, or alongside)
      if (!hitMonster) {
        let bestNodeIdx = -1;
        let bestScore = Infinity;
        for (let i = 0; i < world.nodes.length; i++) {
          const n = world.nodes[i];
          const dx = n.x - p.x;
          const dy = n.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d <= reach + 6) {
            const dot = d > 0.1 ? (dx * fx + dy * fy) / d : 1;
            if (dot > -0.25 || d < 26) {
              const score = d - dot * 12;
              if (score < bestScore) {
                bestScore = score;
                bestNodeIdx = i;
              }
            }
          }
        }

        if (bestNodeIdx !== -1) {
          const n = world.nodes[bestNodeIdx];
          n.hp -= gatherDmg;
          n.hitFlash = 0.14;
          const yieldKind: ResourceType =
            n.type === 'tree'
              ? 'wood'
              : n.type === 'rock'
                ? 'stone'
                : n.type === 'bush'
                  ? 'food'
                  : 'crystal';
          const evKind = n.type === 'tree' ? 'chop' : n.type === 'bush' ? 'forage' : 'mine';
          const hitYield = n.type === 'crystal' ? 1 : 2;
          world.resources[yieldKind] += hitYield;
          p.gathered += hitYield;
          p.score += 4;
          grantPlayerXp(p, 4, events);

          events.push({
            kind: evKind,
            x: n.x,
            y: n.y - 10,
            text: `+${hitYield}`,
            color:
              yieldKind === 'wood'
                ? '#d97706'
                : yieldKind === 'stone'
                  ? '#cbd5e1'
                  : yieldKind === 'food'
                    ? '#fb7185'
                    : '#38bdf8',
          });

          if (n.hp <= 0) {
            world.nodes.splice(bestNodeIdx, 1);
            const bonus = n.type === 'crystal' ? 3 : 4;
            world.resources[yieldKind] += bonus;
            p.gathered += bonus;
            grantPlayerXp(p, 8, events);
          }
        }
      }
    }

    // Collect nearby loot drops
    for (let i = world.loot.length - 1; i >= 0; i--) {
      const l = world.loot[i];
      if (dist(p.x, p.y, l.x, l.y) <= 34) {
        if (l.type === 'heart') {
          p.hp = Math.min(p.maxHp, p.hp + l.amount);
          events.push({ kind: 'pickup', x: p.x, y: p.y - 12, text: `+${l.amount} HP`, color: '#4ade80' });
        } else {
          world.resources[l.type] += l.amount;
          p.gathered += l.amount;
          events.push({ kind: 'pickup', x: l.x, y: l.y - 8, text: `+${l.amount}`, color: '#38bdf8' });
        }
        world.loot.splice(i, 1);
      }
    }
  }

  // 3. Update Villagers (autonomous community helpers!)
  for (const v of world.villagers) {
    if (world.phase === 'NIGHT') {
      v.state = 'shelter';
      v.targetX = HEARTH_X + ((v.shirtIndex % 2 === 0 ? -1 : 1) * 32);
      v.targetY = HEARTH_Y + 26;
    } else if (v.state === 'shelter') {
      v.state = 'idle';
      v.timer = 0.5;
    }

    if (v.state === 'idle') {
      v.timer -= dt;
      if (v.timer <= 0) {
        // Find nearest wood or bush node
        let nearest: ResourceNode | null = null;
        let bestD = 380;
        for (const n of world.nodes) {
          if (n.type === 'tree' || n.type === 'bush' || n.type === 'rock') {
            const d = dist(v.x, v.y, n.x, n.y);
            if (d < bestD) {
              bestD = d;
              nearest = n;
            }
          }
        }
        if (nearest) {
          v.targetX = nearest.x;
          v.targetY = nearest.y;
          v.carryType =
            nearest.type === 'tree' ? 'wood' : nearest.type === 'bush' ? 'food' : 'stone';
          v.state = 'gather';
          v.timer = 2.0;
        } else {
          v.targetX = HEARTH_X + (rng() - 0.5) * 140;
          v.targetY = HEARTH_Y + (rng() - 0.5) * 140;
          v.timer = 2.5;
        }
      }
    } else if (v.state === 'gather') {
      const d = dist(v.x, v.y, v.targetX, v.targetY);
      if (d > 24) {
        const vx = ((v.targetX - v.x) / d) * 64;
        const vy = ((v.targetY - v.y) / d) * 64;
        v.x += vx * dt;
        v.y += vy * dt;
        v.walkCycle += dt * 7;
      } else {
        v.timer -= dt;
        if (v.timer <= 0) {
          v.state = 'return';
          v.targetX = HEARTH_X;
          v.targetY = HEARTH_Y + 18;
        }
      }
    } else if (v.state === 'return') {
      const d = dist(v.x, v.y, v.targetX, v.targetY);
      if (d > 26) {
        const vx = ((v.targetX - v.x) / d) * 72;
        const vy = ((v.targetY - v.y) / d) * 72;
        v.x += vx * dt;
        v.y += vy * dt;
        v.walkCycle += dt * 7;
      } else {
        if (v.carryType) {
          world.resources[v.carryType] += 2;
        }
        v.carryType = null;
        v.state = 'idle';
        v.timer = 1.4;
      }
    } else if (v.state === 'shelter') {
      const d = dist(v.x, v.y, v.targetX, v.targetY);
      if (d > 14) {
        v.x += ((v.targetX - v.x) / d) * 85 * dt;
        v.y += ((v.targetY - v.y) / d) * 85 * dt;
        v.walkCycle += dt * 8;
      }
    }
  }

  // 4. Update Buildings (Watchtowers fire arrows)
  for (let i = world.buildings.length - 1; i >= 0; i--) {
    const b = world.buildings[i];
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt);

    if (b.type === 'tower' && b.hp > 0) {
      b.cooldown = Math.max(0, b.cooldown - dt);
      if (b.cooldown <= 0 && world.monsters.length > 0) {
        let nearest: Monster | null = null;
        let bestD = 265;
        for (const m of world.monsters) {
          const d = dist(b.x, b.y, m.x, m.y);
          if (d < bestD) {
            bestD = d;
            nearest = m;
          }
        }
        if (nearest) {
          b.cooldown = 1.05;
          const dx = nearest.x - b.x;
          const dy = nearest.y - b.y;
          const d = Math.hypot(dx, dy) || 1;
          world.projectiles.push({
            id: nextId('prj'),
            owner: 'tower',
            x: b.x,
            y: b.y - 10,
            vx: (dx / d) * 340,
            vy: (dy / d) * 340,
            damage: 16 + world.day * 2,
            life: 1.0,
            color: '#fbbf24',
          });
          events.push({ kind: 'shoot', x: b.x, y: b.y - 10 });
        }
      }
    }
  }

  // 5. Update Monsters
  for (let i = world.monsters.length - 1; i >= 0; i--) {
    const m = world.monsters[i];
    if (m.hitFlash > 0) m.hitFlash = Math.max(0, m.hitFlash - dt);
    m.illuminated = isPointIlluminated(world, m.x, m.y);

    // Pick target: nearest alive player within 220px, or nearest building, or Hearth
    let targetType: 'player' | 'building' = 'building';
    let targetPlayer: Player | null = null;
    let targetBuilding: Building | null = null;
    let bestScore = Infinity;

    for (const p of world.players) {
      if (p.respawnTimer > 0) continue;
      const d = dist(m.x, m.y, p.x, p.y);
      const maxAggro = m.type === 'wolf' ? 260 : 180;
      if (d < maxAggro && d < bestScore) {
        bestScore = d;
        targetPlayer = p;
        targetType = 'player';
      }
    }

    if (targetType !== 'player') {
      let bestBD = Infinity;
      for (const b of world.buildings) {
        if (b.hp <= 0) continue;
        // Wisps ignore walls and seek Hearth / Towers
        if (m.type === 'wisp' && b.type === 'wall') continue;
        const d = dist(m.x, m.y, b.x, b.y);
        const weight = b.type === 'hearth' ? d * 0.85 : d;
        if (weight < bestBD) {
          bestBD = weight;
          targetBuilding = b;
        }
      }
    }

    const tx = targetPlayer ? targetPlayer.x : targetBuilding ? targetBuilding.x : HEARTH_X;
    const ty = targetPlayer ? targetPlayer.y : targetBuilding ? targetBuilding.y : HEARTH_Y;
    const dx = tx - m.x;
    const dy = ty - m.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;

    const slowFactor = m.illuminated && m.type !== 'golem' ? 0.72 : 1;

    if (m.state === 'chase') {
      const engageRange = m.type === 'wisp' ? 165 : m.type === 'golem' ? 40 : 88;
      if (d <= engageRange) {
        m.state = 'windup';
        m.stateTimer = m.type === 'golem' ? 0.65 : m.type === 'wisp' ? 0.55 : 0.38;
        m.targetX = tx;
        m.targetY = ty;
        m.vx = 0;
        m.vy = 0;
      } else {
        m.vx = ux * m.speed * slowFactor;
        m.vy = uy * m.speed * slowFactor;
        m.walkCycle += dt * 8;
        const nx = clamp(m.x + m.vx * dt, 32, WORLD_WIDTH - 32);
        const ny = clamp(m.y + m.vy * dt, 32, WORLD_HEIGHT - 32);

        if (m.type === 'wisp') {
          m.x = nx;
          m.y = ny;
        } else {
          const gx = Math.floor(nx / TILE_SIZE);
          const gy = Math.floor(ny / TILE_SIZE);
          if (isTileWalkableForEntity(gx, gy, world.buildings, false)) {
            m.x = nx;
            m.y = ny;
          } else {
            // Attack blocking building directly!
            const blocker = world.buildings.find((b) => b.gx === gx && b.gy === gy && b.hp > 0);
            if (blocker) {
              m.state = 'windup';
              m.stateTimer = 0.45;
              m.targetX = blocker.x;
              m.targetY = blocker.y;
            } else {
              m.x = nx;
              m.y = ny;
            }
          }
        }
      }
    } else if (m.state === 'windup') {
      m.stateTimer -= dt;
      if (m.stateTimer <= 0) {
        if (m.type === 'wisp') {
          // Fire shadow bolt
          const bdx = tx - m.x;
          const bdy = ty - m.y;
          const bd = Math.hypot(bdx, bdy) || 1;
          world.projectiles.push({
            id: nextId('prj'),
            owner: 'wisp',
            x: m.x,
            y: m.y,
            vx: (bdx / bd) * 210,
            vy: (bdy / bd) * 210,
            damage: m.damage,
            life: 1.4,
            color: '#c084fc',
          });
          m.state = 'cooldown';
          m.stateTimer = 1.1;
        } else if (m.type === 'wolf') {
          const ldx = m.targetX - m.x;
          const ldy = m.targetY - m.y;
          const ld = Math.hypot(ldx, ldy) || 1;
          m.vx = (ldx / ld) * m.speed * 2.5;
          m.vy = (ldy / ld) * m.speed * 2.5;
          m.state = 'lunge';
          m.stateTimer = 0.28;
        } else {
          // Golem slam
          m.state = 'lunge';
          m.stateTimer = 0.16;
        }
      }
    } else if (m.state === 'lunge') {
      m.stateTimer -= dt;
      if (m.type === 'wolf') {
        m.x = clamp(m.x + m.vx * dt, 32, WORLD_WIDTH - 32);
        m.y = clamp(m.y + m.vy * dt, 32, WORLD_HEIGHT - 32);
      }

      // Apply melee hit on players or buildings within strike radius
      const strikeRad = m.type === 'golem' ? 50 : 32;
      for (const p of world.players) {
        if (p.respawnTimer <= 0 && p.invulnTimer <= 0 && dist(m.x, m.y, p.x, p.y) <= strikeRad) {
          p.hp -= m.damage;
          p.invulnTimer = 0.7;
          p.hitFlash = 0.16;
          events.push({ kind: 'hit', x: p.x, y: p.y - 12, text: `-${m.damage}`, color: '#f87171', heavy: true });
          if (p.hp <= 0) {
            p.hp = 0;
            p.respawnTimer = 5.5;
            events.push({ kind: 'death', x: p.x, y: p.y, text: `${p.name} caiu!` });
          }
        }
      }

      for (let bi = world.buildings.length - 1; bi >= 0; bi--) {
        const b = world.buildings[bi];
        if (b.hp > 0 && dist(m.x, m.y, b.x, b.y) <= strikeRad + 8) {
          const bDmg = m.type === 'golem' ? Math.round(m.damage * 1.4) : m.damage;
          b.hp -= bDmg;
          b.hitFlash = 0.15;
          events.push({ kind: 'hit', x: b.x, y: b.y - 10, text: `-${bDmg}`, color: '#fb923c' });
          if (b.hp <= 0) {
            b.hp = 0;
            if (b.type === 'hearth') {
              world.gameOver = true;
            } else {
              world.buildings.splice(bi, 1);
            }
          }
          break;
        }
      }

      if (m.stateTimer <= 0) {
        m.state = 'cooldown';
        m.stateTimer = m.type === 'golem' ? 0.9 : 0.55;
      }
    } else if (m.state === 'cooldown') {
      m.stateTimer -= dt;
      if (m.stateTimer <= 0) {
        m.state = 'chase';
      }
    }
  }

  // 6. Update Projectiles
  for (let i = world.projectiles.length - 1; i >= 0; i--) {
    const pr = world.projectiles[i];
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    let remove = pr.life <= 0;

    if (!remove && pr.owner === 'tower') {
      for (let mi = world.monsters.length - 1; mi >= 0; mi--) {
        const m = world.monsters[mi];
        if (dist(pr.x, pr.y, m.x, m.y) <= 18) {
          m.hp -= pr.damage;
          m.hitFlash = 0.12;
          events.push({ kind: 'hit', x: m.x, y: m.y - 10, text: `-${pr.damage}`, color: '#fde047' });
          if (m.hp <= 0) {
            world.monsters.splice(mi, 1);
            world.killsTotal += 1;
            world.loot.push({
              id: nextId('loot'),
              type: 'crystal',
              amount: 2,
              x: m.x,
              y: m.y,
              life: 30,
              bobPhase: 0,
            });
          }
          remove = true;
          break;
        }
      }
    } else if (!remove && pr.owner === 'wisp') {
      for (const p of world.players) {
        if (p.respawnTimer <= 0 && p.invulnTimer <= 0 && dist(pr.x, pr.y, p.x, p.y) <= 18) {
          p.hp -= pr.damage;
          p.invulnTimer = 0.55;
          p.hitFlash = 0.15;
          events.push({ kind: 'hit', x: p.x, y: p.y - 12, text: `-${pr.damage}`, color: '#f87171' });
          if (p.hp <= 0) {
            p.hp = 0;
            p.respawnTimer = 5.5;
            events.push({ kind: 'death', x: p.x, y: p.y, text: `${p.name} caiu!` });
          }
          remove = true;
          break;
        }
      }
      if (!remove) {
        for (let bi = world.buildings.length - 1; bi >= 0; bi--) {
          const b = world.buildings[bi];
          if (b.type !== 'wall' && b.hp > 0 && dist(pr.x, pr.y, b.x, b.y) <= 20) {
            b.hp -= pr.damage;
            b.hitFlash = 0.12;
            if (b.hp <= 0) {
              b.hp = 0;
              if (b.type === 'hearth') world.gameOver = true;
              else world.buildings.splice(bi, 1);
            }
            remove = true;
            break;
          }
        }
      }
    }

    if (remove) {
      world.projectiles.splice(i, 1);
    }
  }

  // 7. Update Loot decay
  for (let i = world.loot.length - 1; i >= 0; i--) {
    world.loot[i].life -= dt;
    world.loot[i].bobPhase += dt * 4;
    if (world.loot[i].life <= 0) {
      world.loot.splice(i, 1);
    }
  }

  // Update node hit flashes
  for (const n of world.nodes) {
    if (n.hitFlash > 0) n.hitFlash = Math.max(0, n.hitFlash - dt);
  }

  return events;
}
