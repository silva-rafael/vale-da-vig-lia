import React, { useEffect, useRef } from 'react';
import { BUILDING_ORDER, TILE_SIZE } from '../game/constants.ts';
import { GameAudio } from '../game/audio.ts';
import { WorldRenderer } from '../game/renderer.ts';
import {
  addPlayerToWorld,
  createInitialWorld,
  placeBuilding,
  repairOrHealAction,
  stepWorld,
  upgradePlayerTool,
} from '../game/simulation.ts';
import type {
  BuildableType,
  ChatMessage,
  ClientMessage,
  GameMode,
  HeroClass,
  PlayerInput,
  ServerMessage,
  SimEvent,
  WorldState,
} from '../game/types.ts';

export type GameControllerHandle = {
  setTouchMove: (x: number, y: number) => void;
  triggerTouchAttack: () => void;
  triggerTouchDash: () => void;
  triggerRepairOrHeal: () => void;
  triggerUpgradeTool: () => void;
  triggerBuildAtFacing: () => void;
  sendChat: (text: string) => void;
  continueEndless: () => void;
  restartMatch: () => void;
};

type GameViewportProps = {
  mode: GameMode;
  paused: boolean;
  player1Name: string;
  player1Class: HeroClass;
  player2Name: string;
  player2Class: HeroClass;
  onlineRoomAction: { kind: 'create' } | { kind: 'join'; roomCode: string } | null;
  selectedBuild: BuildableType | null;
  onSelectBuild: (b: BuildableType | null) => void;
  onHudUpdate: (world: WorldState, localIds: string[], roomCode: string | null) => void;
  onNotice: (text: string) => void;
  onChatUpdate: (messages: ChatMessage[]) => void;
  onRoomError: (err: string) => void;
  onTogglePause: () => void;
  audio: GameAudio;
  controllerRef: React.MutableRefObject<GameControllerHandle | null>;
};

