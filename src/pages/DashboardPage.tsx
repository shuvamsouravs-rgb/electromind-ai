import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Bot,
  Calculator,
  CircuitBoard,
  Compass,
  FolderOpen,
  Sparkles,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { PlotlyChart } from '../components/PlotlyChart';
import { AnimatedCounter, AnimatedProgressRing, GlassPanel, TiltCard } from '../components/GlassUI';
import { fetchCircuits, fetchDashboardSummary } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type { DashboardSummary, SavedCircuitRecord } from '../types/electronics';

const RECENT_CALCULATORS = [
  { id: 'ohms_law', name: "Ohm's Law", formula: 'V = I × R' },
  { id: 'voltage_divider', name: 'Voltage Divider', formula: 'Vout = Vin·R2/(R1+R2)' },
  { id: 'rc_tau', name: 'RC Time Constant', formula: 'τ = R × C' },
  { id: 'resonance', name: 'RLC Resonance', formula: 'f₀ = 1/(2π√LC)' },
];

const DAILY_CHALLENGE = {
  title: 'Safe LED Current Limiter',
  prompt:
    'You are powering a red LED (Vf ≈ 2.0 V, target current If = 20 mA) from a 9 V battery. Which standard resistor value best limits the current safely?',
  options: [
    { id: 'a', label: '150 Ω', explain: 'Too low: I = (9 - 2) / 150 ≈ 46.7 mA, risking LED overheating.' },
    { id: 'b', label: '330 Ω', explain: 'Spot on: I = (9 - 2) / 330 ≈ 21.2 mA — right near the target 20 mA.' },
    { id: 'c', label: '1 kΩ', explain: 'Safe but dim: I = (9 - 2) / 1000 = 7.0 mA.' },
    { id: 'd', label: '10 kΩ', explain: 'Very faint: I = (9 - 2) / 10000 = 0.7 mA.' },
  ],
  answerId: 'b',
  formula: 'R = (Vs − Vf) / If = (9 − 2) / 0.02 = 350 Ω → 330 Ω (E12 standard)',
};

