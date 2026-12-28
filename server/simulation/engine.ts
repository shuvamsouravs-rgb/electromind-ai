import type {
  AcSimulationResult,
  CalculationResult,
  CircuitComponentItem,
  CircuitJSON,
  DcSimulationResult,
  FilterAnalysisResult,
  TopologyValidationResult,
  TransientSimulationResult,
  WaveformResult,
} from '../../src/types/electronics.ts';

// ---------------------------------------------------------------------------
// Utility & Complex Number Helpers
// ---------------------------------------------------------------------------

interface Complex {
  re: number;
  im: number;
}

const cAdd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
const cSub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
const cMul = (a: Complex, b: Complex): Complex => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});
const cDiv = (a: Complex, b: Complex): Complex => {
  const denom = b.re * b.re + b.im * b.im;
  if (denom === 0) return { re: 0, im: 0 };
  return {
    re: (a.re * b.re + a.im * b.im) / denom,
    im: (a.im * b.re - a.re * b.im) / denom,
  };
};
const cAbs = (a: Complex): number => Math.hypot(a.re, a.im);
const cArgDeg = (a: Complex): number => (Math.atan2(a.im, a.re) * 180) / Math.PI;

export function round(n: number, digits = 6): number {
  if (!Number.isFinite(n)) return 0;
  const factor = Math.pow(10, digits);
  return Math.round(n * factor) / factor;
}

export function unitScale(unit: string): number {
  const normalized = unit.trim();
  const map: Record<string, number> = {
    'Ω': 1,
    ohm: 1,
    'kΩ': 1e3,
    kohm: 1e3,
    'MΩ': 1e6,
    Mohm: 1e6,
    F: 1,
    mF: 1e-3,
    'µF': 1e-6,
    uF: 1e-6,
    nF: 1e-9,
    pF: 1e-12,
    H: 1,
    mH: 1e-3,
    'µH': 1e-6,
    uH: 1e-6,
    V: 1,
    mV: 1e-3,
    kV: 1e3,
    A: 1,
    mA: 1e-3,
    'µA': 1e-6,
    uA: 1e-6,
    Hz: 1,
    kHz: 1e3,
    MHz: 1e6,
  };
  return map[normalized] ?? 1;
}

// ---------------------------------------------------------------------------
// Linear System Solver: Gaussian Elimination with Partial Pivoting
// ---------------------------------------------------------------------------

function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  if (n === 0) return [];
  const M = A.map((row, idx) => [...row, b[idx]]);

  for (let col = 0; col < n; col++) {
    let maxRow = col;
    let maxVal = Math.abs(M[col][col]);
    for (let row = col + 1; row < n; row++) {
      const val = Math.abs(M[row][col]);
      if (val > maxVal) {
        maxVal = val;
        maxRow = row;
      }
    }
    if (maxVal < 1e-12) {
      return null; // Singular matrix
    }
    if (maxRow !== col) {
      const tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;
    }

    const pivot = M[col][col];
    for (let row = col + 1; row < n; row++) {
      const factor = M[row][col] / pivot;
      M[row][col] = 0;
      for (let j = col + 1; j <= n; j++) {
        M[row][j] -= factor * M[col][j];
      }
    }
  }

  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = M[row][n];
    for (let j = row + 1; j < n; j++) {
      sum -= M[row][j] * x[j];
    }
    x[row] = sum / M[row][row];
  }
  return x;
}

// ---------------------------------------------------------------------------
// Union-Find for Electrical Net Extraction
// ---------------------------------------------------------------------------

class UnionFind {
  private parent = new Map<string, string>();

  add(key: string): void {
    if (!this.parent.has(key)) this.parent.set(key, key);
  }

  find(key: string): string {
    this.add(key);
    let root = key;
    while (this.parent.get(root) !== root) {
      root = this.parent.get(root)!;
    }
    let cur = key;
    while (this.parent.get(cur) !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }

  groups(): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const key of this.parent.keys()) {
      const root = this.find(key);
      if (!out.has(root)) out.set(root, []);
      out.get(root)!.push(key);
    }
    return out;
  }
}

function buildNets(circuit: CircuitJSON) {
  const uf = new UnionFind();
  const compMap = new Map<string, CircuitComponentItem>();

  for (const c of circuit.components) {
    compMap.set(c.id, c);
    if (c.type === 'ground') {
      uf.add(`${c.id}:g`);
    } else if (c.type === 'voltage_probe' || c.type === 'scope_probe') {
      uf.add(`${c.id}:a`);
    } else {
      uf.add(`${c.id}:a`);
      uf.add(`${c.id}:b`);
    }
  }

  for (const w of circuit.connections) {
    const sComp = compMap.get(w.source);
    const tComp = compMap.get(w.target);
    if (!sComp || !tComp) continue;
    const sHandle = sComp.type === 'ground' ? 'g' : w.sourceHandle || 'b';
    const tHandle = tComp.type === 'ground' ? 'g' : w.targetHandle || 'a';
    uf.union(`${w.source}:${sHandle}`, `${w.target}:${tHandle}`);
  }

  const rawGroups = Array.from(uf.groups().values());
  const groundRoots = new Set<string>();
  rawGroups.forEach((terminals, idx) => {
    const hasGround = terminals.some((t) => {
      const cid = t.split(':')[0];
      return compMap.get(cid)?.type === 'ground';
    });
    if (hasGround) groundRoots.add(String(idx));
  });

  // Merge all ground-connected nets into node 0
  const termToNode = new Map<string, number>();
  const nodeTerminals = new Map<number, string[]>();
  let nextNode = 1;

  rawGroups.forEach((terminals, idx) => {
    const nodeIdx = groundRoots.has(String(idx)) ? 0 : nextNode++;
    const existing = nodeTerminals.get(nodeIdx) ?? [];
    nodeTerminals.set(nodeIdx, [...existing, ...terminals]);
    for (const t of terminals) {
      termToNode.set(t, nodeIdx);
    }
  });

  return { compMap, termToNode, nodeTerminals, hasGround: groundRoots.size > 0 };
}

// ---------------------------------------------------------------------------
// Circuit Topology Validator
// ---------------------------------------------------------------------------

const RESISTIVE_KINDS = new Set(['resistor', 'variable_resistor', 'potentiometer']);
const CAPACITIVE_KINDS = new Set(['capacitor', 'polarized_capacitor']);
const SHORT_KINDS = new Set(['inductor', 'junction', 'current_probe']);
const SWITCH_KINDS = new Set(['switch', 'push_button']);
const VOLTAGE_SOURCE_KINDS = new Set(['dc_source', 'battery']);
const DIODE_KINDS = new Set(['diode', 'rectifier_diode', 'schottky_diode', 'zener_diode', 'led', 'photodiode']);
const PROBE_HIGH_Z_KINDS = new Set(['voltage_probe', 'scope_probe']);
const SUPPORTED_MNA_KINDS = new Set([
  ...RESISTIVE_KINDS,
  ...CAPACITIVE_KINDS,
  ...SHORT_KINDS,
  ...SWITCH_KINDS,
  ...VOLTAGE_SOURCE_KINDS,
  ...DIODE_KINDS,
  ...PROBE_HIGH_Z_KINDS,
  'fuse',
  'dc_current_source',
  'ac_source',
  'ground',
]);

function getDiodeVf(c: CircuitComponentItem): number {
  if (typeof c.forwardVoltage === 'number' && Number.isFinite(c.forwardVoltage) && c.forwardVoltage > 0) {
    return c.forwardVoltage;
  }
  if (c.type === 'led') return c.value > 0 && c.value <= 5 ? c.value : 2.0;
  if (c.type === 'schottky_diode') return 0.3;
  return 0.7;
}

