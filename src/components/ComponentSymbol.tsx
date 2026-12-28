import type { ComponentKind } from '../types/electronics';

export interface ComponentSymbolProps {
  kind: ComponentKind;
  compact?: boolean;
  closed?: boolean;
  blown?: boolean;
  ledColor?: string;
  simActive?: boolean;
  branchState?: 'conducting' | 'reverse' | 'open' | 'closed' | 'active' | 'visual_only';
  voltageDrop?: number;
  current?: number;
  logicState?: 0 | 1;
  wiperPercent?: number;
}

const LED_HEX: Record<string, string> = {
  red: '#ef4444',
  green: '#22c55e',
  cyan: '#22d3ee',
  amber: '#f59e0b',
  blue: '#3b82f6',
  white: '#e2e8f0',
};

function renderBoxSymbol(
  label: string,
  subLabel: string | undefined,
  accent: string,
  compact?: boolean,
  logicHigh?: boolean
) {
  return (
    <svg
      viewBox="0 0 96 44"
      className={compact ? 'h-6 w-12' : 'h-11 w-24'}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <line x1="0" y1="14" x2="14" y2="14" strokeOpacity="0.8" />
      <line x1="0" y1="30" x2="14" y2="30" strokeOpacity="0.8" />
      <line x1="82" y1="22" x2="96" y2="22" strokeOpacity="0.8" />
      <rect
        x="14"
        y="4"
        width="68"
        height="36"
        rx="5"
        fill={logicHigh ? 'rgba(34, 211, 238, 0.16)' : '#0B1020'}
        stroke={accent}
        strokeWidth="2"
      />
      <text
        x="48"
        y={subLabel ? '20' : '26'}
        textAnchor="middle"
        fill={logicHigh ? '#67e8f9' : '#e2e8f0'}
        stroke="none"
        fontSize="11"
        fontWeight="700"
        fontFamily="JetBrains Mono, monospace"
      >
        {label}
      </text>
      {subLabel && (
        <text
          x="48"
          y="33"
          textAnchor="middle"
          fill="#94a3b8"
          stroke="none"
          fontSize="7.5"
          fontFamily="JetBrains Mono, monospace"
        >
          {subLabel}
        </text>
      )}
    </svg>
  );
}

