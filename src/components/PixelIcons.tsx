import React from 'react';
import type { BuildableType, DayPhase, ResourceType } from '../game/types.ts';

export function ResourceIcon({ type, className = 'w-4 h-4' }: { type: ResourceType; className?: string }) {
  if (type === 'wood') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="2" y="5" width="12" height="6" fill="#78350f" />
        <rect x="3" y="6" width="10" height="4" fill="#b45309" />
        <rect x="11" y="6" width="3" height="4" fill="#fde68a" />
        <rect x="4" y="7" width="5" height="1" fill="#78350f" />
      </svg>
    );
  }
  if (type === 'stone') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="3" y="5" width="10" height="7" fill="#475569" />
        <rect x="4" y="4" width="8" height="7" fill="#64748b" />
        <rect x="5" y="5" width="5" height="3" fill="#94a3b8" />
        <rect x="5" y="5" width="2" height="2" fill="#cbd5e1" />
      </svg>
    );
  }
  if (type === 'food') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="6" y="2" width="4" height="2" fill="#22c55e" />
        <rect x="4" y="5" width="8" height="7" fill="#be123c" />
        <rect x="5" y="4" width="6" height="7" fill="#f43f5e" />
        <rect x="6" y="5" width="2" height="2" fill="#fecdd3" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
      <rect x="6" y="2" width="4" height="12" fill="#0284c7" />
      <rect x="4" y="5" width="8" height="7" fill="#0ea5e9" />
      <rect x="6" y="4" width="3" height="7" fill="#38bdf8" />
      <rect x="6" y="4" width="2" height="3" fill="#e0f2fe" />
    </svg>
  );
}

export function PhaseIcon({ phase, className = 'w-4 h-4' }: { phase: DayPhase; className?: string }) {
  if (phase === 'NIGHT') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="6" y="2" width="5" height="2" fill="#c4b5fd" />
        <rect x="4" y="4" width="4" height="8" fill="#c4b5fd" />
        <rect x="6" y="12" width="5" height="2" fill="#c4b5fd" />
        <rect x="11" y="4" width="2" height="2" fill="#fde047" />
      </svg>
    );
  }
  if (phase === 'DUSK' || phase === 'DAWN') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="4" y="6" width="8" height="5" fill="#fb923c" />
        <rect x="6" y="4" width="4" height="2" fill="#fde047" />
        <rect x="2" y="11" width="12" height="2" fill="#7c2d12" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
      <rect x="5" y="5" width="6" height="6" fill="#facc15" />
      <rect x="6" y="6" width="4" height="4" fill="#fef08a" />
      <rect x="7" y="2" width="2" height="2" fill="#facc15" />
      <rect x="7" y="12" width="2" height="2" fill="#facc15" />
      <rect x="2" y="7" width="2" height="2" fill="#facc15" />
      <rect x="12" y="7" width="2" height="2" fill="#facc15" />
    </svg>
  );
}

export function HearthIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
      <rect x="3" y="11" width="10" height="3" fill="#64748b" />
      <rect x="5" y="6" width="6" height="6" fill="#ea580c" />
      <rect x="6" y="4" width="4" height="6" fill="#f59e0b" />
      <rect x="7" y="7" width="2" height="3" fill="#fef08a" />
    </svg>
  );
}

export function BuildingIcon({ type, className = 'w-5 h-5' }: { type: BuildableType; className?: string }) {
  if (type === 'wall') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="2" y="3" width="3" height="10" fill="#92400e" />
        <rect x="6" y="3" width="4" height="10" fill="#b45309" />
        <rect x="11" y="3" width="3" height="10" fill="#92400e" />
        <rect x="2" y="6" width="12" height="2" fill="#94a3b8" />
        <rect x="2" y="11" width="12" height="3" fill="#64748b" />
      </svg>
    );
  }
  if (type === 'torch') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="7" y="7" width="2" height="7" fill="#78350f" />
        <rect x="6" y="6" width="4" height="2" fill="#475569" />
        <rect x="6" y="2" width="4" height="4" fill="#f97316" />
        <rect x="7" y="3" width="2" height="2" fill="#fde047" />
      </svg>
    );
  }
  if (type === 'cabin') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="2" y="5" width="12" height="3" fill="#991b1b" />
        <rect x="4" y="3" width="8" height="2" fill="#b91c1c" />
        <rect x="3" y="8" width="10" height="6" fill="#92400e" />
        <rect x="7" y="10" width="2" height="4" fill="#451a03" />
        <rect x="10" y="10" width="2" height="2" fill="#fbbf24" />
      </svg>
    );
  }
  if (type === 'farm') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="2" y="4" width="12" height="9" fill="#5c3c24" />
        <rect x="3" y="5" width="10" height="2" fill="#84cc16" />
        <rect x="3" y="9" width="10" height="2" fill="#facc15" />
      </svg>
    );
  }
  if (type === 'tower') {
    return (
      <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
        <rect x="4" y="5" width="8" height="9" fill="#64748b" />
        <rect x="3" y="3" width="10" height="3" fill="#92400e" />
        <rect x="7" y="1" width="2" height="2" fill="#f59e0b" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 16" className={className} shapeRendering="crispEdges">
      <rect x="3" y="6" width="10" height="8" fill="#475569" />
      <rect x="9" y="2" width="3" height="5" fill="#1e293b" />
      <rect x="4" y="9" width="4" height="4" fill="#ef4444" />
      <rect x="5" y="10" width="2" height="2" fill="#fde047" />
    </svg>
  );
}