export function validateCircuitTopology(circuit: CircuitJSON): TopologyValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const unsupportedComponents: string[] = [];

  if (!circuit.components || circuit.components.length === 0) {
    return {
      valid: false,
      errors: ['Circuit is empty. Add components from the library before validating or simulating.'],
      warnings: [],
      nodeCount: 0,
      componentCount: 0,
      wireCount: 0,
      unsupportedComponents: [],
      nets: [],
    };
  }

  for (const c of circuit.components) {
    if (!SUPPORTED_MNA_KINDS.has(c.type)) {
      unsupportedComponents.push(`${c.label} (${c.type})`);
    }
  }
  if (unsupportedComponents.length > 0) {
    warnings.push(
      `DC MNA ignores visual/non-linear IC or digital blocks: ${unsupportedComponents.join(', ')}. Digital circuits can be simulated directly in Digital mode.`
    );
  }

  const { termToNode, nodeTerminals, hasGround } = buildNets(circuit);
  const nets = Array.from(nodeTerminals.entries())
    .sort(([a], [b]) => a - b)
    .map(([id, terminals]) => ({
      id: id === 0 ? 'GND (0)' : `N${id}`,
      terminals,
      isGround: id === 0,
    }));

  const grounds = circuit.components.filter((c) => c.type === 'ground');
  if (grounds.length === 0 || !hasGround) {
    errors.push('Missing ground reference (GND). Add a Ground component and wire it to your circuit.');
  }

  const sources = circuit.components.filter(
    (c) => VOLTAGE_SOURCE_KINDS.has(c.type) || c.type === 'ac_source' || c.type === 'dc_current_source'
  );
  if (sources.length === 0) {
    warnings.push('No power source detected. Node voltages will evaluate to 0 V.');
  }

  for (const c of circuit.components) {
    if (c.type === 'ground' || PROBE_HIGH_Z_KINDS.has(c.type)) continue;
    const nA = termToNode.get(`${c.id}:a`);
    const nB = termToNode.get(`${c.id}:b`);
    if (nA === undefined || nB === undefined) continue;
    if (nA === nB) {
      if (VOLTAGE_SOURCE_KINDS.has(c.type) || c.type === 'ac_source') {
        errors.push(`Voltage source "${c.label}" is short-circuited across the same node.`);
      } else {
        warnings.push(`Component "${c.label}" has both terminals connected to the same node (${nA === 0 ? 'GND' : `N${nA}`}).`);
      }
    }
    if (RESISTIVE_KINDS.has(c.type) && c.value <= 0) {
      errors.push(`Component "${c.label}" must have a strictly positive resistance value.`);
    }
    if (CAPACITIVE_KINDS.has(c.type) && c.value <= 0) {
      errors.push(`Capacitor "${c.label}" must have a strictly positive capacitance value.`);
    }
    if (c.type === 'inductor' && c.value <= 0) {
      errors.push(`Inductor "${c.label}" must have a strictly positive inductance value.`);
    }
    if (c.type === 'ac_source') {
      warnings.push(`AC source "${c.label}" is modeled as 0 V DC offset in DC operating-point analysis. Use AC Frequency Response for AC sweeps.`);
    }
  }

  if (circuit.connections.length === 0) {
    errors.push('No wire connections found. Connect component terminals to form a closed circuit.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    nodeCount: nodeTerminals.size,
    componentCount: circuit.components.length,
    wireCount: circuit.connections.length,
    unsupportedComponents,
    nets,
  };
}

// ---------------------------------------------------------------------------
// Modified Nodal Analysis (MNA) — Iterative DC Operating-Point Solver
// Supports linear R/L/C, DC voltage & current sources, switches, fuses,
// junction nodes, probes, and piecewise-linear diodes/LEDs.
// ---------------------------------------------------------------------------

