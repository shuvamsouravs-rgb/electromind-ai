import { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../layouts/AppShell';
import { PlotlyChart } from '../components/PlotlyChart';
import { GlassPanel } from '../components/GlassUI';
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
        line: { color: '#38BDF8', width: 2.6 },
      },
    ];
    if (result.channelB) {
      traces.push({
        x: timeMs,
        y: result.channelB,
        name: `CH2 · REF SINE (${comparePhaseDeg}°)`,
        type: 'scatter',
        mode: 'lines',
        line: { color: '#F472D0', width: 2, dash: 'dash' },
      });
    }
    return traces;
  }, [result, waveformType, amplitude, phaseDeg, comparePhaseDeg]);

  const chartLayout = useMemo(
    () => ({
      xaxis: { title: 'Time (ms)', gridcolor: 'rgba(196, 181, 253, 0.14)' },
      yaxis: { title: 'Voltage (V)', gridcolor: 'rgba(196, 181, 253, 0.14)' },
    }),
    []
  );

  return (
    <AppShell
      title="Waveform Studio"
      subtitle="Interactive multi-channel signal generator and translucent digital oscilloscope"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassPanel variant="dark-strong" className="lg:col-span-4 p-5 sm:p-6 space-y-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cyan-300">
              CH1 Function Generator
            </p>
            <h2 className="mt-0.5 font-display text-base font-semibold text-white">Signal Controls</h2>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(['sine', 'square', 'triangle', 'sawtooth'] as const).map((w) => (
              <button
                key={w}
                onClick={() => setWaveformType(w)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-all ${
                  waveformType === w
                    ? 'border-cyan-300/60 bg-gradient-to-r from-[#8B5CF6]/35 to-[#38BDF8]/25 text-white shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                    : 'border-violet-300/18 bg-[#120826]/65 text-violet-200/75 hover:border-violet-300/40 hover:text-white'
                }`}
              >
                {w} Wave
              </button>
            ))}
          </div>

          <div className="space-y-3.5 pt-1">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-violet-200/80">Amplitude (Vp)</span>
                <span className="font-mono tabular-nums text-cyan-300">{amplitude} V</span>
              </div>
              <input type="range" min="0.5" max="24" step="0.5" value={amplitude} onChange={(e) => setAmplitude(Number(e.target.value))} className="w-full accent-[#38BDF8]" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-violet-200/80">Frequency (Hz)</span>
                <span className="font-mono tabular-nums text-violet-200">{frequency} Hz</span>
              </div>
              <input type="range" min="50" max="5000" step="50" value={frequency} onChange={(e) => setFrequency(Number(e.target.value))} className="w-full accent-[#A855F7]" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-violet-200/80">Phase Shift (°)</span>
                <span className="font-mono tabular-nums text-cyan-300">{phaseDeg}°</span>
              </div>
              <input type="range" min="-180" max="180" step="5" value={phaseDeg} onChange={(e) => setPhaseDeg(Number(e.target.value))} className="w-full accent-[#38BDF8]" />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-violet-200/80">DC Offset (V)</span>
                <span className="font-mono tabular-nums text-violet-200">{dcOffset} V</span>
              </div>
              <input type="range" min="-10" max="10" step="0.5" value={dcOffset} onChange={(e) => setDcOffset(Number(e.target.value))} className="w-full accent-[#A855F7]" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs text-violet-200/80 mb-1">Duration (ms)</label>
              <input type="number" min="0.2" max="50" step="0.2" value={durationMs} onChange={(e) => setDurationMs(Number(e.target.value))} className="w-full rounded-xl border border-violet-300/20 bg-[#110724]/80 px-3 py-1.5 font-mono text-sm tabular-nums text-white focus:border-cyan-300 focus:outline-none" />
            </div>
            <div>
              <label className="block text-xs text-violet-200/80 mb-1">Samples</label>
              <input type="number" min="60" max="1500" step="20" value={samples} onChange={(e) => setSamples(Number(e.target.value))} className="w-full rounded-xl border border-violet-300/20 bg-[#110724]/80 px-3 py-1.5 font-mono text-sm tabular-nums text-white focus:border-cyan-300 focus:outline-none" />
            </div>
          </div>

          <div className="pt-3 border-t border-violet-300/15 space-y-2.5">
            <label className="flex items-center gap-2 text-xs text-violet-100 cursor-pointer">
              <input
                type="checkbox"
                checked={compareEnabled}
                onChange={(e) => setCompareEnabled(e.target.checked)}
                className="accent-[#F472D0]"
              />
              Show CH2 Reference Sine (Phase Comparison)
            </label>
            {compareEnabled && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-violet-200/80">CH2 Phase (°)</span>
                  <span className="font-mono tabular-nums text-pink-300">{comparePhaseDeg}°</span>
                </div>
                <input type="range" min="-180" max="180" step="5" value={comparePhaseDeg} onChange={(e) => setComparePhaseDeg(Number(e.target.value))} className="w-full accent-[#F472D0]" />
              </div>
            )}
          </div>
        </GlassPanel>

        <div className="lg:col-span-8 space-y-5">
          {result && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { label: 'Peak Voltage (Vp)', val: result.metrics.peakVoltage, unit: 'V', accent: 'text-cyan-300' },
                { label: 'Peak-to-Peak (Vpp)', val: result.metrics.peakToPeakVoltage, unit: 'V', accent: 'text-violet-300' },
                { label: 'RMS Voltage (Vrms)', val: result.metrics.rmsVoltage, unit: 'V', accent: 'text-cyan-300' },
                { label: 'Frequency', val: result.metrics.frequency, unit: 'Hz', accent: 'text-violet-200' },
                { label: 'Time Period (T)', val: (result.metrics.period * 1000).toFixed(4), unit: 'ms', accent: 'text-pink-300' },
                { label: 'Phase Difference', val: result.metrics.phaseDifference, unit: '°', accent: 'text-pink-300' },
              ].map((m) => (
                <GlassPanel key={m.label} className="p-4">
                  <p className="text-xs text-violet-200/75">{m.label}</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
                    {m.val} <span className={`text-xs ${m.accent}`}>{m.unit}</span>
                  </p>
                </GlassPanel>
              ))}
            </div>
          )}

          <GlassPanel variant="dark-strong" className="relative overflow-hidden p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-4 font-mono">
                <span className="text-cyan-300">CH1 · {waveformType.toUpperCase()}</span>
                {compareEnabled && <span className="text-pink-300">CH2 · REF ({comparePhaseDeg}°)</span>}
              </div>
              <span className="font-mono text-[11px] tabular-nums text-violet-200/70">
                {durationMs} ms window · {samples} samples
              </span>
            </div>
            <div className="relative overflow-hidden rounded-xl border border-violet-300/20 bg-[#100622]/75 p-2">
              <div className="em-scope-scanline pointer-events-none absolute inset-0 z-10" />
              <PlotlyChart data={chartData} layout={chartLayout} height={380} />
            </div>
          </GlassPanel>
        </div>
      </div>
    </AppShell>
  );
}
