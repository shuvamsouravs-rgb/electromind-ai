import type { CircuitJSON } from '../types/electronics';

export interface CircuitPreset {
  id: string;
  name: string;
  description: string;
  circuit: CircuitJSON;
}

export const CIRCUIT_PRESETS: CircuitPreset[] = [
  {
    id: 'voltage_divider',
    name: 'DC Voltage Divider',
    description: '12 V source across R1 (1 kΩ) and R2 (2 kΩ). Node N2 outputs exactly 8.00 V.',
    circuit: {
      components: [
        { id: 'V1', type: 'dc_source', label: 'V1', value: 12, unit: 'V', position: { x: 80, y: 180 } },
        { id: 'R1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 300, y: 90 } },
        { id: 'R2', type: 'resistor', label: 'R2', value: 2, unit: 'kΩ', position: { x: 540, y: 180 } },
        { id: 'GND1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 300, y: 310 } },
      ],
      connections: [
        { id: 'e1', source: 'V1', sourceHandle: 'a', target: 'R1', targetHandle: 'a' },
        { id: 'e2', source: 'R1', sourceHandle: 'b', target: 'R2', targetHandle: 'a' },
        { id: 'e3', source: 'R2', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
        { id: 'e4', source: 'V1', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
      ],
    },
  },
  {
    id: 'series_parallel',
    name: 'Series-Parallel Network',
    description: '10 V source driving R1 (100 Ω) in series with parallel load R2 (200 Ω) || R3 (200 Ω).',
    circuit: {
      components: [
        { id: 'V1', type: 'dc_source', label: 'V1', value: 10, unit: 'V', position: { x: 70, y: 170 } },
        { id: 'R1', type: 'resistor', label: 'R1', value: 100, unit: 'Ω', position: { x: 270, y: 90 } },
        { id: 'R2', type: 'resistor', label: 'R2', value: 200, unit: 'Ω', position: { x: 500, y: 90 } },
        { id: 'R3', type: 'resistor', label: 'R3', value: 200, unit: 'Ω', position: { x: 500, y: 210 } },
        { id: 'GND1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 280, y: 330 } },
      ],
      connections: [
        { id: 'e1', source: 'V1', sourceHandle: 'a', target: 'R1', targetHandle: 'a' },
        { id: 'e2', source: 'R1', sourceHandle: 'b', target: 'R2', targetHandle: 'a' },
        { id: 'e3', source: 'R1', sourceHandle: 'b', target: 'R3', targetHandle: 'a' },
        { id: 'e4', source: 'R2', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
        { id: 'e5', source: 'R3', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
        { id: 'e6', source: 'V1', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
      ],
    },
  },
  {
    id: 'rc_lowpass',
    name: 'RC Low-Pass Filter',
    description: 'First-order RC network (R1 = 1 kΩ, C1 = 1 µF, fc ≈ 159.15 Hz).',
    circuit: {
      components: [
        { id: 'V1', type: 'ac_source', label: 'Vin', value: 5, unit: 'V', frequency: 1000, phase: 0, position: { x: 80, y: 170 } },
        { id: 'R1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 300, y: 110 } },
        { id: 'C1', type: 'capacitor', label: 'C1', value: 1, unit: 'µF', position: { x: 520, y: 170 } },
        { id: 'GND1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 300, y: 300 } },
      ],
      connections: [
        { id: 'e1', source: 'V1', sourceHandle: 'a', target: 'R1', targetHandle: 'a' },
        { id: 'e2', source: 'R1', sourceHandle: 'b', target: 'C1', targetHandle: 'a' },
        { id: 'e3', source: 'C1', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
        { id: 'e4', source: 'V1', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
      ],
    },
  },
  {
    id: 'switched_load',
    name: 'Switched DC Load',
    description: '9 V battery powering R1 (330 Ω) through a toggleable SPST switch.',
    circuit: {
      components: [
        { id: 'V1', type: 'dc_source', label: 'V1', value: 9, unit: 'V', position: { x: 80, y: 170 } },
        { id: 'SW1', type: 'switch', label: 'SW1', value: 0, unit: '', closed: true, position: { x: 290, y: 90 } },
        { id: 'R1', type: 'resistor', label: 'R1', value: 330, unit: 'Ω', position: { x: 520, y: 170 } },
        { id: 'GND1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 300, y: 310 } },
      ],
      connections: [
        { id: 'e1', source: 'V1', sourceHandle: 'a', target: 'SW1', targetHandle: 'a' },
        { id: 'e2', source: 'SW1', sourceHandle: 'b', target: 'R1', targetHandle: 'a' },
        { id: 'e3', source: 'R1', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
        { id: 'e4', source: 'V1', sourceHandle: 'b', target: 'GND1', targetHandle: 'g' },
      ],
    },
  },
];