export function GameViewport({
  mode,
  paused,
  player1Name,
  player1Class,
  player2Name,
  player2Class,
  onlineRoomAction,
  selectedBuild,
  onSelectBuild,
  onHudUpdate,
  onNotice,
  onChatUpdate,
  onRoomError,
  onTogglePause,
  audio,
  controllerRef,
}: GameViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<WorldRenderer | null>(null);
  const worldRef = useRef<WorldState | null>(null);
  const localIdsRef = useRef<string[]>(['p1']);
  const roomCodeRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const chatRef = useRef<ChatMessage[]>([]);

  const selectedBuildRef = useRef<BuildableType | null>(selectedBuild);
  selectedBuildRef.current = selectedBuild;

  const pausedRef = useRef<boolean>(paused);
  pausedRef.current = paused;

  const heldKeysRef = useRef<Set<string>>(new Set());
  const p1EdgesRef = useRef({ attack: false, dash: false, heal: false, build: false });
  const p2EdgesRef = useRef({ attack: false, dash: false, heal: false, build: false });
  const touchMoveRef = useRef({ x: 0, y: 0 });
  const hoverGridRef = useRef<{ gx: number; gy: number } | null>(null);
  const hitstopRef = useRef(0);

  const playEventsAudio = (events: SimEvent[]) => {
    for (const ev of events) {
      if (ev.kind === 'chop') audio.playChop();
      else if (ev.kind === 'mine') audio.playMine();
      else if (ev.kind === 'forage') audio.playForage();
      else if (ev.kind === 'hit') {
        audio.playHit(ev.heavy);
        if (ev.heavy) hitstopRef.current = Math.max(hitstopRef.current, 0.045);
      } else if (ev.kind === 'build') audio.playBuild();
      else if (ev.kind === 'repair' || ev.kind === 'heal') audio.playRepair();
      else if (ev.kind === 'shoot') audio.playShoot();
      else if (ev.kind === 'pickup') audio.playPickup();
      else if (ev.kind === 'levelup' || ev.kind === 'upgrade') audio.playLevelUp();
      else if (ev.kind === 'dusk') {
        audio.playDusk();
        onNotice('O crepúsculo cai... prepare as defesas!');
      } else if (ev.kind === 'night') {
        onNotice(ev.text ? `${ev.text} começou! Proteja a Fogueira!` : 'A noite chegou!');
      } else if (ev.kind === 'dawn') {
        audio.playDawn();
        onNotice(ev.text ?? 'Amanheceu! A vila sobreviveu!');
      } else if (ev.kind === 'death' && ev.text) {
        onNotice(ev.text);
      }
    }
  };

  const sendWs = (msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  // Expose imperative actions to HUD & Mobile Controls
  useEffect(() => {
    controllerRef.current = {
      setTouchMove: (x, y) => {
        touchMoveRef.current = { x, y };
      },
      triggerTouchAttack: () => {
        audio.unlock();
        p1EdgesRef.current.attack = true;
      },
      triggerTouchDash: () => {
        audio.unlock();
        p1EdgesRef.current.dash = true;
      },
      triggerRepairOrHeal: () => {
        audio.unlock();
        if (mode === 'online') {
          sendWs({ type: 'player:repair' });
        } else if (worldRef.current) {
          const evs: SimEvent[] = [];
          repairOrHealAction(worldRef.current, localIdsRef.current[0], evs);
          rendererRef.current?.processSimEvents(evs);
          playEventsAudio(evs);
        }
      },
      triggerUpgradeTool: () => {
        audio.unlock();
        if (mode === 'online') {
          sendWs({ type: 'player:upgrade' });
        } else if (worldRef.current) {
          const evs: SimEvent[] = [];
          upgradePlayerTool(worldRef.current, localIdsRef.current[0], evs);
          rendererRef.current?.processSimEvents(evs);
          playEventsAudio(evs);
        }
      },
      triggerBuildAtFacing: () => {
        audio.unlock();
        const b = selectedBuildRef.current;
        if (!b || !worldRef.current) return;
        const p = worldRef.current.players.find((pl) => pl.id === localIdsRef.current[0]);
        if (!p) return;
        const gx = Math.floor((p.x + p.facingX * 36) / TILE_SIZE);
        const gy = Math.floor((p.y + p.facingY * 36) / TILE_SIZE);
        if (mode === 'online') {
          sendWs({ type: 'player:build', buildingType: b, gx, gy });
        } else {
          const evs: SimEvent[] = [];
          if (placeBuilding(worldRef.current, p.id, b, gx, gy, evs)) {
            rendererRef.current?.processSimEvents(evs);
            playEventsAudio(evs);
          }
        }
      },
      sendChat: (text) => {
        sendWs({ type: 'chat:send', text });
      },
      continueEndless: () => {
        if (mode === 'online') {
          sendWs({ type: 'game:continue_endless' });
        } else if (worldRef.current) {
          worldRef.current.endlessMode = true;
          onHudUpdate({ ...worldRef.current }, localIdsRef.current, roomCodeRef.current);
        }
      },
      restartMatch: () => {
        if (mode === 'online') {
          sendWs({ type: 'game:restart' });
        } else {
          const fresh = createInitialWorld();
          addPlayerToWorld(fresh, 'p1', player1Name, player1Class, 0);
          localIdsRef.current = ['p1'];
          if (mode === 'local') {
            addPlayerToWorld(fresh, 'p2', player2Name, player2Class, 1);
            localIdsRef.current = ['p1', 'p2'];
          }
          worldRef.current = fresh;
          onHudUpdate(fresh, localIdsRef.current, null);
        }
      },
    };
  });

  // Initialize Local or Online Session
  useEffect(() => {
    rendererRef.current = new WorldRenderer();
    chatRef.current = [];
    onChatUpdate([]);

    if (mode !== 'online') {
      const world = createInitialWorld();
      addPlayerToWorld(world, 'p1', player1Name, player1Class, 0);
      localIdsRef.current = ['p1'];
      if (mode === 'local') {
        addPlayerToWorld(world, 'p2', player2Name, player2Class, 1);
        localIdsRef.current = ['p1', 'p2'];
      }
      worldRef.current = world;
      roomCodeRef.current = null;
      onHudUpdate(world, localIdsRef.current, null);
      return;
    }

    // Real WebSocket Connection for Online Co-op
    if (!onlineRoomAction) return;
    const roomAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const makeRoomCode = () => {
      let c = '';
      for (let i = 0; i < 4; i++) c += roomAlphabet[Math.floor(Math.random() * roomAlphabet.length)];
      return c;
    };
    const targetRoom =
      onlineRoomAction.kind === 'create'
        ? makeRoomCode()
        : onlineRoomAction.roomCode.trim().toUpperCase();

    const envWsUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WS_URL?.trim();
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const baseWsUrl = envWsUrl || `${proto}//${window.location.host}/ws`;
    const sep = baseWsUrl.includes('?') ? '&' : '?';
    const ws = new WebSocket(`${baseWsUrl}${sep}room=${encodeURIComponent(targetRoom)}`);
    wsRef.current = ws;
    let joined = false;
    let errorReported = false;

    ws.onopen = () => {
      if (onlineRoomAction.kind === 'create') {
        sendWs({
          type: 'room:create',
          roomCode: targetRoom,
          playerName: player1Name,
          heroClass: player1Class,
        });
      } else {
        sendWs({
          type: 'room:join',
          roomCode: targetRoom,
          playerName: player1Name,
          heroClass: player1Class,
        });
      }
    };

    ws.onmessage = (event) => {
      let msg: ServerMessage;
      try {
        msg = JSON.parse(event.data as string) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'room:error') {
        errorReported = true;
        onRoomError(msg.message);
      } else if (msg.type === 'room:joined') {
        joined = true;
        roomCodeRef.current = msg.roomCode;
        localIdsRef.current = [msg.playerId];
        worldRef.current = msg.state;
        chatRef.current = msg.chat;
        onChatUpdate([...msg.chat]);
        onHudUpdate(msg.state, localIdsRef.current, msg.roomCode);
        onNotice(`Conectado à sala ${msg.roomCode}!`);
      } else if (msg.type === 'world:snapshot') {
        worldRef.current = msg.state;
        if (msg.events.length > 0) {
          rendererRef.current?.processSimEvents(msg.events);
          playEventsAudio(msg.events);
        }
      } else if (msg.type === 'chat:message') {
        chatRef.current = [...chatRef.current.slice(-29), msg.message];
        onChatUpdate(chatRef.current);
      } else if (msg.type === 'player:notice') {
        onNotice(msg.text);
      }
    };

    ws.onerror = () => {
      if (!errorReported && !joined) {
        errorReported = true;
        onRoomError(
          'Não foi possível conectar ao WebSocket (/ws). Na Cloudflare, publique com Worker + Durable Objects (wrangler.jsonc) ou configure VITE_WS_URL.'
        );
      }
    };

    ws.onclose = () => {
      if (!errorReported && !joined) {
        errorReported = true;
        onRoomError(
          'Conexão WebSocket (/ws) encerrada. Verifique se o Worker com Durable Objects ou servidor Node está ativo.'
        );
      }
    };

    return () => {
      errorReported = true;
      ws.close();
      wsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, onlineRoomAction]);

  // Keyboard Listeners (held vs justPressed + blur clear)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      audio.unlock();
      const code = e.code;

      if (code === 'Escape') {
        e.preventDefault();
        if (selectedBuildRef.current) {
          onSelectBuild(null);
        } else {
          onTogglePause();
        }
        return;
      }

      // Building hotkeys 1-6
      const numMatch = /^Digit([1-6])$/.exec(code);
      if (numMatch) {
        const idx = Number(numMatch[1]) - 1;
        const b = BUILDING_ORDER[idx];
        if (b) {
          onSelectBuild(selectedBuildRef.current === b ? null : b);
        }
        return;
      }

      if (!e.repeat) {
        if (code === 'Space' || code === 'KeyJ') {
          e.preventDefault();
          p1EdgesRef.current.attack = true;
        } else if (code === 'ShiftLeft' || code === 'KeyK') {
          p1EdgesRef.current.dash = true;
        } else if (code === 'KeyF') {
          p1EdgesRef.current.heal = true;
        } else if (code === 'KeyE') {
          p1EdgesRef.current.build = true;
        } else if (code === 'Enter' || code === 'Slash') {
          p2EdgesRef.current.attack = true;
        } else if (code === 'ShiftRight' || code === 'Period') {
          p2EdgesRef.current.dash = true;
        } else if (code === 'Comma') {
          p2EdgesRef.current.heal = true;
        } else if (code === 'KeyM') {
          p2EdgesRef.current.build = true;
        }
      }

      heldKeysRef.current.add(code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
    };

    const onBlur = () => {
      heldKeysRef.current.clear();
      touchMoveRef.current = { x: 0, y: 0 };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [audio, onSelectBuild, onTogglePause]);

  // Main 60fps Canvas Loop + 20Hz Online Input Stream
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;
    let netInputTimer = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const readP1Move = (): { mx: number; my: number } => {
      const keys = heldKeysRef.current;
      let mx = touchMoveRef.current.x;
      let my = touchMoveRef.current.y;
      if (keys.has('KeyA') || (mode !== 'local' && keys.has('ArrowLeft'))) mx -= 1;
      if (keys.has('KeyD') || (mode !== 'local' && keys.has('ArrowRight'))) mx += 1;
      if (keys.has('KeyW') || (mode !== 'local' && keys.has('ArrowUp'))) my -= 1;
      if (keys.has('KeyS') || (mode !== 'local' && keys.has('ArrowDown'))) my += 1;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      return { mx, my };
    };

    const readP2Move = (): { mx: number; my: number } => {
      const keys = heldKeysRef.current;
      let mx = 0;
      let my = 0;
      if (keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('ArrowRight')) mx += 1;
      if (keys.has('ArrowUp')) my -= 1;
      if (keys.has('ArrowDown')) my += 1;
      const len = Math.hypot(mx, my);
      if (len > 1) {
        mx /= len;
        my /= len;
      }
      return { mx, my };
    };

    const frame = (now: number) => {
      rafId = requestAnimationFrame(frame);
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      const world = worldRef.current;
      const renderer = rendererRef.current;
      if (!world || !renderer) return;

      const p1Move = readP1Move();
      const p1Input: PlayerInput = {
        moveX: p1Move.mx,
        moveY: p1Move.my,
        attackJustPressed: p1EdgesRef.current.attack,
        dashJustPressed: p1EdgesRef.current.dash,
        healJustPressed: p1EdgesRef.current.heal,
      };

      // Handle keyboard quick-build at facing tile (`E` for P1, `M` for P2)
      if (p1EdgesRef.current.build && selectedBuildRef.current) {
        p1EdgesRef.current.build = false;
        controllerRef.current?.triggerBuildAtFacing();
      } else {
        p1EdgesRef.current.build = false;
      }

      if (mode === 'local' && p2EdgesRef.current.build && selectedBuildRef.current) {
        p2EdgesRef.current.build = false;
        const p2 = world.players.find((pl) => pl.id === 'p2');
        if (p2) {
          const gx = Math.floor((p2.x + p2.facingX * 36) / TILE_SIZE);
          const gy = Math.floor((p2.y + p2.facingY * 36) / TILE_SIZE);
          const evs: SimEvent[] = [];
          if (placeBuilding(world, p2.id, selectedBuildRef.current, gx, gy, evs)) {
            renderer.processSimEvents(evs);
            playEventsAudio(evs);
          }
        }
      } else {
        p2EdgesRef.current.build = false;
      }

      if (!pausedRef.current) {
        if (mode === 'online') {
          netInputTimer += dt;
          if (
            netInputTimer >= 0.045 ||
            p1Input.attackJustPressed ||
            p1Input.dashJustPressed ||
            p1Input.healJustPressed
          ) {
            netInputTimer = 0;
            if (p1Input.attackJustPressed) audio.playSwing();
            sendWs({ type: 'player:input', input: p1Input });
            p1EdgesRef.current.attack = false;
            p1EdgesRef.current.dash = false;
            p1EdgesRef.current.heal = false;
          }
        } else {
          if (hitstopRef.current > 0) {
            hitstopRef.current = Math.max(0, hitstopRef.current - dt);
          } else {
            const inputs: Record<string, PlayerInput> = {
              p1: p1Input,
            };
            if (p1Input.attackJustPressed) audio.playSwing();
            if (mode === 'local') {
              const p2Move = readP2Move();
              inputs.p2 = {
                moveX: p2Move.mx,
                moveY: p2Move.my,
                attackJustPressed: p2EdgesRef.current.attack,
                dashJustPressed: p2EdgesRef.current.dash,
                healJustPressed: p2EdgesRef.current.heal,
              };
              if (p2EdgesRef.current.attack) audio.playSwing();
            }

            p1EdgesRef.current.attack = false;
            p1EdgesRef.current.dash = false;
            p1EdgesRef.current.heal = false;
            p2EdgesRef.current.attack = false;
            p2EdgesRef.current.dash = false;
            p2EdgesRef.current.heal = false;

            const events = stepWorld(world, inputs, dt);
            if (events.length > 0) {
              renderer.processSimEvents(events);
              playEventsAudio(events);
            }
          }
        }
      }

      // Compute build hover tile (either mouse hover or P1 facing tile)
      let previewGrid = hoverGridRef.current;
      if (selectedBuildRef.current && !previewGrid) {
        const p1 = world.players.find((pl) => pl.id === localIdsRef.current[0]);
        if (p1) {
          previewGrid = {
            gx: Math.floor((p1.x + p1.facingX * 36) / TILE_SIZE),
            gy: Math.floor((p1.y + p1.facingY * 36) / TILE_SIZE),
          };
        }
      }

      renderer.render(
        ctx,
        canvas.width,
        canvas.height,
        world,
        localIdsRef.current,
        selectedBuildRef.current,
        previewGrid,
        dt
      );

      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        onHudUpdate({ ...world }, localIdsRef.current, roomCodeRef.current);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType !== 'mouse') return;
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    if (!canvas || !renderer) return;
    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = renderer.screenToWorld(
      e.clientX - rect.left,
      e.clientY - rect.top,
      canvas.width,
      canvas.height
    );
    hoverGridRef.current = {
      gx: Math.floor(wx / TILE_SIZE),
      gy: Math.floor(wy / TILE_SIZE),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    audio.unlock();
    const canvas = canvasRef.current;
    const renderer = rendererRef.current;
    const world = worldRef.current;
    if (!canvas || !renderer || !world) return;

    const rect = canvas.getBoundingClientRect();
    const { wx, wy } = renderer.screenToWorld(
      e.clientX - rect.left,
      e.clientY - rect.top,
      canvas.width,
      canvas.height
    );

    if (selectedBuildRef.current) {
      const gx = Math.floor(wx / TILE_SIZE);
      const gy = Math.floor(wy / TILE_SIZE);
      const b = selectedBuildRef.current;
      if (mode === 'online') {
        sendWs({ type: 'player:build', buildingType: b, gx, gy });
      } else {
        const evs: SimEvent[] = [];
        if (placeBuilding(world, localIdsRef.current[0], b, gx, gy, evs)) {
          renderer.processSimEvents(evs);
          playEventsAudio(evs);
        }
      }
      return;
    }

    // Left click on map aims & swings toward click position on PC!
    if (e.pointerType === 'mouse') {
      const p1 = world.players.find((pl) => pl.id === localIdsRef.current[0]);
      if (p1) {
        const dx = wx - p1.x;
        const dy = wy - p1.y;
        const d = Math.hypot(dx, dy);
        if (d > 2) {
          p1.facingX = dx / d;
          p1.facingY = dy / d;
        }
      }
      p1EdgesRef.current.attack = true;
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerMove={handleCanvasPointerMove}
      onPointerDown={handleCanvasPointerDown}
      onPointerLeave={() => {
        hoverGridRef.current = null;
      }}
      className="block w-full h-full pixelated cursor-crosshair touch-none"
    />
  );
}
