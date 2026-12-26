import assert from 'node:assert/strict';
import {
  analyzeFilter,
  generateWaveform,
  runCalculator,
  solveAcFrequencyResponse,
  solveDcMna,
  solveTransient,
} from '../server/simulation/engine.ts';
import { askLocalTutor } from '../server/services/tutor.ts';
import { CIRCUIT_PRESETS } from '../src/services/circuitPresets.ts';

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

// 6. DC MNA Solver — Voltage Divider (12V, 1k, 2k => node N2 = 8.00V, I = 4mA)
const vdCircuit = CIRCUIT_PRESETS[0].circuit;
const vdRes = solveDcMna(vdCircuit);
assert.equal(vdRes.valid, true, 'Voltage divider should be valid');
const r2Branch = vdRes.branches.find((b) => b.label === 'R2')!;
close(r2Branch.voltageDrop, 8.0, 1e-4, 'MNA R2 voltage drop');
close(r2Branch.current, 0.004, 1e-6, 'MNA divider current');
close(vdRes.totalSourcePower, vdRes.totalDissipatedPower, 1e-6, 'Power conservation');

// 7. DC MNA Solver — Series-Parallel Network (10V, R1=100, R2=200||R3=200 => Req=200, I=50mA)
const spRes = solveDcMna(CIRCUIT_PRESETS[1].circuit);
assert.equal(spRes.valid, true, 'Series-parallel should be valid');
const r1Branch = spRes.branches.find((b) => b.label === 'R1')!;
close(r1Branch.current, 0.05, 1e-5, 'MNA R1 total current');
close(r1Branch.voltageDrop, 5.0, 1e-4, 'MNA R1 voltage drop');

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

console.log('ALL 12 ELECTROMIND AI MATH & SOLVER TESTS PASSED');
