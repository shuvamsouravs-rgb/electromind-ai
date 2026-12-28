import type {
  CircuitComponentItem,
  CircuitJSON,
  DigitalSimulationResult,
} from '../types/electronics';

export const DIGITAL_KINDS = new Set([
  'logic_input',
  'clock_input',
  'logic_output',
  'gate_and',
  'gate_or',
  'gate_not',
  'gate_nand',
  'gate_nor',
  'gate_xor',
  'gate_xnor',
  'ff_sr',
  'ff_jk',
  'ff_d',
  'ff_t',
  'mux_2to1',
  'demux_1to2',
  'encoder_4to2',
  'decoder_2to4',
  'half_adder',
  'full_adder',
  'counter_2bit',
  'shift_register',
]);

type MemMap = Record<string, { q: 0 | 1; count?: number; reg?: Array<0 | 1> }>;

function bit(v: unknown): 0 | 1 {
  return v === 1 ? 1 : 0;
}

function evalCombinational(
  circuit: CircuitJSON,
  inputOverride: Record<string, 0 | 1>,
  memory: MemMap
): {
  pinStates: Record<string, 0 | 1>;
  nodeStates: Record<string, Record<string, 0 | 1>>;
  edgeStates: Record<string, 0 | 1>;
} {
  const pinStates: Record<string, 0 | 1> = {};
  const nodeStates: Record<string, Record<string, 0 | 1>> = {};

  const setPin = (id: string, handle: string, val: 0 | 1) => {
    pinStates[`${id}:${handle}`] = val;
    if (!nodeStates[id]) nodeStates[id] = {};
    nodeStates[id][handle] = val;
  };

  const getPin = (id: string, handle: string): 0 | 1 => {
    return bit(pinStates[`${id}:${handle}`]);
  };

  // Seed inputs and sequential memory outputs
  for (const c of circuit.components) {
    if (c.type === 'logic_input' || c.type === 'clock_input') {
      const val = inputOverride[c.id] ?? (c.logicState ?? 0);
      setPin(c.id, 'out', bit(val));
    } else if (c.type === 'ff_sr' || c.type === 'ff_jk' || c.type === 'ff_d' || c.type === 'ff_t') {
      const q = memory[c.id]?.q ?? 0;
      setPin(c.id, 'out', q);
      setPin(c.id, 'outn', q === 1 ? 0 : 1);
    } else if (c.type === 'counter_2bit') {
      const cnt = (memory[c.id]?.count ?? 0) & 3;
      setPin(c.id, 'out', bit(cnt & 1));
      setPin(c.id, 'outn', bit((cnt >> 1) & 1));
    } else if (c.type === 'shift_register') {
      const reg = memory[c.id]?.reg ?? [0, 0, 0, 0];
      setPin(c.id, 'out', bit(reg[3]));
    }
  }

  // Iterative settling across combinational gates & wires
  for (let pass = 0; pass < 24; pass++) {
    let changed = false;

    for (const w of circuit.connections) {
      const val = getPin(w.source, w.sourceHandle || 'out');
      const key = `${w.target}:${w.targetHandle || 'in1'}`;
      if (pinStates[key] !== val) {
        setPin(w.target, w.targetHandle || 'in1', val);
        changed = true;
      }
    }

    for (const c of circuit.components) {
      const a = getPin(c.id, 'in1');
      const b = getPin(c.id, 'in2');
      const in3 = getPin(c.id, 'in3');
      const sel = getPin(c.id, 'sel');

      const upd = (h: string, val: 0 | 1) => {
        if (pinStates[`${c.id}:${h}`] !== val) {
          setPin(c.id, h, val);
          changed = true;
        }
      };

      switch (c.type) {
        case 'gate_and':
          upd('out', bit(a & b));
          break;
        case 'gate_or':
          upd('out', bit(a | b));
          break;
        case 'gate_not':
          upd('out', a === 1 ? 0 : 1);
          break;
        case 'gate_nand':
          upd('out', (a & b) === 1 ? 0 : 1);
          break;
        case 'gate_nor':
          upd('out', (a | b) === 1 ? 0 : 1);
          break;
        case 'gate_xor':
          upd('out', bit(a ^ b));
          break;
        case 'gate_xnor':
          upd('out', (a ^ b) === 1 ? 0 : 1);
          break;
        case 'mux_2to1':
          upd('out', sel === 1 ? b : a);
          break;
        case 'demux_1to2':
          upd('out', sel === 0 ? a : 0);
          upd('outn', sel === 1 ? a : 0);
          break;
        case 'encoder_4to2': {
          const code = in3 ? 3 : b ? 2 : a ? 1 : 0;
          upd('out', bit((code >> 1) & 1));
          upd('outn', bit(code & 1));
          break;
        }
        case 'decoder_2to4': {
          const idx = (a << 1) | b;
          upd('out', idx === 0 ? 1 : 0);
          upd('outn', idx === 1 ? 1 : 0);
          break;
        }
        case 'half_adder':
          upd('out', bit(a ^ b));
          upd('outn', bit(a & b));
          break;
        case 'full_adder': {
          const sum = a ^ b ^ in3;
          const cout = (a & b) | (in3 & (a ^ b));
          upd('out', bit(sum));
          upd('outn', bit(cout));
          break;
        }
        case 'logic_output':
          upd('in1', a);
          break;
        default:
          break;
      }
    }

    if (!changed) break;
  }

  const edgeStates: Record<string, 0 | 1> = {};
  for (const w of circuit.connections) {
    edgeStates[w.id] = getPin(w.source, w.sourceHandle || 'out');
  }

  return { pinStates, nodeStates, edgeStates };
}