function readCompletedChallenges(): number {
  try {
    const raw = localStorage.getItem('electromind_completed_challenges');
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export function DashboardPage() {
  const { user, isAuthenticated } = useAuth();
  const reduce = useReducedMotion();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recentCircuits, setRecentCircuits] = useState<SavedCircuitRecord[]>([]);
  const [completedChallenges, setCompletedChallenges] = useState(0);
  const [loading, setLoading] = useState(true);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setCompletedChallenges(readCompletedChallenges());

    Promise.all([
      fetchDashboardSummary().catch(() => null),
      isAuthenticated ? fetchCircuits().catch(() => []) : Promise.resolve([]),
    ])
      .then(([summaryData, circuitsData]) => {
        if (!active) return;
        if (summaryData) setSummary(summaryData);
        setRecentCircuits(circuitsData.slice(0, 4));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!challengeOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChallengeOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [challengeOpen]);

  const progressScore = useMemo(() => {
    const circuits = Math.min(25, (summary?.totalCircuits ?? 0) * 5);
    const sims = Math.min(35, (summary?.totalSimulations ?? 0) * 5);
    const reports = Math.min(15, (summary?.totalReports ?? 0) * 5);
    const tutor = Math.min(10, (summary?.totalTutorQuestions ?? 0) * 2);
    const challenges = Math.min(15, completedChallenges * 5);
    return Math.min(100, circuits + sims + reports + tutor + challenges);
  }, [summary, completedChallenges]);

  const chartData = useMemo(() => {
    const items = summary?.simulationsByType ?? [];
    if (items.length === 0) {
      return [
        {
          x: ['DC MNA', 'RC Transient', 'RL Transient', 'RLC Transient', 'AC Sweep'],
          y: [0, 0, 0, 0, 0],
          type: 'bar',
          marker: { color: 'rgba(139, 92, 246, 0.25)', line: { color: '#A855F7', width: 1 } },
        },
      ];
    }
    const palette = ['#A855F7', '#38BDF8', '#F472D0', '#8B5CF6', '#22D3EE'];
    return [
      {
        x: items.map((i) => i.type.replace(/_/g, ' ').toUpperCase()),
        y: items.map((i) => i.count),
        type: 'bar',
        marker: {
          color: items.map((_, idx) => palette[idx % palette.length]),
          line: { color: 'rgba(255,255,255,0.2)', width: 1 },
        },
      },
    ];
  }, [summary]);

  const chartLayout = useMemo(
    () => ({
      margin: { l: 48, r: 16, t: 20, b: 48 },
      xaxis: { title: 'Analysis Mode', gridcolor: 'rgba(196, 181, 253, 0.12)' },
      yaxis: { title: 'Completed Runs', dtick: 1, gridcolor: 'rgba(196, 181, 253, 0.12)' },
    }),
    []
  );

  const selectedChallengeOption = DAILY_CHALLENGE.options.find((o) => o.id === selectedOption);
  const isCorrect = selectedOption === DAILY_CHALLENGE.answerId;

  return (
    <AppShell
      title={isAuthenticated && user ? `Welcome, ${user.fullName}` : 'Engineering Control Center'}
      subtitle={
        isAuthenticated
          ? 'Your schematics, simulations, and learning momentum in one workspace'
          : 'Workspace overview — sign in anytime to sync saved circuits and lab reports locally'
      }
      actions={
        <Link
          to="/designer"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-4 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(139,92,246,0.38)] hover:brightness-110 transition-all whitespace-nowrap shrink-0"
        >
          <Sparkles className="h-3.5 w-3.5" />
          New Circuit
        </Link>
      }
    >
      {/* Hero Welcome Glass Banner */}
      <GlassPanel variant="dark-strong" className="relative overflow-hidden p-6 sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[#A855F7]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-[#38BDF8]/18 blur-3xl"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cyan-300">
              ElectroMind Studio · Local Numerical Engines
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Design faster. Verify every equation.
            </h2>
            <p className="text-sm leading-relaxed text-violet-100/80">
              Jump back into your schematic canvas, inspect real-time AC/transient waveforms, or test your
              intuition with today&apos;s quick electronics challenge.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/designer"
                className="inline-flex items-center gap-2 rounded-xl bg-white/15 border border-violet-200/30 px-4 py-2 text-xs font-semibold text-white hover:bg-white/22 transition-colors whitespace-nowrap shrink-0"
              >
                Open Circuit Studio
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                to="/build-and-learn"
                className="inline-flex items-center gap-2 rounded-xl border border-cyan-300/35 bg-cyan-400/10 px-4 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-400/20 transition-colors whitespace-nowrap shrink-0"
              >
                <Compass className="h-3.5 w-3.5" />
                Continue Learning
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-5 rounded-2xl border border-violet-300/20 bg-[#140928]/65 px-5 py-4 shrink-0 self-start lg:self-center">
            <AnimatedProgressRing
              value={progressScore}
              size={88}
              stroke={7}
              label={`${progressScore}%`}
              subLabel="Lab mastery"
              color="#A855F7"
              accentColor="#38BDF8"
            />
            <div className="space-y-1 text-xs">
              <p className="font-display text-sm font-semibold text-white">Learning Progress</p>
              <p className="text-violet-200/75 tabular-nums">
                {completedChallenges} challenges cleared
              </p>
              <p className="text-cyan-300/90 tabular-nums">
                {summary?.totalSimulations ?? 0} verified simulations
              </p>
            </div>
          </div>
        </div>
      </GlassPanel>

      {/* Animated KPI Strip */}
      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Circuits Created',
            value: summary?.totalCircuits ?? 0,
            sub: 'Saved schematics',
            accent: 'text-violet-300',
            glow: 'from-[#8B5CF6]/20',
          },
          {
            label: 'Simulations Completed',
            value: summary?.totalSimulations ?? 0,
            sub: 'DC, transient & AC',
            accent: 'text-cyan-300',
            glow: 'from-[#38BDF8]/20',
          },
          {
            label: 'Lab Reports',
            value: summary?.totalReports ?? 0,
            sub: 'Saved experiment docs',
            accent: 'text-pink-300',
            glow: 'from-[#F472D0]/20',
          },
          {
            label: 'Tutor Questions',
            value: summary?.totalTutorQuestions ?? 0,
            sub: 'Local rule-based Q&A',
            accent: 'text-purple-300',
            glow: 'from-[#A855F7]/20',
          },
        ].map((card) => (
          <TiltCard
            key={card.label}
            maxTilt={4}
            className="em-glass rounded-2xl p-5 hover:border-violet-300/35 transition-colors"
          >
            <div className={`pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b ${card.glow} to-transparent opacity-60`} />
            <div className="relative">
              <p className="text-xs text-violet-200/80">{card.label}</p>
              <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${card.accent}`}>
                {loading ? '—' : <AnimatedCounter value={card.value} />}
              </p>
              <p className="mt-1 text-xs text-violet-200/60">{card.sub}</p>
            </div>
          </TiltCard>
        ))}
      </div>

      {/* Quick Access + Daily Engineering Challenge */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/designer"
          className="em-glass em-glass-hover flex items-center justify-between rounded-2xl p-5"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-500/20 border border-violet-300/25 text-violet-200">
              <CircuitBoard className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">Circuit Studio</p>
              <p className="text-xs text-violet-200/70 truncate">Build &amp; simulate schematics</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-violet-300/70" />
        </Link>

        <Link
          to="/waveforms"
          className="em-glass em-glass-hover flex items-center justify-between rounded-2xl p-5"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-500/20 border border-cyan-300/25 text-cyan-200">
              <Waves className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">Waveform Studio</p>
              <p className="text-xs text-violet-200/70 truncate">Generate &amp; measure signals</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-cyan-300/70" />
        </Link>

        <Link
          to="/tutor"
          className="em-glass em-glass-hover flex items-center justify-between rounded-2xl p-5"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-500/20 border border-pink-300/25 text-pink-200">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">Electronics Tutor</p>
              <p className="text-xs text-violet-200/70 truncate">Local step-by-step Q&amp;A</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-pink-300/70" />
        </Link>

        <button
          type="button"
          onClick={() => setChallengeOpen(true)}
          className="em-glass em-glass-hover flex items-center justify-between rounded-2xl p-5 text-left border-cyan-300/30 bg-gradient-to-br from-[#23124A]/85 to-[#16183D]/80"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#A855F7]/35 to-[#38BDF8]/30 border border-cyan-300/35 text-cyan-100">
              <Zap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">Daily Challenge</p>
              <p className="text-xs text-cyan-200/80 truncate">{DAILY_CHALLENGE.title}</p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-cyan-300" />
        </button>
      </div>

      {/* Main Analytics + Activity Grid */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassPanel className="lg:col-span-7 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Simulation Activity by Mode</h2>
              <p className="text-xs text-violet-200/70">Runs recorded in your local SQLite workspace</p>
            </div>
            <Link to="/simulator" className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0">
              Open simulator
            </Link>
          </div>
          <PlotlyChart data={chartData} layout={chartLayout} height={270} />
        </GlassPanel>

        <GlassPanel className="lg:col-span-5 p-5 sm:p-6 flex flex-col">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-white">Recent Activity</h2>
            <Link to="/projects" className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0">
              View projects
            </Link>
          </div>

          {summary && summary.recentActivity.length > 0 ? (
            <div className="divide-y divide-violet-300/12">
              {summary.recentActivity.map((item) => (
                <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium text-white">{item.title}</p>
                    <span className="shrink-0 font-mono text-[11px] text-violet-200/60 tabular-nums">
                      {new Date(item.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-violet-200/75">
                    <span className="capitalize text-cyan-300/90">{item.category}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{item.subtitle}</span>
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center py-10 text-center">
              <p className="text-sm text-violet-200/80">No recorded runs yet.</p>
              <p className="mt-1 text-xs text-violet-200/55">Run a DC, transient, or AC sweep to populate your timeline.</p>
              <Link
                to="/simulator"
                className="mt-4 inline-flex items-center gap-2 rounded-xl border border-violet-300/30 bg-violet-500/15 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500/25 transition-colors"
              >
                Run First Simulation
              </Link>
            </div>
          )}
        </GlassPanel>
      </div>

      {/* Recently Created Circuits + Recommended Experiments */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <GlassPanel className="lg:col-span-5 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-violet-300" />
              <h2 className="font-display text-base font-semibold text-white">Recent Circuits</h2>
            </div>
            <Link to="/projects" className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0">
              All saved
            </Link>
          </div>
          {recentCircuits.length > 0 ? (
            <div className="space-y-2.5">
              {recentCircuits.map((circuit) => (
                <Link
                  key={circuit.id}
                  to="/designer"
                  state={{
                    circuit: circuit.circuitJson,
                    circuitId: circuit.id,
                    circuitName: circuit.circuitName,
                  }}
                  className="block rounded-xl border border-violet-300/15 bg-[#120826]/60 px-4 py-3 hover:border-cyan-300/40 hover:bg-[#1c0d39]/80 transition-colors"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-semibold text-white">{circuit.circuitName}</p>
                    <span className="shrink-0 font-mono text-[11px] text-violet-200/60 tabular-nums">
                      {circuit.circuitJson.components?.length ?? 0} parts
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-violet-200/70">
                    {circuit.description || 'Saved schematic project'}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-violet-300/20 bg-[#120826]/45 p-6 text-center">
              <p className="text-sm text-violet-200/80">
                {isAuthenticated ? 'No saved circuits yet.' : 'Sign in to view your saved circuits.'}
              </p>
              <div className="mt-3 flex items-center justify-center gap-2">
                <Link
                  to="/designer"
                  className="rounded-xl bg-violet-500/20 border border-violet-300/30 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-500/30 transition-colors"
                >
                  Start Building
                </Link>
                {!isAuthenticated && (
                  <Link
                    to="/login"
                    className="rounded-xl border border-violet-300/20 px-3.5 py-1.5 text-xs font-medium text-violet-200 hover:bg-white/10 transition-colors"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            </div>
          )}
        </GlassPanel>

        <GlassPanel className="lg:col-span-7 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Continue Learning</h2>
              <p className="text-xs text-violet-200/70">Guided electronics labs with live mathematical checks</p>
            </div>
            <Link to="/learn" className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0">
              All lessons
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                title: '4. Guided Build & Learn Lab',
                desc: 'Solve hands-on schematic missions and unlock XP badges.',
                to: '/build-and-learn',
              },
            ].map((exp) => (
              <Link
                key={exp.title}
                to={exp.to}
                className="rounded-xl border border-violet-300/15 bg-[#120826]/60 p-4 hover:border-violet-300/40 hover:bg-[#1d0e3c]/80 transition-colors"
              >
                <p className="text-sm font-semibold text-white">{exp.title}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-violet-200/75">{exp.desc}</p>
              </Link>
            ))}
          </div>
        </GlassPanel>
      </div>

      {/* Engineering Calculators */}
      <GlassPanel className="mt-6 p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-cyan-300" />
            <h2 className="font-display text-base font-semibold text-white">Engineering Calculators</h2>
          </div>
          <Link to="/calculator" className="text-xs font-medium text-cyan-300 hover:text-cyan-200 whitespace-nowrap shrink-0">
            All 13 calculators
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {RECENT_CALCULATORS.map((calc) => (
            <Link
              key={calc.id}
              to={`/calculator?tool=${calc.id}`}
              className="rounded-xl border border-violet-300/15 bg-[#120826]/60 px-4 py-3.5 hover:border-cyan-300/40 hover:bg-[#1d0e3c]/80 transition-colors"
            >
              <p className="text-sm font-semibold text-white">{calc.name}</p>
              <p className="mt-1 font-mono text-xs text-cyan-300">{calc.formula}</p>
            </Link>
          ))}
        </div>
      </GlassPanel>

      {/* Daily Challenge Glass Modal */}
      <AnimatePresence>
        {challengeOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0418]/75 backdrop-blur-sm"
            onClick={() => setChallengeOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="daily-challenge-title"
              initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: reduce ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="em-glass-strong w-full max-w-lg rounded-2xl p-6 space-y-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-cyan-300">
                    Daily Engineering Challenge
                  </p>
                  <h3 id="daily-challenge-title" className="mt-1 font-display text-xl font-bold text-white">
                    {DAILY_CHALLENGE.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setChallengeOpen(false)}
                  aria-label="Close challenge"
                  className="rounded-lg p-1.5 text-violet-200/75 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-sm leading-relaxed text-violet-100/85">{DAILY_CHALLENGE.prompt}</p>

              <div className="grid grid-cols-2 gap-2.5">
                {DAILY_CHALLENGE.options.map((opt) => {
                  const chosen = selectedOption === opt.id;
                  const tone = chosen
                    ? opt.id === DAILY_CHALLENGE.answerId
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-100'
                      : 'border-rose-400/60 bg-rose-500/20 text-rose-100'
                    : 'border-violet-300/20 bg-white/5 text-violet-50 hover:border-violet-300/45 hover:bg-white/10';
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedOption(opt.id)}
                      className={`rounded-xl border px-4 py-3 font-mono text-sm font-semibold transition-colors ${tone}`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {selectedChallengeOption && (
                <div
                  className={`rounded-xl border p-4 text-xs leading-relaxed ${
                    isCorrect
                      ? 'border-emerald-400/40 bg-emerald-500/12 text-emerald-100'
                      : 'border-rose-400/40 bg-rose-500/12 text-rose-100'
                  }`}
                >
                  <p className="font-semibold">{selectedChallengeOption.explain}</p>
                  <p className="mt-2 font-mono text-[11px] text-white/85">{DAILY_CHALLENGE.formula}</p>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <Link
                  to="/build-and-learn"
                  onClick={() => setChallengeOpen(false)}
                  className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
                >
                  Open full Build &amp; Learn Lab →
                </Link>
                <button
                  type="button"
                  onClick={() => setChallengeOpen(false)}
                  className="rounded-xl bg-white/12 border border-violet-300/25 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