export function solveDcMna(circuit: CircuitJSON): DcSimulationResult {
  const validation = validateCircuitTopology(circuit);
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      warnings: validation.warnings,
      nodeVoltages: [],
      branches: [],
      totalSourcePower: 0,
      totalDissipatedPower: 0,
      unsupportedComponents: validation.unsupportedComponents,
    };
  }

  // Filter to MNA-participating components for net extraction so visual blocks don't pollute nodes
  const mnaCircuit: CircuitJSON = {
    components: circuit.components.filter((c) => SUPPORTED_MNA_KINDS.has(c.type)),
    connections: circuit.connections.filter((w) => {
      const s = circuit.components.find((c) => c.id === w.source);
      const t = circuit.components.find((c) => c.id === w.target);
      return s && t && SUPPORTED_MNA_KINDS.has(s.type) && SUPPORTED_MNA_KINDS.has(t.type);
    }),
  };

  const { termToNode, nodeTerminals } = buildNets(mnaCircuit);
  const nonGroundNodes = Array.from(nodeTerminals.keys()).filter((n) => n !== 0).sort((a, b) => a - b);
  const nodeIndexMap = new Map<number, number>();
  nonGroundNodes.forEach((n, idx) => nodeIndexMap.set(n, idx));

  const n = nonGroundNodes.length;
  const diodes = mnaCircuit.components.filter((c) => DIODE_KINDS.has(c.type));
  // Iterative state: true = forward biased (conducting with Vf + Ron*I), false = reverse/open
  const diodeOn = new Map<string, boolean>();
  diodes.forEach((d) => diodeOn.set(d.id, true));

  const RON = 1.0; // Ohms conducting dynamic resistance
  const R_OFF = 1e8; // Ohms reverse leakage resistance (prevents singular matrix)

  let finalX: number[] | null = null;
  let finalVoltageBranches: Array<{ comp: CircuitComponentItem; voltage: number; nA: number; nB: number }> = [];
  let warnings = [...validation.warnings];

  const maxIter = diodes.length > 0 ? 16 : 1;

  for (let iter = 0; iter < maxIter; iter++) {
    const voltageBranches: Array<{ comp: CircuitComponentItem; voltage: number; nA: number; nB: number }> = [];

    for (const c of mnaCircuit.components) {
      if (c.type === 'ground' || PROBE_HIGH_Z_KINDS.has(c.type)) continue;
      const nA = termToNode.get(`${c.id}:a`) ?? 0;
      const nB = termToNode.get(`${c.id}:b`) ?? 0;

      if (VOLTAGE_SOURCE_KINDS.has(c.type)) {
        // Right handle (b) is positive (+) and left handle (a) is negative (-) for left-to-right flow
        voltageBranches.push({ comp: c, voltage: -(c.value * unitScale(c.unit)), nA, nB });
      } else if (c.type === 'ac_source') {
        voltageBranches.push({ comp: c, voltage: 0, nA, nB });
      } else if (SHORT_KINDS.has(c.type)) {
        voltageBranches.push({ comp: c, voltage: 0, nA, nB });
      } else if (SWITCH_KINDS.has(c.type) && c.closed !== false) {
        voltageBranches.push({ comp: c, voltage: 0, nA, nB });
      }
    }

    const m = voltageBranches.length;
    const dim = n + m;
    if (dim === 0) {
      return {
        valid: false,
        errors: ['No solvable non-ground nodes found in the circuit.'],
        warnings,
        nodeVoltages: [],
        branches: [],
        totalSourcePower: 0,
        totalDissipatedPower: 0,
        unsupportedComponents: validation.unsupportedComponents,
      };
    }

    const A: number[][] = Array.from({ length: dim }, () => new Array<number>(dim).fill(0));
    const rhs = new Array<number>(dim).fill(0);

    const stampResistor = (nA: number, nB: number, rOhms: number) => {
      if (rOhms <= 0) return;
      const g = 1 / rOhms;
      const i = nA === 0 ? -1 : (nodeIndexMap.get(nA) ?? -1);
      const j = nB === 0 ? -1 : (nodeIndexMap.get(nB) ?? -1);
      if (i >= 0) A[i][i] += g;
      if (j >= 0) A[j][j] += g;
      if (i >= 0 && j >= 0) {
        A[i][j] -= g;
        A[j][i] -= g;
      }
    };

    const stampCurrent = (nA: number, nB: number, amps: number) => {
      // Current enters at nB, leaves at nA (so positive current from a -> b)
      const i = nA === 0 ? -1 : (nodeIndexMap.get(nA) ?? -1);
      const j = nB === 0 ? -1 : (nodeIndexMap.get(nB) ?? -1);
      if (i >= 0) rhs[i] -= amps;
      if (j >= 0) rhs[j] += amps;
    };

    // Stamp passive resistors, fuses, and diode piecewise-linear models
    for (const c of mnaCircuit.components) {
      const nA = termToNode.get(`${c.id}:a`) ?? 0;
      const nB = termToNode.get(`${c.id}:b`) ?? 0;

      if (RESISTIVE_KINDS.has(c.type)) {
        stampResistor(nA, nB, c.value * unitScale(c.unit));
      } else if (c.type === 'fuse') {
        stampResistor(nA, nB, c.blown ? R_OFF : 0.05);
      } else if (c.type === 'dc_current_source') {
        stampCurrent(nA, nB, c.value * unitScale(c.unit));
      } else if (DIODE_KINDS.has(c.type)) {
        if (diodeOn.get(c.id)) {
          // Norton equivalent of (Vf in series with Ron): G = 1/Ron, current source Ieq = Vf/Ron from B to A
          const vf = getDiodeVf(c);
          stampResistor(nA, nB, RON);
          stampCurrent(nA, nB, -vf / RON);
        } else {
          stampResistor(nA, nB, R_OFF);
        }
      }
    }

    // Stamp voltage sources & 0V short branches
    voltageBranches.forEach((vb, idx) => {
      const row = n + idx;
      const i = vb.nA === 0 ? -1 : (nodeIndexMap.get(vb.nA) ?? -1);
      const j = vb.nB === 0 ? -1 : (nodeIndexMap.get(vb.nB) ?? -1);
      if (i >= 0) {
        A[i][row] += 1;
        A[row][i] += 1;
      }
      if (j >= 0) {
        A[j][row] -= 1;
        A[row][j] -= 1;
      }
      rhs[row] = vb.voltage;
    });

    // Floating node check on first iteration
    if (iter === 0) {
      const floatingNodes: string[] = [];
      for (let i = 0; i < n; i++) {
        const rowAbsSum = A[i].reduce((acc, v) => acc + Math.abs(v), 0);
        if (rowAbsSum < 1e-12) {
          floatingNodes.push(`N${nonGroundNodes[i]}`);
        }
      }
      if (floatingNodes.length > 0) {
        return {
          valid: false,
          errors: [
            `Floating node(s) detected: ${floatingNodes.join(', ')}. Every non-ground node must have a closed DC path to ground.`,
          ],
          warnings,
          nodeVoltages: [],
          branches: [],
          totalSourcePower: 0,
          totalDissipatedPower: 0,
          unsupportedComponents: validation.unsupportedComponents,
        };
      }
    }

    const x = solveLinearSystem(A, rhs);
    if (!x) {
      return {
        valid: false,
        errors: [
          'Circuit matrix is singular. Common causes: conflicting voltage sources in parallel, voltage-source/inductor short loop, or a floating sub-circuit separated by an open switch or capacitor.',
        ],
        warnings,
        nodeVoltages: [],
        branches: [],
        totalSourcePower: 0,
        totalDissipatedPower: 0,
        unsupportedComponents: validation.unsupportedComponents,
      };
    }

    finalX = x;
    finalVoltageBranches = voltageBranches;

    if (diodes.length === 0) break;

    const getV = (nodeIdx: number) => {
      if (nodeIdx === 0) return 0;
      const pos = nodeIndexMap.get(nodeIdx);
      return pos === undefined ? 0 : x[pos];
    };

    let stateChanged = false;
    for (const d of diodes) {
      const nA = termToNode.get(`${d.id}:a`) ?? 0;
      const nB = termToNode.get(`${d.id}:b`) ?? 0;
      const vDrop = getV(nA) - getV(nB);
      const vf = getDiodeVf(d);
      const wasOn = Boolean(diodeOn.get(d.id));
      const iDiode = wasOn ? (vDrop - vf) / RON : vDrop / R_OFF;

      if (wasOn && iDiode <= 1e-9) {
        diodeOn.set(d.id, false);
        stateChanged = true;
      } else if (!wasOn && vDrop >= vf) {
        diodeOn.set(d.id, true);
        stateChanged = true;
      }
    }
    if (!stateChanged) break;
  }

  if (!finalX) {
    return {
      valid: false,
      errors: ['Solver failed to converge.'],
      warnings,
      nodeVoltages: [],
      branches: [],
      totalSourcePower: 0,
      totalDissipatedPower: 0,
    };
  }

  const getVoltage = (nodeIdx: number) => {
    if (nodeIdx === 0) return 0;
    const pos = nodeIndexMap.get(nodeIdx);
    return pos === undefined ? 0 : finalX![pos];
  };

  const nodeVoltages = [
    {
      nodeId: 'GND (0)',
      voltage: 0,
      terminals: nodeTerminals.get(0) ?? [],
    },
    ...nonGroundNodes.map((nId) => ({
      nodeId: `N${nId}`,
      voltage: round(getVoltage(nId), 6),
      terminals: nodeTerminals.get(nId) ?? [],
    })),
  ];

  const vBranchMap = new Map<string, number>();
  finalVoltageBranches.forEach((vb, idx) => {
    vBranchMap.set(vb.comp.id, finalX![n + idx]);
  });

  let totalSourcePower = 0;
  let totalDissipatedPower = 0;

  const branches = circuit.components
    .filter((c) => c.type !== 'ground')
    .map((c) => {
      if (!SUPPORTED_MNA_KINDS.has(c.type)) {
        return {
          componentId: c.id,
          label: c.label,
          type: c.type,
          valueDisplay: `${c.value} ${c.unit}`.trim(),
          nodeA: '—',
          nodeB: '—',
          voltageDrop: 0,
          current: 0,
          power: 0,
          state: 'visual_only' as const,
          note: 'Not modeled in linear DC MNA solver',
        };
      }

      const nA = termToNode.get(`${c.id}:a`) ?? 0;
      const nB = termToNode.get(`${c.id}:b`) ?? 0;
      const vA = getVoltage(nA);
      const vB = getVoltage(nB);
      const vDrop = PROBE_HIGH_Z_KINDS.has(c.type) ? vA : vA - vB;
      let current = 0;
      let power = 0;
      let state: 'conducting' | 'reverse' | 'open' | 'closed' | 'active' | 'visual_only' | undefined;
      let note: string | undefined;

      if (RESISTIVE_KINDS.has(c.type)) {
        const rOhms = c.value * unitScale(c.unit);
        current = vDrop / rOhms;
        power = vDrop * current;
        totalDissipatedPower += power;
        state = Math.abs(current) > 1e-6 ? 'active' : 'open';
      } else if (c.type === 'fuse') {
        const rOhms = c.blown ? R_OFF : 0.05;
        current = vDrop / rOhms;
        power = vDrop * current;
        state = c.blown ? 'open' : 'closed';
        note = c.blown ? 'Fuse blown (open circuit)' : 'Fuse intact';
      } else if (CAPACITIVE_KINDS.has(c.type)) {
        current = 0;
        power = 0;
        state = 'open';
        note = 'Open circuit in DC steady state';
      } else if (SHORT_KINDS.has(c.type)) {
        current = vBranchMap.get(c.id) ?? 0;
        power = 0;
        state = 'closed';
        note = c.type === 'inductor' ? 'Short circuit (0 V) in DC steady state' : 'Ideal 0 V branch';
      } else if (SWITCH_KINDS.has(c.type)) {
        if (c.closed === false) {
          current = 0;
          power = 0;
          state = 'open';
          note = 'Open switch';
        } else {
          current = vBranchMap.get(c.id) ?? 0;
          power = 0;
          state = 'closed';
          note = 'Closed switch';
        }
      } else if (PROBE_HIGH_Z_KINDS.has(c.type)) {
        current = 0;
        power = 0;
        state = 'active';
        note = `Node potential: ${round(vA, 4)} V`;
      } else if (DIODE_KINDS.has(c.type)) {
        const isOn = Boolean(diodeOn.get(c.id));
        const vf = getDiodeVf(c);
        if (isOn) {
          current = Math.max(0, (vDrop - vf) / RON);
          power = vDrop * current;
          totalDissipatedPower += power;
          state = 'conducting';
          note = `Forward biased (Vf ≈ ${vf} V)`;
        } else {
          current = 0;
          power = 0;
          state = 'reverse';
          note = `Reverse biased / below Vf (${vf} V)`;
        }
      } else if (VOLTAGE_SOURCE_KINDS.has(c.type)) {
        current = -(vBranchMap.get(c.id) ?? 0);
        power = vDrop * current;
        totalSourcePower += power;
        state = 'active';
        note = 'Positive current leaves (+) terminal';
      } else if (c.type === 'dc_current_source') {
        current = c.value * unitScale(c.unit);
        power = -vDrop * current;
        totalSourcePower += Math.max(0, power);
        state = 'active';
        note = 'Constant DC current source';
      } else if (c.type === 'ac_source') {
        current = -(vBranchMap.get(c.id) ?? 0);
        power = 0;
        state = 'active';
        note = '0 V DC offset model';
      }

      return {
        componentId: c.id,
        label: c.label,
        type: c.type,
        valueDisplay: `${c.value} ${c.unit}`.trim(),
        nodeA: nA === 0 ? 'GND' : `N${nA}`,
        nodeB: PROBE_HIGH_Z_KINDS.has(c.type) ? 'GND' : nB === 0 ? 'GND' : `N${nB}`,
        voltageDrop: round(vDrop, 6),
        current: round(current, 6),
        power: round(power, 6),
        state,
        note,
      };
    });

  return {
    valid: true,
    errors: [],
    warnings,
    nodeVoltages,
    branches,
    totalSourcePower: round(totalSourcePower, 6),
    totalDissipatedPower: round(totalDissipatedPower, 6),
    unsupportedComponents: validation.unsupportedComponents,
  };
}

