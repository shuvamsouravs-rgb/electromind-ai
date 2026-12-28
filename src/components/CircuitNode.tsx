import { Handle, Position, type NodeProps } from '@xyflow/react';
import { ComponentSymbol } from './ComponentSymbol';
import { getCatalogEntry } from '../services/componentCatalog';
import type { ComponentKind } from '../types/electronics';

export interface CircuitNodeData {
  kind: ComponentKind;
  label: string;
  value: number;
  unit: string;
  closed?: boolean;
  blown?: boolean;
  frequency?: number;
  rotation?: number;
  forwardVoltage?: number;
  ledColor?: string;
  wiperPercent?: number;
  logicState?: 0 | 1;
  simActive?: boolean;
  branchState?: 'conducting' | 'reverse' | 'open' | 'closed' | 'active' | 'visual_only';
  voltageDrop?: number;
  current?: number;
  nodeVoltage?: number;
  pinStates?: Record<string, 0 | 1>;
  onToggleLogic?: (nodeId: string) => void;
  onToggleSwitch?: (nodeId: string) => void;
  [key: string]: unknown;
}

const SIDE_TO_POSITION: Record<'left' | 'right' | 'top' | 'bottom', Position> = {
  left: Position.Left,
  right: Position.Right,
  top: Position.Top,
  bottom: Position.Bottom,
};

function formatCurrent(amps: number): string {
  const abs = Math.abs(amps);
  if (abs < 1e-6) return '0 mA';
  if (abs < 1e-3) return `${(amps * 1e6).toFixed(1)} µA`;
  if (abs < 1) return `${(amps * 1e3).toFixed(2)} mA`;
  return `${amps.toFixed(3)} A`;
}

