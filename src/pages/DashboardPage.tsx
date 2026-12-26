import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Calculator, CircuitBoard, Waves } from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { PlotlyChart } from '../components/PlotlyChart';
import { fetchDashboardSummary } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type { DashboardSummary } from '../types/electronics';

const RECENT_CALCULATORS = [
  { id: 'ohms_law', name: "Ohm's Law", formula: 'V = I × R' },
  { id: 'voltage_divider', name: 'Voltage Divider', formula: 'Vout = Vin·R2/(R1+R2)' },
  { id: 'rc_tau', name: 'RC Time Constant', formula: 'τ = R × C' },
  { id: 'resonance', name: 'RLC Resonance', formula: 'f₀ = 1/(2π√LC)' },
];

export function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetchDashboardSummary()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const chartData = useMemo(() => {
    const items = summary?.simulationsByType ?? [];
    if (items.length === 0) {
      return [
        {
          x: ['DC MNA', 'RC Transient', 'RL Transient', 'RLC Transient', 'AC Sweep'],
          y: [0, 0, 0, 0, 0],
          type: 'bar',
          marker: { color: '#1e293b' },
        },
      ];
    }
    return [
      {
        x: items.map((i) => i.type.replace(/_/g, ' ').toUpperCase()),
        y: items.map((i) => i.count),
        type: 'bar',
        marker: { color: '#2563eb' },
      },
    ];
  }, [summary]);

  const chartLayout = useMemo(
    () => ({
      margin: { l: 48, r: 16, t: 20, b: 48 },
      xaxis: { title: 'Analysis Mode', gridcolor: '#1e293b' },
      yaxis: { title: 'Completed Runs', dtick: 1, gridcolor: '#1e293b' },
    }),
    []
  );

  return (
    <AppShell
      title={isAuthenticated && user ? `Welcome, ${user.fullName}` : 'Student Dashboard'}
      subtitle={
        isAuthenticated
          ? 'Your saved circuits, simulations, and engineering activity'
          : 'Workspace overview — sign in anytime to save circuits and lab reports to your account'
      }
      actions={
        <Link
          to="/designer"
          className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
        >
          New Circuit
        </Link>
      }
    >
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Circuits Created', value: summary?.totalCircuits ?? 0, sub: 'Saved schematics' },
          { label: 'Simulations Completed', value: summary?.totalSimulations ?? 0, sub: 'DC, transient & AC' },
          { label: 'Lab Reports', value: summary?.totalReports ?? 0, sub: 'Saved experiment docs' },
          { label: 'Tutor Questions', value: summary?.totalTutorQuestions ?? 0, sub: 'Local rule-based Q&A' },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-800 bg-[#0D1322] p-5"
          >
            <p className="text-xs text-slate-400">{card.label}</p>
            <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-white">
              {loading ? '—' : card.value}
            </p>
            <p className="mt-1 text-xs text-slate-500">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Quick Access Row */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/designer"
          className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D1322] p-5 hover:border-blue-500/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <CircuitBoard className="h-5 w-5 text-cyan-400" />
            <div>
              <p className="text-sm font-semibold text-white">Circuit Designer</p>
              <p className="text-xs text-slate-400">Build & validate schematics</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </Link>

        <Link
          to="/waveforms"
          className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D1322] p-5 hover:border-blue-500/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Waves className="h-5 w-5 text-cyan-400" />
            <div>
              <p className="text-sm font-semibold text-white">Waveform Studio</p>
              <p className="text-xs text-slate-400">Generate & measure signals</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </Link>

        <Link
          to="/tutor"
          className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#0D1322] p-5 hover:border-blue-500/50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Bot className="h-5 w-5 text-cyan-400" />
            <div>
              <p className="text-sm font-semibold text-white">Electronics Tutor</p>
              <p className="text-xs text-slate-400">Ask local engineering Q&A</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-500" />
        </Link>
      </div>

      {/* Main Analytics + Activity Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1322] p-5">
          <div className="mb-4">
            <h2 className="font-display text-base font-semibold text-white">Simulation Activity by Mode</h2>
            <p className="text-xs text-slate-400">Runs recorded in the local SQLite database</p>
          </div>
          <PlotlyChart data={chartData} layout={chartLayout} height={270} />
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-800 bg-[#0D1322] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Recent Activity</h2>
            <Link to="/projects" className="text-xs text-cyan-400 hover:text-cyan-300">
              View projects
            </Link>
          </div>

          {summary && summary.recentActivity.length > 0 ? (
            <div className="divide-y divide-slate-800/80">
              {summary.recentActivity.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium text-slate-100">{item.title}</p>
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">
                    <span className="capitalize">{item.category}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{item.subtitle}</span>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-10 text-center">
              <p className="text-sm text-slate-400">No recorded runs yet.</p>
              <Link
                to="/simulator"
                className="mt-3 inline-block rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
              >
                Run First Simulation
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Recommended First Experiments for Students */}
      <div className="mt-6 rounded-xl border border-slate-800 bg-[#0D1322] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Recommended First Experiments</h2>
            <p className="text-xs text-slate-400">
              New to ElectroMind? Start with these core electronics lab exercises
            </p>
          </div>
          <Link to="/tutor" className="text-xs text-cyan-400 hover:text-cyan-300">
            Ask Tutor for help
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              title: '1. Voltage Divider',
              desc: 'Verify Vout = Vin·R2/(R1+R2) with step-by-step math.',
              to: '/calculator?tool=voltage_divider',
            },
            {
              title: '2. RC Charging Curve',
              desc: 'Observe capacitor voltage Vc(t) across 5 time constants (5τ).',
              to: '/simulator',
            },
            {
              title: '3. RC Low-Pass Filter',
              desc: 'Find the −3 dB cutoff frequency and inspect the Bode plot.',
              to: '/filters',
            },
            {
              title: '4. Build a Schematic',
              desc: 'Wire resistors, capacitors, and sources on the canvas.',
              to: '/designer',
            },
          ].map((exp) => (
            <Link
              key={exp.title}
              to={exp.to}
              className="rounded-lg border border-slate-800 bg-[#070B14] p-4 hover:border-blue-500/40 transition-colors"
            >
              <p className="text-sm font-semibold text-slate-100">{exp.title}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{exp.desc}</p>
            </Link>
          ))}
        </div>
      </div>

      {/* Recently Used Calculators */}
      <div className="mt-6 rounded-xl border border-slate-800 bg-[#0D1322] p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-cyan-400" />
            <h2 className="font-display text-base font-semibold text-white">Engineering Calculators</h2>
          </div>
          <Link to="/calculator" className="text-xs text-cyan-400 hover:text-cyan-300">
            All 13 calculators
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {RECENT_CALCULATORS.map((calc) => (
            <Link
              key={calc.id}
              to={`/calculator?tool=${calc.id}`}
              className="rounded-lg border border-slate-800 bg-[#070B14] px-4 py-3 hover:border-blue-500/40 transition-colors"
            >
              <p className="text-sm font-medium text-slate-100">{calc.name}</p>
              <p className="mt-1 font-mono text-xs text-cyan-400">{calc.formula}</p>
            </Link>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
