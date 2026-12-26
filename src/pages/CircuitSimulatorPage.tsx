import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Play } from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { PlotlyChart } from '../components/PlotlyChart';
import { CIRCUIT_PRESETS } from '../services/circuitPresets';
import {
  extractApiError,
  simulateAc,
  simulateDc,
  simulateTransient,
} from '../services/api';
import type {
  AcSimulationResult,
  CircuitJSON,
  DcSimulationResult,
  TransientSimulationResult,
} from '../types/electronics';

type SimMode = 'dc' | 'rc' | 'rl' | 'rlc' | 'ac';

export function CircuitSimulatorPage() {
  const location = useLocation();
  const routeState = (location.state as {
    mode?: SimMode;
    circuit?: CircuitJSON;
    circuitId?: number | null;
    circuitName?: string;
  } | null) ?? null;

  const [mode, setMode] = useState<SimMode>(routeState?.mode ?? 'dc');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // DC MNA state
  const [activeCircuitName, setActiveCircuitName] = useState(
    routeState?.circuitName ?? CIRCUIT_PRESETS[0].name
  );
  const [activeCircuit, setActiveCircuit] = useState<CircuitJSON>(
    routeState?.circuit ?? CIRCUIT_PRESETS[0].circuit
  );
  const [dcResult, setDcResult] = useState<DcSimulationResult | null>(null);

  // Transient params
  const [trR, setTrR] = useState(1000);
  const [trC, setTrC] = useState(1); // µF
  const [trL, setTrL] = useState(100); // mH
  const [trVs, setTrVs] = useState(10);
  const [trDurationMs, setTrDurationMs] = useState(6);
  const [trSamples, setTrSamples] = useState(320);
  const [trMode, setTrMode] = useState<'charge' | 'discharge'>('charge');
  const [trResult, setTrResult] = useState<TransientSimulationResult | null>(null);

  // AC Sweep params
  const [acTopology, setAcTopology] = useState<'series_rlc' | 'parallel_rlc' | 'rc_lowpass' | 'rc_highpass'>('series_rlc');
  const [acR, setAcR] = useState(100);
  const [acL, setAcL] = useState(10); // mH
  const [acC, setAcC] = useState(1); // µF
  const [acVin, setAcVin] = useState(5);
  const [acStart, setAcStart] = useState(100);
  const [acEnd, setAcEnd] = useState(20000);
  const [acResult, setAcResult] = useState<AcSimulationResult | null>(null);

  const runDc = async (circuit: CircuitJSON = activeCircuit) => {
    setLoading(true);
    setError('');
    try {
      const res = await simulateDc(circuit, routeState?.circuitId ?? null);
      setDcResult(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const runTransientSim = async (kind: 'rc' | 'rl' | 'rlc') => {
    setLoading(true);
    setError('');
    try {
      const res = await simulateTransient({
        circuitType: kind,
        resistance: trR,
        capacitance: kind !== 'rl' ? trC * 1e-6 : undefined,
        inductance: kind !== 'rc' ? trL * 1e-3 : undefined,
        sourceVoltage: trVs,
        duration: trDurationMs * 1e-3,
        samples: trSamples,
        mode: trMode,
      });
      setTrResult(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const runAcSim = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await simulateAc({
        topology: acTopology,
        resistance: acR,
        inductance: acL * 1e-3,
        capacitance: acC * 1e-6,
        inputVoltage: acVin,
        startFreq: acStart,
        endFreq: acEnd,
        points: 260,
      });
      setAcResult(res);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'dc') {
      runDc(activeCircuit);
    } else if (mode === 'rc' || mode === 'rl' || mode === 'rlc') {
      runTransientSim(mode);
    } else {
      runAcSim();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const trChartData = useMemo(() => {
    if (!trResult) return [];
    const timeMs = trResult.time.map((t) => t * 1000);
    if (trResult.circuitType === 'rl') {
      return [
        { x: timeMs, y: trResult.current.map((i) => i * 1000), name: 'Current i(t) [mA]', type: 'scatter', mode: 'lines', line: { color: '#06b6d4', width: 2.5 } },
        { x: timeMs, y: trResult.voltage, name: 'Resistor Vr(t) [V]', type: 'scatter', mode: 'lines', line: { color: '#3b82f6', width: 2 } },
        { x: timeMs, y: trResult.inductorVoltage ?? [], name: 'Inductor Vl(t) [V]', type: 'scatter', mode: 'lines', line: { color: '#f59e0b', width: 1.8, dash: 'dash' } },
      ];
    }
    return [
      { x: timeMs, y: trResult.sourceVoltage, name: 'Source Vs [V]', type: 'scatter', mode: 'lines', line: { color: '#475569', width: 1.5, dash: 'dash' } },
      { x: timeMs, y: trResult.voltage, name: 'Capacitor Vc(t) [V]', type: 'scatter', mode: 'lines', line: { color: '#06b6d4', width: 2.5 } },
      { x: timeMs, y: trResult.current.map((i) => i * 1000), name: 'Current i(t) [mA]', type: 'scatter', mode: 'lines', line: { color: '#3b82f6', width: 1.8 } },
    ];
  }, [trResult]);

  const trLayout = useMemo(
    () => ({
      xaxis: { title: 'Time (ms)', gridcolor: '#1e293b' },
      yaxis: { title: 'Voltage (V) / Current (mA)', gridcolor: '#1e293b' },
    }),
    []
  );

  const acGainData = useMemo(() => {
    if (!acResult) return [];
    return [
      {
        x: acResult.frequency,
        y: acResult.gainDb,
        name: 'Gain |H(jω)| (dB)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#06b6d4', width: 2.4 },
      },
    ];
  }, [acResult]);

  const acImpedanceData = useMemo(() => {
    if (!acResult) return [];
    return [
      {
        x: acResult.frequency,
        y: acResult.impedanceMag,
        name: '|Z(jω)| (Ω)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#3b82f6', width: 2.4 },
      },
    ];
  }, [acResult]);

  const acGainLayout = useMemo(
    () => ({
      xaxis: { type: 'log', title: 'Frequency (Hz)', gridcolor: '#1e293b' },
      yaxis: { title: 'Gain (dB)', gridcolor: '#1e293b' },
    }),
    []
  );

  const acZLayout = useMemo(
    () => ({
      xaxis: { type: 'log', title: 'Frequency (Hz)', gridcolor: '#1e293b' },
      yaxis: { title: 'Impedance |Z| (Ω)', gridcolor: '#1e293b' },
    }),
    []
  );

  return (
    <AppShell
      title="Circuit Simulator"
      subtitle="Genuine Modified Nodal Analysis (DC), RK4 transient integration, and complex AC sweeps"
    >
      {/* Mode Selector Tabs */}
      <div className="mb-6 flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#0D1322] p-1 w-fit">
        {[
          { id: 'dc', label: 'DC MNA Operating Point' },
          { id: 'rc', label: 'RC Transient' },
          { id: 'rl', label: 'RL Transient' },
          { id: 'rlc', label: 'RLC Transient' },
          { id: 'ac', label: 'AC Frequency Response' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setMode(tab.id as SimMode)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              mode === tab.id
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* ---------------- DC MNA MODE ---------------- */}
      {mode === 'dc' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <p className="text-xs text-slate-400">Active Schematic</p>
                <p className="text-sm font-semibold text-white">{activeCircuitName}</p>
              </div>
              <select
                value=""
                onChange={(e) => {
                  const found = CIRCUIT_PRESETS.find((p) => p.id === e.target.value);
                  if (found) {
                    setActiveCircuit(found.circuit);
                    setActiveCircuitName(found.name);
                    runDc(found.circuit);
                  }
                }}
                className="rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
              >
                <option value="" disabled>
                  Switch preset circuit…
                </option>
                {CIRCUIT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => runDc(activeCircuit)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              <Play className="h-3.5 w-3.5" />
              {loading ? 'Solving MNA…' : 'Run DC Analysis'}
            </button>
          </div>

          {dcResult && !dcResult.valid && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-5 text-xs text-rose-200 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-rose-300">
                <AlertTriangle className="h-4 w-4" />
                Circuit topology cannot be solved
              </div>
              {dcResult.errors.map((err, i) => (
                <p key={i}>• {err}</p>
              ))}
            </div>
          )}

          {dcResult && dcResult.valid && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
                  <p className="text-xs text-slate-400">Solver Status</p>
                  <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    Converged (MNA Exact)
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
                  <p className="text-xs text-slate-400">Total Source Power</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                    {(dcResult.totalSourcePower * 1000).toFixed(3)}{' '}
                    <span className="text-xs text-cyan-400">mW</span>
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
                  <p className="text-xs text-slate-400">Total Dissipated Power</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
                    {(dcResult.totalDissipatedPower * 1000).toFixed(3)}{' '}
                    <span className="text-xs text-cyan-400">mW</span>
                  </p>
                </div>
              </div>

              {dcResult.warnings.length > 0 && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 space-y-1">
                  {dcResult.warnings.map((w, i) => (
                    <p key={i}>• {w}</p>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0D1322] p-5">
                  <h2 className="font-display text-base font-semibold text-white mb-4">Node Voltages</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2 pr-3 font-medium">Node</th>
                          <th className="py-2 pr-3 font-medium text-right">Voltage (V)</th>
                          <th className="py-2 font-medium">Connected Terminals</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {dcResult.nodeVoltages.map((n) => (
                          <tr key={n.nodeId}>
                            <td className="py-2.5 pr-3 font-mono font-medium text-cyan-300">{n.nodeId}</td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white">
                              {n.voltage.toFixed(4)}
                            </td>
                            <td className="py-2.5 font-mono text-[11px] text-slate-400">
                              {n.terminals.join(', ')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1322] p-5">
                  <h2 className="font-display text-base font-semibold text-white mb-4">Branch Currents & Power</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2 pr-3 font-medium">Part</th>
                          <th className="py-2 pr-3 font-medium">Value</th>
                          <th className="py-2 pr-3 font-medium">Nodes</th>
                          <th className="py-2 pr-3 font-medium text-right">V drop (V)</th>
                          <th className="py-2 pr-3 font-medium text-right">I (mA)</th>
                          <th className="py-2 font-medium text-right">P (mW)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {dcResult.branches.map((b) => (
                          <tr key={b.componentId}>
                            <td className="py-2.5 pr-3 font-medium text-white">{b.label}</td>
                            <td className="py-2.5 pr-3 font-mono text-slate-300">{b.valueDisplay}</td>
                            <td className="py-2.5 pr-3 font-mono text-slate-400">
                              {b.nodeA} → {b.nodeB}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-200">
                              {b.voltageDrop.toFixed(4)}
                            </td>
                            <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-cyan-300">
                              {(b.current * 1000).toFixed(4)}
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-slate-200">
                              {(b.power * 1000).toFixed(3)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ---------------- TRANSIENT MODES ---------------- */}
      {(mode === 'rc' || mode === 'rl' || mode === 'rlc') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">
              {mode.toUpperCase()} Transient Parameters
            </h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Resistance R (Ω)</label>
              <input
                type="number"
                min="1"
                value={trR}
                onChange={(e) => setTrR(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
              />
            </div>

            {mode !== 'rl' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Capacitance C (µF)</label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  value={trC}
                  onChange={(e) => setTrC(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            )}

            {mode !== 'rc' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Inductance L (mH)</label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={trL}
                  onChange={(e) => setTrL(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Source Vs (V)</label>
                <input
                  type="number"
                  step="any"
                  value={trVs}
                  onChange={(e) => setTrVs(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Duration (ms)</label>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  value={trDurationMs}
                  onChange={(e) => setTrDurationMs(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            </div>

            {mode !== 'rlc' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">Response Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['charge', 'discharge'] as const).map((m) => (
                    <button
                      key={m}
                      onClick={() => setTrMode(m)}
                      className={`rounded-lg border py-2 text-xs font-medium capitalize ${
                        trMode === m
                          ? 'border-blue-500 bg-blue-600/20 text-white'
                          : 'border-slate-700 bg-[#070B14] text-slate-400'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1">Samples: {trSamples}</label>
              <input
                type="range"
                min="80"
                max="800"
                value={trSamples}
                onChange={(e) => setTrSamples(Number(e.target.value))}
                className="w-full accent-blue-500"
              />
            </div>

            <button
              onClick={() => runTransientSim(mode)}
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {loading ? 'Integrating ODE…' : `Run ${mode.toUpperCase()} Simulation`}
            </button>
          </div>

          <div className="lg:col-span-8 space-y-5">
            {trResult && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {Object.entries(trResult.metrics).slice(0, 4).map(([key, m]) => (
                    <div key={key} className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                      <p className="text-[11px] text-slate-400">{m.label}</p>
                      <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                        {m.value} <span className="text-xs text-cyan-400">{m.unit}</span>
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-cyan-300">{trResult.formula}</span>
                    {trResult.regime && (
                      <span className="text-xs font-medium text-amber-300">{trResult.regime}</span>
                    )}
                  </div>
                  <PlotlyChart data={trChartData} layout={trLayout} height={360} />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ---------------- AC SWEEP MODE ---------------- */}
      {mode === 'ac' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">AC Sweep Parameters</h2>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Topology</label>
              <select
                value={acTopology}
                onChange={(e) => setAcTopology(e.target.value as typeof acTopology)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 text-sm text-white"
              >
                <option value="series_rlc">Series RLC</option>
                <option value="parallel_rlc">Parallel RLC</option>
                <option value="rc_lowpass">RC Low-Pass</option>
                <option value="rc_highpass">RC High-Pass</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Resistance R (Ω)</label>
                <input
                  type="number"
                  value={acR}
                  onChange={(e) => setAcR(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Input Vin (V)</label>
                <input
                  type="number"
                  value={acVin}
                  onChange={(e) => setAcVin(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Inductance L (mH)</label>
                <input
                  type="number"
                  step="any"
                  value={acL}
                  onChange={(e) => setAcL(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Capacitance C (µF)</label>
                <input
                  type="number"
                  step="any"
                  value={acC}
                  onChange={(e) => setAcC(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Start Freq (Hz)</label>
                <input
                  type="number"
                  min="1"
                  value={acStart}
                  onChange={(e) => setAcStart(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">End Freq (Hz)</label>
                <input
                  type="number"
                  min="10"
                  value={acEnd}
                  onChange={(e) => setAcEnd(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
                />
              </div>
            </div>

            <button
              onClick={runAcSim}
              disabled={loading}
              className="w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
            >
              {loading ? 'Sweeping…' : 'Run AC Frequency Sweep'}
            </button>
          </div>

          <div className="lg:col-span-8 space-y-5">
            {acResult && (
              <>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {Object.entries(acResult.metrics).map(([key, m]) => (
                    <div key={key} className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                      <p className="text-[11px] text-slate-400">{m.label}</p>
                      <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">
                        {m.value} <span className="text-xs text-cyan-400">{m.unit}</span>
                      </p>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
                  <p className="font-mono text-xs text-cyan-300">{acResult.formula}</p>
                  <PlotlyChart data={acGainData} layout={acGainLayout} height={260} />
                  <PlotlyChart data={acImpedanceData} layout={acZLayout} height={260} />
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
