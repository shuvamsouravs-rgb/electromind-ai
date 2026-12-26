import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';
import { extractApiError, runCalculation } from '../services/api';
import type { CalculationResult } from '../types/electronics';

interface FieldSpec {
  key: string;
  label: string;
  type: 'number' | 'csv' | 'select';
  defaultValue: string;
  unit?: string;
  options?: Array<{ label: string; value: string }>;
}

interface CalcSpec {
  id: string;
  name: string;
  formula: string;
  fields: FieldSpec[];
}

const CALCULATORS: CalcSpec[] = [
  {
    id: 'ohms_law',
    name: "Ohm's Law",
    formula: 'V = I × R',
    fields: [
      {
        key: 'solveFor',
        label: 'Solve For',
        type: 'select',
        defaultValue: '1',
        options: [
          { label: 'Voltage (V)', value: '0' },
          { label: 'Current (I)', value: '1' },
          { label: 'Resistance (R)', value: '2' },
        ],
      },
      { key: 'voltage', label: 'Voltage', type: 'number', defaultValue: '12', unit: 'V' },
      { key: 'current', label: 'Current', type: 'number', defaultValue: '0.5', unit: 'A' },
      { key: 'resistance', label: 'Resistance', type: 'number', defaultValue: '240', unit: 'Ω' },
    ],
  },
  {
    id: 'kcl',
    name: "Kirchhoff's Current Law",
    formula: '∑I_in = ∑I_out',
    fields: [
      { key: 'currentsIn', label: 'Entering currents (comma-separated, A)', type: 'csv', defaultValue: '2.5, 1.5' },
      { key: 'currentsOut', label: 'Leaving currents (comma-separated, A)', type: 'csv', defaultValue: '3.0' },
    ],
  },
  {
    id: 'kvl',
    name: "Kirchhoff's Voltage Law",
    formula: '∑V_rise − ∑V_drop = 0',
    fields: [
      { key: 'sources', label: 'Voltage rises (comma-separated, V)', type: 'csv', defaultValue: '12' },
      { key: 'drops', label: 'Known voltage drops (comma-separated, V)', type: 'csv', defaultValue: '4.2, 3.8' },
    ],
  },
  {
    id: 'series_r',
    name: 'Series Resistance',
    formula: 'R_eq = R₁ + R₂ + …',
    fields: [
      { key: 'resistors', label: 'Resistor values (comma-separated, Ω)', type: 'csv', defaultValue: '100, 220, 470' },
    ],
  },
  {
    id: 'parallel_r',
    name: 'Parallel Resistance',
    formula: '1/R_eq = ∑(1/Rᵢ)',
    fields: [
      { key: 'resistors', label: 'Resistor values (comma-separated, Ω)', type: 'csv', defaultValue: '100, 200, 200' },
    ],
  },
  {
    id: 'voltage_divider',
    name: 'Voltage Divider',
    formula: 'V_out = V_in × R₂/(R₁+R₂)',
    fields: [
      { key: 'vin', label: 'Input Voltage', type: 'number', defaultValue: '12', unit: 'V' },
      { key: 'r1', label: 'Top Resistor R₁', type: 'number', defaultValue: '1000', unit: 'Ω' },
      { key: 'r2', label: 'Bottom Resistor R₂', type: 'number', defaultValue: '2000', unit: 'Ω' },
    ],
  },
  {
    id: 'current_divider',
    name: 'Current Divider',
    formula: 'I₁ = I_in × R₂/(R₁+R₂)',
    fields: [
      { key: 'iin', label: 'Total Input Current', type: 'number', defaultValue: '0.1', unit: 'A' },
      { key: 'r1', label: 'Branch Resistor R₁', type: 'number', defaultValue: '100', unit: 'Ω' },
      { key: 'r2', label: 'Branch Resistor R₂', type: 'number', defaultValue: '300', unit: 'Ω' },
    ],
  },
  {
    id: 'rc_tau',
    name: 'RC Time Constant',
    formula: 'τ = R × C',
    fields: [
      { key: 'resistance', label: 'Resistance R', type: 'number', defaultValue: '1000', unit: 'Ω' },
      { key: 'capacitance', label: 'Capacitance C (e.g. 0.00001 for 10µF)', type: 'number', defaultValue: '0.000001', unit: 'F' },
    ],
  },
  {
    id: 'rl_tau',
    name: 'RL Time Constant',
    formula: 'τ = L / R',
    fields: [
      { key: 'resistance', label: 'Resistance R', type: 'number', defaultValue: '100', unit: 'Ω' },
      { key: 'inductance', label: 'Inductance L', type: 'number', defaultValue: '0.05', unit: 'H' },
    ],
  },
  {
    id: 'rlc_impedance',
    name: 'RLC Impedance',
    formula: 'Z = R + j(ωL − 1/ωC)',
    fields: [
      { key: 'resistance', label: 'Resistance R', type: 'number', defaultValue: '100', unit: 'Ω' },
      { key: 'inductance', label: 'Inductance L', type: 'number', defaultValue: '0.01', unit: 'H' },
      { key: 'capacitance', label: 'Capacitance C', type: 'number', defaultValue: '0.000001', unit: 'F' },
      { key: 'frequency', label: 'Frequency f', type: 'number', defaultValue: '1000', unit: 'Hz' },
    ],
  },
  {
    id: 'resonance',
    name: 'Resonance Frequency',
    formula: 'f₀ = 1/(2π√LC)',
    fields: [
      { key: 'inductance', label: 'Inductance L', type: 'number', defaultValue: '0.01', unit: 'H' },
      { key: 'capacitance', label: 'Capacitance C', type: 'number', defaultValue: '0.000001', unit: 'F' },
      { key: 'resistance', label: 'Series Resistance R', type: 'number', defaultValue: '50', unit: 'Ω' },
    ],
  },
  {
    id: 'rms_voltage',
    name: 'RMS Voltage',
    formula: 'V_rms = V_p / √2',
    fields: [
      { key: 'vPeak', label: 'Peak Voltage V_p', type: 'number', defaultValue: '10', unit: 'V' },
    ],
  },
  {
    id: 'power',
    name: 'Electrical Power',
    formula: 'P = V × I × cos(φ)',
    fields: [
      { key: 'voltage', label: 'Voltage V', type: 'number', defaultValue: '230', unit: 'V' },
      { key: 'current', label: 'Current I', type: 'number', defaultValue: '2', unit: 'A' },
      { key: 'powerFactor', label: 'Power Factor cos(φ) (0–1)', type: 'number', defaultValue: '0.9' },
    ],
  },
];

