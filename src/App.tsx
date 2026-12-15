import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameAudio } from './game/audio.ts';
import { HERO_CLASSES } from './game/constants.ts';
import { GameHud } from './components/GameHud.tsx';
import { GameViewport, type GameControllerHandle } from './components/GameViewport.tsx';
import { MobileControls } from './components/MobileControls.tsx';
import type {
  BuildableType,
  ChatMessage,
  GameMode,
  HeroClass,
  ScreenState,
  WorldState,
} from './game/types.ts';
import { Globe, Play, RotateCcw, Shield, User, Users, Volume2, VolumeX } from 'lucide-react';

const KEY_ART_URL = '/src/assets/images/valley_twilight_keyart_1797292073668.jpg';

const CLASS_KEYS: HeroClass[] = ['guardian', 'ranger', 'smith', 'mystic'];

export default function App() {
  const [screen, setScreen] = useState<ScreenState>('TITLE');
  const [mode, setMode] = useState<GameMode>('solo');
  const [p1Name, setP1Name] = useState('Guardião');
  const [p1Class, setP1Class] = useState<HeroClass>('guardian');
  const [p2Name, setP2Name] = useState('Patrulheira');
  const [p2Class, setP2Class] = useState<HeroClass>('ranger');

  const [onlineJoinCode, setOnlineJoinCode] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return (params.get('room') || '').toUpperCase().slice(0, 6);
    }
    return '';
  });
  const [onlineAction, setOnlineAction] = useState<
    { kind: 'create' } | { kind: 'join'; roomCode: string } | null
  >(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [keyArtFailed, setKeyArtFailed] = useState(false);

  const [worldSnapshot, setWorldSnapshot] = useState<WorldState | null>(null);
  const [localIds, setLocalIds] = useState<string[]>(['p1']);
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [selectedBuild, setSelectedBuild] = useState<BuildableType | null>(null);

  const [muted, setMuted] = useState(false);
  const [touchEnabled, setTouchEnabled] = useState(() => {
    if (typeof window !== 'undefined') {
      return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    }
    return false;
  });

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [noticeText, setNoticeText] = useState<string | null>(null);

  const audio = useMemo(() => new GameAudio(), []);
  const controllerRef = useRef<GameControllerHandle | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  // Auto-select online mode if URL contains ?room=
  useEffect(() => {
    if (onlineJoinCode.length >= 3) {
      setMode('online');
    }
  }, [onlineJoinCode]);

  const showNotice = useCallback((text: string) => {
    setNoticeText(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNoticeText(null);
    }, 3400);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audio.muted = next;
      return next;
    });
  }, [audio]);

  const startLocalOrSolo = useCallback(() => {
    audio.unlock();
    setRoomError(null);
    setSelectedBuild(null);
    setOnlineAction(null);
    setScreen('PLAYING');
  }, [audio]);

  const startCreateOnline = useCallback(() => {
    audio.unlock();
    setRoomError(null);
    setSelectedBuild(null);
    setMode('online');
    setOnlineAction({ kind: 'create' });
    setScreen('PLAYING');
  }, [audio]);

  const startJoinOnline = useCallback(() => {
    const clean = onlineJoinCode.trim().toUpperCase();
    if (clean.length < 3) {
      setRoomError('Digite o código da sala para entrar.');
      return;
    }
    audio.unlock();
    setRoomError(null);
    setSelectedBuild(null);
    setMode('online');
    setOnlineAction({ kind: 'join', roomCode: clean });
    setScreen('PLAYING');
  }, [audio, onlineJoinCode]);

  // Enter/Space shortcut on Title Screen
  useEffect(() => {
    if (screen !== 'TITLE') return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        if (mode === 'online') {
          if (onlineJoinCode.trim().length >= 3) startJoinOnline();
          else startCreateOnline();
        } else {
          startLocalOrSolo();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, mode, onlineJoinCode, startCreateOnline, startJoinOnline, startLocalOrSolo]);

  const handleHudUpdate = useCallback((world: WorldState, ids: string[], code: string | null) => {
    setWorldSnapshot(world);
    setLocalIds(ids);
    setRoomCode(code);
  }, []);

  const handleRoomError = useCallback((err: string) => {
    setRoomError(err);
    setScreen('TITLE');
    setOnlineAction(null);
  }, []);

  const isGameOver = Boolean(worldSnapshot?.gameOver);
  const isVictory = Boolean(worldSnapshot?.victoryReached && !worldSnapshot?.endlessMode && !worldSnapshot?.gameOver);
  const isPaused = screen === 'PAUSED';

  const localPlayer = worldSnapshot?.players.find((p) => p.id === localIds[0]);
  const localPlayer2 = mode === 'local' ? worldSnapshot?.players.find((p) => p.id === localIds[1]) : undefined;

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#0b0f17] text-slate-100">
      {screen === 'TITLE' ? (
        <div className="relative w-full h-full flex flex-col justify-between overflow-y-auto">
          {/* Key Art Backdrop */}
          <div className="fixed inset-0 bg-gradient-to-br from-[#0d1324] via-[#131b31] to-[#090d16]">
            {!keyArtFailed && (
              <img
                src={KEY_ART_URL}
                alt="Vila medieval em pixel art ao crepúsculo"
                referrerPolicy="no-referrer"
                onError={() => setKeyArtFailed(true)}
                className="w-full h-full object-cover object-center pixelated opacity-90"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-[#070a13]/95 via-[#070a13]/75 to-[#070a13]/25" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070a13]/90 via-transparent to-[#070a13]/40" />
          </div>

          {/* Top minimal audio control */}
          <div className="relative z-10 flex items-center justify-end p-4 sm:px-8">
            <button
              type="button"
              onClick={handleToggleMute}
              className="p-2.5 bg-[#101521]/90 border-2 border-[#334155] text-slate-200 hover:border-amber-400 cursor-pointer"
              aria-label={muted ? 'Ativar som' : 'Silenciar'}
            >
              {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          {/* Title Lockup & Game Setup Panel (left-aligned over calm dark sky) */}
          <main className="relative z-10 flex-1 flex items-center px-5 sm:px-12 pb-6">
            <div className="w-full max-w-xl flex flex-col gap-5">
              {/* Bespoke SVG Title Lockup */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-3">
                  <svg viewBox="0 0 24 24" className="w-9 h-9 shrink-0" shapeRendering="crispEdges">
                    <rect x="4" y="17" width="16" height="4" fill="#64748b" />
                    <rect x="7" y="9" width="10" height="9" fill="#ea580c" />
                    <rect x="9" y="5" width="6" height="10" fill="#f59e0b" />
                    <rect x="11" y="9" width="2" height="5" fill="#fef08a" />
                  </svg>
                  <h1
                    className="text-3xl sm:text-5xl font-bold tracking-tight text-amber-100"
                    style={{ fontFamily: 'var(--font-display)' }}
                  >
                    Vale da Vigília
                  </h1>
                </div>
                <p className="text-sm sm:text-base text-slate-300 max-w-md leading-relaxed">
                  Construa cabanas, cultive hortas e erga torres durante o dia. Acenda as tochas e defenda a fogueira contra monstros noturnos.
                </p>
              </div>

              {/* Mode Selector */}
              <div className="bg-[#0e1422]/92 border-2 border-[#334155] p-4 flex flex-col gap-4">
                <div className="grid grid-cols-3 gap-1.5 bg-slate-950 p-1 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setMode('solo')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                      mode === 'solo' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <User className="w-4 h-4 shrink-0" />
                    <span>Solo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('local')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                      mode === 'local' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Users className="w-4 h-4 shrink-0" />
                    <span>Co-op Local</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('online')}
                    className={`flex items-center justify-center gap-1.5 py-2 px-2 text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
                      mode === 'online' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Globe className="w-4 h-4 shrink-0" />
                    <span>Co-op Online</span>
                  </button>
                </div>

                {/* Player 1 Setup */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-slate-300">
                      {mode === 'local' ? 'Jogador 1 (WASD)' : 'Seu Herói'}
                    </label>
                    <input
                      type="text"
                      value={p1Name}
                      onChange={(e) => setP1Name(e.target.value)}
                      maxLength={14}
                      placeholder="Nome do herói"
                      className="w-44 bg-slate-950 border border-slate-700 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {CLASS_KEYS.map((k) => {
                      const cls = HERO_CLASSES[k];
                      const active = p1Class === k;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setP1Class(k)}
                          className={`flex flex-col items-start p-2 border text-left cursor-pointer ${
                            active
                              ? 'bg-slate-800 border-amber-400 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 inline-block border border-white/30"
                              style={{ backgroundColor: cls.cloakColor }}
                            />
                            <span className="text-xs font-bold">{cls.label}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 mt-0.5 truncate w-full">{cls.role}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Player 2 Setup in Local Co-op */}
                {mode === 'local' && (
                  <div className="flex flex-col gap-2 border-t border-slate-800 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-emerald-300">Jogador 2 (Setas)</label>
                      <input
                        type="text"
                        value={p2Name}
                        onChange={(e) => setP2Name(e.target.value)}
                        maxLength={14}
                        placeholder="Nome do aliado"
                        className="w-44 bg-slate-950 border border-slate-700 px-2.5 py-1 text-xs text-white focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                      {CLASS_KEYS.map((k) => {
                        const cls = HERO_CLASSES[k];
                        const active = p2Class === k;
                        return (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setP2Class(k)}
                            className={`flex items-center gap-1.5 p-2 border text-left cursor-pointer ${
                              active
                                ? 'bg-slate-800 border-emerald-400 text-white'
                                : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 inline-block border border-white/30 shrink-0"
                              style={{ backgroundColor: cls.cloakColor }}
                            />
                            <span className="text-xs font-bold truncate">{cls.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Online Room Actions */}
                {mode === 'online' ? (
                  <div className="flex flex-col gap-2.5 border-t border-slate-800 pt-3">
                    {roomError && (
                      <div className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/60 px-2.5 py-1.5">
                        {roomError}
                      </div>
                    )}
                    <div className="flex flex-col sm:flex-row gap-2">
                      <button
                        type="button"
                        onClick={startCreateOnline}
                        className="flex-1 flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-2.5 px-4 text-sm whitespace-nowrap cursor-pointer min-h-[44px]"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Criar Sala Online</span>
                      </button>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={onlineJoinCode}
                          onChange={(e) => setOnlineJoinCode(e.target.value.toUpperCase())}
                          maxLength={6}
                          placeholder="Código"
                          className="w-24 bg-slate-950 border-2 border-slate-700 px-2.5 py-2 text-sm font-mono uppercase text-center text-white focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="button"
                          onClick={startJoinOnline}
                          className="bg-slate-800 hover:bg-slate-700 border-2 border-slate-600 text-white font-bold px-4 py-2 text-sm whitespace-nowrap cursor-pointer min-h-[44px]"
                        >
                          Entrar
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startLocalOrSolo}
                    className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold py-3 px-5 text-sm sm:text-base whitespace-nowrap cursor-pointer min-h-[46px]"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{mode === 'local' ? 'Iniciar Co-op Local' : 'Iniciar Jogo'}</span>
                  </button>
                )}
              </div>
            </div>
          </main>

          {/* Single flat control-hint line */}
          <footer className="relative z-10 px-5 sm:px-12 pb-4 text-xs font-mono text-slate-400">
            {mode === 'local'
              ? 'J1: WASD Mover · Espaço Atacar · E Construir · Shift Esquivar | J2: Setas Mover · Enter Atacar · M Construir'
              : 'WASD Mover · Espaço/Clique Atacar e Coletar · Shift Esquivar · 1-6 Construir · F Reparar/Curar · Esc Pausar'}
          </footer>
        </div>
      ) : (
        <div className="relative w-full h-full">
          <GameViewport
            mode={mode}
            paused={isPaused || isGameOver || isVictory}
            player1Name={p1Name}
            player1Class={p1Class}
            player2Name={p2Name}
            player2Class={p2Class}
            onlineRoomAction={onlineAction}
            selectedBuild={selectedBuild}
            onSelectBuild={setSelectedBuild}
            onHudUpdate={handleHudUpdate}
            onNotice={showNotice}
            onChatUpdate={setChatMessages}
            onRoomError={handleRoomError}
            onTogglePause={() => setScreen((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
            audio={audio}
            controllerRef={controllerRef}
          />

          {worldSnapshot && (
            <GameHud
              world={worldSnapshot}
              localPlayer={localPlayer}
              localPlayer2={localPlayer2}
              mode={mode}
              roomCode={roomCode}
              selectedBuild={selectedBuild}
              onSelectBuild={setSelectedBuild}
              onRepairOrHeal={() => controllerRef.current?.triggerRepairOrHeal()}
              onUpgradeTool={() => controllerRef.current?.triggerUpgradeTool()}
              onTogglePause={() => setScreen((s) => (s === 'PAUSED' ? 'PLAYING' : 'PAUSED'))}
              muted={muted}
              onToggleMute={handleToggleMute}
              touchEnabled={touchEnabled}
              onToggleTouch={() => setTouchEnabled((t) => !t)}
              chatOpen={chatOpen}
              onToggleChat={() => setChatOpen((c) => !c)}
              chatMessages={chatMessages}
              onSendChat={(txt) => controllerRef.current?.sendChat(txt)}
              noticeText={noticeText}
            />
          )}

          {touchEnabled && !isPaused && !isGameOver && !isVictory && (
            <MobileControls
              selectedBuild={selectedBuild}
              onMove={(x, y) => controllerRef.current?.setTouchMove(x, y)}
              onAttack={() => controllerRef.current?.triggerTouchAttack()}
              onDash={() => controllerRef.current?.triggerTouchDash()}
              onRepairOrHeal={() => controllerRef.current?.triggerRepairOrHeal()}
              onConfirmBuild={() => controllerRef.current?.triggerBuildAtFacing()}
            />
          )}

          {/* Pause Modal */}
          {isPaused && !isGameOver && !isVictory && (
            <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-4">
              <div className="w-full max-w-sm bg-[#101521] border-2 border-[#475569] p-6 flex flex-col gap-4">
                <h2 className="text-xl font-bold text-amber-200" style={{ fontFamily: 'var(--font-display)' }}>
                  Jogo Pausado
                </h2>
                <div className="text-xs text-slate-400 leading-relaxed">
                  Colete madeira, pedra, comida e cristais de dia. Construa muralhas, tochas e torres antes do cair da noite.
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setScreen('PLAYING')}
                    className="w-full py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer min-h-[44px]"
                  >
                    Continuar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      controllerRef.current?.restartMatch();
                      setScreen('PLAYING');
                    }}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-semibold text-sm cursor-pointer min-h-[44px]"
                  >
                    Reiniciar Partida
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlineAction(null);
                      setWorldSnapshot(null);
                      setScreen('TITLE');
                    }}
                    className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-sm cursor-pointer min-h-[44px]"
                  >
                    Voltar ao Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Victory Modal (Day 6 milestone) */}
          {isVictory && worldSnapshot && (
            <div className="fixed inset-0 z-40 bg-slate-950/80 flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#101521] border-2 border-amber-400 p-6 flex flex-col gap-4">
                <div className="flex items-center gap-2 text-amber-300">
                  <Shield className="w-6 h-6" />
                  <h2 className="text-xl font-bold" style={{ fontFamily: 'var(--font-display)' }}>
                    Vila Triunfante
                  </h2>
                </div>
                <p className="text-sm text-slate-300">
                  A comunidade sobreviveu às cinco primeiras noites sombrias e prosperou sob a luz da fogueira.
                </p>
                <div className="grid grid-cols-3 gap-2 bg-slate-950 border border-slate-800 p-3 font-mono tabular-nums text-center">
                  <div>
                    <div className="text-[11px] text-slate-400">Dias</div>
                    <div className="text-lg font-bold text-amber-300">{worldSnapshot.day}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Monstros</div>
                    <div className="text-lg font-bold text-rose-300">{worldSnapshot.killsTotal}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Aldeões</div>
                    <div className="text-lg font-bold text-emerald-300">{worldSnapshot.villagers.length}</div>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.continueEndless()}
                    className="flex-1 py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer min-h-[44px]"
                  >
                    Continuar Jogando
                  </button>
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.restartMatch()}
                    className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-semibold text-sm cursor-pointer min-h-[44px]"
                  >
                    Jogar Novamente
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Modal */}
          {isGameOver && worldSnapshot && (
            <div className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-4">
              <div className="w-full max-w-md bg-[#101521] border-2 border-rose-500 p-6 flex flex-col gap-4">
                <h2 className="text-xl font-bold text-rose-300" style={{ fontFamily: 'var(--font-display)' }}>
                  A Fogueira Apagou
                </h2>
                <p className="text-sm text-slate-300">
                  Os monstros noturnos destruíram o coração da vila na noite do Dia {worldSnapshot.day}.
                </p>
                <div className="grid grid-cols-3 gap-2 bg-slate-950 border border-slate-800 p-3 font-mono tabular-nums text-center">
                  <div>
                    <div className="text-[11px] text-slate-400">Dia Final</div>
                    <div className="text-lg font-bold text-amber-300">{worldSnapshot.day}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Derrotados</div>
                    <div className="text-lg font-bold text-rose-300">{worldSnapshot.killsTotal}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Aldeões</div>
                    <div className="text-lg font-bold text-emerald-300">{worldSnapshot.villagers.length}</div>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="button"
                    onClick={() => controllerRef.current?.restartMatch()}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer min-h-[44px]"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Jogar Novamente</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlineAction(null);
                      setWorldSnapshot(null);
                      setScreen('TITLE');
                    }}
                    className="py-2.5 px-4 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-semibold text-sm cursor-pointer min-h-[44px]"
                  >
                    Menu Principal
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