// ---------------------------------------------------------------------------
// Transient Solvers: RC, RL, and RLC (RK4 ODE Integration)
// ---------------------------------------------------------------------------

export function solveTransient(params: {
  circuitType: 'rc' | 'rl' | 'rlc';
  resistance: number;
  capacitance?: number;
  inductance?: number;
  sourceVoltage: number;
  initialVoltage?: number;
  initialCurrent?: number;
  duration: number;
  samples: number;
  mode?: 'charge' | 'discharge';
}): TransientSimulationResult {
  const { circuitType, resistance: R, sourceVoltage: Vs, duration, samples } = params;
  const n = Math.max(50, Math.min(2000, Math.floor(samples)));
  const tArr: number[] = [];
  const vArr: number[] = [];
  const iArr: number[] = [];
  const vsArr: number[] = [];
  const vlArr: number[] = [];
  const vrArr: number[] = [];

  if (circuitType === 'rc') {
    const C = params.capacitance ?? 1e-6;
    const tau = R * C;
    const V0 = params.mode === 'discharge' ? (params.initialVoltage ?? Vs) : (params.initialVoltage ?? 0);
    const Vstep = params.mode === 'discharge' ? 0 : Vs;
    const dtOut = duration / (n - 1);

    // RK4 for dVc/dt = (Vstep - Vc) / (R*C)
    let vc = V0;
    const subSteps = Math.max(1, Math.ceil(dtOut / Math.max(tau / 50, 1e-12)));
    const h = dtOut / subSteps;

    for (let k = 0; k < n; k++) {
      const t = k * dtOut;
      const i = (Vstep - vc) / R;
      tArr.push(round(t, 8));
      vArr.push(round(vc, 6));
      iArr.push(round(i, 6));
      vrArr.push(round(i * R, 6));
      vsArr.push(round(Vstep, 6));

      for (let s = 0; s < subSteps; s++) {
        const f = (v: number) => (Vstep - v) / tau;
        const k1 = f(vc);
        const k2 = f(vc + 0.5 * h * k1);
        const k3 = f(vc + 0.5 * h * k2);
        const k4 = f(vc + h * k3);
        vc += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      }
    }

    return {
      circuitType: 'rc',
      time: tArr,
      voltage: vArr,
      current: iArr,
      resistorVoltage: vrArr,
      sourceVoltage: vsArr,
      metrics: {
        tau: { value: round(tau, 8), unit: 's', label: 'Time Constant (τ = RC)' },
        settlingTime: { value: round(5 * tau, 8), unit: 's', label: 'Steady State (~5τ)' },
        oneTauVoltage: {
          value: round(Vstep + (V0 - Vstep) * Math.exp(-1), 6),
          unit: 'V',
          label: 'Voltage at t = τ',
        },
        peakCurrent: { value: round(Math.abs(Vstep - V0) / R, 6), unit: 'A', label: 'Peak Current' },
      },
      formula: 'i(t) = C · dVc/dt,   τ = RC,   Vc(t) = Vf + (V0 − Vf)e^(−t/τ)',
    };
  }

  if (circuitType === 'rl') {
    const L = params.inductance ?? 0.1;
    const tau = L / R;
    const I0 = params.mode === 'discharge' ? (params.initialCurrent ?? Vs / R) : (params.initialCurrent ?? 0);
    const Vstep = params.mode === 'discharge' ? 0 : Vs;
    const dtOut = duration / (n - 1);

    let cur = I0;
    const subSteps = Math.max(1, Math.ceil(dtOut / Math.max(tau / 50, 1e-12)));
    const h = dtOut / subSteps;

    for (let k = 0; k < n; k++) {
      const t = k * dtOut;
      const vl = Vstep - cur * R;
      tArr.push(round(t, 8));
      iArr.push(round(cur, 6));
      vArr.push(round(cur * R, 6));
      vlArr.push(round(vl, 6));
      vsArr.push(round(Vstep, 6));

      for (let s = 0; s < subSteps; s++) {
        const f = (i: number) => (Vstep - R * i) / L;
        const k1 = f(cur);
        const k2 = f(cur + 0.5 * h * k1);
        const k3 = f(cur + 0.5 * h * k2);
        const k4 = f(cur + h * k3);
        cur += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      }
    }

    return {
      circuitType: 'rl',
      time: tArr,
      voltage: vArr,
      inductorVoltage: vlArr,
      current: iArr,
      sourceVoltage: vsArr,
      metrics: {
        tau: { value: round(tau, 8), unit: 's', label: 'Time Constant (τ = L/R)' },
        settlingTime: { value: round(5 * tau, 8), unit: 's', label: 'Steady State (~5τ)' },
        steadyCurrent: { value: round(Vstep / R, 6), unit: 'A', label: 'Steady-State Current' },
        energyStored: { value: round(0.5 * L * Math.pow(Vstep / R, 2), 6), unit: 'J', label: 'Steady Energy (½LI²)' },
      },
      formula: 'v(t) = L · di/dt,   τ = L/R,   i(t) = (Vs/R)(1 − e^(−t/τ))',
    };
  }

  // Series RLC transient via 2-state RK4: [Vc, iL]
  const L = params.inductance ?? 0.01;
  const C = params.capacitance ?? 1e-6;
  const omega0 = 1 / Math.sqrt(L * C);
  const alpha = R / (2 * L);
  const zeta = alpha / omega0;
  const f0 = omega0 / (2 * Math.PI);
  const regime =
    zeta < 0.999 ? 'Underdamped (Oscillatory)' : zeta > 1.001 ? 'Overdamped' : 'Critically Damped';

  let vc = params.initialVoltage ?? 0;
  let iL = params.initialCurrent ?? 0;
  const dtOut = duration / (n - 1);
  const stableDt = Math.min(1 / (omega0 * 40), L / Math.max(R * 20, 1e-9));
  const subSteps = Math.max(1, Math.min(500, Math.ceil(dtOut / Math.max(stableDt, 1e-12))));
  const h = dtOut / subSteps;

  let peakVc = vc;
  let peakI = Math.abs(iL);

  for (let k = 0; k < n; k++) {
    const t = k * dtOut;
    const vr = iL * R;
    const vl = Vs - vr - vc;
    tArr.push(round(t, 8));
    vArr.push(round(vc, 6));
    iArr.push(round(iL, 6));
    vrArr.push(round(vr, 6));
    vlArr.push(round(vl, 6));
    vsArr.push(round(Vs, 6));

    if (vc > peakVc) peakVc = vc;
    if (Math.abs(iL) > peakI) peakI = Math.abs(iL);

    for (let s = 0; s < subSteps; s++) {
      const k1v = iL / C;
      const k1i = (Vs - R * iL - vc) / L;

      const v2 = vc + 0.5 * h * k1v;
      const i2 = iL + 0.5 * h * k1i;
      const k2v = i2 / C;
      const k2i = (Vs - R * i2 - v2) / L;

      const v3 = vc + 0.5 * h * k2v;
      const i3 = iL + 0.5 * h * k2i;
      const k3v = i3 / C;
      const k3i = (Vs - R * i3 - v3) / L;

      const v4 = vc + h * k3v;
      const i4 = iL + h * k3i;
      const k4v = i4 / C;
      const k4i = (Vs - R * i4 - v4) / L;

      vc += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
      iL += (h / 6) * (k1i + 2 * k2i + 2 * k3i + k4i);
    }
  }

  return {
    circuitType: 'rlc',
    time: tArr,
    voltage: vArr,
    current: iArr,
    resistorVoltage: vrArr,
    inductorVoltage: vlArr,
    sourceVoltage: vsArr,
    regime,
    metrics: {
      resonantFreq: { value: round(f0, 4), unit: 'Hz', label: 'Natural Frequency (f₀)' },
      dampingRatio: { value: round(zeta, 4), unit: '', label: 'Damping Ratio (ζ)' },
      alpha: { value: round(alpha, 4), unit: 'rad/s', label: 'Attenuation (α = R/2L)' },
      peakVoltage: { value: round(peakVc, 4), unit: 'V', label: 'Peak Vc' },
      peakCurrent: { value: round(peakI, 6), unit: 'A', label: 'Peak Current' },
    },
    formula: 'L·d²Vc/dt² + R·dVc/dt + Vc/C = Vs/C,   ζ = (R/2)√(C/L)',
  };
}

