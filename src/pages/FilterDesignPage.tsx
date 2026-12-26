import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../layouts/AppShell';
import { PlotlyChart } from '../components/PlotlyChart';
import { fetchFilterAnalysis } from '../services/api';
import type { FilterAnalysisResult } from '../types/electronics';

export function FilterDesignPage() {
  const [filterType, setFilterType] = useState<'lowpass' | 'highpass'>('lowpass');
  const [resistance, setResistance] = useState(1000);
  const [capacitanceUf, setCapacitanceUf] = useState(0.1);
  const [testFrequency, setTestFrequency] = useState(1000);
  const [result, setResult] = useState<FilterAnalysisResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (resistance <= 0 || capacitanceUf <= 0 || testFrequency <= 0) return;
      fetchFilterAnalysis({
        filterType,
        resistance,
        capacitance: capacitanceUf * 1e-6,
        testFrequency,
        points: 240,
      })
        .then(setResult)
        .catch(() => {});
    }, 100);
    return () => clearTimeout(timer);
  }, [filterType, resistance, capacitanceUf, testFrequency]);

  const magData = useMemo(() => {
    if (!result) return [];
    return [
      {
        x: result.frequency,
        y: result.magnitudeDb,
        name: 'Magnitude Response (dB)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#06b6d4', width: 2.5 },
      },
      {
        x: [result.cutoffFrequency, result.cutoffFrequency],
        y: [Math.min(...result.magnitudeDb) - 2, 2],
        name: `fc = ${result.cutoffFrequency.toFixed(1)} Hz (−3 dB)`,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#f59e0b', width: 1.5, dash: 'dash' },
      },
    ];
  }, [result]);

  const phaseData = useMemo(() => {
    if (!result) return [];
    return [
      {
        x: result.frequency,
        y: result.phaseDeg,
        name: 'Phase Response (°)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#3b82f6', width: 2.5 },
      },
      {
        x: [result.cutoffFrequency, result.cutoffFrequency],
        y: filterType === 'lowpass' ? [-90, 0] : [0, 90],
        name: `fc (${result.filterType === 'lowpass' ? '-45°' : '+45°'})`,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#f59e0b', width: 1.5, dash: 'dash' },
      },
    ];
  }, [result, filterType]);

  const magLayout = useMemo(
    () => ({
      xaxis: { type: 'log', title: 'Frequency (Hz)', gridcolor: '#1e293b' },
      yaxis: { title: 'Magnitude (dB)', gridcolor: '#1e293b' },
    }),
    []
  );

  const phaseLayout = useMemo(
    () => ({
      xaxis: { type: 'log', title: 'Frequency (Hz)', gridcolor: '#1e293b' },
      yaxis: { title: 'Phase (degrees)', gridcolor: '#1e293b' },
    }),
    []
  );

  return (
    <AppShell
      title="Filter Design Studio"
      subtitle="First-order passive RC low-pass and high-pass Bode magnitude & phase analyzer"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">Filter Configuration</h2>

            <div className="grid grid-cols-2 gap-2">
              {([
                { id: 'lowpass', label: 'RC Low-Pass' },
                { id: 'highpass', label: 'RC High-Pass' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  onClick={() => setFilterType(item.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    filterType === item.id
                      ? 'border-blue-500 bg-blue-600/20 text-white'
                      : 'border-slate-700 bg-[#070B14] text-slate-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Resistance R (Ω)</label>
              <input
                type="number"
                min="1"
                value={resistance}
                onChange={(e) => setResistance(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Capacitance C (µF)</label>
              <input
                type="number"
                min="0.001"
                step="any"
                value={capacitanceUf}
                onChange={(e) => setCapacitanceUf(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Test Frequency f (Hz)</label>
              <input
                type="number"
                min="1"
                value={testFrequency}
                onChange={(e) => setTestFrequency(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-2 font-mono text-sm text-white"
              />
            </div>
          </div>

          {result && (
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-3">
              <h3 className="text-xs font-semibold text-slate-300">Analytical Steps</h3>
              <p className="font-mono text-[11px] text-cyan-300">{result.formula}</p>
              <ul className="space-y-1.5 text-xs text-slate-300">
                {result.steps.map((s, i) => (
                  <li key={i} className="rounded-md bg-[#070B14] px-3 py-2 border border-slate-800/80">
                    <span className="text-slate-400">{s.label}:</span>{' '}
                    <span className="font-mono text-slate-100">{s.expression}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-8 space-y-5">
          {result && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Cutoff Frequency (fc)', val: result.cutoffFrequency.toFixed(2), unit: 'Hz' },
                { label: 'Gain at f_test', val: result.gainAtTest.toFixed(4), unit: 'V/V' },
                { label: 'Magnitude at f_test', val: result.gainDbAtTest.toFixed(2), unit: 'dB' },
                { label: 'Phase at f_test', val: result.phaseAtTest.toFixed(2), unit: '°' },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-slate-800 bg-[#0D1322] p-4">
                  <p className="text-xs text-slate-400">{m.label}</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
                    {m.val} <span className="text-xs text-cyan-400">{m.unit}</span>
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Bode Magnitude Plot</h2>
            <PlotlyChart data={magData} layout={magLayout} height={260} />
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-white">Bode Phase Plot</h2>
            <PlotlyChart data={phaseData} layout={phaseLayout} height={250} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
