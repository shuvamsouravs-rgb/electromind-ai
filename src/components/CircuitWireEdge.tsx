import type { CSSProperties } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  type EdgeProps,
} from '@xyflow/react';
import type { WireKind } from '../types/electronics';

export interface CircuitWireEdgeData {
  wireKind?: WireKind;
  current?: number;
  simActive?: boolean;
  digitalState?: 0 | 1;
  label?: string;
  [key: string]: unknown;
}

const WIRE_COLORS: Record<WireKind, string> = {
  power: '#f59e0b',
  ground: '#10b981',
  signal: '#38bdf8',
  digital: '#64748b',
};

function computeFlowDurationSeconds(amps: number): number {
  const mA = Math.abs(amps) * 1000;
  return Math.max(0.45, Math.min(2.8, 2.8 - Math.log10(mA + 1) * 0.9));
}

export function CircuitWireEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  selected,
  data,
}: EdgeProps) {
  const edgeData = (data ?? {}) as CircuitWireEdgeData;
  const wireKind: WireKind = edgeData.wireKind ?? 'signal';
  const isDigital = wireKind === 'digital' || edgeData.digitalState !== undefined;
  const digitalHigh = edgeData.digitalState === 1;
  const current = edgeData.current ?? 0;
  const hasCurrent = Boolean(edgeData.simActive && !isDigital && Math.abs(current) > 1e-6);

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 6,
  });

  const baseColor = selected
    ? '#A855F7'
    : isDigital
      ? digitalHigh
        ? '#38BDF8'
        : '#6D5C99'
      : WIRE_COLORS[wireKind];

  const flowDuration = computeFlowDurationSeconds(current);
  const flowStyle = {
    '--flow-duration': `${flowDuration.toFixed(2)}s`,
  } as CSSProperties;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: baseColor,
          strokeWidth: selected ? 3 : digitalHigh ? 2.6 : 2,
          strokeDasharray: isDigital && !digitalHigh ? '5 4' : undefined,
          transition: 'stroke 160ms ease, stroke-width 160ms ease',
        }}
      />

      {hasCurrent && (
        <path
          d={edgePath}
          fill="none"
          stroke={current < 0 ? '#F472D0' : '#E0F2FE'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeDasharray="4 12"
          className="em-wire-flow pointer-events-none"
          style={{
            ...flowStyle,
            animationDirection: current < 0 ? 'reverse' : 'normal',
          }}
        />
      )}

      {isDigital && digitalHigh && edgeData.simActive && (
        <path
          d={edgePath}
          fill="none"
          stroke="#cffafe"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="5 13"
          className="em-wire-flow pointer-events-none"
          style={{ '--flow-duration': '1.2s' } as CSSProperties}
        />
      )}

      {edgeData.label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'none',
            }}
            className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] tabular-nums backdrop-blur-md ${
              isDigital
                ? digitalHigh
                  ? 'border-cyan-400/70 bg-[#190B36]/92 text-cyan-200'
                  : 'border-violet-300/20 bg-[#190B36]/92 text-violet-200/70'
                : 'border-violet-300/30 bg-[#190B36]/92 text-cyan-200'
            }`}
          >
            {edgeData.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