// ---------------------------------------------------------------------------
// AC Frequency Response Solver (Complex Arithmetic)
// ---------------------------------------------------------------------------

export function solveAcFrequencyResponse(params: {
  topology: 'series_rlc' | 'parallel_rlc' | 'rc_lowpass' | 'rc_highpass';
  resistance: number;
  inductance?: number;
  capacitance?: number;
  inputVoltage: number;
  startFreq: number;
  endFreq: number;
  points: number;
}): AcSimulationResult {
  const { topology, resistance: R, inputVoltage: Vin, startFreq, endFreq } = params;
  const L = params.inductance ?? 0.01;
  const C = params.capacitance ?? 1e-6;
  const pts = Math.max(40, Math.min(800, Math.floor(params.points)));

  const logStart = Math.log10(Math.max(1e-3, startFreq));
  const logEnd = Math.log10(Math.max(startFreq * 1.1, endFreq));

  const frequency: number[] = [];
  const impedanceMag: number[] = [];
  const impedancePhase: number[] = [];
  const currentMag: number[] = [];
  const gainDb: number[] = [];
  const transferPhase: number[] = [];

  for (let i = 0; i < pts; i++) {
    const exp = logStart + ((logEnd - logStart) * i) / (pts - 1);
    const f = Math.pow(10, exp);
    const w = 2 * Math.PI * f;
    let Z: Complex = { re: R, im: 0 };
    let H: Complex = { re: 1, im: 0 };

    if (topology === 'series_rlc') {
      const xL = w * L;
      const xC = 1 / (w * C);
      Z = { re: R, im: xL - xC };
      // Transfer function V_R / V_in (bandpass at resonance)
      H = cDiv({ re: R, im: 0 }, Z);
    } else if (topology === 'parallel_rlc') {
      const Y: Complex = { re: 1 / R, im: w * C - 1 / (w * L) };
      Z = cDiv({ re: 1, im: 0 }, Y);
      H = cDiv(Z, { re: R, im: 0 });
    } else if (topology === 'rc_lowpass') {
      const Zc: Complex = { re: 0, im: -1 / (w * C) };
      Z = cAdd({ re: R, im: 0 }, Zc);
      H = cDiv(Zc, Z);
    } else {
      const Zc: Complex = { re: 0, im: -1 / (w * C) };
      Z = cAdd({ re: R, im: 0 }, Zc);
      H = cDiv({ re: R, im: 0 }, Z);
    }

    const zMag = cAbs(Z);
    const hMag = Math.max(cAbs(H), 1e-12);
    frequency.push(round(f, 4));
    impedanceMag.push(round(zMag, 4));
    impedancePhase.push(round(cArgDeg(Z), 3));
    currentMag.push(round(Vin / Math.max(zMag, 1e-12), 6));
    gainDb.push(round(20 * Math.log10(hMag), 4));
    transferPhase.push(round(cArgDeg(H), 3));
  }

  let metrics: Record<string, { value: number; unit: string; label: string }>;
  let formula: string;

  if (topology === 'series_rlc' || topology === 'parallel_rlc') {
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
    const q = topology === 'series_rlc' ? (1 / R) * Math.sqrt(L / C) : R * Math.sqrt(C / L);
    const bw = f0 / q;
    metrics = {
      f0: { value: round(f0, 4), unit: 'Hz', label: 'Resonance Frequency (f₀)' },
      qFactor: { value: round(q, 4), unit: '', label: 'Quality Factor (Q)' },
      bandwidth: { value: round(bw, 4), unit: 'Hz', label: 'Bandwidth (f₀/Q)' },
      zAtRes: { value: round(R, 4), unit: 'Ω', label: 'Impedance at f₀' },
    };
    formula =
      topology === 'series_rlc'
        ? 'Z = R + j(ωL − 1/(ωC)),   f₀ = 1/(2π√LC)'
        : 'Y = 1/R + j(ωC − 1/(ωL)),   Z = 1/Y,   f₀ = 1/(2π√LC)';
  } else {
    const fc = 1 / (2 * Math.PI * R * C);
    metrics = {
      fc: { value: round(fc, 4), unit: 'Hz', label: 'Cutoff Frequency (fc)' },
      tau: { value: round(R * C, 8), unit: 's', label: 'Time Constant (RC)' },
      gainAtFc: { value: -3.01, unit: 'dB', label: 'Gain at Cutoff' },
      phaseAtFc: { value: topology === 'rc_lowpass' ? -45 : 45, unit: '°', label: 'Phase at Cutoff' },
    };
    formula =
      topology === 'rc_lowpass'
        ? 'H(jω) = 1 / (1 + jωRC),   fc = 1/(2πRC)'
        : 'H(jω) = jωRC / (1 + jωRC),   fc = 1/(2πRC)';
  }

  return {
    topology,
    frequency,
    impedanceMag,
    impedancePhase,
    currentMag,
    gainDb,
    transferPhase,
    metrics,
    formula,
  };
}

// ---------------------------------------------------------------------------
// 13 Electronics Engineering Calculators
// ---------------------------------------------------------------------------