function defaultsFor(spec: CalcSpec): Record<string, string> {
  const obj: Record<string, string> = {};
  spec.fields.forEach((f) => {
    obj[f.key] = f.defaultValue;
  });
  return obj;
}

export function CircuitCalculatorPage() {
  const [searchParams] = useSearchParams();
  const initialTool = searchParams.get('tool');
  const startingSpec = CALCULATORS.find((c) => c.id === initialTool) ?? CALCULATORS[0];

  const [activeId, setActiveId] = useState(startingSpec.id);
  const [values, setValues] = useState<Record<string, string>>(defaultsFor(startingSpec));
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const activeSpec = CALCULATORS.find((c) => c.id === activeId) ?? CALCULATORS[0];

  const execute = async (spec: CalcSpec, rawValues: Record<string, string>) => {
    setError('');
    setLoading(true);
    try {
      const payload: Record<string, number | number[]> = {};
      for (const f of spec.fields) {
        const raw = rawValues[f.key] ?? '';
        if (f.type === 'csv') {
          const parsed = raw
            .split(',')
            .map((s) => Number(s.trim()))
            .filter((n) => Number.isFinite(n));
          if (parsed.length === 0) throw new Error(`Enter at least one number for "${f.label}".`);
          payload[f.key] = parsed;
        } else {
          const num = Number(raw);
          if (!Number.isFinite(num)) throw new Error(`Invalid numeric value for "${f.label}".`);
          payload[f.key] = num;
        }
      }
      const res = await runCalculation(spec.id, payload);
      setResult(res);
    } catch (err) {
      setError(extractApiError(err));
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    execute(startingSpec, defaultsFor(startingSpec));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectCalc = (spec: CalcSpec) => {
    const nextVals = defaultsFor(spec);
    setActiveId(spec.id);
    setValues(nextVals);
    setError('');
    execute(spec, nextVals);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    execute(activeSpec, values);
  };

  return (
    <AppShell
      title="Circuit Calculator"
      subtitle="13 mathematical electronics calculators with formulas and step-by-step derivations"
    >
      {/* SI Prefix Quick Reference for Students */}
      <div className="mb-6 rounded-xl border border-slate-800 bg-[#0D1322] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-medium text-slate-300">
          SI Prefix Quick Reference (convert to base units V, A, Ω, F, H when entering numbers):
        </span>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-cyan-300">
          <span className="rounded bg-[#070B14] px-2 py-0.5 border border-slate-800">p = 10⁻¹²</span>
          <span className="rounded bg-[#070B14] px-2 py-0.5 border border-slate-800">n = 10⁻⁹</span>
          <span className="rounded bg-[#070B14] px-2 py-0.5 border border-slate-800">µ = 10⁻⁶</span>
          <span className="rounded bg-[#070B14] px-2 py-0.5 border border-slate-800">m = 10⁻³</span>
          <span className="rounded bg-[#070B14] px-2 py-0.5 border border-slate-800">k = 10³</span>
          <span className="rounded bg-[#070B14] px-2 py-0.5 border border-slate-800">M = 10⁶</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Calculator Directory */}
        <div className="lg:col-span-4 xl:col-span-3">
          <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-3 space-y-1 max-h-[680px] overflow-y-auto">
            {CALCULATORS.map((spec) => {
              const active = spec.id === activeId;
              return (
                <button
                  key={spec.id}
                  onClick={() => selectCalc(spec)}
                  className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-blue-600/15 border border-blue-500/40 text-white'
                      : 'border border-transparent text-slate-300 hover:bg-slate-800/60'
                  }`}
                >
                  <p className="text-sm font-medium">{spec.name}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-cyan-400">{spec.formula}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Input Form + Step-by-Step Result */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-6">
          <form onSubmit={handleSubmit} className="rounded-xl border border-slate-800 bg-[#0D1322] p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-slate-800">
              <h2 className="font-display text-lg font-semibold text-white">{activeSpec.name}</h2>
              <span className="font-mono text-xs text-cyan-400">{activeSpec.formula}</span>
            </div>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeSpec.fields.map((field) => (
                <div key={field.key}>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    {field.label} {field.unit ? `(${field.unit})` : ''}
                  </label>
                  {field.type === 'select' ? (
                    <select
                      value={values[field.key] ?? field.defaultValue}
                      onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                    >
                      {field.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={field.type === 'number' ? 'number' : 'text'}
                      step="any"
                      value={values[field.key] ?? ''}
                      onChange={(e) => setValues((v) => ({ ...v, [field.key]: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 font-mono text-sm text-white focus:border-blue-500 focus:outline-none"
                    />
                  )}
                </div>
              ))}
            </div>

            {error && (
              <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition-colors"
              >
                {loading ? 'Calculating…' : 'Calculate Result'}
              </button>
            </div>
          </form>

          {result && (
            <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-6 space-y-5">
              <div>
                <p className="text-xs text-slate-400">Formula Used</p>
                <p className="mt-1 font-mono text-sm text-cyan-300">{result.formula}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {Object.entries(result.result).map(([key, item]) => (
                  <div key={key} className="rounded-lg border border-slate-800 bg-[#070B14] p-4">
                    <p className="text-xs text-slate-400">{item.label}</p>
                    <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-white">
                      {item.value}{' '}
                      <span className="text-xs font-normal text-cyan-400">{item.unit}</span>
                    </p>
                  </div>
                ))}
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-300 mb-3">Step-by-Step Derivation</p>
                <ol className="space-y-2">
                  {result.steps.map((step, i) => (
                    <li
                      key={i}
                      className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1 rounded-lg border border-slate-800/80 bg-[#070B14] px-4 py-2.5 text-xs"
                    >
                      <span className="text-slate-400">
                        {i + 1}. {step.label}
                      </span>
                      <span className="font-mono text-slate-100">{step.expression}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
