import type { BuildableType, BuildingType, HeroClass, Resources, TileKind } from './types.ts';

export const TILE_SIZE = 32;
export const MAP_COLS = 48;
export const MAP_ROWS = 36;
export const WORLD_WIDTH = MAP_COLS * TILE_SIZE; // 1536
export const WORLD_HEIGHT = MAP_ROWS * TILE_SIZE; // 1152

export const HEARTH_GX = 24;
export const HEARTH_GY = 18;
export const HEARTH_X = HEARTH_GX * TILE_SIZE + TILE_SIZE / 2;
export const HEARTH_Y = HEARTH_GY * TILE_SIZE + TILE_SIZE / 2;

export const DAY_CYCLE_DURATIONS = {
  DAWN: 10,
  DAY: 50,
  DUSK: 14,
  NIGHT_BASE: 42,
};

export const HERO_CLASSES: Record<
  HeroClass,
  {
    label: string;
    role: string;
    cloakColor: string;
    trimColor: string;
    baseSpeed: number;
    baseHp: number;
    attackBonus: number;
  }
> = {
  guardian: {
    label: 'Guardião',
    role: 'Escudo & Espada',
    cloakColor: '#dc2626',
    trimColor: '#fbbf24',
    baseSpeed: 148,
    baseHp: 125,
    attackBonus: 3,
  },
  ranger: {
    label: 'Patrulheira',
    role: 'Agilidade & Coleta',
    cloakColor: '#10b981',
    trimColor: '#d9f99d',
    baseSpeed: 168,
    baseHp: 100,
    attackBonus: 1,
  },
  smith: {
    label: 'Ferreiro',
    role: 'Força & Construção',
    cloakColor: '#2563eb',
    trimColor: '#cbd5e1',
    baseSpeed: 142,
    baseHp: 120,
    attackBonus: 4,
  },
  mystic: {
    label: 'Mística',
    role: 'Luz & Vigília',
    cloakColor: '#7c3aed',
    trimColor: '#fde68a',
    baseSpeed: 155,
    baseHp: 105,
    attackBonus: 2,
  },
};

export type BuildingBlueprint = {
  type: BuildableType;
  name: string;
  shortDesc: string;
  cost: Resources;
  maxHp: number;
  solid: boolean;
  lightRadius: number;
  hotkey: string;
};

export const BUILDING_BLUEPRINTS: Record<BuildableType, BuildingBlueprint> = {
  wall: {
    type: 'wall',
    name: 'Muralha',
    shortDesc: 'Barreira defensiva contra monstros',
    cost: { wood: 5, stone: 5, food: 0, crystal: 0 },
    maxHp: 200,
    solid: true,
    lightRadius: 0,
    hotkey: '1',
  },
  torch: {
    type: 'torch',
    name: 'Tocha',
    shortDesc: 'Ilumina a noite e enfraquece espectros',
    cost: { wood: 4, stone: 0, food: 0, crystal: 2 },
    maxHp: 75,
    solid: false,
    lightRadius: 185,
    hotkey: '2',
  },
  cabin: {
    type: 'cabin',
    name: 'Cabana',
    shortDesc: '+2 Aldeões coletores e abrigo',
    cost: { wood: 14, stone: 4, food: 4, crystal: 0 },
    maxHp: 150,
    solid: true,
    lightRadius: 95,
    hotkey: '3',
  },
  farm: {
    type: 'farm',
    name: 'Horta',
    shortDesc: 'Produz +8 Comida a cada amanhecer',
    cost: { wood: 10, stone: 2, food: 4, crystal: 0 },
    maxHp: 90,
    solid: false,
    lightRadius: 0,
    hotkey: '4',
  },
  tower: {
    type: 'tower',
    name: 'Torre Vigia',
    shortDesc: 'Dispara flechas automáticas à noite',
    cost: { wood: 14, stone: 14, food: 0, crystal: 4 },
    maxHp: 180,
    solid: true,
    lightRadius: 150,
    hotkey: '5',
  },
  forge: {
    type: 'forge',
    name: 'Forja',
    shortDesc: 'Permite evoluir armas e ferramentas',
    cost: { wood: 16, stone: 18, food: 0, crystal: 6 },
    maxHp: 220,
    solid: true,
    lightRadius: 140,
    hotkey: '6',
  },
};

export const BUILDING_ORDER: BuildableType[] = [
  'wall',
  'torch',
  'cabin',
  'farm',
  'tower',
  'forge',
];

export const BUILDING_LIGHT_RADIUS: Record<BuildingType, number> = {
  hearth: 250,
  cabin: 95,
  farm: 0,
  wall: 0,
  torch: 185,
  tower: 150,
  forge: 140,
};

export const VILLAGER_NAMES = [
  'Bram',
  'Lina',
  'Téo',
  'Clara',
  'Davi',
  'Rosa',
  'Ivo',
  'Maya',
  'Otto',
  'Sara',
];

export function getUpgradeCost(currentTier: number): Resources | null {
  if (currentTier >= 4) return null;
  if (currentTier === 1) return { wood: 10, stone: 12, food: 0, crystal: 6 };
  if (currentTier === 2) return { wood: 16, stone: 20, food: 0, crystal: 12 };
  return { wood: 24, stone: 28, food: 0, crystal: 20 };
}

/** Deterministic static tile lookup for the 48x36 valley map */
export function getTileAt(gx: number, gy: number): TileKind {
  if (gx < 0 || gy < 0 || gx >= MAP_COLS || gy >= MAP_ROWS) {
    return 'water';
  }
  // Outer stream border around the valley with 4 bridges at cardinal roads
  const isBorderWater = gx === 0 || gy === 0 || gx === MAP_COLS - 1 || gy === MAP_ROWS - 1;
  // Scenic winding creek on the left-bottom and top-right corners
  const creekLeft = gx >= 4 && gx <= 6 && gy >= 24 && gy <= 32 && !(gy === 28);
  const creekRight = gx >= 40 && gx <= 42 && gy >= 4 && gy <= 12 && !(gy === 8);

  const isCardinalBridge =
    (gx >= 23 && gx <= 25 && (gy === 0 || gy === MAP_ROWS - 1)) ||
    (gy >= 17 && gy <= 19 && (gx === 0 || gx === MAP_COLS - 1)) ||
    (gx >= 4 && gx <= 6 && gy === 28) ||
    (gx >= 40 && gx <= 42 && gy === 8);

  if (isCardinalBridge) return 'bridge';
  if (isBorderWater || creekLeft || creekRight) return 'water';

  // Central stone plaza around the Hearth
  const dx = gx - HEARTH_GX;
  const dy = gy - HEARTH_GY;
  const distSq = dx * dx + dy * dy;
  if (distSq <= 5) return 'stone_floor';

  // Dirt pathways radiating from village square
  if (
    (Math.abs(gx - HEARTH_GX) <= 1 && gy >= 2 && gy <= MAP_ROWS - 3) ||
    (Math.abs(gy - HEARTH_GY) <= 1 && gx >= 2 && gx <= MAP_COLS - 3)
  ) {
    return 'dirt';
  }

  return 'grass';
}
