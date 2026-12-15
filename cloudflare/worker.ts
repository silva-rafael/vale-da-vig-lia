import { DurableObject } from 'cloudflare:workers';
import {
  addPlayerToWorld,
  createInitialWorld,
  placeBuilding,
  repairOrHealAction,
  stepWorld,
  upgradePlayerTool,
} from '../src/game/simulation.ts';
import { BUILDING_BLUEPRINTS, HERO_CLASSES } from '../src/game/constants.ts';
import type {
  BuildableType,
  ChatMessage,
  ClientMessage,
  HeroClass,
  PlayerInput,
  ServerMessage,
  SimEvent,
  WorldState,
} from '../src/game/types.ts';

interface Env {
  GAME_ROOM: DurableObjectNamespace<GameRoom>;
  ASSETS: { fetch(request: Request): Promise<Response> };
}

type SocketAttachment = {
  playerId: string;
};

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t<>]/g, ' ').trim().slice(0, maxLen);
}

function validateHeroClass(raw: unknown): HeroClass {
  if (typeof raw === 'string' && raw in HERO_CLASSES) {
    return raw as HeroClass;
  }
  return 'guardian';
}

function validateBuildable(raw: unknown): BuildableType | null {
  if (typeof raw === 'string' && raw in BUILDING_BLUEPRINTS) {
    return raw as BuildableType;
  }
  return null;
}

