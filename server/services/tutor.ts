import type { TutorResponse } from '../../src/types/electronics.ts';
import { round } from '../simulation/engine.ts';

// Optional future hook for a locally hosted open-source LLM (e.g., Ollama on localhost).
// ElectroMind AI does not call any external or paid API.
export interface LocalLLMProvider {
  name: string;
  isAvailable(): Promise<boolean>;
  generate(prompt: string): Promise<string>;
}

export interface TutorTopicEntry {
  id: string;
  title: string;
  keywords: string[];
  formula: string;
  explanation: string;
  steps: string[];
  related: string[];
}

export const TUTOR_TOPICS: TutorTopicEntry[] = [
  {
    id: 'ohms_law',
    title: "Ohm's Law",
    keywords: ['ohm', 'ohms', 'v=ir', 'v = ir', 'resistance', 'current for voltage', 'voltage drop'],
    formula: 'V = I × R,   I = V / R,   R = V / I',
    explanation:
      "Ohm's Law states that the current flowing through a linear ohmic conductor is directly proportional to the voltage across it and inversely proportional to its resistance, at constant temperature.",
    steps: [
      'Identify the two known quantities among voltage (V), current (I), and resistance (R).',
      'Convert all values to base SI units (volts, amperes, ohms).',
      'Rearrange V = I × R to isolate the unknown variable.',
      'Optionally compute dissipated power using P = V × I = I²R = V²/R.',
    ],
    related: ['Power', 'Series and Parallel Circuits', 'Voltage Divider'],
  },
  {
    id: 'kcl',
    title: "Kirchhoff's Current Law (KCL)",
    keywords: ['kcl', 'kirchhoff current', 'node current', 'currents entering', 'conservation of charge'],
    formula: '∑I_in = ∑I_out   (equivalently, ∑I_node = 0)',
    explanation:
      "KCL expresses conservation of electric charge at any circuit node: the algebraic sum of currents entering a junction equals the sum of currents leaving that junction at every instant.",
    steps: [
      'Pick a reference node (junction where two or more branches meet).',
      'Assign a reference direction (entering or leaving) to every branch current.',
      'Write ∑I_entering = ∑I_leaving and solve for the unknown branch current.',
      'A negative calculated result simply means the actual current flows opposite to the assumed arrow.',
    ],
    related: ['KVL', "Ohm's Law", 'Current Divider'],
  },
  {
    id: 'kvl',
    title: "Kirchhoff's Voltage Law (KVL)",
    keywords: ['kvl', 'kirchhoff voltage', 'loop', 'mesh', 'voltage rises', 'conservation of energy'],
    formula: '∑V_rise − ∑V_drop = 0',
    explanation:
      "KVL expresses conservation of energy around any closed loop in a circuit: the algebraic sum of all voltage rises equals the sum of all voltage drops when traversing a closed path back to the starting node.",
    steps: [
      'Choose a closed loop and a traversal direction (clockwise or counter-clockwise).',
      'Add voltage rises (e.g., entering − to + across a source) and subtract drops (entering + to −).',
      'Set the total equal to zero and express resistive drops using V = I × R.',
      'Solve the resulting algebraic equation for loop current or unknown voltage drop.',
    ],
    related: ['KCL', 'Voltage Divider', 'Series and Parallel Circuits'],
  },
  {
    id: 'series_parallel',
    title: 'Series and Parallel Circuits',
    keywords: ['series', 'parallel', 'equivalent resistance', 'req', 'total resistance', 'combine resistors'],
    formula: 'Series: R_eq = ∑Rᵢ   |   Parallel: 1/R_eq = ∑(1/Rᵢ)',
    explanation:
      'Components in series share the same current and divide voltage. Components in parallel share the same voltage and divide current. Parallel combinations always produce an equivalent resistance smaller than the smallest branch.',
    steps: [
      'Identify branches carrying identical current (series) vs branches sharing identical node pairs (parallel).',
      'Reduce series groups by summing resistances directly.',
      'Reduce parallel groups by summing reciprocals (conductances) and inverting the result.',
      'Repeat reduction until a single equivalent resistance remains.',
    ],
    related: ["Ohm's Law", 'Voltage Divider', 'Current Divider'],
  },
  {
    id: 'voltage_divider',
    title: 'Voltage Divider',
    keywords: ['voltage divider', 'divide voltage', 'vout', 'potential divider'],
    formula: 'V_out = V_in × R₂ / (R₁ + R₂)',
    explanation:
      'A resistive voltage divider scales an input voltage down to a fraction determined by the ratio of the bottom resistor R₂ to the total series resistance R₁ + R₂, assuming negligible load current.',
    steps: [
      'Ensure no heavy load is connected across V_out (otherwise place R_load in parallel with R₂).',
      'Compute total series resistance R_total = R₁ + R₂.',
      'Multiply V_in by R₂ / (R₁ + R₂).',
      'Verify divider current I = V_in / R_total and check resistor power ratings.',
    ],
    related: ['Series and Parallel Circuits', "Ohm's Law", 'Filters'],
  },
  {
    id: 'rc_circuit',
    title: 'RC Circuits and Time Constant',
    keywords: ['rc', 'time constant', 'tau', 'charging capacitor', 'discharging capacitor', 'rc circuit'],
    formula: 'τ = R × C,   Vc(t) = V_s(1 − e^(−t/τ))',
    explanation:
      'In a series RC circuit driven by a step voltage, the capacitor cannot change voltage instantaneously. It charges exponentially toward the supply voltage with time constant τ = RC: reaching 63.2% at t = τ and 99.3% at t = 5τ.',
    steps: [
      'Convert R to ohms and C to farads (1 µF = 10⁻⁶ F, 1 nF = 10⁻⁹ F).',
      'Compute the time constant τ = R × C in seconds.',
      'Calculate steady-state settling time as 5τ.',
      'Evaluate Vc(t) = Vf + (V0 − Vf)e^(−t/τ) at any instant t.',
    ],
    related: ['Capacitors', 'Filters', 'Cutoff Frequency'],
  },
  {
    id: 'rl_circuit',
    title: 'RL Circuits',
    keywords: ['rl', 'rl circuit', 'inductor charging', 'l/r', 'inductive transient'],
    formula: 'τ = L / R,   i(t) = (V_s / R)(1 − e^(−t/τ))',
    explanation:
      'In a series RL circuit, the inductor opposes sudden changes in current. Current ramps up exponentially from zero toward V_s / R with time constant τ = L / R, while the inductor voltage decays exponentially from V_s to 0 V.',
    steps: [
      'Convert L to henries (1 mH = 10⁻³ H) and R to ohms.',
      'Compute the time constant τ = L / R.',
      'Determine final steady-state current I_ss = V_s / R.',
      'At t = τ, current reaches 63.2% of I_ss; after 5τ, the inductor behaves like a short circuit in DC.',
    ],
    related: ['Inductors', 'RC Circuits and Time Constant', 'RLC Circuits'],
  },
  {
    id: 'rlc_circuit',
    title: 'RLC Circuits and Impedance',
    keywords: ['rlc', 'impedance', 'reactance', 'xl', 'xc', 'damping', 'underdamped', 'overdamped', 'critically damped'],
    formula: 'Z = R + j(ωL − 1/(ωC)),   |Z| = √(R² + (X_L − X_C)²)',
    explanation:
      'RLC circuits combine resistance with inductive and capacitive energy storage. In AC steady state, opposition to current is complex impedance Z. In transient step response, the damping ratio ζ = (R/2)√(C/L) determines whether the response oscillates (underdamped, ζ < 1), settles fastest without overshoot (critically damped, ζ = 1), or decays slowly (overdamped, ζ > 1).',
    steps: [
      'Compute angular frequency ω = 2πf.',
      'Find inductive reactance X_L = ωL and capacitive reactance X_C = 1/(ωC).',
      'Combine net reactance X = X_L − X_C with R: |Z| = √(R² + X²).',
      'Find impedance phase θ = arctan(X / R) degrees.',
    ],
    related: ['Resonance', 'Phase Difference', 'AC and DC Circuits'],
  },
  {
    id: 'resonance',
    title: 'Resonance Frequency',
    keywords: ['resonance', 'resonant', 'f0', 'quality factor', 'q factor', 'bandwidth', 'tank circuit'],
    formula: 'f₀ = 1 / (2π√(LC)),   Q = (1/R)√(L/C)',
    explanation:
      'At resonance, inductive reactance equals capacitive reactance (X_L = X_C), so reactive impedances cancel. In a series RLC circuit, impedance reaches its minimum (Z = R) and current peaks. In a parallel RLC circuit, impedance peaks and source current is minimized.',
    steps: [
      'Convert inductance L to henries and capacitance C to farads.',
      'Compute the product L × C and take its square root.',
      'Divide 1 by 2π√(LC) to obtain resonant frequency f₀ in hertz.',
      'Calculate quality factor Q and −3 dB bandwidth BW = f₀ / Q.',
    ],
    related: ['RLC Circuits and Impedance', 'Inductors', 'Capacitors'],
  },
  {
    id: 'capacitors',
    title: 'Capacitors',
    keywords: ['capacitor', 'capacitance', 'farad', 'dv/dt', 'charge storage', 'blocking dc'],
    formula: 'i = C · dv/dt,   Q = C · V,   E = ½CV²,   X_C = 1/(2πfC)',
    explanation:
      'A capacitor stores energy in an electric field between two conductive plates. It blocks steady-state DC (infinite reactance at f = 0 Hz) and passes AC more easily as frequency increases, with current leading voltage by 90° in an ideal capacitor.',
    steps: [
      'Remember voltage across a capacitor cannot jump instantaneously.',
      'In DC steady state, replace ideal capacitors with open circuits.',
      'In AC circuits, model capacitive reactance as X_C = 1/(ωC) with −90° impedance phase.',
    ],
    related: ['RC Circuits and Time Constant', 'Filters', 'Inductors'],
  },
  {
    id: 'inductors',
    title: 'Inductors',
    keywords: ['inductor', 'inductance', 'henry', 'di/dt', 'magnetic field', 'choke'],
    formula: 'v = L · di/dt,   E = ½LI²,   X_L = 2πfL',
    explanation:
      'An inductor stores energy in a magnetic field created by flowing current. It behaves like a short circuit in steady-state DC (0 Ω ideally) and increasingly opposes high-frequency AC signals, with voltage leading current by 90°.',
    steps: [
      'Remember current through an inductor cannot change instantaneously.',
      'In DC steady state, replace ideal inductors with short circuits.',
      'In AC circuits, model inductive reactance as X_L = ωL with +90° impedance phase.',
    ],
    related: ['RL Circuits', 'Resonance', 'Capacitors'],
  },
  {
    id: 'ac_dc',
    title: 'AC and DC Circuits',
    keywords: ['ac', 'dc', 'alternating current', 'direct current', 'rms', 'peak to peak', 'difference between ac and dc'],
    formula: 'V_rms = V_p / √2   (for pure sine wave)',
    explanation:
      'Direct Current (DC) flows in one direction with constant polarity, whereas Alternating Current (AC) periodically reverses polarity (typically sinusoidally). RMS (Root Mean Square) value represents the equivalent DC voltage that delivers the same average power to a resistive load.',
    steps: [
      'Distinguish steady-state DC (frequency f = 0 Hz) from sinusoidal AC with frequency f and phase φ.',
      'Convert peak sinusoidal voltage V_p to RMS using V_rms = V_p / √2 ≈ 0.7071 × V_p.',
      'Convert peak-to-peak voltage via V_pp = 2 × V_p.',
    ],
    related: ['Phase Difference', 'RLC Circuits and Impedance', "Ohm's Law"],
  },
  {
    id: 'filters',
    title: 'Passive RC Filters',
    keywords: ['filter', 'low pass', 'low-pass', 'high pass', 'high-pass', 'bode', 'attenuation', 'roll-off'],
    formula: 'Low-Pass: H(jω) = 1/(1 + jωRC)   |   High-Pass: H(jω) = jωRC/(1 + jωRC)',
    explanation:
      'Passive RC filters selectively attenuate frequencies without external power. A low-pass filter passes signals below fc and rolls off at −20 dB/decade above fc. A high-pass filter blocks low frequencies (including DC) and passes signals above fc.',
    steps: [
      'Choose the desired filter response (low-pass vs high-pass).',
      'Compute cutoff frequency fc = 1 / (2πRC).',
      'Calculate magnitude in dB: 20·log₁₀(|H(jω)|).',
      'Note that at f = fc, gain drops to −3.01 dB (70.7% amplitude) and phase shifts by ±45°.',
    ],
    related: ['Cutoff Frequency', 'RC Circuits and Time Constant', 'Phase Difference'],
  },
  {
    id: 'cutoff_frequency',
    title: 'Cutoff Frequency',
    keywords: ['cutoff', 'corner frequency', '3db', '-3db', 'half power', 'fc'],
    formula: 'fc = 1 / (2πRC)   (or fc = R / (2πL) for RL)',
    explanation:
      'The cutoff (or −3 dB corner) frequency is the boundary where a filter output power drops to half of its passband value (voltage amplitude = 1/√2 ≈ 0.7071 of input).',
    steps: [
      'Insert R in ohms and C in farads into fc = 1 / (2πRC).',
      'At f = fc, capacitive reactance equals resistance: X_C = R.',
      'Check phase angle: −45° for RC low-pass, +45° for RC high-pass.',
    ],
    related: ['Passive RC Filters', 'RC Circuits and Time Constant'],
  },
  {
    id: 'phase_difference',
    title: 'Phase Difference',
    keywords: ['phase', 'phase difference', 'lead', 'lag', 'phase shift', 'degrees'],
    formula: 'Δφ = φ₁ − φ₂ = 360° × f × Δt',
    explanation:
      'Phase difference quantifies the timing offset between two periodic waveforms of the same frequency, measured in degrees or radians. In capacitive circuits, current leads voltage; in inductive circuits, current lags voltage.',
    steps: [
      'Verify both waveforms share the same frequency f (period T = 1/f).',
      'Measure time shift Δt between corresponding zero-crossings or peaks.',
      'Compute Δφ = (Δt / T) × 360°.',
    ],
    related: ['AC and DC Circuits', 'Passive RC Filters', 'RLC Circuits and Impedance'],
  },
  {
    id: 'voltage_current_power',
    title: 'Voltage, Current, and Electrical Power',
    keywords: ['voltage', 'current', 'power', 'watt', 'power factor', 'apparent power', 'what is voltage', 'what is current'],
    formula: 'P = V × I × cos(φ),   S = V × I,   Q = V × I × sin(φ)',
    explanation:
      'Voltage (V) is electric potential difference per unit charge driving electrons around a circuit. Current (I) is the rate of charge flow in amperes (1 A = 1 C/s). Real power (P, watts) is the rate of actual energy transfer.',
    steps: [
      'Identify voltage across the component and current flowing through it.',
      'For DC or purely resistive AC loads (cos φ = 1), compute P = V × I.',
      'For reactive AC loads, multiply apparent power S = VI by the power factor cos(φ).',
    ],
    related: ["Ohm's Law", 'AC and DC Circuits', 'KVL'],
  },
];

