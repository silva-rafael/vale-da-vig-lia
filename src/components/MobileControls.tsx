import React, { useRef, useState } from 'react';
import { Hammer, HeartHandshake, Sword, Wind } from 'lucide-react';
import type { BuildableType } from '../game/types.ts';

type MobileControlsProps = {
  selectedBuild: BuildableType | null;
  onMove: (x: number, y: number) => void;
  onAttack: () => void;
  onDash: () => void;
  onRepairOrHeal: () => void;
  onConfirmBuild: () => void;
};

export function MobileControls({
  selectedBuild,
  onMove,
  onAttack,
  onDash,
  onRepairOrHeal,
  onConfirmBuild,
}: MobileControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const maxRadius = 40;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnob({ x: dx, y: dy });
    const normX = dist < 6 ? 0 : dx / maxRadius;
    const normY = dist < 6 ? 0 : dy / maxRadius;
    onMove(normX, normY);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex items-end justify-between px-4 pb-4 select-none">
      {/* Left Virtual Joystick */}
      <div
        ref={padRef}
        className="pointer-events-auto relative w-28 h-28 rounded-full bg-slate-950/65 border-2 border-slate-500/70 flex items-center justify-center touch-none"
        onPointerDown={(e) => {
          e.preventDefault();
          if (pointerIdRef.current !== null) return;
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current === e.pointerId) resetStick();
        }}
        onPointerCancel={(e) => {
          if (pointerIdRef.current === e.pointerId) resetStick();
        }}
      >
        <div
          className="w-12 h-12 rounded-full bg-amber-400/85 border-2 border-amber-100 pointer-events-none"
          style={{
            transform: `translate(${knob.x}px, ${knob.y}px)`,
          }}
        />
      </div>

      {/* Right Ergonomic Action Cluster */}
      <div className="pointer-events-auto flex items-end gap-3 touch-none">
        <div className="flex flex-col gap-2.5 items-end">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onRepairOrHeal();
            }}
            className="w-12 h-12 rounded-full bg-emerald-900/85 active:bg-emerald-700 border-2 border-emerald-400 text-emerald-100 flex items-center justify-center cursor-pointer"
            aria-label="Reparar ou Curar"
          >
            <HeartHandshake className="w-5 h-5" />
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onDash();
            }}
            className="w-13 h-13 rounded-full bg-sky-900/85 active:bg-sky-700 border-2 border-sky-400 text-sky-100 flex items-center justify-center cursor-pointer"
            aria-label="Esquivar"
          >
            <Wind className="w-5 h-5" />
          </button>
        </div>

        {selectedBuild ? (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onConfirmBuild();
            }}
            className="w-16 h-16 rounded-full bg-emerald-600/95 active:bg-emerald-500 border-2 border-emerald-200 text-white flex flex-col items-center justify-center cursor-pointer"
            aria-label="Confirmar construção"
          >
            <Hammer className="w-6 h-6" />
          </button>
        ) : (
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              onAttack();
            }}
            className="w-16 h-16 rounded-full bg-amber-600/95 active:bg-amber-500 border-2 border-amber-200 text-white flex items-center justify-center cursor-pointer"
            aria-label="Atacar e Coletar"
          >
            <Sword className="w-7 h-7" />
          </button>
        )}
      </div>
    </div>
  );
}