export function runCalculator(calculatorId: string, inputs: Record<string, number | number[]>): CalculationResult {
  const num = (key: string, fallback = 0) => {
    const v = inputs[key];
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  };
  const arr = (key: string) => {
    const v = inputs[key];
    return Array.isArray(v) ? v.filter((x) => typeof x === 'number' && Number.isFinite(x)) : [];
  };

  switch (calculatorId) {
    case 'ohms_law': {
      const solveFor = num('solveFor', 0); // 0=V, 1=I, 2=R
      const V = num('voltage', 12);
      const I = num('current', 0.5);
      const R = num('resistance', 24);
      if (solveFor === 0) {
        const resV = I * R;
        const P = resV * I;
        return {
          calculator: "Ohm's Law (Solve for Voltage)",
          formula: 'V = I × R,   P = V × I',
          steps: [
            { label: 'Known values', expression: `I = ${I} A,  R = ${R} Ω` },
            { label: 'Apply Ohm’s Law', expression: `V = ${I} × ${R} = ${round(resV, 4)} V` },
            { label: 'Power dissipated', expression: `P = ${round(resV, 4)} × ${I} = ${round(P, 4)} W` },
          ],
          result: {
            voltage: { value: round(resV, 4), unit: 'V', label: 'Voltage (V)' },
            power: { value: round(P, 4), unit: 'W', label: 'Power (P)' },
          },
          summary: `V = ${round(resV, 4)} V, P = ${round(P, 4)} W`,
        };
      }
      if (solveFor === 1) {
        if (R <= 0) throw new Error('Resistance must be greater than zero.');
        const resI = V / R;
        const P = V * resI;
        return {
          calculator: "Ohm's Law (Solve for Current)",
          formula: 'I = V / R,   P = V × I',
          steps: [
            { label: 'Known values', expression: `V = ${V} V,  R = ${R} Ω` },
            { label: 'Apply Ohm’s Law', expression: `I = ${V} / ${R} = ${round(resI, 6)} A (${round(resI * 1000, 3)} mA)` },
            { label: 'Power dissipated', expression: `P = ${V} × ${round(resI, 6)} = ${round(P, 4)} W` },
          ],
          result: {
            current: { value: round(resI, 6), unit: 'A', label: 'Current (I)' },
            currentMa: { value: round(resI * 1000, 3), unit: 'mA', label: 'Current (mA)' },
            power: { value: round(P, 4), unit: 'W', label: 'Power (P)' },
          },
          summary: `I = ${round(resI, 6)} A (${round(resI * 1000, 3)} mA)`,
        };
      }
      if (I <= 0) throw new Error('Current must be greater than zero.');
      const resR = V / I;
      const P = V * I;
      return {
        calculator: "Ohm's Law (Solve for Resistance)",
        formula: 'R = V / I,   P = V × I',
        steps: [
          { label: 'Known values', expression: `V = ${V} V,  I = ${I} A` },
          { label: 'Apply Ohm’s Law', expression: `R = ${V} / ${I} = ${round(resR, 4)} Ω` },
          { label: 'Power dissipated', expression: `P = ${V} × ${I} = ${round(P, 4)} W` },
        ],
        result: {
          resistance: { value: round(resR, 4), unit: 'Ω', label: 'Resistance (R)' },
          power: { value: round(P, 4), unit: 'W', label: 'Power (P)' },
        },
        summary: `R = ${round(resR, 4)} Ω`,
      };
    }

    case 'kcl': {
      const currentsIn = arr('currentsIn');
      const currentsOut = arr('currentsOut');
      const sumIn = currentsIn.reduce((a, b) => a + b, 0);
      const sumOut = currentsOut.reduce((a, b) => a + b, 0);
      const net = sumIn - sumOut;
      const balanced = Math.abs(net) < 1e-6;
      return {
        calculator: "Kirchhoff's Current Law (KCL)",
        formula: '∑I_in = ∑I_out   ⇒   I_missing = ∑I_in − ∑I_out',
        steps: [
          { label: 'Sum of entering currents', expression: `∑I_in = ${currentsIn.join(' + ') || 0} = ${round(sumIn, 6)} A` },
          { label: 'Sum of leaving currents', expression: `∑I_out = ${currentsOut.join(' + ') || 0} = ${round(sumOut, 6)} A` },
          {
            label: 'Net node balance',
            expression: balanced
              ? `∑I_in − ∑I_out = 0 A (Node satisfies KCL)`
              : `Unknown leaving current required = ${round(net, 6)} A`,
          },
        ],
        result: {
          sumIn: { value: round(sumIn, 6), unit: 'A', label: 'Total Entering (∑I_in)' },
          sumOut: { value: round(sumOut, 6), unit: 'A', label: 'Total Leaving (∑I_out)' },
          net: { value: round(net, 6), unit: 'A', label: balanced ? 'Balance Error' : 'Required Outgoing I' },
        },
        summary: balanced ? 'KCL balanced (0 A net)' : `Net imbalance: ${round(net, 6)} A`,
      };
    }

    case 'kvl': {
      const sources = arr('sources');
      const drops = arr('drops');
      const sumSrc = sources.reduce((a, b) => a + b, 0);
      const sumDrop = drops.reduce((a, b) => a + b, 0);
      const diff = sumSrc - sumDrop;
      const balanced = Math.abs(diff) < 1e-6;
      return {
        calculator: "Kirchhoff's Voltage Law (KVL)",
        formula: '∑V_rise − ∑V_drop = 0',
        steps: [
          { label: 'Total voltage rises', expression: `∑V_rise = ${sources.join(' + ') || 0} = ${round(sumSrc, 4)} V` },
          { label: 'Total voltage drops', expression: `∑V_drop = ${drops.join(' + ') || 0} = ${round(sumDrop, 4)} V` },
          {
            label: 'Loop residual',
            expression: balanced
              ? '∑V_rise − ∑V_drop = 0 V (Closed loop satisfies KVL)'
              : `Missing voltage drop across remaining branch = ${round(diff, 4)} V`,
          },
        ],
        result: {
          sumRise: { value: round(sumSrc, 4), unit: 'V', label: 'Total Rise (∑V_rise)' },
          sumDrop: { value: round(sumDrop, 4), unit: 'V', label: 'Total Drop (∑V_drop)' },
          residual: { value: round(diff, 4), unit: 'V', label: balanced ? 'Loop Error' : 'Remaining Drop' },
        },
        summary: balanced ? 'KVL balanced (0 V)' : `Remaining drop: ${round(diff, 4)} V`,
      };
    }

    case 'series_r': {
      const resistors = arr('resistors').filter((r) => r >= 0);
      if (resistors.length === 0) throw new Error('Enter at least one non-negative resistor value.');
      const req = resistors.reduce((a, b) => a + b, 0);
      return {
        calculator: 'Series Resistance',
        formula: 'R_eq = R₁ + R₂ + … + Rₙ',
        steps: [
          { label: 'Sum all resistors in series', expression: `R_eq = ${resistors.join(' + ')}` },
          { label: 'Equivalent resistance', expression: `R_eq = ${round(req, 4)} Ω` },
        ],
        result: {
          req: { value: round(req, 4), unit: 'Ω', label: 'Equivalent Resistance' },
          reqK: { value: round(req / 1000, 6), unit: 'kΩ', label: 'In Kilohms' },
        },
        summary: `R_eq = ${round(req, 4)} Ω`,
      };
    }

    case 'parallel_r': {
      const resistors = arr('resistors');
      if (resistors.length === 0 || resistors.some((r) => r <= 0)) {
        throw new Error('All parallel resistors must be strictly greater than zero.');
      }
      const sumInv = resistors.reduce((a, r) => a + 1 / r, 0);
      const req = 1 / sumInv;
      return {
        calculator: 'Parallel Resistance',
        formula: '1 / R_eq = 1/R₁ + 1/R₂ + … + 1/Rₙ',
        steps: [
          { label: 'Compute conductances', expression: `1/R_eq = ${resistors.map((r) => `1/${r}`).join(' + ')} = ${round(sumInv, 8)} S` },
          { label: 'Take reciprocal', expression: `R_eq = 1 / ${round(sumInv, 8)} = ${round(req, 4)} Ω` },
        ],
        result: {
          req: { value: round(req, 4), unit: 'Ω', label: 'Equivalent Resistance' },
          conductance: { value: round(sumInv, 6), unit: 'S', label: 'Total Conductance (G)' },
        },
        summary: `R_eq = ${round(req, 4)} Ω`,
      };
    }

    case 'voltage_divider': {
      const vin = num('vin', 12);
      const r1 = num('r1', 1000);
      const r2 = num('r2', 2000);
      if (r1 < 0 || r2 < 0 || r1 + r2 <= 0) throw new Error('Resistors must be positive.');
      const vout = (vin * r2) / (r1 + r2);
      const current = vin / (r1 + r2);
      return {
        calculator: 'Voltage Divider',
        formula: 'V_out = V_in × R₂ / (R₁ + R₂)',
        steps: [
          { label: 'Total series resistance', expression: `R_total = ${r1} + ${r2} = ${r1 + r2} Ω` },
          { label: 'Division ratio', expression: `R₂ / (R₁ + R₂) = ${r2} / ${r1 + r2} = ${round(r2 / (r1 + r2), 6)}` },
          { label: 'Output voltage', expression: `V_out = ${vin} × ${round(r2 / (r1 + r2), 6)} = ${round(vout, 4)} V` },
          { label: 'Divider current', expression: `I = ${vin} / ${r1 + r2} = ${round(current * 1000, 4)} mA` },
        ],
        result: {
          vout: { value: round(vout, 4), unit: 'V', label: 'Output Voltage (V_out)' },
          current: { value: round(current * 1000, 4), unit: 'mA', label: 'Divider Current' },
          ratio: { value: round(r2 / (r1 + r2), 4), unit: '', label: 'Gain Ratio' },
        },
        summary: `V_out = ${round(vout, 4)} V`,
      };
    }

    case 'current_divider': {
      const iin = num('iin', 0.1);
      const r1 = num('r1', 100);
      const r2 = num('r2', 200);
      if (r1 <= 0 || r2 <= 0) throw new Error('Both branch resistances must be strictly positive.');
      const i1 = (iin * r2) / (r1 + r2);
      const i2 = (iin * r1) / (r1 + r2);
      const vnode = i1 * r1;
      return {
        calculator: 'Current Divider',
        formula: 'I₁ = I_in × R₂ / (R₁ + R₂),   I₂ = I_in × R₁ / (R₁ + R₂)',
        steps: [
          { label: 'Branch 1 current', expression: `I₁ = ${iin} × ${r2} / (${r1} + ${r2}) = ${round(i1, 6)} A` },
          { label: 'Branch 2 current', expression: `I₂ = ${iin} × ${r1} / (${r1} + ${r2}) = ${round(i2, 6)} A` },
          { label: 'KCL check', expression: `I₁ + I₂ = ${round(i1 + i2, 6)} A = I_in` },
        ],
        result: {
          i1: { value: round(i1, 6), unit: 'A', label: 'Branch 1 Current (I₁)' },
          i2: { value: round(i2, 6), unit: 'A', label: 'Branch 2 Current (I₂)' },
          vnode: { value: round(vnode, 4), unit: 'V', label: 'Common Node Voltage' },
        },
        summary: `I₁ = ${round(i1, 6)} A, I₂ = ${round(i2, 6)} A`,
      };
    }

    case 'rc_tau': {
      const R = num('resistance', 1000);
      const C = num('capacitance', 1e-6);
      if (R <= 0 || C <= 0) throw new Error('Resistance and capacitance must be positive.');
      const tau = R * C;
      const fc = 1 / (2 * Math.PI * tau);
      return {
        calculator: 'RC Time Constant',
        formula: 'τ = R × C,   fc = 1 / (2πRC)',
        steps: [
          { label: 'Time constant', expression: `τ = ${R} Ω × ${C} F = ${round(tau, 8)} s (${round(tau * 1000, 4)} ms)` },
          { label: '5τ steady-state time', expression: `5τ = ${round(5 * tau * 1000, 4)} ms (99.3% charged)` },
          { label: 'Equivalent cutoff frequency', expression: `fc = 1 / (2π × ${round(tau, 8)}) = ${round(fc, 4)} Hz` },
        ],
        result: {
          tauMs: { value: round(tau * 1000, 4), unit: 'ms', label: 'Time Constant (τ)' },
          fiveTauMs: { value: round(5 * tau * 1000, 4), unit: 'ms', label: 'Settling Time (5τ)' },
          fc: { value: round(fc, 4), unit: 'Hz', label: 'Cutoff Frequency (fc)' },
        },
        summary: `τ = ${round(tau * 1000, 4)} ms, fc = ${round(fc, 2)} Hz`,
      };
    }

    case 'rl_tau': {
      const R = num('resistance', 100);
      const L = num('inductance', 0.05);
      if (R <= 0 || L <= 0) throw new Error('Resistance and inductance must be positive.');
      const tau = L / R;
      const fc = R / (2 * Math.PI * L);
      return {
        calculator: 'RL Time Constant',
        formula: 'τ = L / R,   fc = R / (2πL)',
        steps: [
          { label: 'Time constant', expression: `τ = ${L} H / ${R} Ω = ${round(tau, 8)} s (${round(tau * 1000, 4)} ms)` },
          { label: '5τ steady-state time', expression: `5τ = ${round(5 * tau * 1000, 4)} ms` },
          { label: 'Corner frequency', expression: `fc = ${R} / (2π × ${L}) = ${round(fc, 4)} Hz` },
        ],
        result: {
          tauMs: { value: round(tau * 1000, 4), unit: 'ms', label: 'Time Constant (τ)' },
          fiveTauMs: { value: round(5 * tau * 1000, 4), unit: 'ms', label: 'Settling Time (5τ)' },
          fc: { value: round(fc, 4), unit: 'Hz', label: 'Corner Frequency (fc)' },
        },
        summary: `τ = ${round(tau * 1000, 4)} ms`,
      };
    }

    case 'rlc_impedance': {
      const R = num('resistance', 100);
      const L = num('inductance', 0.01);
      const C = num('capacitance', 1e-6);
      const f = num('frequency', 1000);
      if (R < 0 || L <= 0 || C <= 0 || f <= 0) {
        throw new Error('L, C, and frequency must be strictly positive; R must be non-negative.');
      }
      const w = 2 * Math.PI * f;
      const xL = w * L;
      const xC = 1 / (w * C);
      const xNet = xL - xC;
      const zMag = Math.hypot(R, xNet);
      const phaseDeg = (Math.atan2(xNet, R) * 180) / Math.PI;
      const nature = Math.abs(xNet) < 1e-6 ? 'Purely Resistive (Resonant)' : xNet > 0 ? 'Inductive' : 'Capacitive';
      return {
        calculator: 'Series RLC Impedance',
        formula: 'Z = R + j(ωL − 1/(ωC)),   |Z| = √(R² + (X_L − X_C)²)',
        steps: [
          { label: 'Angular frequency', expression: `ω = 2π × ${f} = ${round(w, 4)} rad/s` },
          { label: 'Inductive reactance', expression: `X_L = ωL = ${round(xL, 4)} Ω` },
          { label: 'Capacitive reactance', expression: `X_C = 1/(ωC) = ${round(xC, 4)} Ω` },
          { label: 'Complex impedance', expression: `Z = ${R} + j(${round(xNet, 4)}) Ω   (${nature})` },
          { label: 'Magnitude and phase', expression: `|Z| = ${round(zMag, 4)} Ω,   θ = ${round(phaseDeg, 2)}°` },
        ],
        result: {
          zMag: { value: round(zMag, 4), unit: 'Ω', label: 'Impedance Magnitude |Z|' },
          phase: { value: round(phaseDeg, 2), unit: '°', label: 'Phase Angle (θ)' },
          xL: { value: round(xL, 4), unit: 'Ω', label: 'Inductive Reactance (X_L)' },
          xC: { value: round(xC, 4), unit: 'Ω', label: 'Capacitive Reactance (X_C)' },
        },
        summary: `|Z| = ${round(zMag, 4)} Ω ∠ ${round(phaseDeg, 2)}° (${nature})`,
      };
    }

    case 'resonance': {
      const L = num('inductance', 0.01);
      const C = num('capacitance', 1e-6);
      const R = num('resistance', 50);
      if (L <= 0 || C <= 0 || R <= 0) throw new Error('R, L, and C must be strictly positive.');
      const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
      const w0 = 2 * Math.PI * f0;
      const q = (1 / R) * Math.sqrt(L / C);
      const bw = f0 / q;
      return {
        calculator: 'RLC Resonance Frequency',
        formula: 'f₀ = 1 / (2π√(LC)),   Q = (1/R)√(L/C),   BW = f₀ / Q',
        steps: [
          { label: 'Compute LC product', expression: `L × C = ${L} × ${C} = ${L * C}` },
          { label: 'Resonant frequency', expression: `f₀ = 1 / (2π√(${L * C})) = ${round(f0, 4)} Hz` },
          { label: 'Quality factor (series)', expression: `Q = (1/${R}) × √(${L}/${C}) = ${round(q, 4)}` },
          { label: '-3 dB Bandwidth', expression: `BW = ${round(f0, 4)} / ${round(q, 4)} = ${round(bw, 4)} Hz` },
        ],
        result: {
          f0: { value: round(f0, 4), unit: 'Hz', label: 'Resonance Frequency (f₀)' },
          w0: { value: round(w0, 4), unit: 'rad/s', label: 'Angular Frequency (ω₀)' },
          q: { value: round(q, 4), unit: '', label: 'Quality Factor (Q)' },
          bw: { value: round(bw, 4), unit: 'Hz', label: 'Bandwidth (BW)' },
        },
        summary: `f₀ = ${round(f0, 2)} Hz, Q = ${round(q, 3)}`,
      };
    }

    case 'rms_voltage': {
      const vPeak = num('vPeak', 10);
      if (vPeak < 0) throw new Error('Peak voltage must be non-negative.');
      const vRms = vPeak / Math.SQRT2;
      const vPp = 2 * vPeak;
      const vAvg = (2 * vPeak) / Math.PI;
      return {
        calculator: 'RMS Voltage (Sinusoidal)',
        formula: 'V_rms = V_p / √2,   V_pp = 2V_p,   V_avg = 2V_p / π',
        steps: [
          { label: 'Peak-to-peak voltage', expression: `V_pp = 2 × ${vPeak} = ${round(vPp, 4)} V` },
          { label: 'RMS voltage', expression: `V_rms = ${vPeak} / √2 = ${round(vRms, 4)} V` },
          { label: 'Half-cycle average', expression: `V_avg = (2 × ${vPeak}) / π = ${round(vAvg, 4)} V` },
        ],
        result: {
          vRms: { value: round(vRms, 4), unit: 'V', label: 'RMS Voltage' },
          vPp: { value: round(vPp, 4), unit: 'V', label: 'Peak-to-Peak (V_pp)' },
          vAvg: { value: round(vAvg, 4), unit: 'V', label: 'Rectified Average' },
        },
        summary: `V_rms = ${round(vRms, 4)} V`,
      };
    }

    case 'power': {
      const V = num('voltage', 12);
      const I = num('current', 2);
      const pf = Math.max(0, Math.min(1, num('powerFactor', 1)));
      const S = V * I;
      const P = S * pf;
      const Q = Math.sqrt(Math.max(0, S * S - P * P));
      return {
        calculator: 'Electrical Power',
        formula: 'P = V × I × cos(φ),   S = V × I,   Q = √(S² − P²)',
        steps: [
          { label: 'Apparent power', expression: `S = ${V} × ${I} = ${round(S, 4)} VA` },
          { label: 'Active (real) power', expression: `P = ${round(S, 4)} × ${pf} = ${round(P, 4)} W` },
          { label: 'Reactive power', expression: `Q = √(${round(S, 4)}² − ${round(P, 4)}²) = ${round(Q, 4)} VAR` },
        ],
        result: {
          realPower: { value: round(P, 4), unit: 'W', label: 'Real Power (P)' },
          apparentPower: { value: round(S, 4), unit: 'VA', label: 'Apparent Power (S)' },
          reactivePower: { value: round(Q, 4), unit: 'VAR', label: 'Reactive Power (Q)' },
        },
        summary: `P = ${round(P, 4)} W, S = ${round(S, 4)} VA`,
      };
    }

    default:
      throw new Error(`Unsupported calculator type: ${calculatorId}`);
  }
}