export function CircuitNode({ id, data, selected }: NodeProps) {
  const nodeData = data as CircuitNodeData;
  const entry = getCatalogEntry(nodeData.kind);
  const isGround = nodeData.kind === 'ground';
  const isLogicInput = nodeData.kind === 'logic_input';
  const isSwitch = nodeData.kind === 'switch' || nodeData.kind === 'push_button';
  const isProbe =
    nodeData.kind === 'voltage_probe' ||
    nodeData.kind === 'current_probe' ||
    nodeData.kind === 'scope_probe';
  const isDigital = entry.category === 'digital';
  const rotation = ((nodeData.rotation ?? 0) % 360 + 360) % 360;

  const outState =
    nodeData.pinStates?.out ??
    (isLogicInput || nodeData.kind === 'clock_input' ? (nodeData.logicState ?? 0) : nodeData.pinStates?.in1 ?? 0);

  let subtitle = `${nodeData.value}${nodeData.unit ? ` ${nodeData.unit}` : ''}`;
  if (isGround) {
    subtitle = '0 V ref';
  } else if (isSwitch) {
    subtitle = nodeData.closed === false ? 'Open' : 'Closed';
  } else if (nodeData.kind === 'fuse') {
    subtitle = nodeData.blown ? 'BLOWN' : `${nodeData.value} ${nodeData.unit}`;
  } else if (nodeData.kind === 'ac_source' || nodeData.kind === 'signal_generator') {
    subtitle = `${nodeData.value} ${nodeData.unit} · ${nodeData.frequency ?? 1000} Hz`;
  } else if (isLogicInput || nodeData.kind === 'logic_output') {
    subtitle = outState === 1 ? 'HIGH = 1' : 'LOW = 0';
  } else if (nodeData.kind === 'clock_input') {
    subtitle = `${nodeData.frequency ?? 1} Hz · ${outState}`;
  } else if (entry.support === 'digital_logic') {
    subtitle = nodeData.simActive ? `OUT = ${outState}` : entry.shortName;
  } else if (isProbe && nodeData.simActive) {
    if (nodeData.kind === 'current_probe' && nodeData.current !== undefined) {
      subtitle = formatCurrent(nodeData.current);
    } else if (nodeData.nodeVoltage !== undefined) {
      subtitle = `${nodeData.nodeVoltage.toFixed(2)} V`;
    }
  } else if (entry.support === 'visual_only') {
    subtitle = `${nodeData.value ? `${nodeData.value} ${nodeData.unit}` : entry.shortName} · VIS`;
  } else if (nodeData.kind === 'led' && nodeData.simActive && nodeData.branchState === 'conducting') {
    subtitle = `ON · ${formatCurrent(nodeData.current ?? 0)}`;
  } else if (nodeData.kind === 'led' && nodeData.simActive && nodeData.branchState === 'reverse') {
    subtitle = 'OFF (rev)';
  }

  return (
    <div
      className={`group relative rounded-xl border px-2.5 py-1.5 backdrop-blur-md transition-all ${
        selected
          ? 'border-[#A855F7] bg-[#281352]/92 text-white shadow-[0_0_20px_rgba(168,85,247,0.38)]'
          : isDigital && outState === 1 && nodeData.simActive
            ? 'border-cyan-400/80 bg-[#172146]/90 text-cyan-100 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
            : isProbe
              ? 'border-pink-400/60 bg-[#251042]/90 text-pink-100'
              : 'border-violet-300/25 bg-[#1B0D39]/86 text-violet-100 hover:border-violet-300/55'
      }`}
    >
      {/* Dynamic handles from catalog */}
      {entry.pins.map((pin) => {
        const position = SIDE_TO_POSITION[pin.side];
        const offset = pin.offsetPercent ?? 50;
        const style =
          pin.side === 'left' || pin.side === 'right'
            ? { top: `${offset}%` }
            : { left: `${offset}%` };
        const pinVal = nodeData.pinStates?.[pin.id];
        return (
          <Handle
            key={pin.id}
            type={pin.role === 'source' ? 'source' : 'target'}
            position={position}
            id={pin.id}
            style={{
              ...style,
              background:
                nodeData.simActive && pinVal === 1
                  ? '#38BDF8'
                  : nodeData.simActive && pinVal === 0
                    ? '#4c3a75'
                    : undefined,
            }}
            className="!h-2.5 !w-2.5 !border-2 !border-[#160B2B] !bg-[#C4B5FD]"
          />
        );
      })}

      <div className="flex flex-col items-center gap-0.5">
        <div className="flex w-full items-center justify-between gap-2">
          <span className="truncate text-[10px] font-semibold tracking-wide text-slate-100">
            {nodeData.label}
          </span>
          {nodeData.simActive &&
            !isDigital &&
            !isGround &&
            !isProbe &&
            nodeData.current !== undefined &&
            Math.abs(nodeData.current) > 1e-6 && (
              <span className="font-mono text-[9px] tabular-nums text-cyan-300">
                {formatCurrent(nodeData.current)}
              </span>
            )}
        </div>

        <button
          type="button"
          onClick={(e) => {
            if (isLogicInput && nodeData.onToggleLogic) {
              e.stopPropagation();
              nodeData.onToggleLogic(id);
            } else if (isSwitch && nodeData.onToggleSwitch) {
              e.stopPropagation();
              nodeData.onToggleSwitch(id);
            }
          }}
          className={
            isLogicInput || isSwitch
              ? 'cursor-pointer rounded p-0.5 hover:bg-slate-800/70'
              : 'pointer-events-none'
          }
          title={
            isLogicInput
              ? 'Click to toggle 0 / 1'
              : isSwitch
                ? 'Click to toggle open / closed'
                : undefined
          }
        >
          <div
            className="text-cyan-300 transition-transform duration-150"
            style={rotation ? { transform: `rotate(${rotation}deg)` } : undefined}
          >
            <ComponentSymbol
              kind={nodeData.kind}
              closed={nodeData.closed}
              blown={nodeData.blown}
              ledColor={nodeData.ledColor}
              simActive={nodeData.simActive}
              branchState={nodeData.branchState}
              voltageDrop={nodeData.voltageDrop}
              current={nodeData.current}
              logicState={outState}
              wiperPercent={nodeData.wiperPercent}
            />
          </div>
        </button>

        <span
          className={`font-mono text-[9.5px] tabular-nums ${
            nodeData.blown
              ? 'text-red-400'
              : isDigital && outState === 1 && nodeData.simActive
                ? 'text-cyan-300'
                : isProbe && nodeData.simActive
                  ? 'text-emerald-300'
                  : 'text-slate-400'
          }`}
        >
          {subtitle}
        </span>
      </div>
    </div>
  );
}
