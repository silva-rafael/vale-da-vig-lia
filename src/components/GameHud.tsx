import React from 'react';
import {
  BUILDING_BLUEPRINTS,
  BUILDING_ORDER,
  getUpgradeCost,
} from '../game/constants.ts';
import { canAfford } from '../game/simulation.ts';
import type {
  BuildableType,
  ChatMessage,
  GameMode,
  Player,
  WorldState,
} from '../game/types.ts';
import { BuildingIcon, HearthIcon, PhaseIcon, ResourceIcon } from './PixelIcons.tsx';
import {
  Hammer,
  MessageSquare,
  Pause,
  Smartphone,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  Copy,
  Check,
  ArrowUpCircle,
} from 'lucide-react';

type GameHudProps = {
  world: WorldState;
  localPlayer: Player | undefined;
  localPlayer2?: Player | undefined;
  mode: GameMode;
  roomCode: string | null;
  selectedBuild: BuildableType | null;
  onSelectBuild: (b: BuildableType | null) => void;
  onRepairOrHeal: () => void;
  onUpgradeTool: () => void;
  onTogglePause: () => void;
  muted: boolean;
  onToggleMute: () => void;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  chatOpen: boolean;
  onToggleChat: () => void;
  chatMessages: ChatMessage[];
  onSendChat: (text: string) => void;
  noticeText: string | null;
};

