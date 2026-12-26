import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../layouts/AppShell';
import { PlotlyChart } from '../components/PlotlyChart';
import { fetchWaveform } from '../services/api';
import type { WaveformResult } from '../types/electronics';

export function WaveformStudioPage() {
  const [waveformType, setWaveformType] = useState<'sine' | 'square' | 'triangle' | 'sawtooth'>('sine');
  const [amplitude, setAmplitude] = useState(5);
  const [frequency, setFrequency] = useState(1000);
  const [phaseDeg, setPhaseDeg] = useState(0);
  const [durationMs, setDurationMs] = useState(3);
  const [samples, setSamples] = useState(400);
  const [dcOffset, setDcOffset] = useState(0);
  const [compareEnabled, setCompareEnabled] = useState(true);
  const [comparePhaseDeg, setComparePhaseDeg] = useState(90);

  const [result, setResult] = useState<WaveformResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchWaveform({
        waveformType,
        amplitude,
        frequency,
        phaseDeg,
        duration: durationMs * 1e-3,
        samples,
        dcOffset,
        compareEnabled,
        comparePhaseDeg,
      })
        .then(setResult)
        .catch(() => {});
    }, 100);
    return () => clearTimeout(timer);
  }, [waveformType, amplitude, frequency, phaseDeg, durationMs, samples, dcOffset, compareEnabled, comparePhaseDeg]);

  const chartData = useMemo(() => {
    if (!result) return [];
    const timeMs = result.time.map((t) => t * 1000);
    const traces: Record<string, unknown>[] = [
      {
        x: timeMs,
        y: result.channelA,
        name: `CH1 · ${waveformType.toUpperCase()} (${amplitude} Vp, ${phaseDeg}°)`,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#06b6d4', width: 2.5 },
      },
    ];
    if (result.channelB) {
      traces.push({
        x: timeMs,
        y: result.channelB,
        name: `CH2 · REF SINE (${comparePhaseDeg}°)`,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#f59e0b', width: 1.8, dash: 'dash' },
      });
    }
    return traces;
  }, [result, waveformType, amplitude, phaseDeg, comparePhaseDeg]);

  const chartLayout = useMemo(
    () => ({
      xaxis: { title: 'Time (ms)', gridcolor: '#1e293b' },
      yaxis: { title: 'Voltage (V)', gridcolor: '#1e293b' },
    }),
    []
  );

  return (
    <AppShell
      title="Waveform Studio"
      subtitle="Interactive multi-channel signal generator and oscilloscope readout"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0D1322] p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">Signal Controls</h2>

          <div className="grid grid-cols-2 gap-2">
            {(['sine', 'square', 'triangle', 'sawtooth'] as const).map((w) => (
              <button
                key={w}
                onClick={() => setWaveformType(w)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium capitalize transition-colors ${
                  waveformType === w
                    ? 'border-blue-500 bg-blue-600/20 text-white'
                    : 'border-slate-700 bg-[#070B14] text-slate-400 hover:text-slate-100'
                }`}
              >
                {w} Wave
              </button>
            ))}
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Amplitude (Vp)</span>
              <span className="font-mono text-cyan-400">{amplitude} V</span>
            </div>
            <input type="range" min="0.5" max="24" step="0.5" value={amplitude} onChange={(e) => setAmplitude(Number(e.target.value))} className="w-full accent-blue-500" />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Frequency (Hz)</span>
              <span className="font-mono text-cyan-400">{frequency} Hz</span>
            </div>
            <input type="range" min="50" max="5000" step="50" value={frequency} onChange={(e) => setFrequency(Number(e.target.value))} className="w-full accent-blue-500" />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">Phase Shift (°)</span>
              <span className="font-mono text-cyan-400">{phaseDeg}°</span>
            </div>
            <input type="range" min="-180" max="180" step="5" value={phaseDeg} onChange={(e) => setPhaseDeg(Number(e.target.value))} className="w-full accent-blue-500" />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400">DC Offset (V)</span>
              <span className="font-mono text-cyan-400">{dcOffset} V</span>
            </div>
            <input type="range" min="-10" max="10" step="0.5" value={dcOffset} onChange={(e) => setDcOffset(Number(e.target.value))} className="w-full accent-blue-500" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Duration (ms)</label>
              <input type="number" min="0.2" max="50" step="0.2" value={durationMs} onChange={(e) => setDurationMs(Number(e.target.value))} className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-sm text-white" />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Samples</label>
              <input type="number" min="60" max="1500" step="20" value={samples} onChange={(e) => setSamples(Number(e.target.value))} className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 py-1.5 font-mono text-sm text-white" />
            </div>
          </div>

          <div className="pt-2 border-t border-slate-800 space-y-2">
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={compareEnabled}
                onChange={(e) => setCompareEnabled(e.target.checked)}
                className="accent-blue-500"
              />
              Show CH2 Reference Sine (Phase Comparison)
            </label>
            {compareEnabled && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-slate-400">CH2 Phase (°)</span>
                  <span className="font-mono text-amber-400">{comparePhaseDeg}°</span>
                </div>
                <input type="range" min="-180" max="180" step="5" value={comparePhaseDeg} onChange={(e) => setComparePhaseDeg(Number(e.target.value))} className="w-full accent-amber-500" />
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-8 space-y-5">
          {result && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { label: 'Peak Voltage (Vp)', val: result.metrics.peakVoltage, unit: 'V' },
                { label: 'Peak-to-Peak (Vpp)', val: result.metrics.peakToPeakVoltage, unit: 'V' },
                { label: 'RMS Voltage (Vrms)', val: result.metrics.rmsVoltage, unit: 'V' },
                { label: 'Frequency', val: result.metrics.frequency, unit: 'Hz' },
                { label: 'Time Period (T)', val: (result.metrics.period * 1000).toFixed(4), unit: 'ms' },
                { label: 'Phase Difference', val: result.metrics.phaseDifference, unit: '°' },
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

          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
            <PlotlyChart data={chartData} layout={chartLayout} height={390} />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
