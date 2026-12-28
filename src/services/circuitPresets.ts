import type { CircuitJSON } from '../types/electronics';

export interface CircuitPreset {
  id: string;
  name: string;
  category: 'Basic' | 'Semiconductors' | 'Transient & Filters' | 'Digital Logic';
  mode: 'analog' | 'digital';
  description: string;
  circuit: CircuitJSON;
}

export const CIRCUIT_PRESETS: CircuitPreset[] = [
  {
    id: 'basic_resistor',
    name: 'Basic Resistor Circuit',
    category: 'Basic',
    mode: 'analog',
    description: '12 V DC source driving a single 1 kΩ resistor to verify Ohm’s Law (I = 12 mA).',
    circuit: {
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', value: 12, unit: 'V', position: { x: 80, y: 150 } },
        { id: 'r1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 300, y: 150 } },
        { id: 'vp1', type: 'voltage_probe', label: 'VP1', value: 0, unit: 'V', position: { x: 220, y: 50 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 520, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'power' },
        { id: 'e2', source: 'r1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e3', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e4', source: 'v1', sourceHandle: 'b', target: 'vp1', targetHandle: 'a', wireKind: 'signal' },
      ],
    },
  },
  {
    id: 'voltage_divider',
    name: 'Voltage Divider (12 V → 4 V)',
    category: 'Basic',
    mode: 'analog',
    description: 'Classic series divider with R1 = 2 kΩ and R2 = 1 kΩ yielding Vout = 4.00 V.',
    circuit: {
      components: [
        { id: 'v1', type: 'dc_source', label: 'V1', value: 12, unit: 'V', position: { x: 60, y: 150 } },
        { id: 'r1', type: 'resistor', label: 'R1', value: 2, unit: 'kΩ', position: { x: 250, y: 150 } },
        { id: 'r2', type: 'resistor', label: 'R2', value: 1, unit: 'kΩ', position: { x: 450, y: 150 } },
        { id: 'vp1', type: 'voltage_probe', label: 'Vout', value: 0, unit: 'V', position: { x: 380, y: 50 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 650, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'power' },
        { id: 'e2', source: 'r1', sourceHandle: 'b', target: 'r2', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e3', source: 'r1', sourceHandle: 'b', target: 'vp1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e4', source: 'r2', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e5', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'led_circuit',
    name: 'LED Current-Limiting Circuit',
    category: 'Semiconductors',
    mode: 'analog',
    description: '9 V battery powering a cyan LED through a 330 Ω resistor (~21 mA forward-biased glow).',
    circuit: {
      components: [
        { id: 'bat1', type: 'battery', label: 'BAT1', value: 9, unit: 'V', position: { x: 60, y: 150 } },
        { id: 'sw1', type: 'switch', label: 'SW1', value: 0, unit: '', closed: true, position: { x: 220, y: 150 } },
        { id: 'r1', type: 'resistor', label: 'R1', value: 330, unit: 'Ω', position: { x: 390, y: 150 } },
        {
          id: 'led1',
          type: 'led',
          label: 'LED1',
          value: 2,
          unit: 'V',
          forwardVoltage: 2.0,
          ledColor: 'cyan',
          position: { x: 560, y: 150 },
        },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 740, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'bat1', sourceHandle: 'b', target: 'sw1', targetHandle: 'a', wireKind: 'power' },
        { id: 'e2', source: 'sw1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'power' },
        { id: 'e3', source: 'r1', sourceHandle: 'b', target: 'led1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e4', source: 'led1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e5', source: 'bat1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'half_wave_rectifier',
    name: 'Half-Wave Rectifier',
    category: 'Semiconductors',
    mode: 'analog',
    description: 'AC source, rectifier diode (1N4007), and 1 kΩ load. Use Waveform/Scope tab to inspect positive half-cycles.',
    circuit: {
      components: [
        { id: 'ac1', type: 'ac_source', label: 'Vac', value: 10, unit: 'V', frequency: 50, position: { x: 70, y: 150 } },
        {
          id: 'd1',
          type: 'rectifier_diode',
          label: 'D1',
          value: 0.7,
          unit: 'V',
          forwardVoltage: 0.7,
          position: { x: 280, y: 150 },
        },
        { id: 'r1', type: 'resistor', label: 'RL', value: 1, unit: 'kΩ', position: { x: 490, y: 150 } },
        { id: 'osc1', type: 'scope_probe', label: 'CH1', value: 0, unit: 'V', position: { x: 410, y: 50 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 690, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'ac1', sourceHandle: 'b', target: 'd1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e2', source: 'd1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e3', source: 'd1', sourceHandle: 'b', target: 'osc1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e4', source: 'r1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e5', source: 'ac1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'full_wave_rectifier',
    name: 'Full-Wave Bridge Rectifier',
    category: 'Semiconductors',
    mode: 'analog',
    description: 'Educational bridge rectifier block feeding a smoothing capacitor and load resistor.',
    circuit: {
      components: [
        { id: 'ac1', type: 'ac_source', label: 'Vac', value: 12, unit: 'V', frequency: 50, position: { x: 60, y: 150 } },
        { id: 'br1', type: 'bridge_rectifier', label: 'BR1', value: 1.4, unit: '2Vf', position: { x: 260, y: 145 } },
        { id: 'c1', type: 'polarized_capacitor', label: 'C1', value: 470, unit: 'µF', position: { x: 460, y: 80 } },
        { id: 'rl', type: 'resistor', label: 'RL', value: 1, unit: 'kΩ', position: { x: 460, y: 205 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 680, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'ac1', sourceHandle: 'b', target: 'br1', targetHandle: 'in1', wireKind: 'signal' },
        { id: 'e2', source: 'ac1', sourceHandle: 'a', target: 'br1', targetHandle: 'in2', wireKind: 'ground' },
        { id: 'e3', source: 'br1', sourceHandle: 'out', target: 'c1', targetHandle: 'a', wireKind: 'power' },
        { id: 'e4', source: 'br1', sourceHandle: 'out', target: 'rl', targetHandle: 'a', wireKind: 'power' },
        { id: 'e5', source: 'c1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e6', source: 'rl', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'rc_charging',
    name: 'RC Charging Circuit',
    category: 'Transient & Filters',
    mode: 'analog',
    description: 'Step response charging network (τ = R·C = 10 ms). Open Waveform tab for charging curve.',
    circuit: {
      components: [
        { id: 'v1', type: 'dc_source', label: 'Vstep', value: 5, unit: 'V', position: { x: 60, y: 150 } },
        { id: 'sw1', type: 'switch', label: 'SW1', value: 0, unit: '', closed: true, position: { x: 220, y: 150 } },
        { id: 'r1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 390, y: 150 } },
        { id: 'c1', type: 'capacitor', label: 'C1', value: 10, unit: 'µF', position: { x: 560, y: 150 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 740, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'sw1', targetHandle: 'a', wireKind: 'power' },
        { id: 'e2', source: 'sw1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'power' },
        { id: 'e3', source: 'r1', sourceHandle: 'b', target: 'c1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e4', source: 'c1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e5', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'rc_lowpass',
    name: 'RC Low-Pass Filter',
    category: 'Transient & Filters',
    mode: 'analog',
    description: 'First-order low-pass network (R = 1 kΩ, C = 1 µF, fc ≈ 159.15 Hz).',
    circuit: {
      components: [
        { id: 'v1', type: 'ac_source', label: 'Vin', value: 5, unit: 'V', frequency: 1000, position: { x: 70, y: 150 } },
        { id: 'r1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 280, y: 150 } },
        { id: 'c1', type: 'capacitor', label: 'C1', value: 1, unit: 'µF', position: { x: 490, y: 150 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 690, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e2', source: 'r1', sourceHandle: 'b', target: 'c1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e3', source: 'c1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e4', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'rc_highpass',
    name: 'RC High-Pass Filter',
    category: 'Transient & Filters',
    mode: 'analog',
    description: 'Blocks DC and attenuates frequencies below fc = 1/(2πRC) ≈ 159.15 Hz.',
    circuit: {
      components: [
        { id: 'v1', type: 'ac_source', label: 'Vin', value: 5, unit: 'V', frequency: 1000, position: { x: 70, y: 150 } },
        { id: 'c1', type: 'capacitor', label: 'C1', value: 1, unit: 'µF', position: { x: 280, y: 150 } },
        { id: 'r1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 490, y: 150 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 690, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'c1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e2', source: 'c1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e3', source: 'r1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e4', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'series_rlc',
    name: 'Series RLC Circuit',
    category: 'Transient & Filters',
    mode: 'analog',
    description: 'Series R = 100 Ω, L = 10 mH, C = 1 µF resonant tank (f₀ ≈ 1591.5 Hz).',
    circuit: {
      components: [
        { id: 'v1', type: 'ac_source', label: 'Vac', value: 10, unit: 'V', frequency: 1591.5, position: { x: 60, y: 150 } },
        { id: 'r1', type: 'resistor', label: 'R1', value: 100, unit: 'Ω', position: { x: 240, y: 150 } },
        { id: 'l1', type: 'inductor', label: 'L1', value: 10, unit: 'mH', position: { x: 420, y: 150 } },
        { id: 'c1', type: 'capacitor', label: 'C1', value: 1, unit: 'µF', position: { x: 600, y: 150 } },
        { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 760, y: 210 } },
      ],
      connections: [
        { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'r1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e2', source: 'r1', sourceHandle: 'b', target: 'l1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e3', source: 'l1', sourceHandle: 'b', target: 'c1', targetHandle: 'a', wireKind: 'signal' },
        { id: 'e4', source: 'c1', sourceHandle: 'b', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
        { id: 'e5', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g', wireKind: 'ground' },
      ],
    },
  },
  {
    id: 'and_gate',
    name: 'AND Gate Circuit',
    category: 'Digital Logic',
    mode: 'digital',
    description: 'Two interactive logic inputs feeding an AND gate (Y = A · B) with live truth table.',
    circuit: {
      components: [
        { id: 'in_a', type: 'logic_input', label: 'A', value: 1, unit: 'BIT', logicState: 1, position: { x: 90, y: 100 } },
        { id: 'in_b', type: 'logic_input', label: 'B', value: 1, unit: 'BIT', logicState: 1, position: { x: 90, y: 210 } },
        { id: 'g_and', type: 'gate_and', label: 'AND1', value: 0, unit: '', position: { x: 310, y: 155 } },
        { id: 'out_y', type: 'logic_output', label: 'Y', value: 0, unit: 'BIT', position: { x: 540, y: 155 } },
      ],
      connections: [
        { id: 'e1', source: 'in_a', sourceHandle: 'out', target: 'g_and', targetHandle: 'in1', wireKind: 'digital' },
        { id: 'e2', source: 'in_b', sourceHandle: 'out', target: 'g_and', targetHandle: 'in2', wireKind: 'digital' },
        { id: 'e3', source: 'g_and', sourceHandle: 'out', target: 'out_y', targetHandle: 'in1', wireKind: 'digital' },
      ],
    },
  },
  {
    id: 'xor_gate',
    name: 'XOR Gate Circuit',
    category: 'Digital Logic',
    mode: 'digital',
    description: 'Exclusive-OR gate (Y = A ⊕ B) outputting HIGH when inputs differ.',
    circuit: {
      components: [
        { id: 'in_a', type: 'logic_input', label: 'A', value: 1, unit: 'BIT', logicState: 1, position: { x: 90, y: 100 } },
        { id: 'in_b', type: 'logic_input', label: 'B', value: 0, unit: 'BIT', logicState: 0, position: { x: 90, y: 210 } },
        { id: 'g_xor', type: 'gate_xor', label: 'XOR1', value: 0, unit: '', position: { x: 310, y: 155 } },
        { id: 'out_y', type: 'logic_output', label: 'Y', value: 0, unit: 'BIT', position: { x: 540, y: 155 } },
      ],
      connections: [
        { id: 'e1', source: 'in_a', sourceHandle: 'out', target: 'g_xor', targetHandle: 'in1', wireKind: 'digital' },
        { id: 'e2', source: 'in_b', sourceHandle: 'out', target: 'g_xor', targetHandle: 'in2', wireKind: 'digital' },
        { id: 'e3', source: 'g_xor', sourceHandle: 'out', target: 'out_y', targetHandle: 'in1', wireKind: 'digital' },
      ],
    },
  },
  {
    id: 'half_adder',
    name: 'Half Adder (Sum & Carry)',
    category: 'Digital Logic',
    mode: 'digital',
    description: 'Adds two binary bits with Sum = A ⊕ B and Carry = A · B.',
    circuit: {
      components: [
        { id: 'in_a', type: 'logic_input', label: 'A', value: 1, unit: 'BIT', logicState: 1, position: { x: 90, y: 100 } },
        { id: 'in_b', type: 'logic_input', label: 'B', value: 1, unit: 'BIT', logicState: 1, position: { x: 90, y: 220 } },
        { id: 'ha1', type: 'half_adder', label: 'HA1', value: 0, unit: '', position: { x: 310, y: 155 } },
        { id: 'out_s', type: 'logic_output', label: 'SUM', value: 0, unit: 'BIT', position: { x: 540, y: 100 } },
        { id: 'out_c', type: 'logic_output', label: 'CARRY', value: 0, unit: 'BIT', position: { x: 540, y: 220 } },
      ],
      connections: [
        { id: 'e1', source: 'in_a', sourceHandle: 'out', target: 'ha1', targetHandle: 'in1', wireKind: 'digital' },
        { id: 'e2', source: 'in_b', sourceHandle: 'out', target: 'ha1', targetHandle: 'in2', wireKind: 'digital' },
        { id: 'e3', source: 'ha1', sourceHandle: 'out', target: 'out_s', targetHandle: 'in1', wireKind: 'digital' },
        { id: 'e4', source: 'ha1', sourceHandle: 'outn', target: 'out_c', targetHandle: 'in1', wireKind: 'digital' },
      ],
    },
  },
  {
    id: 'jk_flip_flop',
    name: 'JK Flip-Flop (Clocked)',
    category: 'Digital Logic',
    mode: 'digital',
    description: 'Press Clock Pulse in the toolbar to step Q. With J=1 and K=1, Q toggles each rising edge.',
    circuit: {
      components: [
        { id: 'in_j', type: 'logic_input', label: 'J', value: 1, unit: 'BIT', logicState: 1, position: { x: 80, y: 70 } },
        { id: 'clk1', type: 'clock_input', label: 'CLK', value: 1, unit: 'Hz', logicState: 0, frequency: 1, position: { x: 80, y: 165 } },
        { id: 'in_k', type: 'logic_input', label: 'K', value: 1, unit: 'BIT', logicState: 1, position: { x: 80, y: 260 } },
        { id: 'jk1', type: 'ff_jk', label: 'JK1', value: 0, unit: '', position: { x: 310, y: 160 } },
        { id: 'out_q', type: 'logic_output', label: 'Q', value: 0, unit: 'BIT', position: { x: 540, y: 110 } },
        { id: 'out_qn', type: 'logic_output', label: "Q'", value: 0, unit: 'BIT', position: { x: 540, y: 220 } },
      ],
      connections: [
        { id: 'e1', source: 'in_j', sourceHandle: 'out', target: 'jk1', targetHandle: 'in1', wireKind: 'digital' },
        { id: 'e2', source: 'clk1', sourceHandle: 'out', target: 'jk1', targetHandle: 'clk', wireKind: 'digital' },
        { id: 'e3', source: 'in_k', sourceHandle: 'out', target: 'jk1', targetHandle: 'in2', wireKind: 'digital' },
        { id: 'e4', source: 'jk1', sourceHandle: 'out', target: 'out_q', targetHandle: 'in1', wireKind: 'digital' },
        { id: 'e5', source: 'jk1', sourceHandle: 'outn', target: 'out_qn', targetHandle: 'in1', wireKind: 'digital' },
      ],
    },
  },
];
