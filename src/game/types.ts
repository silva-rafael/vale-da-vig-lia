export type GameMode = 'solo' | 'local' | 'online';

export type ScreenState = 'TITLE' | 'LOBBY' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';

export type DayPhase = 'DAWN' | 'DAY' | 'DUSK' | 'NIGHT';

export type HeroClass = 'guardian' | 'ranger' | 'smith' | 'mystic';

export type ResourceType = 'wood' | 'stone' | 'food' | 'crystal';

export type Resources = {
  wood: number;
  stone: number;
  food: number;
  crystal: number;
};

export type BuildingType = 'hearth' | 'cabin' | 'farm' | 'wall' | 'torch' | 'tower' | 'forge';

export type BuildableType = Exclude<BuildingType, 'hearth'>;

export type ResourceNodeType = 'tree' | 'rock' | 'bush' | 'crystal';

export type MonsterType = 'wolf' | 'golem' | 'wisp';

export type TileKind = 'grass' | 'dirt' | 'water' | 'bridge' | 'stone_floor';

export type PlayerInput = {
  moveX: number;
  moveY: number;
  facingX?: number;
  facingY?: number;
  attackJustPressed?: boolean;
  dashJustPressed?: boolean;
  healJustPressed?: boolean;
};

export type Player = {
  id: string;
  slot: number;
  name: string;
  heroClass: HeroClass;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  level: number;
  xp: number;
  nextXp: number;
  toolTier: number;
  attackCooldown: number;
  attackAnim: number;
  dashCooldown: number;
  dashTimer: number;
  invulnTimer: number;
  hitFlash: number;
  respawnTimer: number;
  walkCycle: number;
  score: number;
  kills: number;
  gathered: number;
  connected: boolean;
};

export type Villager = {
  id: string;
  name: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  state: 'idle' | 'gather' | 'return' | 'shelter';
  carryType: ResourceType | null;
  timer: number;
  walkCycle: number;
  shirtIndex: number;
};

export type ResourceNode = {
  id: string;
  type: ResourceNodeType;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  variant: number;
};

export type Building = {
  id: string;
  type: BuildingType;
  gx: number;
  gy: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  level: number;
  cooldown: number;
  hitFlash: number;
};

export type Monster = {
  id: string;
  type: MonsterType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  state: 'chase' | 'windup' | 'lunge' | 'cooldown';
  stateTimer: number;
  targetX: number;
  targetY: number;
  hitFlash: number;
  walkCycle: number;
  illuminated: boolean;
};

export type Projectile = {
  id: string;
  owner: 'tower' | 'wisp';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  color: string;
};

export type LootDrop = {
  id: string;
  type: ResourceType | 'heart';
  amount: number;
  x: number;
  y: number;
  life: number;
  bobPhase: number;
};

export type SimEventKind =
  | 'hit'
  | 'chop'
  | 'mine'
  | 'forage'
  | 'build'
  | 'repair'
  | 'upgrade'
  | 'levelup'
  | 'shoot'
  | 'dawn'
  | 'dusk'
  | 'night'
  | 'death'
  | 'pickup'
  | 'heal';

export type SimEvent = {
  kind: SimEventKind;
  x: number;
  y: number;
  text?: string;
  color?: string;
  heavy?: boolean;
};

export type WorldState = {
  tick: number;
  seed: number;
  day: number;
  phase: DayPhase;
  phaseTime: number;
  phaseDuration: number;
  endlessMode: boolean;
  victoryReached: boolean;
  gameOver: boolean;
  resources: Resources;
  populationCap: number;
  players: Player[];
  villagers: Villager[];
  nodes: ResourceNode[];
  buildings: Building[];
  monsters: Monster[];
  projectiles: Projectile[];
  loot: LootDrop[];
  killsTotal: number;
  nightSpawnTimer: number;
  monstersRemainingToSpawn: number;
};

export type ChatMessage = {
  id: string;
  sender: string;
  text: string;
  time: number;
};

export type ClientMessage =
  | {
      type: 'room:create';
      roomCode?: string;
      playerName: string;
      heroClass: HeroClass;
    }
  | {
      type: 'room:join';
      roomCode: string;
      playerName: string;
      heroClass: HeroClass;
    }
  | {
      type: 'player:input';
      input: PlayerInput;
    }
  | {
      type: 'player:build';
      buildingType: BuildableType;
      gx: number;
      gy: number;
    }
  | {
      type: 'player:repair';
      buildingId?: string;
    }
  | {
      type: 'player:upgrade';
    }
  | {
      type: 'game:continue_endless';
    }
  | {
      type: 'game:restart';
    }
  | {
      type: 'chat:send';
      text: string;
    };

export type ServerMessage =
  | {
      type: 'room:joined';
      roomCode: string;
      playerId: string;
      state: WorldState;
      chat: ChatMessage[];
    }
  | {
      type: 'room:error';
      message: string;
    }
  | {
      type: 'world:snapshot';
      state: WorldState;
      events: SimEvent[];
    }
  | {
      type: 'chat:message';
      message: ChatMessage;
    }
  | {
      type: 'player:notice';
      text: string;
    };
