import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  addPlayerToWorld,
  createInitialWorld,
  placeBuilding,
  repairOrHealAction,
  stepWorld,
  upgradePlayerTool,
} from './src/game/simulation.ts';
import { BUILDING_BLUEPRINTS, HERO_CLASSES } from './src/game/constants.ts';
import type {
  BuildableType,
  ChatMessage,
  ClientMessage,
  HeroClass,
  PlayerInput,
  ServerMessage,
  SimEvent,
  WorldState,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ClientSession = {
  ws: WebSocket;
  playerId: string;
  roomCode: string | null;
};

type GameRoom = {
  code: string;
  world: WorldState;
  inputs: Record<string, PlayerInput>;
  pendingEvents: SimEvent[];
  clients: Map<string, ClientSession>;
  chat: ChatMessage[];
  lastActiveAt: number;
};

const rooms = new Map<string, GameRoom>();

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `V${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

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

function sendMsg(ws: WebSocket, msg: ServerMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastRoom(room: GameRoom, msg: ServerMessage): void {
  const raw = JSON.stringify(msg);
  for (const client of room.clients.values()) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(raw);
    }
  }
}

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = sanitizeText(req.params.code, 6).toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ exists: false });
      return;
    }
    res.json({
      exists: true,
      code: room.code,
      players: room.clients.size,
      day: room.world.day,
    });
  });

  let clientCounter = 1;

  wss.on('connection', (ws) => {
    clientCounter += 1;
    const session: ClientSession = {
      ws,
      playerId: `net_${clientCounter}_${Math.random().toString(36).slice(2, 6)}`,
      roomCode: null,
    };

    ws.on('message', (rawBuf) => {
      let msg: ClientMessage;
      try {
        const text = rawBuf.toString('utf8');
        if (text.length > 4096) return;
        msg = JSON.parse(text) as ClientMessage;
      } catch {
        return;
      }

      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'room:create') {
        const preferred = sanitizeText(msg.roomCode, 6).toUpperCase().replace(/[^A-Z0-9]/g, '');
        const code = preferred.length >= 3 && !rooms.has(preferred) ? preferred : generateRoomCode();
        const world = createInitialWorld();
        const playerName = sanitizeText(msg.playerName, 14) || 'Guardião';
        const heroClass = validateHeroClass(msg.heroClass);
        addPlayerToWorld(world, session.playerId, playerName, heroClass, 0);

        const room: GameRoom = {
          code,
          world,
          inputs: {},
          pendingEvents: [],
          clients: new Map([[session.playerId, session]]),
          chat: [],
          lastActiveAt: Date.now(),
        };
        rooms.set(code, room);
        session.roomCode = code;

        sendMsg(ws, {
          type: 'room:joined',
          roomCode: code,
          playerId: session.playerId,
          state: world,
          chat: room.chat,
        });
        return;
      }

      if (msg.type === 'room:join') {
        const code = sanitizeText(msg.roomCode, 6).toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          sendMsg(ws, { type: 'room:error', message: `Sala "${code}" não encontrada.` });
          return;
        }
        if (room.clients.size >= 4) {
          sendMsg(ws, { type: 'room:error', message: 'A sala está cheia (máximo 4 jogadores).' });
          return;
        }

        const playerName = sanitizeText(msg.playerName, 14) || `Aliado ${room.clients.size + 1}`;
        const heroClass = validateHeroClass(msg.heroClass);
        addPlayerToWorld(room.world, session.playerId, playerName, heroClass);
        room.clients.set(session.playerId, session);
        room.lastActiveAt = Date.now();
        session.roomCode = code;

        sendMsg(ws, {
          type: 'room:joined',
          roomCode: code,
          playerId: session.playerId,
          state: room.world,
          chat: room.chat,
        });

        broadcastRoom(room, {
          type: 'player:notice',
          text: `${playerName} entrou na vila!`,
        });
        return;
      }

      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      room.lastActiveAt = Date.now();

      if (msg.type === 'player:input') {
        const inp = msg.input;
        if (!inp || typeof inp !== 'object') return;
        const prev = room.inputs[session.playerId];
        const moveX = typeof inp.moveX === 'number' && Number.isFinite(inp.moveX) ? Math.max(-1, Math.min(1, inp.moveX)) : 0;
        const moveY = typeof inp.moveY === 'number' && Number.isFinite(inp.moveY) ? Math.max(-1, Math.min(1, inp.moveY)) : 0;
        room.inputs[session.playerId] = {
          moveX,
          moveY,
          facingX: typeof inp.facingX === 'number' && Number.isFinite(inp.facingX) ? inp.facingX : undefined,
          facingY: typeof inp.facingY === 'number' && Number.isFinite(inp.facingY) ? inp.facingY : undefined,
          // Preserve edge-triggered presses until consumed by server tick
          attackJustPressed: Boolean(prev?.attackJustPressed || inp.attackJustPressed),
          dashJustPressed: Boolean(prev?.dashJustPressed || inp.dashJustPressed),
          healJustPressed: Boolean(prev?.healJustPressed || inp.healJustPressed),
        };
        return;
      }

      if (msg.type === 'player:build') {
        const bType = validateBuildable(msg.buildingType);
        if (!bType || !Number.isInteger(msg.gx) || !Number.isInteger(msg.gy)) return;
        placeBuilding(room.world, session.playerId, bType, msg.gx, msg.gy, room.pendingEvents);
        return;
      }

      if (msg.type === 'player:repair') {
        const bid = typeof msg.buildingId === 'string' ? msg.buildingId : undefined;
        repairOrHealAction(room.world, session.playerId, room.pendingEvents, bid);
        return;
      }

      if (msg.type === 'player:upgrade') {
        upgradePlayerTool(room.world, session.playerId, room.pendingEvents);
        return;
      }

      if (msg.type === 'game:continue_endless') {
        room.world.endlessMode = true;
        return;
      }

      if (msg.type === 'game:restart') {
        const existingPlayers = room.world.players.map((p) => ({
          id: p.id,
          name: p.name,
          heroClass: p.heroClass,
          slot: p.slot,
        }));
        const fresh = createInitialWorld();
        for (const ep of existingPlayers) {
          addPlayerToWorld(fresh, ep.id, ep.name, ep.heroClass, ep.slot);
        }
        room.world = fresh;
        room.inputs = {};
        room.pendingEvents = [];
        broadcastRoom(room, {
          type: 'player:notice',
          text: 'Nova partida iniciada!',
        });
        return;
      }

      if (msg.type === 'chat:send') {
        const text = sanitizeText(msg.text, 120);
        if (!text) return;
        const player = room.world.players.find((p) => p.id === session.playerId);
        const chatMsg: ChatMessage = {
          id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          sender: player?.name ?? 'Viajante',
          text,
          time: Date.now(),
        };
        room.chat.push(chatMsg);
        if (room.chat.length > 30) room.chat.shift();
        broadcastRoom(room, { type: 'chat:message', message: chatMsg });
      }
    });

    ws.on('close', () => {
      if (!session.roomCode) return;
      const room = rooms.get(session.roomCode);
      if (!room) return;
      room.clients.delete(session.playerId);
      delete room.inputs[session.playerId];
      const idx = room.world.players.findIndex((p) => p.id === session.playerId);
      if (idx !== -1) {
        const leftName = room.world.players[idx].name;
        room.world.players.splice(idx, 1);
        broadcastRoom(room, {
          type: 'player:notice',
          text: `${leftName} deixou a vila.`,
        });
      }
      room.lastActiveAt = Date.now();
    });
  });

  // Authoritative 20Hz simulation loop for all active online rooms
  const TICK_MS = 50;
  setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms.entries()) {
      if (room.clients.size === 0) {
        if (now - room.lastActiveAt > 60_000) {
          rooms.delete(code);
        }
        continue;
      }
      const events = stepWorld(room.world, room.inputs, TICK_MS / 1000);
      // Clear edge-triggered input flags after consuming
      for (const pid of Object.keys(room.inputs)) {
        const inp = room.inputs[pid];
        if (inp) {
          inp.attackJustPressed = false;
          inp.dashJustPressed = false;
          inp.healJustPressed = false;
        }
      }
      const combinedEvents = room.pendingEvents.length > 0 ? [...room.pendingEvents, ...events] : events;
      room.pendingEvents = [];

      broadcastRoom(room, {
        type: 'world:snapshot',
        state: room.world,
        events: combinedEvents,
      });
    }
  }, TICK_MS);

  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist', 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Vale da Vigília server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