export function ComponentSymbol({
  kind,
  compact = false,
  closed = true,
  blown = false,
  ledColor = 'cyan',
  simActive = false,
  branchState,
  voltageDrop = 0,
  current = 0,
  logicState = 0,
  wiperPercent = 50,
}: ComponentSymbolProps) {
  const cls = compact ? 'h-6 w-12' : 'h-10 w-24';
  const conducting = simActive && (branchState === 'conducting' || Math.abs(current) > 1e-6);
  const reverse = simActive && branchState === 'reverse';
  const diodeStroke = conducting ? '#22d3ee' : reverse ? '#f59e0b' : 'currentColor';
  const ledHex = LED_HEX[ledColor] ?? '#22d3ee';
  const chargeRatio = Math.min(1, Math.max(0, Math.abs(voltageDrop) / 12));

  switch (kind) {
    // ================= PASSIVE =================
    case 'resistor':
      return (
        <svg viewBox="0 0 96 36" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="18" x2="18" y2="18" />
          <polyline
            points="18,18 24,7 34,29 44,7 54,29 64,7 74,29 78,18"
            strokeLinejoin="round"
            stroke={conducting ? '#38bdf8' : 'currentColor'}
          />
          <line x1="78" y1="18" x2="96" y2="18" />
        </svg>
      );

    case 'variable_resistor':
      return (
        <svg viewBox="0 0 96 38" className={cls} fill="none" stroke="currentColor" strokeWidth="2.1">
          <line x1="0" y1="20" x2="18" y2="20" />
          <polyline points="18,20 24,9 34,31 44,9 54,31 64,9 74,31 78,20" strokeLinejoin="round" />
          <line x1="78" y1="20" x2="96" y2="20" />
          <line x1="26" y1="34" x2="68" y2="4" stroke="#38bdf8" strokeWidth="2" />
          <polyline points="60,4 69,4 67,12" stroke="#38bdf8" strokeWidth="2" />
        </svg>
      );

    case 'potentiometer': {
      const wiperX = 24 + (wiperPercent / 100) * 48;
      return (
        <svg viewBox="0 0 96 40" className={cls} fill="none" stroke="currentColor" strokeWidth="2.1">
          <line x1="0" y1="24" x2="18" y2="24" />
          <polyline points="18,24 24,14 34,34 44,14 54,34 64,14 74,34 78,24" strokeLinejoin="round" />
          <line x1="78" y1="24" x2="96" y2="24" />
          <line x1={wiperX} y1="0" x2={wiperX} y2="12" stroke="#38bdf8" strokeWidth="2" />
          <polygon points={`${wiperX},15 ${wiperX - 5},8 ${wiperX + 5},8`} fill="#38bdf8" stroke="none" />
        </svg>
      );
    }

    case 'capacitor':
      return (
        <svg viewBox="0 0 96 38" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="18" x2="40" y2="18" />
          <line x1="40" y1="4" x2="40" y2="32" strokeWidth="2.6" />
          <line x1="56" y1="4" x2="56" y2="32" strokeWidth="2.6" />
          <line x1="56" y1="18" x2="96" y2="18" />
          {!compact && simActive && (
            <rect
              x="42"
              y={31 - chargeRatio * 26}
              width="12"
              height={Math.max(2, chargeRatio * 26)}
              fill="#22d3ee"
              fillOpacity={0.35 + chargeRatio * 0.45}
              stroke="none"
            />
          )}
        </svg>
      );

    case 'polarized_capacitor':
      return (
        <svg viewBox="0 0 96 38" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="18" x2="40" y2="18" />
          <line x1="40" y1="4" x2="40" y2="32" strokeWidth="2.8" />
          <path d="M59 4 Q49 18 59 32" strokeWidth="2.5" />
          <line x1="54" y1="18" x2="96" y2="18" />
          <text x="27" y="12" fill="#38bdf8" stroke="none" fontSize="11" fontWeight="700">
            +
          </text>
          {!compact && simActive && (
            <rect
              x="42"
              y={31 - chargeRatio * 26}
              width="9"
              height={Math.max(2, chargeRatio * 26)}
              fill="#22d3ee"
              fillOpacity={0.35 + chargeRatio * 0.45}
              stroke="none"
            />
          )}
        </svg>
      );

    case 'inductor':
      return (
        <svg viewBox="0 0 96 38" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          {!compact && conducting && (
            <g className="em-magnetic-arc" stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="3 3">
              <path d="M22 10 Q48 -2 74 10" />
              <path d="M28 13 Q48 4 68 13" />
            </g>
          )}
          <line x1="0" y1="24" x2="16" y2="24" />
          <path d="M16 24 A8 10 0 0 1 32 24 A8 10 0 0 1 48 24 A8 10 0 0 1 64 24 A8 10 0 0 1 80 24" />
          <line x1="80" y1="24" x2="96" y2="24" />
        </svg>
      );

    case 'transformer':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="0" y1="12" x2="28" y2="12" />
          <line x1="0" y1="30" x2="28" y2="30" />
          <path d="M28 12 A5 4.5 0 0 1 28 21 A5 4.5 0 0 1 28 30" />
          <line x1="44" y1="7" x2="44" y2="35" stroke="#38bdf8" strokeWidth="2" />
          <line x1="52" y1="7" x2="52" y2="35" stroke="#38bdf8" strokeWidth="2" />
          <path d="M68 12 A5 4.5 0 0 0 68 21 A5 4.5 0 0 0 68 30" />
          <line x1="68" y1="12" x2="96" y2="12" />
          <line x1="68" y1="30" x2="96" y2="30" />
        </svg>
      );

    case 'switch':
      return (
        <svg viewBox="0 0 96 36" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="23" x2="28" y2="23" />
          <circle cx="28" cy="23" r="3" fill="#38bdf8" stroke="none" />
          <line
            x1="28"
            y1="23"
            x2={closed ? 68 : 63}
            y2={closed ? 23 : 8}
            stroke={closed ? '#22d3ee' : '#f59e0b'}
            strokeWidth="2.6"
            className="transition-all duration-200"
          />
          <circle cx="68" cy="23" r="3" fill="#38bdf8" stroke="none" />
          <line x1="68" y1="23" x2="96" y2="23" />
        </svg>
      );

    case 'push_button':
      return (
        <svg viewBox="0 0 96 38" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="26" x2="28" y2="26" />
          <circle cx="28" cy="26" r="3" fill="#38bdf8" stroke="none" />
          <circle cx="68" cy="26" r="3" fill="#38bdf8" stroke="none" />
          <line
            x1="28"
            y1={closed ? 22 : 16}
            x2="68"
            y2={closed ? 22 : 16}
            stroke={closed ? '#22d3ee' : '#f59e0b'}
            strokeWidth="2.5"
            className="transition-all duration-150"
          />
          <line x1="48" y1={closed ? 14 : 8} x2="48" y2={closed ? 22 : 16} stroke="#94a3b8" strokeWidth="2" />
          <line x1="40" y1={closed ? 14 : 8} x2="56" y2={closed ? 14 : 8} stroke="#e2e8f0" strokeWidth="2.4" />
          <line x1="68" y1="26" x2="96" y2="26" />
        </svg>
      );

    case 'fuse':
      return (
        <svg viewBox="0 0 96 36" className={cls} fill="none" stroke="currentColor" strokeWidth="2.1">
          <line x1="0" y1="18" x2="22" y2="18" />
          <rect
            x="22"
            y="9"
            width="52"
            height="18"
            rx="4"
            fill="#0B1020"
            stroke={blown ? '#ef4444' : 'currentColor'}
          />
          {blown ? (
            <>
              <line x1="22" y1="18" x2="42" y2="13" stroke="#ef4444" strokeWidth="2" />
              <line x1="54" y1="23" x2="74" y2="18" stroke="#ef4444" strokeWidth="2" />
            </>
          ) : (
            <path d="M22 18 Q35 11 48 18 Q61 25 74 18" stroke={conducting ? '#22d3ee' : '#e2e8f0'} />
          )}
          <line x1="74" y1="18" x2="96" y2="18" />
        </svg>
      );

    // ================= SEMICONDUCTORS =================
    case 'diode':
    case 'rectifier_diode':
      return (
        <svg viewBox="0 0 96 36" className={cls} fill="none" stroke={diodeStroke} strokeWidth="2.2">
          <line x1="0" y1="18" x2="34" y2="18" />
          <polygon
            points="34,7 34,29 60,18"
            fill={conducting ? 'rgba(34,211,238,0.28)' : 'none'}
            strokeLinejoin="round"
          />
          <line x1="60" y1="6" x2="60" y2="30" strokeWidth="2.8" />
          <line x1="60" y1="18" x2="96" y2="18" />
        </svg>
      );

    case 'zener_diode':
      return (
        <svg viewBox="0 0 96 36" className={cls} fill="none" stroke={diodeStroke} strokeWidth="2.2">
          <line x1="0" y1="18" x2="34" y2="18" />
          <polygon points="34,7 34,29 60,18" fill={conducting ? 'rgba(34,211,238,0.25)' : 'none'} />
          <polyline points="54,6 60,6 60,30 66,30" strokeWidth="2.5" />
          <line x1="60" y1="18" x2="96" y2="18" />
        </svg>
      );

    case 'schottky_diode':
      return (
        <svg viewBox="0 0 96 36" className={cls} fill="none" stroke={diodeStroke} strokeWidth="2.2">
          <line x1="0" y1="18" x2="34" y2="18" />
          <polygon points="34,7 34,29 60,18" fill={conducting ? 'rgba(34,211,238,0.25)' : 'none'} />
          <polyline points="55,11 55,6 60,6 60,30 65,30 65,25" strokeWidth="2.2" />
          <line x1="60" y1="18" x2="96" y2="18" />
        </svg>
      );

    case 'led':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke={conducting ? ledHex : 'currentColor'} strokeWidth="2.2">
          {!compact && conducting && (
            <circle
              cx="48"
              cy="22"
              r="18"
              fill={ledHex}
              fillOpacity="0.28"
              stroke="none"
              className="em-led-glow"
            />
          )}
          <line x1="0" y1="22" x2="34" y2="22" />
          <polygon
            points="34,11 34,33 58,22"
            fill={conducting ? ledHex : 'none'}
            fillOpacity={conducting ? 0.65 : 0}
          />
          <line x1="58" y1="10" x2="58" y2="34" strokeWidth="2.8" />
          <line x1="58" y1="22" x2="96" y2="22" />
          <line x1="48" y1="10" x2="57" y2="2" stroke={conducting ? ledHex : '#94a3b8'} strokeWidth="1.7" />
          <line x1="57" y1="12" x2="66" y2="4" stroke={conducting ? ledHex : '#94a3b8'} strokeWidth="1.7" />
        </svg>
      );

    case 'photodiode':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke={diodeStroke} strokeWidth="2.2">
          <line x1="0" y1="22" x2="34" y2="22" />
          <polygon points="34,11 34,33 58,22" />
          <line x1="58" y1="10" x2="58" y2="34" strokeWidth="2.6" />
          <line x1="58" y1="22" x2="96" y2="22" />
          <line x1="57" y1="2" x2="48" y2="10" stroke="#facc15" strokeWidth="1.7" />
          <line x1="66" y1="4" x2="57" y2="12" stroke="#facc15" strokeWidth="1.7" />
        </svg>
      );

    case 'npn_transistor':
    case 'pnp_transistor': {
      const isNpn = kind === 'npn_transistor';
      return (
        <svg viewBox="0 0 96 44" className={cls} fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="52" cy="22" r="18" fill="#0B1020" stroke="#64748b" strokeWidth="1.6" />
          <line x1="0" y1="22" x2="42" y2="22" />
          <line x1="42" y1="11" x2="42" y2="33" strokeWidth="2.8" />
          <line x1="42" y1="16" x2="60" y2="4" />
          <line x1="60" y1="0" x2="60" y2="4" />
          <line x1="42" y1="28" x2="60" y2="40" />
          <line x1="60" y1="40" x2="60" y2="44" />
          {isNpn ? (
            <polygon points="58,38 51,37 54,32" fill="#38bdf8" stroke="none" />
          ) : (
            <polygon points="44,15 51,14 48,19" fill="#38bdf8" stroke="none" />
          )}
        </svg>
      );
    }

    case 'mosfet':
      return (
        <svg viewBox="0 0 96 44" className={cls} fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="52" cy="22" r="18" fill="#0B1020" stroke="#64748b" strokeWidth="1.6" />
          <line x1="0" y1="22" x2="39" y2="22" />
          <line x1="39" y1="11" x2="39" y2="33" strokeWidth="2.4" />
          <line x1="45" y1="10" x2="45" y2="16" strokeWidth="2.4" />
          <line x1="45" y1="19" x2="45" y2="25" strokeWidth="2.4" />
          <line x1="45" y1="28" x2="45" y2="34" strokeWidth="2.4" />
          <polyline points="45,13 60,13 60,0" />
          <polyline points="45,31 60,31 60,44" />
          <line x1="45" y1="22" x2="60" y2="22" />
          <line x1="60" y1="22" x2="60" y2="31" />
        </svg>
      );

    case 'jfet':
      return renderBoxSymbol('JFET', 'G·D·S', '#a78bfa', compact);

    case 'scr':
      return renderBoxSymbol('SCR', 'A·K·G', '#f59e0b', compact);

    case 'triac':
      return renderBoxSymbol('TRIAC', 'AC SW', '#f59e0b', compact);

    // ================= POWER SOURCES =================
    case 'dc_source':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="21" x2="29" y2="21" />
          <circle cx="48" cy="21" r="17" fill="#0B1020" stroke={simActive ? '#38bdf8' : 'currentColor'} />
          <line x1="35" y1="21" x2="43" y2="21" strokeWidth="2" />
          <line x1="57" y1="15" x2="57" y2="27" strokeWidth="2" stroke={simActive ? '#38bdf8' : 'currentColor'} />
          <line x1="51" y1="21" x2="63" y2="21" strokeWidth="2" stroke={simActive ? '#38bdf8' : 'currentColor'} />
          <line x1="65" y1="21" x2="96" y2="21" />
        </svg>
      );

    case 'battery':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="21" x2="36" y2="21" />
          <line x1="36" y1="14" x2="36" y2="28" strokeWidth="3.2" />
          <line x1="44" y1="7" x2="44" y2="35" strokeWidth="2.5" />
          <line x1="50" y1="14" x2="50" y2="28" strokeWidth="3.2" />
          <line x1="58" y1="7" x2="58" y2="35" strokeWidth="2.5" stroke={simActive ? '#38bdf8' : 'currentColor'} />
          <line x1="58" y1="21" x2="96" y2="21" />
          <text x="64" y="13" fill="#38bdf8" stroke="none" fontSize="11" fontWeight="700">
            +
          </text>
        </svg>
      );

    case 'ac_source':
    case 'signal_generator':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="21" x2="29" y2="21" />
          <circle cx="48" cy="21" r="17" fill="#0B1020" stroke={simActive ? '#22d3ee' : 'currentColor'} />
          <path d="M36 21 C40 11, 44 11, 48 21 C52 31, 56 31, 60 21" strokeWidth="2.1" stroke="#22d3ee" />
          <line x1="65" y1="21" x2="96" y2="21" />
        </svg>
      );

    case 'dc_current_source':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke="currentColor" strokeWidth="2.2">
          <line x1="0" y1="21" x2="29" y2="21" />
          <circle cx="48" cy="21" r="17" fill="#0B1020" stroke={simActive ? '#22d3ee' : 'currentColor'} />
          <line x1="36" y1="21" x2="58" y2="21" stroke="#22d3ee" strokeWidth="2" />
          <polygon points="61,21 53,16 53,26" fill="#22d3ee" stroke="none" />
          <line x1="65" y1="21" x2="96" y2="21" />
        </svg>
      );

    case 'ac_current_source':
      return renderBoxSymbol('I~AC', 'SOURCE', '#38bdf8', compact);

    case 'ground':
      return (
        <svg viewBox="0 0 48 36" className={compact ? 'h-6 w-8' : 'h-9 w-12'} fill="none" stroke="#10b981" strokeWidth="2.3">
          <line x1="24" y1="0" x2="24" y2="16" />
          <line x1="8" y1="16" x2="40" y2="16" />
          <line x1="14" y1="23" x2="34" y2="23" />
          <line x1="20" y1="30" x2="28" y2="30" />
        </svg>
      );

    // ================= ANALOG ICS =================
    case 'opamp':
    case 'comparator':
    case 'instrumentation_amp':
      return (
        <svg viewBox="0 0 96 46" className={cls} fill="none" stroke="#60a5fa" strokeWidth="2">
          <line x1="0" y1="14" x2="24" y2="14" stroke="currentColor" />
          <line x1="0" y1="32" x2="24" y2="32" stroke="currentColor" />
          <polygon points="24,4 24,42 74,23" fill="#0B1020" />
          <text x="30" y="18" fill="#38bdf8" stroke="none" fontSize="11" fontWeight="700">
            +
          </text>
          <text x="30" y="35" fill="#f59e0b" stroke="none" fontSize="12" fontWeight="700">
            −
          </text>
          {kind === 'comparator' && (
            <polyline points="43,27 49,27 49,19 55,19" stroke="#22d3ee" strokeWidth="1.6" />
          )}
          <line x1="74" y1="23" x2="96" y2="23" stroke="currentColor" />
        </svg>
      );

    case 'voltage_regulator':
      return renderBoxSymbol('REG', 'IN·OUT', '#3b82f6', compact);
    case 'rectifier':
      return renderBoxSymbol('HWR', '1-DIODE', '#f59e0b', compact);
    case 'bridge_rectifier':
      return (
        <svg viewBox="0 0 96 46" className={cls} fill="none" stroke="#f59e0b" strokeWidth="2">
          <line x1="0" y1="13" x2="28" y2="13" stroke="currentColor" />
          <line x1="0" y1="33" x2="28" y2="33" stroke="currentColor" />
          <polygon points="48,4 72,23 48,42 24,23" fill="#0B1020" />
          <text x="48" y="26" textAnchor="middle" fill="#fde68a" stroke="none" fontSize="8" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            4D
          </text>
          <line x1="68" y1="13" x2="96" y2="13" stroke="currentColor" />
          <line x1="68" y1="33" x2="96" y2="33" stroke="currentColor" />
        </svg>
      );
    case 'timer_555':
      return renderBoxSymbol('555', 'TIMER', '#60a5fa', compact);
    case 'amplifier_block':
      return (
        <svg viewBox="0 0 96 42" className={cls} fill="none" stroke="#60a5fa" strokeWidth="2">
          <line x1="0" y1="21" x2="26" y2="21" stroke="currentColor" />
          <polygon points="26,5 26,37 70,21" fill="#0B1020" />
          <text x="41" y="24" fill="#93c5fd" stroke="none" fontSize="10" fontWeight="700">
            A
          </text>
          <line x1="70" y1="21" x2="96" y2="21" stroke="currentColor" />
        </svg>
      );

    // ================= DIGITAL LOGIC =================
    case 'logic_input':
      return (
        <svg viewBox="0 0 72 38" className={compact ? 'h-6 w-11' : 'h-9 w-20'} fill="none">
          <rect
            x="4"
            y="4"
            width="52"
            height="30"
            rx="6"
            fill={logicState === 1 ? 'rgba(34,211,238,0.22)' : '#0B1020'}
            stroke={logicState === 1 ? '#22d3ee' : '#475569'}
            strokeWidth="2.2"
          />
          <text
            x="30"
            y="25"
            textAnchor="middle"
            fill={logicState === 1 ? '#67e8f9' : '#94a3b8'}
            fontSize="16"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {logicState}
          </text>
          <line x1="56" y1="19" x2="72" y2="19" stroke={logicState === 1 ? '#22d3ee' : '#64748b'} strokeWidth="2.4" />
        </svg>
      );

    case 'clock_input':
      return (
        <svg viewBox="0 0 72 38" className={compact ? 'h-6 w-11' : 'h-9 w-20'} fill="none">
          <rect
            x="4"
            y="4"
            width="52"
            height="30"
            rx="6"
            fill={logicState === 1 ? 'rgba(34,211,238,0.18)' : '#0B1020'}
            stroke={logicState === 1 ? '#22d3ee' : '#38bdf8'}
            strokeWidth="2"
          />
          <polyline
            points="12,26 19,26 19,12 31,12 31,26 43,26 43,12 49,12"
            stroke={logicState === 1 ? '#67e8f9' : '#38bdf8'}
            strokeWidth="2.1"
          />
          <line x1="56" y1="19" x2="72" y2="19" stroke={logicState === 1 ? '#22d3ee' : '#64748b'} strokeWidth="2.4" />
        </svg>
      );

    case 'logic_output':
      return (
        <svg viewBox="0 0 72 38" className={compact ? 'h-6 w-11' : 'h-9 w-20'} fill="none">
          <line x1="0" y1="19" x2="20" y2="19" stroke={logicState === 1 ? '#22d3ee' : '#64748b'} strokeWidth="2.4" />
          <circle
            cx="40"
            cy="19"
            r="15"
            fill={logicState === 1 ? 'rgba(34,211,238,0.3)' : '#0B1020'}
            stroke={logicState === 1 ? '#22d3ee' : '#475569'}
            strokeWidth="2.4"
            className={!compact && logicState === 1 ? 'em-led-glow' : undefined}
          />
          <text
            x="40"
            y="25"
            textAnchor="middle"
            fill={logicState === 1 ? '#ecfeff' : '#64748b'}
            fontSize="15"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {logicState}
          </text>
        </svg>
      );

    case 'gate_and':
    case 'gate_nand': {
      const isNand = kind === 'gate_nand';
      const stroke = logicState === 1 ? '#22d3ee' : '#94a3b8';
      return (
        <svg viewBox="0 0 96 44" className={cls} fill="none" stroke={stroke} strokeWidth="2.1">
          <line x1="0" y1="13" x2="24" y2="13" />
          <line x1="0" y1="31" x2="24" y2="31" />
          <path
            d="M24 6 H48 A16 16 0 0 1 48 38 H24 Z"
            fill={logicState === 1 ? 'rgba(34,211,238,0.14)' : '#0B1020'}
          />
          {isNand && <circle cx="69" cy="22" r="4.5" fill="#0B1020" />}
          <line x1={isNand ? 74 : 64} y1="22" x2="96" y2="22" />
        </svg>
      );
    }

    case 'gate_or':
    case 'gate_nor': {
      const isNor = kind === 'gate_nor';
      const stroke = logicState === 1 ? '#22d3ee' : '#94a3b8';
      return (
        <svg viewBox="0 0 96 44" className={cls} fill="none" stroke={stroke} strokeWidth="2.1">
          <line x1="0" y1="13" x2="26" y2="13" />
          <line x1="0" y1="31" x2="26" y2="31" />
          <path
            d="M20 6 Q31 22 20 38 Q48 38 66 22 Q48 6 20 6 Z"
            fill={logicState === 1 ? 'rgba(34,211,238,0.14)' : '#0B1020'}
          />
          {isNor && <circle cx="71" cy="22" r="4.5" fill="#0B1020" />}
          <line x1={isNor ? 76 : 66} y1="22" x2="96" y2="22" />
        </svg>
      );
    }

    case 'gate_xor':
    case 'gate_xnor': {
      const isXnor = kind === 'gate_xnor';
      const stroke = logicState === 1 ? '#22d3ee' : '#94a3b8';
      return (
        <svg viewBox="0 0 96 44" className={cls} fill="none" stroke={stroke} strokeWidth="2.1">
          <line x1="0" y1="13" x2="21" y2="13" />
          <line x1="0" y1="31" x2="21" y2="31" />
          <path d="M16 6 Q27 22 16 38" />
          <path
            d="M23 6 Q34 22 23 38 Q50 38 67 22 Q50 6 23 6 Z"
            fill={logicState === 1 ? 'rgba(34,211,238,0.14)' : '#0B1020'}
          />
          {isXnor && <circle cx="72" cy="22" r="4.5" fill="#0B1020" />}
          <line x1={isXnor ? 77 : 67} y1="22" x2="96" y2="22" />
        </svg>
      );
    }

    case 'gate_not': {
      const stroke = logicState === 1 ? '#22d3ee' : '#94a3b8';
      return (
        <svg viewBox="0 0 96 44" className={cls} fill="none" stroke={stroke} strokeWidth="2.1">
          <line x1="0" y1="22" x2="26" y2="22" />
          <polygon
            points="26,7 26,37 60,22"
            fill={logicState === 1 ? 'rgba(34,211,238,0.14)' : '#0B1020'}
          />
          <circle cx="65.5" cy="22" r="4.5" fill="#0B1020" />
          <line x1="70" y1="22" x2="96" y2="22" />
        </svg>
      );
    }

    case 'ff_sr':
      return renderBoxSymbol('SR FF', 'S·CLK·R', '#38bdf8', compact, logicState === 1);
    case 'ff_jk':
      return renderBoxSymbol('JK FF', 'J·CLK·K', '#38bdf8', compact, logicState === 1);
    case 'ff_d':
      return renderBoxSymbol('D FF', 'D·CLK', '#38bdf8', compact, logicState === 1);
    case 'ff_t':
      return renderBoxSymbol('T FF', 'T·CLK', '#38bdf8', compact, logicState === 1);
    case 'mux_2to1':
      return renderBoxSymbol('MUX', '2 : 1', '#22d3ee', compact, logicState === 1);
    case 'demux_1to2':
      return renderBoxSymbol('DEMUX', '1 : 2', '#22d3ee', compact, logicState === 1);
    case 'encoder_4to2':
      return renderBoxSymbol('ENC', '4 : 2', '#22d3ee', compact, logicState === 1);
    case 'decoder_2to4':
      return renderBoxSymbol('DEC', '2 : 4', '#22d3ee', compact, logicState === 1);
    case 'half_adder':
      return renderBoxSymbol('HA', 'S · C', '#22d3ee', compact, logicState === 1);
    case 'full_adder':
      return renderBoxSymbol('FA', 'S · Co', '#22d3ee', compact, logicState === 1);
    case 'counter_2bit':
      return renderBoxSymbol('CNT', '2-BIT', '#38bdf8', compact, logicState === 1);
    case 'shift_register':
      return renderBoxSymbol('SREG', '4-BIT', '#38bdf8', compact, logicState === 1);

    // ================= FILTERS =================
    case 'filter_rc_lowpass':
      return renderBoxSymbol('RC LP', 'LOW-PASS', '#34d399', compact);
    case 'filter_rc_highpass':
      return renderBoxSymbol('RC HP', 'HI-PASS', '#34d399', compact);
    case 'filter_rl':
      return renderBoxSymbol('RL', 'FILTER', '#34d399', compact);
    case 'filter_rlc_bandpass':
      return renderBoxSymbol('BPF', 'BAND-PASS', '#34d399', compact);
    case 'filter_bandstop':
      return renderBoxSymbol('BSF', 'NOTCH', '#34d399', compact);
    case 'filter_active_lp':
      return renderBoxSymbol('ACT LP', 'OP-AMP', '#34d399', compact);
    case 'filter_active_hp':
      return renderBoxSymbol('ACT HP', 'OP-AMP', '#34d399', compact);
    case 'filter_butterworth':
      return renderBoxSymbol('BUTTER', '2ND ORD', '#34d399', compact);

    // ================= CONNECTIVITY & PROBES =================
    case 'junction':
      return (
        <svg viewBox="0 0 48 24" className={compact ? 'h-5 w-10' : 'h-6 w-12'} fill="none">
          <line x1="0" y1="12" x2="48" y2="12" stroke="#38bdf8" strokeWidth="2.2" />
          <circle cx="24" cy="12" r="5" fill="#38bdf8" />
        </svg>
      );
    case 'input_terminal':
      return renderBoxSymbol('IN', 'PORT', '#94a3b8', compact);
    case 'output_terminal':
      return renderBoxSymbol('OUT', 'PORT', '#94a3b8', compact);
    case 'voltage_probe':
      return (
        <svg viewBox="0 0 64 34" className={compact ? 'h-6 w-11' : 'h-8 w-16'} fill="none">
          <line x1="0" y1="17" x2="18" y2="17" stroke="#22d3ee" strokeWidth="2" />
          <circle cx="38" cy="17" r="13" fill="#0B1020" stroke="#22d3ee" strokeWidth="2.2" />
          <text x="38" y="21" textAnchor="middle" fill="#67e8f9" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            V
          </text>
        </svg>
      );
    case 'current_probe':
      return (
        <svg viewBox="0 0 76 34" className={compact ? 'h-6 w-12' : 'h-8 w-20'} fill="none">
          <line x1="0" y1="17" x2="24" y2="17" stroke="#38bdf8" strokeWidth="2" />
          <circle cx="38" cy="17" r="13" fill="#0B1020" stroke="#38bdf8" strokeWidth="2.2" />
          <text x="38" y="21" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontWeight="700" fontFamily="JetBrains Mono, monospace">
            A
          </text>
          <line x1="52" y1="17" x2="76" y2="17" stroke="#38bdf8" strokeWidth="2" />
        </svg>
      );
    case 'scope_probe':
      return (
        <svg viewBox="0 0 68 34" className={compact ? 'h-6 w-11' : 'h-8 w-16'} fill="none">
          <line x1="0" y1="17" x2="16" y2="17" stroke="#a78bfa" strokeWidth="2" />
          <rect x="16" y="4" width="46" height="26" rx="5" fill="#0B1020" stroke="#a78bfa" strokeWidth="2" />
          <path d="M22 17 C27 9, 32 9, 39 17 C46 25, 51 25, 56 17" stroke="#22d3ee" strokeWidth="1.8" />
        </svg>
      );
    default:
      return renderBoxSymbol(String(kind).slice(0, 6).toUpperCase(), undefined, '#64748b', compact);
  }
}