// ---------------------------------------------------------------------------
// Waveform Generator
// ---------------------------------------------------------------------------

function evalWave(
  type: 'sine' | 'square' | 'triangle' | 'sawtooth',
  phaseRad: number
): number {
  const norm = ((phaseRad / (2 * Math.PI)) % 1 + 1) % 1;
  switch (type) {
    case 'sine':
      return Math.sin(phaseRad);
    case 'square':
      return norm < 0.5 ? 1 : -1;
    case 'triangle':
      return norm < 0.25 ? 4 * norm : norm < 0.75 ? 2 - 4 * norm : -4 + 4 * norm;
    case 'sawtooth':
      return 2 * norm - 1;
  }
}

export function generateWaveform(params: {
  waveformType: 'sine' | 'square' | 'triangle' | 'sawtooth';
  amplitude: number;
  frequency: number;
  phaseDeg: number;
  duration: number;
  samples: number;
  dcOffset?: number;
  compareEnabled?: boolean;
  comparePhaseDeg?: number;
  compareAmplitude?: number;
}): WaveformResult {
  const n = Math.max(50, Math.min(2000, Math.floor(params.samples)));
  const dcOffset = params.dcOffset ?? 0;
  const phaseRad = (params.phaseDeg * Math.PI) / 180;
  const refPhaseRad = ((params.comparePhaseDeg ?? 0) * Math.PI) / 180;
  const refAmp = params.compareAmplitude ?? params.amplitude;

  const time: number[] = [];
  const channelA: number[] = [];
  const channelB: number[] | undefined = params.compareEnabled ? [] : undefined;

  let minV = Infinity;
  let maxV = -Infinity;
  let sumSq = 0;

  for (let i = 0; i < n; i++) {
    const t = (params.duration * i) / (n - 1);
    const val = dcOffset + params.amplitude * evalWave(params.waveformType, 2 * Math.PI * params.frequency * t + phaseRad);
    time.push(round(t, 8));
    channelA.push(round(val, 6));
    if (val < minV) minV = val;
    if (val > maxV) maxV = val;
    sumSq += val * val;

    if (channelB) {
      const refVal = dcOffset + refAmp * Math.sin(2 * Math.PI * params.frequency * t + refPhaseRad);
      channelB.push(round(refVal, 6));
    }
  }

  const rms = Math.sqrt(sumSq / n);
  const diffDeg = params.compareEnabled ? params.phaseDeg - (params.comparePhaseDeg ?? 0) : params.phaseDeg;

  return {
    time,
    channelA,
    channelB,
    metrics: {
      peakVoltage: round(Math.max(Math.abs(maxV), Math.abs(minV)), 4),
      peakToPeakVoltage: round(maxV - minV, 4),
      rmsVoltage: round(rms, 4),
      frequency: round(params.frequency, 4),
      period: round(1 / params.frequency, 8),
      phaseDifference: round(diffDeg, 2),
      dcOffset: round(dcOffset, 4),
    },
  };
}

