import assert from 'node:assert/strict';
import {
  analyzeFilter,
  generateWaveform,
  runCalculator,
  solveAcFrequencyResponse,
  solveDcMna,
  solveTransient,
  validateCircuitTopology,
} from '../server/simulation/engine.ts';
import { askLocalTutor } from '../server/services/tutor.ts';
import { CIRCUIT_PRESETS } from '../src/services/circuitPresets.ts';
import { simulateDigitalCircuit } from '../src/services/digitalEngine.ts';

const close = (actual: number, expected: number, tol = 1e-2, msg?: string) => {
  assert.ok(Math.abs(actual - expected) <= tol, `${msg ?? 'Assertion failed'}: expected ${expected}, got ${actual}`);
};

// 1. Ohm's Law
const ohm = runCalculator('ohms_law', { solveFor: 1, voltage: 12, resistance: 240 });
close(ohm.result.current.value, 0.05, 1e-5, 'Ohm law current');
close(ohm.result.power.value, 0.6, 1e-5, 'Ohm law power');

// 2. Series & Parallel Resistance
const ser = runCalculator('series_r', { resistors: [100, 220, 470] });
close(ser.result.req.value, 790, 1e-4, 'Series resistance');
const par = runCalculator('parallel_r', { resistors: [100, 200, 200] });
close(par.result.req.value, 50, 1e-4, 'Parallel resistance');

// 3. KCL & KVL
const kcl = runCalculator('kcl', { currentsIn: [2.5, 1.5], currentsOut: [4.0] });
close(kcl.result.net.value, 0, 1e-6, 'KCL balanced');
const kvl = runCalculator('kvl', { sources: [12], drops: [4.2, 3.8] });
close(kvl.result.residual.value, 4.0, 1e-4, 'KVL residual');

// 4. RC Time Constant
const rcTau = runCalculator('rc_tau', { resistance: 1000, capacitance: 1e-6 });
close(rcTau.result.tauMs.value, 1.0, 1e-4, 'RC time constant');
close(rcTau.result.fc.value, 159.1549, 1e-2, 'RC cutoff frequency');

// 5. RLC Resonance
const res = runCalculator('resonance', { inductance: 0.01, capacitance: 1e-6, resistance: 50 });
close(res.result.f0.value, 1591.5494, 0.1, 'RLC resonance f0');
close(res.result.q.value, 2.0, 1e-3, 'RLC quality factor');

// 6. DC MNA Solver — Voltage Divider (12V, R1=2k, R2=1k => Vout = 4.00V, I = 4mA)
const vdPreset = CIRCUIT_PRESETS.find((p) => p.id === 'voltage_divider')!;
const vdRes = solveDcMna(vdPreset.circuit);
assert.equal(vdRes.valid, true, 'Voltage divider should be valid');
const r2Branch = vdRes.branches.find((b) => b.label === 'R2')!;
close(r2Branch.voltageDrop, 4.0, 1e-4, 'MNA R2 voltage drop');
close(r2Branch.current, 0.004, 1e-6, 'MNA divider current');
close(vdRes.totalSourcePower, vdRes.totalDissipatedPower, 1e-5, 'Power conservation');

// 7. DC MNA Solver — Basic Resistor (12V, R1=1k => I = 12mA)
const brPreset = CIRCUIT_PRESETS.find((p) => p.id === 'basic_resistor')!;
const brRes = solveDcMna(brPreset.circuit);
assert.equal(brRes.valid, true, 'Basic resistor should be valid');
const brR1 = brRes.branches.find((b) => b.label === 'R1')!;
close(brR1.current, 0.012, 1e-5, 'MNA R1 current');
close(brR1.voltageDrop, 12.0, 1e-4, 'MNA R1 voltage drop');

// 8. RC Transient RK4 vs analytical Vc(tau) = Vs * (1 - 1/e)
const tr = solveTransient({
  circuitType: 'rc',
  resistance: 1000,
  capacitance: 1e-6,
  sourceVoltage: 10,
  duration: 0.005,
  samples: 501,
  mode: 'charge',
});
const oneTauIdx = 100; // t = 0.001s = tau
close(tr.voltage[oneTauIdx], 10 * (1 - Math.exp(-1)), 1e-3, 'RC transient Vc(tau)');

// 9. AC Sweep resonance check
const ac = solveAcFrequencyResponse({
  topology: 'series_rlc',
  resistance: 100,
  inductance: 0.01,
  capacitance: 1e-6,
  inputVoltage: 5,
  startFreq: 100,
  endFreq: 20000,
  points: 200,
});
close(ac.metrics.f0.value, 1591.5494, 0.1, 'AC sweep f0');