// Parse numeric value with SI prefix (e.g. "10k", "4.7uF", "100mH", "220 ohm")
function parseValWithPrefix(raw: string): number | null {
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\s*(M|k|K|m|u|µ|n|p)?/);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num)) return null;
  const prefix = m[2] ?? '';
  const scaleMap: Record<string, number> = {
    M: 1e6,
    k: 1e3,
    K: 1e3,
    m: 1e-3,
    u: 1e-6,
    'µ': 1e-6,
    n: 1e-9,
    p: 1e-12,
  };
  return num * (scaleMap[prefix] ?? 1);
}

function extractParam(text: string, regex: RegExp): number | null {
  const m = text.match(regex);
  if (!m || !m[1]) return null;
  return parseValWithPrefix(m[1]);
}

function tryNumericalComputation(question: string): { result: string; steps: string[]; formula: string; topicHint?: string } | null {
  const q = question;
  const V = extractParam(q, /\b(?:v|voltage)\s*(?:=|is|of)\s*([\d.]+\s*(?:M|k|K|m|u|µ|n|p)?)\s*v?/i);
  const I = extractParam(q, /\b(?:i|current)\s*(?:=|is|of)\s*([\d.]+\s*(?:M|k|K|m|u|µ|n|p)?)\s*a?/i);
  const R = extractParam(q, /\b(?:r|resistance|resistor)\s*(?:=|is|of)\s*([\d.]+\s*(?:M|k|K|m|u|µ|n|p)?)\s*(?:ohm|ohms|Ω)?/i);
  const C = extractParam(q, /\b(?:c|cap|capacitance|capacitor)\s*(?:=|is|of)\s*([\d.]+\s*(?:M|k|K|m|u|µ|n|p)?)\s*f?/i);
  const L = extractParam(q, /\b(?:l|ind|inductance|inductor)\s*(?:=|is|of)\s*([\d.]+\s*(?:M|k|K|m|u|µ|n|p)?)\s*h?/i);

  // Resonance: L and C given
  if (L !== null && C !== null && L > 0 && C > 0) {
    const f0 = 1 / (2 * Math.PI * Math.sqrt(L * C));
    const qVal = R !== null && R > 0 ? (1 / R) * Math.sqrt(L / C) : null;
    const steps = [
      `Parsed inputs: L = ${L} H, C = ${C} F${R !== null ? `, R = ${R} Ω` : ''}`,
      `LC = ${L * C}`,
      `f₀ = 1 / (2π√(${L * C})) = ${round(f0, 4)} Hz`,
    ];
    if (qVal !== null) steps.push(`Quality factor Q = (1/${R})√(${L}/${C}) = ${round(qVal, 4)}`);
    return {
      topicHint: 'Resonance Frequency',
      formula: 'f₀ = 1 / (2π√(LC))',
      result: `f₀ = ${round(f0, 4)} Hz${qVal !== null ? `, Q = ${round(qVal, 3)}` : ''}`,
      steps,
    };
  }

  // RC time constant & cutoff: R and C given
  if (R !== null && C !== null && R > 0 && C > 0) {
    const tau = R * C;
    const fc = 1 / (2 * Math.PI * tau);
    return {
      topicHint: /filter|cutoff|low|high/i.test(q) ? 'Passive RC Filters' : 'RC Circuits and Time Constant',
      formula: 'τ = RC,   fc = 1 / (2πRC)',
      result: `τ = ${round(tau * 1000, 4)} ms (${round(tau, 8)} s), fc = ${round(fc, 4)} Hz`,
      steps: [
        `Parsed inputs: R = ${R} Ω, C = ${C} F`,
        `Time constant τ = ${R} × ${C} = ${round(tau, 8)} s (${round(tau * 1000, 4)} ms)`,
        `Steady-state time 5τ = ${round(5 * tau * 1000, 4)} ms`,
        `Cutoff frequency fc = 1 / (2π × ${round(tau, 8)}) = ${round(fc, 4)} Hz`,
      ],
    };
  }

  // RL time constant: R and L given
  if (R !== null && L !== null && R > 0 && L > 0) {
    const tau = L / R;
    const fc = R / (2 * Math.PI * L);
    return {
      topicHint: 'RL Circuits',
      formula: 'τ = L / R,   fc = R / (2πL)',
      result: `τ = ${round(tau * 1000, 4)} ms, fc = ${round(fc, 4)} Hz`,
      steps: [
        `Parsed inputs: R = ${R} Ω, L = ${L} H`,
        `Time constant τ = ${L} / ${R} = ${round(tau, 8)} s (${round(tau * 1000, 4)} ms)`,
        `Corner frequency fc = ${R} / (2π × ${L}) = ${round(fc, 4)} Hz`,
      ],
    };
  }

  // Ohm's law: any 2 of V, I, R
  if (V !== null && R !== null && R > 0 && I === null) {
    const cur = V / R;
    const pwr = V * cur;
    return {
      topicHint: "Ohm's Law",
      formula: 'I = V / R,   P = V × I',
      result: `I = ${round(cur, 6)} A (${round(cur * 1000, 3)} mA), P = ${round(pwr, 4)} W`,
      steps: [
        `Parsed inputs: V = ${V} V, R = ${R} Ω`,
        `Apply Ohm’s Law: I = ${V} / ${R} = ${round(cur, 6)} A (${round(cur * 1000, 3)} mA)`,
        `Power dissipated: P = ${V} × ${round(cur, 6)} = ${round(pwr, 4)} W`,
      ],
    };
  }
  if (I !== null && R !== null && V === null) {
    const volt = I * R;
    const pwr = volt * I;
    return {
      topicHint: "Ohm's Law",
      formula: 'V = I × R,   P = V × I',
      result: `V = ${round(volt, 4)} V, P = ${round(pwr, 4)} W`,
      steps: [
        `Parsed inputs: I = ${I} A, R = ${R} Ω`,
        `Apply Ohm’s Law: V = ${I} × ${R} = ${round(volt, 4)} V`,
        `Power dissipated: P = ${round(volt, 4)} × ${I} = ${round(pwr, 4)} W`,
      ],
    };
  }
  if (V !== null && I !== null && I > 0 && R === null) {
    const res = V / I;
    const pwr = V * I;
    return {
      topicHint: "Ohm's Law",
      formula: 'R = V / I,   P = V × I',
      result: `R = ${round(res, 4)} Ω, P = ${round(pwr, 4)} W`,
      steps: [
        `Parsed inputs: V = ${V} V, I = ${I} A`,
        `Apply Ohm’s Law: R = ${V} / ${I} = ${round(res, 4)} Ω`,
        `Power dissipated: P = ${V} × ${I} = ${round(pwr, 4)} W`,
      ],
    };
  }

  return null;
}