export function stepDigitalClock(
  circuit: CircuitJSON,
  prevMemory: MemMap,
  currentPinStates: Record<string, 0 | 1>
): MemMap {
  const next: MemMap = {};
  const get = (id: string, h: string): 0 | 1 => bit(currentPinStates[`${id}:${h}`]);

  for (const c of circuit.components) {
    const m = prevMemory[c.id] ?? { q: 0, count: 0, reg: [0, 0, 0, 0] };
    const a = get(c.id, 'in1');
    const b = get(c.id, 'in2');

    if (c.type === 'ff_sr') {
      let q = m.q;
      if (a === 1 && b === 0) q = 1;
      else if (a === 0 && b === 1) q = 0;
      else if (a === 1 && b === 1) q = 0; // invalid state reset safely
      next[c.id] = { q };
    } else if (c.type === 'ff_jk') {
      let q = m.q;
      if (a === 1 && b === 0) q = 1;
      else if (a === 0 && b === 1) q = 0;
      else if (a === 1 && b === 1) q = q === 1 ? 0 : 1;
      next[c.id] = { q };
    } else if (c.type === 'ff_d') {
      next[c.id] = { q: a };
    } else if (c.type === 'ff_t') {
      const q = a === 1 ? (m.q === 1 ? 0 : 1) : m.q;
      next[c.id] = { q };
    } else if (c.type === 'counter_2bit') {
      next[c.id] = { q: bit(((m.count ?? 0) + 1) & 1), count: ((m.count ?? 0) + 1) & 3 };
    } else if (c.type === 'shift_register') {
      const prevReg = m.reg ?? [0, 0, 0, 0];
      const nextReg: Array<0 | 1> = [a, prevReg[0], prevReg[1], prevReg[2]];
      next[c.id] = { q: nextReg[3], reg: nextReg };
    }
  }
  return next;
}

export function simulateDigitalCircuit(
  circuit: CircuitJSON,
  memory: MemMap = {},
  clockRisingEdge = false
): DigitalSimulationResult {
  const warnings: string[] = [];
  const digitalComponents = circuit.components.filter((c) => DIGITAL_KINDS.has(c.type));

  if (digitalComponents.length === 0) {
    return {
      pinStates: {},
      nodeStates: {},
      edgeStates: {},
      nextMemory: memory,
      truthTable: { inputs: [], outputs: [], rows: [] },
      warnings: ['No digital logic components found. Add gates or logic inputs from the Digital Logic category.'],
    };
  }

  let activeMem = memory;
  const preEval = evalCombinational(circuit, {}, activeMem);

  if (clockRisingEdge) {
    activeMem = stepDigitalClock(circuit, memory, preEval.pinStates);
  }

  const settled = evalCombinational(circuit, {}, activeMem);

  // Check for SR invalid state (S=1, R=1)
  for (const c of circuit.components) {
    if (c.type === 'ff_sr') {
      const s = settled.pinStates[`${c.id}:in1`] ?? 0;
      const r = settled.pinStates[`${c.id}:in2`] ?? 0;
      if (s === 1 && r === 1) {
        warnings.push(`${c.label}: S=1 and R=1 is forbidden in SR Flip-Flop. Reset safely to Q=0.`);
      }
    }
  }

  // Generate dynamic truth table for up to 4 logic inputs
  const inputs: CircuitComponentItem[] = circuit.components
    .filter((c) => c.type === 'logic_input')
    .slice(0, 4);
  const outputs: CircuitComponentItem[] = circuit.components.filter(
    (c) => c.type === 'logic_output'
  );

  const ttOutputs =
    outputs.length > 0
      ? outputs.map((o) => ({ id: o.id, label: o.label, handle: 'in1' }))
      : circuit.components
          .filter((c) =>
            ['gate_and', 'gate_or', 'gate_not', 'gate_nand', 'gate_nor', 'gate_xor', 'gate_xnor', 'half_adder', 'full_adder'].includes(c.type)
          )
          .slice(0, 3)
          .map((g) => ({ id: g.id, label: g.label, handle: 'out' }));

  const rows: Array<{ inVals: Array<0 | 1>; outVals: Array<0 | 1> }> = [];
  if (inputs.length > 0 && ttOutputs.length > 0) {
    const comboCount = 1 << inputs.length;
    for (let mask = 0; mask < comboCount; mask++) {
      const override: Record<string, 0 | 1> = {};
      const inVals: Array<0 | 1> = [];
      inputs.forEach((inp, idx) => {
        const v: 0 | 1 = ((mask >> (inputs.length - 1 - idx)) & 1) === 1 ? 1 : 0;
        override[inp.id] = v;
        inVals.push(v);
      });
      const evaluated = evalCombinational(circuit, override, activeMem);
      const outVals = ttOutputs.map((out) => bit(evaluated.pinStates[`${out.id}:${out.handle}`]));
      rows.push({ inVals, outVals });
    }
  }

  return {
    pinStates: settled.pinStates,
    nodeStates: settled.nodeStates,
    edgeStates: settled.edgeStates,
    nextMemory: activeMem,
    truthTable: {
      inputs: inputs.map((i) => ({ id: i.id, label: i.label })),
      outputs: ttOutputs.map((o) => ({ id: o.id, label: o.label })),
      rows,
    },
    warnings,
  };
}