// 10. Filter cutoff frequency & -3.01 dB gain
const flt = analyzeFilter({
  filterType: 'lowpass',
  resistance: 1000,
  capacitance: 1e-7,
  testFrequency: 1591.5494,
});
close(flt.cutoffFrequency, 1591.5494, 0.1, 'Filter cutoff fc');
close(flt.gainDbAtTest, -3.0103, 0.02, 'Filter gain at fc');
close(flt.phaseAtTest, -45.0, 0.1, 'Filter phase at fc');

// 11. Waveform RMS for sine wave (Vp / sqrt(2))
const wf = generateWaveform({
  waveformType: 'sine',
  amplitude: 10,
  frequency: 1000,
  phaseDeg: 0,
  duration: 0.005,
  samples: 1001,
});
close(wf.metrics.rmsVoltage, 10 / Math.SQRT2, 0.05, 'Sine wave RMS');

// 12. Local Rule-Based Tutor
const t1 = askLocalTutor('Calculate current for V=12, R=470');
assert.equal(t1.supported, true);
assert.ok(t1.calculatedResult?.includes('0.025532'));
const t2 = askLocalTutor('What is the weather in Tokyo tomorrow?');
assert.equal(t2.supported, false);

// 13. LED Circuit forward bias (9V, 330Ω, Vf=2V => ~21.1mA conducting)
const ledPreset = CIRCUIT_PRESETS.find((p) => p.id === 'led_circuit')!;
const ledRes = solveDcMna(ledPreset.circuit);
assert.equal(ledRes.valid, true, 'LED circuit should be valid');
const ledBranch = ledRes.branches.find((b) => b.label === 'LED1')!;
assert.equal(ledBranch.state, 'conducting', 'LED should be forward-biased');
close(ledBranch.current, (9 - 2) / 331, 5e-4, 'LED forward current');

// 14. LED Reverse-bias (flipped diode => 0mA reverse)
const revLedCircuit = {
  components: [
    { id: 'bat1', type: 'battery' as const, label: 'BAT1', value: 9, unit: 'V', position: { x: 0, y: 0 } },
    { id: 'r1', type: 'resistor' as const, label: 'R1', value: 330, unit: 'Ω', position: { x: 100, y: 0 } },
    { id: 'led1', type: 'led' as const, label: 'LED1', value: 2, unit: 'V', forwardVoltage: 2, position: { x: 200, y: 0 } },
    { id: 'g1', type: 'ground' as const, label: 'GND', value: 0, unit: 'V', position: { x: 300, y: 0 } },
  ],
  connections: [
    { id: 'e1', source: 'bat1', sourceHandle: 'b', target: 'r1', targetHandle: 'a' },
    { id: 'e2', source: 'r1', sourceHandle: 'b', target: 'led1', targetHandle: 'b' }, // cathode connected to +
    { id: 'e3', source: 'led1', sourceHandle: 'a', target: 'g1', targetHandle: 'g' },
    { id: 'e4', source: 'bat1', sourceHandle: 'a', target: 'g1', targetHandle: 'g' },
  ],
};
const revLedRes = solveDcMna(revLedCircuit);
assert.equal(revLedRes.valid, true);
assert.equal(revLedRes.branches.find((b) => b.label === 'LED1')?.state, 'reverse', 'Reversed LED should block');
close(revLedRes.branches.find((b) => b.label === 'R1')!.current, 0, 1e-5, 'Reversed LED current ~0');