export class GameRoom extends DurableObject<Env> {
  private roomCode: string | null = null;
  private world: WorldState | null = null;
  private inputs: Record<string, PlayerInput> = {};
  private pendingEvents: SimEvent[] = [];
  private chat: ChatMessage[] = [];
  private lastTickAt = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.blockConcurrencyWhile(async () => {
      const savedCode = await this.ctx.storage.get<string>('roomCode');
      const savedWorld = await this.ctx.storage.get<WorldState>('world');
      const savedChat = await this.ctx.storage.get<ChatMessage[]>('chat');
      if (savedCode) this.roomCode = savedCode;
      if (savedWorld) this.world = savedWorld;
      if (savedChat) this.chat = savedChat;
    });
  }

  private sendMsg(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Socket closed
    }
  }

  private broadcast(msg: ServerMessage): void {
    const raw = JSON.stringify(msg);
    for (const sock of this.ctx.getWebSockets()) {
      try {
        sock.send(raw);
      } catch {
        // Ignore stale socket
      }
    }
  }

  private async ensureAlarmRunning(): Promise<void> {
    if (this.ctx.getWebSockets().length === 0) return;
    const currentAlarm = await this.ctx.storage.getAlarm();
    if (!currentAlarm) {
      this.lastTickAt = Date.now();
      await this.ctx.storage.setAlarm(Date.now() + 50);
    }
  }

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const url = new URL(request.url);
    const roomParam = sanitizeText(url.searchParams.get('room') || '', 6)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (roomParam.length >= 3 && !this.roomCode) {
      this.roomCode = roomParam;
    }

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);

    const playerId = `cf_${crypto.randomUUID().slice(0, 8)}`;
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ playerId } satisfies SocketAttachment);

    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  }

  async webSocketMessage(ws: WebSocket, rawMessage: string | ArrayBuffer): Promise<void> {
    if (typeof rawMessage !== 'string' || rawMessage.length > 4096) return;

    let msg: ClientMessage;
    try {
      msg = JSON.parse(rawMessage) as ClientMessage;
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    const attachment = ws.deserializeAttachment() as SocketAttachment | null;
    const playerId = attachment?.playerId;
    if (!playerId) return;

    if (msg.type === 'room:create') {
      const preferred = sanitizeText(msg.roomCode, 6)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      const code = preferred.length >= 3 ? preferred : this.roomCode || 'VALE';

      this.roomCode = code;
      this.world = createInitialWorld();
      this.inputs = {};
      this.pendingEvents = [];
      this.chat = [];

      const playerName = sanitizeText(msg.playerName, 14) || 'Guardião';
      const heroClass = validateHeroClass(msg.heroClass);
      addPlayerToWorld(this.world, playerId, playerName, heroClass, 0);

      await this.ctx.storage.put('roomCode', code);
      await this.ctx.storage.put('world', this.world);
      await this.ctx.storage.put('chat', this.chat);

      this.sendMsg(ws, {
        type: 'room:joined',
        roomCode: code,
        playerId,
        state: this.world,
        chat: this.chat,
      });

      await this.ensureAlarmRunning();
      return;
    }

    if (msg.type === 'room:join') {
      if (!this.world || !this.roomCode) {
        this.sendMsg(ws, {
          type: 'room:error',
          message: `Sala "${sanitizeText(msg.roomCode, 6).toUpperCase()}" não encontrada.`,
        });
        return;
      }

      if (this.ctx.getWebSockets().length > 4) {
        this.sendMsg(ws, {
          type: 'room:error',
          message: 'A sala está cheia (máximo 4 jogadores).',
        });
        return;
      }

      const playerName = sanitizeText(msg.playerName, 14) || 'Aliado';
      const heroClass = validateHeroClass(msg.heroClass);
      addPlayerToWorld(this.world, playerId, playerName, heroClass);

      this.sendMsg(ws, {
        type: 'room:joined',
        roomCode: this.roomCode,
        playerId,
        state: this.world,
        chat: this.chat,
      });

      this.broadcast({
        type: 'player:notice',
        text: `${playerName} entrou na vila!`,
      });

      await this.ensureAlarmRunning();
      return;
    }

    if (!this.world) return;

    if (msg.type === 'player:input') {
      const inp = msg.input;
      if (!inp || typeof inp !== 'object') return;
      const prev = this.inputs[playerId];
      const moveX =
        typeof inp.moveX === 'number' && Number.isFinite(inp.moveX)
          ? Math.max(-1, Math.min(1, inp.moveX))
          : 0;
      const moveY =
        typeof inp.moveY === 'number' && Number.isFinite(inp.moveY)
          ? Math.max(-1, Math.min(1, inp.moveY))
          : 0;
      this.inputs[playerId] = {
        moveX,
        moveY,
        facingX:
          typeof inp.facingX === 'number' && Number.isFinite(inp.facingX) ? inp.facingX : undefined,
        facingY:
          typeof inp.facingY === 'number' && Number.isFinite(inp.facingY) ? inp.facingY : undefined,
        attackJustPressed: Boolean(prev?.attackJustPressed || inp.attackJustPressed),
        dashJustPressed: Boolean(prev?.dashJustPressed || inp.dashJustPressed),
        healJustPressed: Boolean(prev?.healJustPressed || inp.healJustPressed),
      };
      return;
    }

    if (msg.type === 'player:build') {
      const bType = validateBuildable(msg.buildingType);
      if (!bType || !Number.isInteger(msg.gx) || !Number.isInteger(msg.gy)) return;
      placeBuilding(this.world, playerId, bType, msg.gx, msg.gy, this.pendingEvents);
      return;
    }

    if (msg.type === 'player:repair') {
      const bid = typeof msg.buildingId === 'string' ? msg.buildingId : undefined;
      repairOrHealAction(this.world, playerId, this.pendingEvents, bid);
      return;
    }

    if (msg.type === 'player:upgrade') {
      upgradePlayerTool(this.world, playerId, this.pendingEvents);
      return;
    }

    if (msg.type === 'game:continue_endless') {
      this.world.endlessMode = true;
      return;
    }

    if (msg.type === 'game:restart') {
      const existing = this.world.players.map((p) => ({
        id: p.id,
        name: p.name,
        heroClass: p.heroClass,
        slot: p.slot,
      }));
      const fresh = createInitialWorld();
      for (const ep of existing) {
        addPlayerToWorld(fresh, ep.id, ep.name, ep.heroClass, ep.slot);
      }
      this.world = fresh;
      this.inputs = {};
      this.pendingEvents = [];
      this.broadcast({ type: 'player:notice', text: 'Nova partida iniciada!' });
      return;
    }

    if (msg.type === 'chat:send') {
      const text = sanitizeText(msg.text, 120);
      if (!text) return;
      const p = this.world.players.find((pl) => pl.id === playerId);
      const chatMsg: ChatMessage = {
        id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        sender: p?.name ?? 'Viajante',
        text,
        time: Date.now(),
      };
      this.chat.push(chatMsg);
      if (this.chat.length > 30) this.chat.shift();
      await this.ctx.storage.put('chat', this.chat);
      this.broadcast({ type: 'chat:message', message: chatMsg });
    }
  }

  async alarm(): Promise<void> {
    const sockets = this.ctx.getWebSockets();
    if (!this.world || sockets.length === 0) {
      if (this.world) {
        await this.ctx.storage.put('world', this.world);
      }
      return;
    }

    const now = Date.now();
    const rawDt = this.lastTickAt > 0 ? (now - this.lastTickAt) / 1000 : 0.05;
    this.lastTickAt = now;
    const dt = Math.min(0.05, Math.max(0.01, rawDt));

    const events = stepWorld(this.world, this.inputs, dt);
    for (const pid of Object.keys(this.inputs)) {
      const inp = this.inputs[pid];
      if (inp) {
        inp.attackJustPressed = false;
        inp.dashJustPressed = false;
        inp.healJustPressed = false;
      }
    }

    const combinedEvents =
      this.pendingEvents.length > 0 ? [...this.pendingEvents, ...events] : events;
    this.pendingEvents = [];

    this.broadcast({
      type: 'world:snapshot',
      state: this.world,
      events: combinedEvents,
    });

    if (this.world.tick % 40 === 0) {
      await this.ctx.storage.put('world', this.world);
    }

    if (this.ctx.getWebSockets().length > 0) {
      await this.ctx.storage.setAlarm(Date.now() + 50);
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    const attachment = ws.deserializeAttachment() as SocketAttachment | null;
    if (attachment && this.world) {
      delete this.inputs[attachment.playerId];
      const idx = this.world.players.findIndex((p) => p.id === attachment.playerId);
      if (idx !== -1) {
        const name = this.world.players[idx].name;
        this.world.players.splice(idx, 1);
        this.broadcast({ type: 'player:notice', text: `${name} deixou a vila.` });
      }
      await this.ctx.storage.put('world', this.world);
    }
    try {
      ws.close(code, reason);
    } catch {
      // Already closed
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true, runtime: 'cloudflare-workers' });
    }

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Expected WebSocket', { status: 426 });
      }
      const roomCode = sanitizeText(url.searchParams.get('room') || 'VALE', 6)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      const id = env.GAME_ROOM.idFromName(roomCode || 'VALE');
      const stub = env.GAME_ROOM.get(id);
      return stub.fetch(request);
    }

    return env.ASSETS.fetch(request);
  },
};
