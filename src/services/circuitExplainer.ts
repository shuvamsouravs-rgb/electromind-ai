import { getCatalogEntry } from './componentCatalog';
import type {
  CircuitJSON,
  DcSimulationResult,
  DigitalSimulationResult,
} from '../types/electronics';

export interface CircuitExplanation {
  circuitType: string;
  summary: string;
  topology: string;
  laws: string[];
  formulas: Array<{ label: string; expr: string }>;
  applications: string[];
  observations: string[];
  components: Array<{ label: string; role: string; support: string }>;
  qa: Array<{ question: string; answer: string }>;
}

export function buildCircuitExplanation(
  circuit: CircuitJSON,
  mode: 'analog' | 'digital',
  dcResult: DcSimulationResult | null,
  digitalResult: DigitalSimulationResult | null
): CircuitExplanation {
  const types = new Set(circuit.components.map((c) => c.type));
  const hasLed = types.has('led');
  const hasDiode =
    types.has('diode') ||
    types.has('rectifier_diode') ||
    types.has('schottky_diode') ||
    types.has('zener_diode');
  const hasCap = types.has('capacitor') || types.has('polarized_capacitor');
  const hasInd = types.has('inductor');
  const hasRes =
    types.has('resistor') || types.has('variable_resistor') || types.has('potentiometer');
  const hasAc = types.has('ac_source') || types.has('signal_generator');
  const hasBridge = types.has('bridge_rectifier');
  const resCount = circuit.components.filter(
    (c) => c.type === 'resistor' || c.type === 'variable_resistor'
  ).length;

  let circuitType = mode === 'digital' ? 'Digital Logic Network' : 'Analog Schematic';
  let summary = 'Interactive circuit assembled on the ElectroMind AI studio canvas.';
  const laws: string[] = [];
  const formulas: Array<{ label: string; expr: string }> = [];
  const applications: string[] = [];
  const qa: Array<{ question: string; answer: string }> = [];

  if (mode === 'digital') {
    if (types.has('half_adder')) {
      circuitType = 'Combinational Half Adder';
      summary = 'Adds two binary bits A and B to generate Sum and Carry outputs.';
      laws.push('Boolean Algebra', 'De Morgan’s Laws');
      formulas.push(
        { label: 'Sum', expr: 'S = A ⊕ B' },
        { label: 'Carry', expr: 'C = A · B' }
      );
      applications.push('ALU arithmetic blocks', 'Multi-bit ripple-carry adders');
    } else if (types.has('full_adder')) {
      circuitType = 'Combinational Full Adder';
      summary = 'Adds three binary bits (A, B, Cin) with carry propagation.';
      laws.push('Boolean Algebra');
      formulas.push(
        { label: 'Sum', expr: 'S = A ⊕ B ⊕ Cin' },
        { label: 'Carry Out', expr: 'Cout = AB + Cin(A ⊕ B)' }
      );
      applications.push('CPU arithmetic logic units', 'Binary counters');
    } else if (types.has('ff_jk') || types.has('ff_sr') || types.has('ff_d') || types.has('ff_t')) {
      circuitType = 'Sequential Flip-Flop Circuit';
      summary = 'Clocked bistable memory element updated on rising Clock Pulse edges.';
      laws.push('Synchronous Edge-Triggering', 'Characteristic State Equations');
      if (types.has('ff_jk')) {
        formulas.push({ label: 'JK Next State', expr: 'Q(t+1) = J·Q̅ + K̅·Q' });
      } else if (types.has('ff_d')) {
        formulas.push({ label: 'D Next State', expr: 'Q(t+1) = D' });
      } else if (types.has('ff_t')) {
        formulas.push({ label: 'T Next State', expr: 'Q(t+1) = T ⊕ Q' });
      } else {
        formulas.push({ label: 'SR Next State', expr: 'Q(t+1) = S + R̅·Q (S·R = 0)' });
      }
      applications.push('Frequency dividers', 'Registers & state machines');
      qa.push({
        question: 'Why does the output wait for Clock Pulse?',
        answer: 'Sequential flip-flops are synchronous memory elements that latch input logic only on a rising clock edge.',
      });
    } else if (types.has('counter_2bit')) {
      circuitType = '2-Bit Synchronous Binary Counter';
      summary = 'Increments Q1Q0 through 00 → 01 → 10 → 11 on each rising clock edge.';
      laws.push('Binary Counting', 'Modulo-4 Wrap-Around');
      formulas.push({ label: 'Modulus', expr: 'N = 2² = 4 states' });
      applications.push('Digital clocks', 'Frequency division');
    } else if (types.has('gate_xor') || types.has('gate_xnor')) {
      circuitType = types.has('gate_xor') ? 'XOR Parity Gate Circuit' : 'XNOR Equivalence Gate';
      summary = 'Compares two binary logic inputs for inequality (XOR) or equality (XNOR).';
      laws.push('Boolean Algebra');
      formulas.push({
        label: 'Output',
        expr: types.has('gate_xor') ? 'Y = A ⊕ B' : 'Y = (A ⊕ B)̅',
      });
      applications.push('Parity checkers', 'Binary addition');
    } else {
      circuitType = 'Combinational Logic Gate Circuit';
      summary = 'Evaluates Boolean outputs instantaneously from connected HIGH (1) / LOW (0) inputs.';
      laws.push('Boolean Algebra', 'Truth Table Logic');
      formulas.push(
        { label: 'AND / NAND', expr: 'A · B  /  (A · B)̅' },
        { label: 'OR / NOR', expr: 'A + B  /  (A + B)̅' }
      );
      applications.push('Control gating', 'Safety interlocks', 'Address decoding');
    }

    qa.push({
      question: 'How is the Truth Table generated?',
      answer: 'The local digital engine sweeps all binary combinations (up to 4 logic inputs = 16 rows) and evaluates settled pin states.',
    });
  } else {
    if (hasBridge) {
      circuitType = 'Full-Wave Bridge Rectifier (Visual Block)';
      summary = 'AC source feeds a 4-diode bridge block with capacitor smoothing and load resistor.';
      laws.push('Rectification Principle', 'Peak Voltage Drop (2·Vf)');
      formulas.push(
        { label: 'Peak DC Out', expr: 'Vdc(pk) ≈ Vpk − 2·Vf' },
        { label: 'Ripple (approx)', expr: 'Vr ≈ Iload / (2·f·C)' }
      );
      applications.push('DC power adapters', 'Battery chargers');
    } else if (hasAc && hasDiode && hasRes) {
      circuitType = 'Half-Wave Rectifier Circuit';
      summary = 'Passes positive AC half-cycles through a rectifier diode into load RL.';
      laws.push('Diode Forward/Reverse Bias', 'Kirchhoff’s Voltage Law (KVL)');
      formulas.push(
        { label: 'Average DC', expr: 'Vdc = (Vpk − Vf) / π' },
        { label: 'Peak Current', expr: 'Ipk = (Vpk − Vf) / RL' }
      );
      applications.push('AM envelope detectors', 'Simple power rectification');
      qa.push({
        question: 'Why is DC MNA current 0 mA on an AC rectifier?',
        answer: 'In DC operating-point analysis, ideal AC sources are set to 0 V DC. Use the Waveform / Scope tab to inspect AC rectified pulses.',
      });
    } else if (hasLed && hasRes) {
      circuitType = 'LED Current-Limiting Circuit';
      summary = 'DC source forward-biases an LED through a series resistor to cap safe current.';
      laws.push('Ohm’s Law', 'Kirchhoff’s Voltage Law (KVL)');
      formulas.push(
        { label: 'Current', expr: 'I = (Vs − Vf) / R' },
        { label: 'Resistor Power', expr: 'P_R = I² · R' }
      );
      applications.push('Status indicators', 'Optical telemetry', 'Bench debugging');
      qa.push({
        question: 'Why must a resistor be placed in series with an LED?',
        answer: 'Once forward-biased above Vf, an LED has very low dynamic resistance. Without R, excessive current can destroy it.',
      });
    } else if (hasRes && hasInd && hasCap) {
      circuitType = 'Series RLC Resonant Circuit';
      summary = 'Combines resistance, inductance, and capacitance producing resonance at f₀.';
      laws.push('KVL (Phasor)', 'Impedance Superposition');
      formulas.push(
        { label: 'Resonance', expr: 'f₀ = 1 / (2π√(LC))' },
        { label: 'Impedance', expr: 'Z = √(R² + (XL − XC)²)' }
      );
      applications.push('Radio tuning tanks', 'Band-pass filters');
    } else if (hasRes && hasCap) {
      circuitType = hasAc ? 'RC First-Order Filter' : 'RC Charging / Timing Network';
      summary = 'Resistor and capacitor set exponential charging (τ = RC) and cutoff frequency fc.';
      laws.push('KVL', 'Capacitor Law (i = C·dv/dt)');
      formulas.push(
        { label: 'Time Constant', expr: 'τ = R · C' },
        { label: 'Cutoff Frequency', expr: 'fc = 1 / (2πRC)' }
      );
      applications.push('Low-pass/high-pass filtering', 'Debounce & timing delays');
      qa.push({
        question: 'Why is capacitor DC steady-state current 0 mA?',
        answer: 'After charging (t ≥ 5τ), dV/dt = 0 so an ideal capacitor acts as an open circuit in DC MNA.',
      });
    } else if (resCount >= 2 && !hasDiode && !hasCap && !hasInd) {
      circuitType = 'Resistive Voltage Divider';
      summary = 'Two or more resistors divide the DC supply voltage proportionally.';
      laws.push('Ohm’s Law', 'KVL & KCL', 'Voltage Divider Rule');
      formulas.push(
        { label: 'Divider Rule', expr: 'Vout = Vin · R2 / (R1 + R2)' },
        { label: 'Power', expr: 'P = V · I = I²R' }
      );
      applications.push('ADC sensor scaling', 'Reference bias rails');
    } else {
      circuitType = 'DC Resistive Circuit';
      summary = 'Basic electrical network solved using Modified Nodal Analysis (MNA).';
      laws.push('Ohm’s Law (V = IR)', 'KCL (ΣI = 0)', 'KVL (ΣV = 0)');
      formulas.push(
        { label: 'Ohm’s Law', expr: 'I = V / R' },
        { label: 'Power', expr: 'P = V · I' }
      );
      applications.push('Load testing', 'Bias verification');
    }

    qa.push({
      question: 'Are the wire animations literal electron physics?',
      answer: 'No — the animated dashes are an educational visualization whose speed scales logarithmically with the real MNA branch current.',
    });
  }

  const topology = `${circuit.components.length} components · ${circuit.connections.length} wires · ${
    mode === 'digital' ? 'Digital logic evaluation' : 'Orthogonal schematic / DC MNA'
  }`;

  const observations: string[] = [];
  if (mode === 'analog' && dcResult?.valid) {
    observations.push(
      `Source power: ${(dcResult.totalSourcePower * 1000).toFixed(2)} mW | Dissipated: ${(dcResult.totalDissipatedPower * 1000).toFixed(2)} mW`
    );
    const conductingLed = dcResult.branches.find(
      (b) => b.type === 'led' && b.state === 'conducting'
    );
    if (conductingLed) {
      observations.push(
        `${conductingLed.label} forward-biased: ${(conductingLed.current * 1000).toFixed(2)} mA, drop ${conductingLed.voltageDrop.toFixed(2)} V.`
      );
    }
    const openSwitch = dcResult.branches.find((b) => b.state === 'open');
    if (openSwitch) {
      observations.push(`${openSwitch.label} is OPEN — blocking DC current through its branch.`);
    }
  } else if (mode === 'digital' && digitalResult) {
    observations.push(
      `Truth table generated with ${digitalResult.truthTable.rows.length} rows (${digitalResult.truthTable.inputs.length} input(s)).`
    );
  }

  const components = circuit.components.slice(0, 10).map((c) => {
    const entry = getCatalogEntry(c.type);
    return {
      label: `${c.label} (${entry.shortName})`,
      role: entry.description,
      support:
        entry.support === 'analog_mna'
          ? 'MNA'
          : entry.support === 'digital_logic'
            ? 'DIG'
            : entry.support === 'filter_model'
              ? 'FLT'
              : 'VIS',
    };
  });

  return {
    circuitType,
    summary,
    topology,
    laws,
    formulas,
    applications,
    observations,
    components,
    qa,
  };
}
