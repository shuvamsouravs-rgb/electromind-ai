import { Handle, Position, type NodeProps } from '@xyflow/react';
import type { ComponentKind } from '../types/electronics';

export interface CircuitNodeData {
  kind: ComponentKind;
  label: string;
  value: number;
  unit: string;
  closed?: boolean;
  frequency?: number;
  [key: string]: unknown;
}

function ComponentSymbol({ kind, closed }: { kind: ComponentKind; closed?: boolean }) {
  switch (kind) {
    case 'resistor':
      return (
        <svg viewBox="0 0 96 36" className="h-9 w-24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="18" x2="18" y2="18" />
          <polyline points="18,18 24,7 34,29 44,7 54,29 64,7 74,29 78,18" strokeLinejoin="round" />
          <line x1="78" y1="18" x2="96" y2="18" />
        </svg>
      );
    case 'capacitor':
      return (
        <svg viewBox="0 0 96 36" className="h-9 w-24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="18" x2="41" y2="18" />
          <line x1="41" y1="5" x2="41" y2="31" strokeWidth="2.6" />
          <line x1="55" y1="5" x2="55" y2="31" strokeWidth="2.6" />
          <line x1="55" y1="18" x2="96" y2="18" />
        </svg>
      );
    case 'inductor':
      return (
        <svg viewBox="0 0 96 36" className="h-9 w-24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="22" x2="16" y2="22" />
          <path d="M16 22 A8 10 0 0 1 32 22 A8 10 0 0 1 48 22 A8 10 0 0 1 64 22 A8 10 0 0 1 80 22" />
          <line x1="80" y1="22" x2="96" y2="22" />
        </svg>
      );
    case 'dc_source':
      return (
        <svg viewBox="0 0 96 42" className="h-10 w-24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="21" x2="29" y2="21" />
          <circle cx="48" cy="21" r="17" className="fill-[#0b1120]" />
          <line x1="39" y1="15" x2="39" y2="27" strokeWidth="2" />
          <line x1="33" y1="21" x2="45" y2="21" strokeWidth="2" />
          <line x1="53" y1="21" x2="61" y2="21" strokeWidth="2" />
          <line x1="65" y1="21" x2="96" y2="21" />
        </svg>
      );
    case 'ac_source':
      return (
        <svg viewBox="0 0 96 42" className="h-10 w-24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="21" x2="29" y2="21" />
          <circle cx="48" cy="21" r="17" className="fill-[#0b1120]" />
          <path d="M36 21 C40 11, 44 11, 48 21 C52 31, 56 31, 60 21" strokeWidth="2" />
          <line x1="65" y1="21" x2="96" y2="21" />
        </svg>
      );
    case 'switch':
      return (
        <svg viewBox="0 0 96 36" className="h-9 w-24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="22" x2="28" y2="22" />
          <circle cx="28" cy="22" r="3" className="fill-cyan-400" stroke="none" />
          {closed ? (
            <line x1="28" y1="22" x2="68" y2="22" stroke="#38bdf8" strokeWidth="2.4" />
          ) : (
            <line x1="28" y1="22" x2="64" y2="8" stroke="#f59e0b" strokeWidth="2.4" />
          )}
          <circle cx="68" cy="22" r="3" className="fill-cyan-400" stroke="none" />
          <line x1="68" y1="22" x2="96" y2="22" />
        </svg>
      );
    case 'ground':
      return (
        <svg viewBox="0 0 48 36" className="h-9 w-12" fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="24" y1="0" x2="24" y2="16" />
          <line x1="8" y1="16" x2="40" y2="16" />
          <line x1="14" y1="23" x2="34" y2="23" />
          <line x1="20" y1="30" x2="28" y2="30" />
        </svg>
      );
  }
}

export function CircuitNode({ data, selected }: NodeProps) {
  const nodeData = data as CircuitNodeData;
  const isGround = nodeData.kind === 'ground';

  const subtitle = isGround
    ? '0 V ref'
    : nodeData.kind === 'switch'
      ? nodeData.closed === false
        ? 'Open'
        : 'Closed'
      : nodeData.kind === 'ac_source'
        ? `${nodeData.value} ${nodeData.unit} · ${nodeData.frequency ?? 1000} Hz`
        : `${nodeData.value} ${nodeData.unit}`;

  return (
    <div
      className={`rounded-lg border px-2.5 py-2 transition-colors ${
        selected
          ? 'border-blue-500 bg-[#132038] text-blue-300 shadow-[0_0_0_1px_#3b82f6]'
          : 'border-slate-700/90 bg-[#0d1322] text-slate-200 hover:border-slate-500'
      }`}
    >
      {isGround ? (
        <Handle type="target" position={Position.Top} id="g" />
      ) : (
        <>
          <Handle type="target" position={Position.Left} id="a" />
          <Handle type="source" position={Position.Right} id="b" />
        </>
      )}

      <div className="flex flex-col items-center">
        <span className="text-[11px] font-semibold tracking-wide text-slate-100">
          {nodeData.label}
        </span>
        <div className="my-0.5 text-cyan-300">
          <ComponentSymbol kind={nodeData.kind} closed={nodeData.closed} />
        </div>
        <span className="font-mono text-[10px] tabular-nums text-slate-400">
          {subtitle}
        </span>
      </div>
    </div>
  );
}