// ---------------------------------------------------------------------------
// First-Order RC Filter Design & Bode Response
// ---------------------------------------------------------------------------

export function analyzeFilter(params: {
  filterType: 'lowpass' | 'highpass';
  resistance: number;
  capacitance: number;
  testFrequency: number;
  points?: number;
}): FilterAnalysisResult {
  const { filterType, resistance: R, capacitance: C, testFrequency } = params;
  const pts = Math.max(80, Math.min(600, Math.floor(params.points ?? 240)));

  const tau = R * C;
  const wc = 1 / tau;
  const fc = 1 / (2 * Math.PI * tau);

  const wTest = 2 * Math.PI * testFrequency;
  const Htest =
    filterType === 'lowpass'
      ? cDiv({ re: 1, im: 0 }, { re: 1, im: wTest * tau })
      : cDiv({ re: 0, im: wTest * tau }, { re: 1, im: wTest * tau });

  const gainTest = cAbs(Htest);
  const gainDbTest = 20 * Math.log10(Math.max(gainTest, 1e-12));
  const phaseTest = cArgDeg(Htest);

  const logStart = Math.log10(Math.max(0.1, fc / 100));
  const logEnd = Math.log10(fc * 100);
  const frequency: number[] = [];
  const magnitudeDb: number[] = [];
  const magnitudeLinear: number[] = [];
  const phaseDeg: number[] = [];

  for (let i = 0; i < pts; i++) {
    const f = Math.pow(10, logStart + ((logEnd - logStart) * i) / (pts - 1));
    const w = 2 * Math.PI * f;
    const H =
      filterType === 'lowpass'
        ? cDiv({ re: 1, im: 0 }, { re: 1, im: w * tau })
        : cDiv({ re: 0, im: w * tau }, { re: 1, im: w * tau });
    const mag = Math.max(cAbs(H), 1e-12);
    frequency.push(round(f, 4));
    magnitudeLinear.push(round(mag, 6));
    magnitudeDb.push(round(20 * Math.log10(mag), 4));
    phaseDeg.push(round(cArgDeg(H), 3));
  }

  return {
    filterType,
    cutoffFrequency: round(fc, 4),
    angularCutoff: round(wc, 4),
    timeConstant: round(tau, 8),
    testFrequency: round(testFrequency, 4),
    gainAtTest: round(gainTest, 6),
    gainDbAtTest: round(gainDbTest, 4),
    phaseAtTest: round(phaseTest, 3),
    frequency,
    magnitudeDb,
    magnitudeLinear,
    phaseDeg,
    formula:
      filterType === 'lowpass'
        ? 'H(jω) = 1 / (1 + jωRC),   fc = 1 / (2πRC),   φ = −arctan(ωRC)'
        : 'H(jω) = jωRC / (1 + jωRC),   fc = 1 / (2πRC),   φ = 90° − arctan(ωRC)',
    steps: [
      { label: 'Time constant', expression: `τ = R × C = ${R} × ${C} = ${round(tau, 8)} s` },
      { label: 'Cutoff frequency (−3 dB)', expression: `fc = 1 / (2π × ${round(tau, 8)}) = ${round(fc, 4)} Hz` },
      { label: 'At test frequency f = ' + testFrequency + ' Hz', expression: `f / fc = ${round(testFrequency / fc, 4)}` },
      { label: 'Gain magnitude', expression: `|H(jω)| = ${round(gainTest, 6)}  (${round(gainDbTest, 2)} dB)` },
      { label: 'Phase shift', expression: `∠H(jω) = ${round(phaseTest, 2)}°` },
    ],
  };
}