export function GameHud({
  world,
  localPlayer,
  localPlayer2,
  mode,
  roomCode,
  selectedBuild,
  onSelectBuild,
  onRepairOrHeal,
  onUpgradeTool,
  onTogglePause,
  muted,
  onToggleMute,
  touchEnabled,
  onToggleTouch,
  chatOpen,
  onToggleChat,
  chatMessages,
  onSendChat,
  noticeText,
}: GameHudProps) {
  const [copied, setCopied] = React.useState(false);
  const [chatInput, setChatInput] = React.useState('');

  const hearth = world.buildings.find((b) => b.type === 'hearth');
  const hasForge = world.buildings.some((b) => b.type === 'forge' && b.hp > 0);
  const upgradeCost = localPlayer ? getUpgradeCost(localPlayer.toolTier) : null;
  const canUpgrade = Boolean(hasForge && upgradeCost && canAfford(world.resources, upgradeCost));

  const phaseLabel =
    world.phase === 'DAWN'
      ? 'Amanhecer'
      : world.phase === 'DAY'
        ? 'Dia'
        : world.phase === 'DUSK'
          ? 'Entardecer'
          : 'Noite';

  const phasePct = Math.min(100, Math.round((world.phaseTime / Math.max(1, world.phaseDuration)) * 100));
  const hearthHp = hearth ? Math.max(0, Math.round(hearth.hp)) : 0;
  const hearthMax = hearth ? hearth.maxHp : 400;

  const copyRoomLink = () => {
    if (!roomCode) return;
    const url = `${window.location.origin}?room=${roomCode}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3">
      {/* Top Perimeter Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        {/* Left: Day/Night + Hearth + Population */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 bg-[#101521]/92 border-2 border-[#334155] px-3 py-1.5 text-xs text-slate-100">
          <div className="flex items-center gap-2">
            <PhaseIcon phase={world.phase} className="w-4 h-4 shrink-0" />
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5 font-mono tabular-nums font-bold">
                <span>Dia {world.day}</span>
                <span className="text-slate-500">·</span>
                <span
                  className={
                    world.phase === 'NIGHT'
                      ? 'text-indigo-300'
                      : world.phase === 'DUSK'
                        ? 'text-amber-400'
                        : 'text-amber-200'
                  }
                >
                  {phaseLabel}
                </span>
              </div>
              <div className="w-24 h-1 bg-slate-800 mt-0.5">
                <div
                  className={
                    world.phase === 'NIGHT'
                      ? 'h-full bg-indigo-400'
                      : world.phase === 'DUSK'
                        ? 'h-full bg-orange-400'
                        : 'h-full bg-amber-300'
                  }
                  style={{ width: `${phasePct}%` }}
                />
              </div>
            </div>
          </div>

          <span className="text-slate-600 hidden sm:inline">|</span>

          <div className="flex items-center gap-1.5 font-mono tabular-nums" title="Vida da Fogueira Central">
            <HearthIcon className="w-4 h-4 shrink-0" />
            <span className="text-amber-200 font-bold">
              {hearthHp}/{hearthMax}
            </span>
          </div>

          <span className="text-slate-600 hidden sm:inline">|</span>

          <div className="flex items-center gap-1 font-mono tabular-nums text-slate-300" title="Aldeões na comunidade">
            <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{world.villagers.length}</span>
          </div>
        </div>

        {/* Center: Unboxed Resource Counters */}
        <div className="pointer-events-auto flex items-center gap-3 sm:gap-4 bg-[#101521]/92 border-2 border-[#334155] px-3 py-1.5 font-mono text-xs tabular-nums">
          <div className="flex items-center gap-1.5" title="Madeira">
            <ResourceIcon type="wood" className="w-4 h-4 shrink-0" />
            <span className="font-bold text-amber-300">{world.resources.wood}</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-1.5" title="Pedra">
            <ResourceIcon type="stone" className="w-4 h-4 shrink-0" />
            <span className="font-bold text-slate-200">{world.resources.stone}</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-1.5" title="Comida">
            <ResourceIcon type="food" className="w-4 h-4 shrink-0" />
            <span className="font-bold text-rose-300">{world.resources.food}</span>
          </div>
          <span className="text-slate-600">·</span>
          <div className="flex items-center gap-1.5" title="Cristais">
            <ResourceIcon type="crystal" className="w-4 h-4 shrink-0" />
            <span className="font-bold text-sky-300">{world.resources.crystal}</span>
          </div>
        </div>

        {/* Right: Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {mode === 'online' && roomCode && (
            <button
              type="button"
              onClick={copyRoomLink}
              className="flex items-center gap-1.5 bg-[#101521]/92 border-2 border-[#334155] hover:border-amber-400 px-2.5 py-1.5 text-xs font-mono text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
              title="Copiar link da sala"
            >
              <span>Sala {roomCode}</span>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}

          {mode === 'online' && (
            <button
              type="button"
              onClick={onToggleChat}
              className={`p-2 border-2 cursor-pointer ${
                chatOpen
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-[#101521]/92 border-[#334155] text-slate-300 hover:text-white'
              }`}
              title="Chat da Vila"
              aria-label="Abrir chat"
            >
              <MessageSquare className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTouch}
            className={`p-2 border-2 cursor-pointer ${
              touchEnabled
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-[#101521]/92 border-[#334155] text-slate-300 hover:text-white'
            }`}
            title="Alternar controles de toque"
            aria-label="Controles de toque"
          >
            <Smartphone className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 bg-[#101521]/92 border-2 border-[#334155] text-slate-300 hover:text-white cursor-pointer"
            title={muted ? 'Ativar som' : 'Silenciar'}
            aria-label={muted ? 'Ativar som' : 'Silenciar'}
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onTogglePause}
            className="p-2 bg-[#101521]/92 border-2 border-[#334155] text-slate-300 hover:text-white cursor-pointer"
            title="Pausar (Esc)"
            aria-label="Pausar"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Transient Event Notice / Dusk Warning */}
      <div className="flex flex-col items-center gap-2 pointer-events-none">
        {noticeText && (
          <div className="bg-[#101521]/95 border-2 border-amber-400/80 px-4 py-1.5 text-xs sm:text-sm font-bold text-amber-200 tracking-wide">
            {noticeText}
          </div>
        )}
        {world.phase === 'NIGHT' && (
          <div className="text-xs font-mono tabular-nums text-indigo-200 bg-[#0b0f19]/90 border border-indigo-500/40 px-3 py-1">
            Ameaças noturnas: {world.monsters.length + world.monstersRemainingToSpawn}
          </div>
        )}
      </div>

      {/* Online Chat Drawer */}
      {mode === 'online' && chatOpen && (
        <div className="pointer-events-auto self-end w-72 max-w-[85vw] bg-[#101521]/95 border-2 border-[#334155] p-2.5 flex flex-col gap-2 mb-2">
          <div className="text-xs font-bold text-slate-300 border-b border-slate-700 pb-1">Chat Cooperativo</div>
          <div className="h-28 overflow-y-auto flex flex-col gap-1 text-xs">
            {chatMessages.length === 0 ? (
              <span className="text-slate-500">Nenhuma mensagem ainda.</span>
            ) : (
              chatMessages.map((m) => (
                <div key={m.id} className="leading-snug break-words">
                  <span className="font-bold text-amber-300">{m.sender}: </span>
                  <span className="text-slate-200">{m.text}</span>
                </div>
              ))
            )}
          </div>
          <form
            className="flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (chatInput.trim()) {
                onSendChat(chatInput.trim());
                setChatInput('');
              }
            }}
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              maxLength={120}
              placeholder="Mensagem..."
              className="flex-1 min-w-0 bg-slate-900 border border-slate-700 px-2 py-1 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="px-2.5 py-1 bg-amber-500 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Enviar
            </button>
          </form>
        </div>
      )}

      {/* Bottom Perimeter: Player Stats + Community Build Bar */}
      <div
        className={`flex flex-col sm:flex-row items-center justify-between gap-2 ${
          touchEnabled ? 'mb-32 sm:mb-24' : ''
        }`}
      >
        {/* Player RPG Readout */}
        {localPlayer && (
          <div className="pointer-events-auto flex items-center gap-3 bg-[#101521]/92 border-2 border-[#334155] px-3 py-1.5 text-xs">
            <div className="flex flex-col min-w-[110px]">
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="text-amber-200 truncate max-w-[90px]">{localPlayer.name}</span>
                <span className="font-mono tabular-nums text-slate-400">Nv.{localPlayer.level}</span>
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-24 h-2 bg-slate-800 border border-slate-700">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${Math.max(0, (localPlayer.hp / localPlayer.maxHp) * 100)}%` }}
                  />
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-200">
                  {Math.ceil(localPlayer.hp)}/{localPlayer.maxHp}
                </span>
              </div>
            </div>

            {localPlayer2 && (
              <div className="flex flex-col min-w-[100px] border-l border-slate-700 pl-3">
                <div className="flex items-center justify-between gap-2 font-bold">
                  <span className="text-emerald-300 truncate max-w-[80px]">{localPlayer2.name}</span>
                  <span className="font-mono tabular-nums text-slate-400">Nv.{localPlayer2.level}</span>
                </div>
                <div className="flex items-center gap-1.5 mt-1">
                  <div className="w-20 h-2 bg-slate-800 border border-slate-700">
                    <div
                      className="h-full bg-emerald-400"
                      style={{ width: `${Math.max(0, (localPlayer2.hp / localPlayer2.maxHp) * 100)}%` }}
                    />
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-slate-200">
                    {Math.ceil(localPlayer2.hp)}
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onRepairOrHeal}
              className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 border border-slate-600 px-2 py-1.5 text-xs text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
              title="Reparar construção próxima (2 Madeira) ou comer (3 Comida) [F]"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Reparar / Curar</span>
            </button>

            {hasForge && upgradeCost && (
              <button
                type="button"
                onClick={onUpgradeTool}
                disabled={!canUpgrade}
                className={`flex items-center gap-1 border px-2 py-1.5 text-xs whitespace-nowrap shrink-0 min-h-[36px] ${
                  canUpgrade
                    ? 'bg-amber-500/20 border-amber-400 text-amber-200 hover:bg-amber-500/30 cursor-pointer'
                    : 'bg-slate-900 border-slate-700 text-slate-500 cursor-not-allowed'
                }`}
                title={`Evoluir equipamento para Nv.${localPlayer.toolTier + 1}: ${upgradeCost.wood}M ${upgradeCost.stone}P ${upgradeCost.crystal}C`}
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>Forjar Nv.{localPlayer.toolTier + 1}</span>
              </button>
            )}
          </div>
        )}

        {/* Building Dock */}
        <div className="pointer-events-auto flex items-center gap-1 bg-[#101521]/92 border-2 border-[#334155] p-1 overflow-x-auto max-w-full">
          {BUILDING_ORDER.map((bType) => {
            const bp = BUILDING_BLUEPRINTS[bType];
            const affordable = canAfford(world.resources, bp.cost);
            const isSelected = selectedBuild === bType;
            return (
              <button
                key={bType}
                type="button"
                onClick={() => onSelectBuild(isSelected ? null : bType)}
                className={`flex items-center gap-1.5 px-2 py-1.5 border text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px] ${
                  isSelected
                    ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                    : affordable
                      ? 'bg-slate-900/90 border-slate-700 hover:border-slate-500 text-slate-200'
                      : 'bg-slate-950/80 border-slate-800 text-slate-500 opacity-75'
                }`}
                title={`${bp.name}: ${bp.shortDesc} (${bp.cost.wood}M ${bp.cost.stone}P ${bp.cost.food}F ${bp.cost.crystal}C)`}
              >
                <BuildingIcon type={bType} className="w-4 h-4 shrink-0" />
                <div className="flex flex-col leading-tight">
                  <span className="text-[11px] font-bold">
                    <span className="text-slate-400 mr-1 font-mono hidden sm:inline">{bp.hotkey}</span>
                    {bp.name}
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    {bp.cost.wood > 0 ? `${bp.cost.wood}M ` : ''}
                    {bp.cost.stone > 0 ? `${bp.cost.stone}P ` : ''}
                    {bp.cost.food > 0 ? `${bp.cost.food}F ` : ''}
                    {bp.cost.crystal > 0 ? `${bp.cost.crystal}C` : ''}
                  </span>
                </div>
              </button>
            );
          })}

          {selectedBuild && (
            <button
              type="button"
              onClick={() => onSelectBuild(null)}
              className="px-2.5 py-2 bg-rose-950/90 border border-rose-500/70 text-rose-200 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
            >
              Cancelar
            </button>
          )}
        </div>

        {/* Selected Build Hint on PC */}
        {!touchEnabled && selectedBuild && (
          <div className="pointer-events-none hidden lg:flex items-center gap-1.5 bg-[#101521]/92 border-2 border-amber-400/70 px-3 py-1.5 text-xs text-amber-200 whitespace-nowrap">
            <Hammer className="w-3.5 h-3.5" />
            <span>Clique no mapa ou aperte E para construir</span>
          </div>
        )}
      </div>
    </div>
  );
}