export function askLocalTutor(question: string): TutorResponse {
  const cleaned = question.trim();
  const lower = cleaned.toLowerCase();

  const computed = tryNumericalComputation(cleaned);

  // Score topics by keyword matches
  let bestTopic: TutorTopicEntry | null = null;
  let bestScore = 0;

  for (const topic of TUTOR_TOPICS) {
    let score = 0;
    for (const kw of topic.keywords) {
      if (lower.includes(kw)) {
        score += kw.length > 4 ? 3 : 2;
      }
    }
    if (computed?.topicHint === topic.title) {
      score += 4;
    }
    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  if (bestTopic && bestScore > 0) {
    return {
      topic: bestTopic.title,
      supported: true,
      answer: computed
        ? `${bestTopic.explanation}\n\nComputed Answer: ${computed.result}`
        : bestTopic.explanation,
      formula: computed?.formula ?? bestTopic.formula,
      steps: computed ? computed.steps : bestTopic.steps,
      calculatedResult: computed?.result,
      relatedTopics: bestTopic.related,
      engineMode: 'local-rule-based',
    };
  }

  if (computed) {
    return {
      topic: computed.topicHint ?? 'Circuit Calculation',
      supported: true,
      answer: `I extracted numerical circuit parameters from your question and solved them using exact equations.\n\nComputed Answer: ${computed.result}`,
      formula: computed.formula,
      steps: computed.steps,
      calculatedResult: computed.result,
      relatedTopics: ["Ohm's Law", 'RC Circuits and Time Constant', 'Resonance Frequency'],
      engineMode: 'local-rule-based',
    };
  }

  return {
    topic: 'Outside Supported Knowledge Base',
    supported: false,
    answer:
      "This local rule-based electronics assistant could not match your question to its built-in ECE knowledge base. It does not use any external or paid AI API, so it only answers topics from its verified engineering dictionary and mathematical solvers (Ohm's Law, KCL, KVL, series/parallel circuits, voltage dividers, RC/RL/RLC circuits, resonance, capacitors, inductors, AC/DC, passive filters, cutoff frequency, phase difference, and power).",
    steps: [
      'Try phrasing your question around a core topic, e.g. "Explain RC low-pass cutoff frequency".',
      'Or include numerical parameters, e.g. "Calculate current for V=12, R=470" or "Find f0 for L=10mH, C=1uF".',
      'Browse the Topic Dictionary sidebar to jump straight to verified explanations and formulas.',
    ],
    relatedTopics: ["Ohm's Law", 'RC Circuits and Time Constant', 'RLC Circuits and Impedance', 'Passive RC Filters'],
    engineMode: 'local-rule-based',
  };
}