// 15. Fuse intact vs blown
const fuseBase = {
  components: [
    { id: 'v1', type: 'dc_source' as const, label: 'V1', value: 10, unit: 'V', position: { x: 0, y: 0 } },
    { id: 'f1', type: 'fuse' as const, label: 'F1', value: 1, unit: 'A', blown: false, position: { x: 100, y: 0 } },
    { id: 'r1', type: 'resistor' as const, label: 'R1', value: 100, unit: 'Ω', position: { x: 200, y: 0 } },
    { id: 'g1', type: 'ground' as const, label: 'GND', value: 0, unit: 'V', position: { x: 300, y: 0 } },
  ],
  connections: [
    { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'f1', targetHandle: 'a' },
    { id: 'e2', source: 'f1', sourceHandle: 'b', target: 'r1', targetHandle: 'a' },
    { id: 'e3', source: 'r1', sourceHandle: 'b', target: 'g1', targetHandle: 'g' },
    { id: 'e4', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g' },
  ],
};
const fuseOk = solveDcMna(fuseBase);
close(fuseOk.branches.find((b) => b.label === 'R1')!.current, 0.1, 1e-3, 'Intact fuse current');
const fuseBlown = solveDcMna({
  ...fuseBase,
  components: fuseBase.components.map((c) => (c.id === 'f1' ? { ...c, blown: true } : c)),
});
close(fuseBlown.branches.find((b) => b.label === 'R1')!.current, 0, 1e-5, 'Blown fuse blocks current');

// 16. DC Current Source (10 mA into 1 kΩ => 10 V)
const csRes = solveDcMna({
  components: [
    { id: 'i1', type: 'dc_current_source', label: 'I1', value: 10, unit: 'mA', position: { x: 0, y: 0 } },
    { id: 'r1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 100, y: 0 } },
    { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 200, y: 0 } },
  ],
  connections: [
    { id: 'e1', source: 'i1', sourceHandle: 'b', target: 'r1', targetHandle: 'a' },
    { id: 'e2', source: 'r1', sourceHandle: 'b', target: 'g1', targetHandle: 'g' },
    { id: 'e3', source: 'i1', sourceHandle: 'a', target: 'g1', targetHandle: 'g' },
  ],
});
assert.equal(csRes.valid, true);
close(Math.abs(csRes.branches.find((b) => b.label === 'R1')!.voltageDrop), 10, 1e-2, 'Current source drop');

// 17. Validation reports visual-only IC blocks honestly
const visVal = validateCircuitTopology({
  components: [
    { id: 'v1', type: 'dc_source', label: 'V1', value: 5, unit: 'V', position: { x: 0, y: 0 } },
    { id: 'u1', type: 'timer_555', label: 'IC1', value: 1, unit: 'kHz', position: { x: 100, y: 0 } },
    { id: 'r1', type: 'resistor', label: 'R1', value: 1, unit: 'kΩ', position: { x: 200, y: 0 } },
    { id: 'g1', type: 'ground', label: 'GND', value: 0, unit: 'V', position: { x: 300, y: 0 } },
  ],
  connections: [
    { id: 'e1', source: 'v1', sourceHandle: 'b', target: 'r1', targetHandle: 'a' },
    { id: 'e2', source: 'r1', sourceHandle: 'b', target: 'g1', targetHandle: 'g' },
    { id: 'e3', source: 'v1', sourceHandle: 'a', target: 'g1', targetHandle: 'g' },
  ],
});
assert.ok((visVal.unsupportedComponents ?? []).length > 0, 'Should report unsupported visual-only 555 timer');

// 18. Digital Logic Engine — AND, XOR, Half Adder Truth Tables
const andRes = simulateDigitalCircuit(CIRCUIT_PRESETS.find((p) => p.id === 'and_gate')!.circuit);
assert.equal(andRes.truthTable.rows.length, 4);
assert.deepEqual(andRes.truthTable.rows.map((r) => r.outVals[0]), [0, 0, 0, 1], 'AND truth table');

const xorRes = simulateDigitalCircuit(CIRCUIT_PRESETS.find((p) => p.id === 'xor_gate')!.circuit);
assert.deepEqual(xorRes.truthTable.rows.map((r) => r.outVals[0]), [0, 1, 1, 0], 'XOR truth table');

const haRes = simulateDigitalCircuit(CIRCUIT_PRESETS.find((p) => p.id === 'half_adder')!.circuit);
assert.deepEqual(haRes.truthTable.rows.map((r) => r.outVals), [[0, 0], [1, 0], [1, 0], [0, 1]], 'Half adder truth table');

// 19. JK Flip-Flop toggle (J=1, K=1) & 2-Bit Counter stepping
const jkPreset = CIRCUIT_PRESETS.find((p) => p.id === 'jk_flip_flop')!;
const jk0 = simulateDigitalCircuit(jkPreset.circuit, {}, false);
assert.equal(jk0.pinStates['jk1:out'], 0);
const jk1 = simulateDigitalCircuit(jkPreset.circuit, jk0.nextMemory, true);
assert.equal(jk1.pinStates['jk1:out'], 1, 'JK FF toggles 0 -> 1');
const jk2 = simulateDigitalCircuit(jkPreset.circuit, jk1.nextMemory, true);
assert.equal(jk2.pinStates['jk1:out'], 0, 'JK FF toggles 1 -> 0');

const counterCircuit = {
  components: [
    { id: 'clk', type: 'clock_input' as const, label: 'CLK', value: 1, unit: 'Hz', logicState: 0 as const, position: { x: 0, y: 0 } },
    { id: 'cnt', type: 'counter_2bit' as const, label: 'CNT1', value: 0, unit: '', position: { x: 100, y: 0 } },
  ],
  connections: [{ id: 'e1', source: 'clk', sourceHandle: 'out', target: 'cnt', targetHandle: 'clk' }],
};
let cMem = {};
const seq: number[] = [];
for (let step = 0; step < 5; step++) {
  const cr = simulateDigitalCircuit(counterCircuit, cMem, step > 0);
  cMem = cr.nextMemory;
  seq.push((cr.pinStates['cnt:outn'] << 1) | cr.pinStates['cnt:out']);
}
assert.deepEqual(seq, [0, 1, 2, 3, 0], '2-bit counter cycles 0->1->2->3->0');

console.log('ALL 19 ELECTROMIND AI ANALOG, SEMICONDUCTOR & DIGITAL TESTS PASSED');
