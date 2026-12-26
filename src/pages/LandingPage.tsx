import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bot,
  Calculator,
  CircuitBoard,
  FileText,
  SlidersHorizontal,
  Waves,
} from 'lucide-react';
import { PlotlyChart } from '../components/PlotlyChart';

const FEATURES = [
  {
    icon: CircuitBoard,
    title: '01. Schematic Circuit Designer',
    desc: 'Drag and wire resistors, capacitors, inductors, DC/AC sources, switches, and ground nodes on an interactive canvas with topology validation and undo/redo.',
    to: '/designer',
  },
  {
    icon: Activity,
    title: '02. Numerical Simulation Engine',
    desc: 'Run real Modified Nodal Analysis (MNA) for DC operating points, RK4 ODE integration for RC/RL/RLC transients, and complex-arithmetic AC sweeps.',
    to: '/simulator',
  },
  {
    icon: Calculator,
    title: '03. Engineering Calculators',
    desc: 'Solve Ohm’s Law, KCL, KVL, series/parallel networks, dividers, time constants, RLC impedance, resonance, RMS voltage, and power with full derivations.',
    to: '/calculator',
  },
  {
    icon: Waves,
    title: '04. Waveform Studio',
    desc: 'Synthesize sine, square, triangular, and sawtooth waveforms with adjustable frequency, amplitude, phase, DC offset, and live oscilloscope measurements.',
    to: '/waveforms',
  },
  {
    icon: SlidersHorizontal,
    title: '05. Filter Design Studio',
    desc: 'Compute first-order RC low-pass and high-pass cutoff frequencies, transfer gain, phase shift, and logarithmic Bode plots from exact transfer functions.',
    to: '/filters',
  },
  {
    icon: FileText,
    title: '06. Lab Report Generator',
    desc: 'Document experiment aim, theory, observation tables, calculations, and conclusions, then export a formatted PDF report generated locally on the server.',
    to: '/reports',
  },
];

const STACK_ITEMS = [
  { group: 'Frontend', items: 'React · TypeScript · Vite · Tailwind CSS · React Flow · Plotly.js · Axios' },
  { group: 'Backend & Math', items: 'Express · Node.js · Modified Nodal Analysis · RK4 ODE Solver · Complex Arithmetic' },
  { group: 'Persistence & PDF', items: 'SQLite (Parameterized Prepared Statements) · PDFKit Report Engine · Scrypt Auth' },
  { group: 'Zero External AI', items: '100% Local Rule-Based Electronics Tutor · No Paid APIs · Offline-Ready Architecture' },
];

export function LandingPage() {
  // Real preview RC step response + damped RLC sinusoid computed from exact formulas
  const previewChart = useMemo(() => {
    const t: number[] = [];
    const vc: number[] = [];
    const vin: number[] = [];
    const tau = 0.001; // R=1k, C=1uF
    for (let i = 0; i <= 120; i++) {
      const timeMs = (i / 120) * 5;
      const timeS = timeMs * 1e-3;
      t.push(timeMs);
      vin.push(5);
      vc.push(5 * (1 - Math.exp(-timeS / tau)));
    }
    return [
      {
        x: t,
        y: vin,
        name: 'Step Input (5 V)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#475569', width: 1.5, dash: 'dash' },
      },
      {
        x: t,
        y: vc,
        name: 'Vc(t) = 5(1 − e^(−t/τ))',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#06b6d4', width: 2.5 },
      },
    ];
  }, []);

  const previewLayout = useMemo(
    () => ({
      margin: { l: 50, r: 16, t: 28, b: 40 },
      xaxis: { title: 'Time (ms)', gridcolor: '#1e293b', zerolinecolor: '#334155' },
      yaxis: { title: 'Voltage (V)', range: [0, 5.8], gridcolor: '#1e293b', zerolinecolor: '#334155' },
    }),
    []
  );

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC]">
      {/* Top Bar Contract: exactly 3 zones */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0B1020]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-8 px-6">
          <Link to="/" className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            ElectroMind AI
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-400">
            <a href="#features" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Modules
            </a>
            <a href="#simulation" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Simulation
            </a>
            <a href="#tutor" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Tutor
            </a>
            <a href="#stack" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              Architecture
            </a>
            <Link to="/about" className="hover:text-white transition-colors whitespace-nowrap shrink-0">
              About
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to="/dashboard"
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0"
            >
              Open Lab
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Split Section */}
      <section className="mx-auto max-w-[1240px] px-6 py-16 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium tracking-wide text-cyan-400 mb-3">
              Design. Simulate. Understand.
            </p>
            <h1 className="font-display text-[clamp(2.25rem,4.2vw,3.5rem)] font-bold leading-[1.08] tracking-tight text-white">
              ElectroMind AI
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300">
              An interactive electronics engineering laboratory that helps students design circuits, perform calculations, simulate electrical behavior and understand electronics through intelligent learning assistance.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/build-and-learn"
                className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
              >
                Open Build &amp; Learn Lab
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/learn"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#151F33] px-6 py-3 text-sm font-semibold text-slate-100 hover:border-[#22D3EE]/60 hover:bg-[#111A2E] transition-colors whitespace-nowrap"
              >
                Learn Electronics
              </Link>
            </div>
            <p className="mt-6 text-xs text-slate-400">
              Built for ECE &amp; EEE students · Step-by-step derivations · Works offline with zero API keys
            </p>
          </div>

          <div className="lg:col-span-6 relative overflow-hidden rounded-xl border border-slate-800 bg-[#0D1322] min-h-[300px]">
            <img
              src="/src/assets/images/hero_circuit_bench_1798286154062.jpg"
              alt="Precision oscilloscope probe touching a dark navy printed circuit board test pad"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/85 via-[#070B14]/15 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-cyan-300">DC MNA · RK4 ODE · AC Sweep</p>
                <p className="mt-1 text-sm font-medium text-white">
                  Real mathematical solvers running directly on your local server
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Key Capabilities Strip */}
        <div className="mt-14 grid grid-cols-2 lg:grid-cols-4 gap-px bg-slate-800/80 border border-slate-800/80 rounded-xl overflow-hidden">
          {[
            { value: '13', label: 'Engineering Calculators' },
            { value: '7', label: 'Schematic Components' },
            { value: '3', label: 'Numerical Solver Modes' },
            { value: '16', label: 'Tutor Knowledge Topics' },
          ].map((stat) => (
            <div key={stat.label} className="bg-[#0D1322] px-6 py-5">
              <p className="font-mono text-2xl font-semibold tabular-nums text-white">{stat.value}</p>
              <p className="mt-1 text-xs text-slate-400">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature Modules Grid */}
      <section id="features" className="border-t border-slate-800/80 bg-[#0A0F1C]/60">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-white">
              Complete electronics laboratory in one workspace
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Every module computes exact results from established electrical engineering equations—never mock numbers or external API black boxes.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map(({ icon: Icon, title, desc, to }) => (
              <Link
                key={to}
                to={to}
                className="group flex flex-col rounded-xl border border-slate-800 bg-[#0D1322] p-6 transition-colors hover:border-blue-500/50 hover:bg-[#11192C]"
              >
                <Icon className="h-5 w-5 text-cyan-400 mb-4" />
                <h3 className="font-display text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-400">{desc}</p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 group-hover:text-blue-300">
                  Open module
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Live Simulation & Waveform Preview */}
      <section id="simulation" className="border-t border-slate-800/80">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-cyan-400">Live Analytical Preview</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Visualize circuit response with interactive Plotly charts
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                Inspect charging transients for RC circuits (τ = RC), inductive build-up for RL circuits (τ = L/R), underdamped/overdamped RLC step responses, and logarithmic Bode magnitude & phase curves.
              </p>
              <div className="mt-6 rounded-lg border border-slate-800 bg-[#0D1322] p-4 font-mono text-xs text-slate-300 space-y-1.5">
                <p>R = 1.0 kΩ · C = 1.0 µF · Vs = 5.0 V</p>
                <p className="text-cyan-300">τ = R × C = 1.00 ms · 5τ = 5.00 ms</p>
                <p className="text-slate-400">Vc(τ) = 5 × (1 − e⁻¹) = 3.1606 V</p>
              </div>
              <div className="mt-6 flex gap-3">
                <Link
                  to="/simulator"
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
                >
                  Open Simulator
                </Link>
                <Link
                  to="/waveforms"
                  className="rounded-lg border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  Waveform Studio
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7">
              <PlotlyChart data={previewChart} layout={previewLayout} height={320} />
            </div>
          </div>
        </div>
      </section>

      {/* Local Electronics Tutor Introduction */}
      <section id="tutor" className="border-t border-slate-800/80 bg-[#0A0F1C]/60">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 overflow-hidden rounded-xl border border-slate-800 bg-[#0D1322] min-h-[260px]">
              <img
                src="/src/assets/images/tutor_workbench_1798286154045.jpg"
                alt="Electronics engineering workbench with breadboard, multimeter leads, and drafting notebook"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="flex items-center gap-2 text-cyan-400">
                <Bot className="h-4 w-4" />
                <span className="text-xs font-medium">Local Rule-Based Electronics Tutor</span>
              </div>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
                Step-by-step explanations with zero external API dependencies
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-400">
                ElectroMind AI transparently runs a deterministic local assistant powered by topic classification, verified ECE formulas, and live parameter extraction. Ask about Ohm’s Law, KCL, KVL, RC/RL/RLC transients, resonance, filters, or phase shift—and get worked numerical derivations instantaneously.
              </p>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono text-slate-300">
                <div className="rounded-lg border border-slate-800 bg-[#0D1322] px-4 py-3">
                  “Calculate current for V=12, R=470”
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#0D1322] px-4 py-3">
                  “Find f0 for L=10mH, C=1uF”
                </div>
              </div>
              <div className="mt-6">
                <Link
                  to="/tutor"
                  className="inline-flex items-center gap-2 rounded-lg border border-blue-500/40 bg-blue-600/15 px-5 py-2.5 text-xs font-semibold text-blue-300 hover:bg-blue-600/25 transition-colors"
                >
                  Launch Electronics Tutor
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Technology Stack */}
      <section id="stack" className="border-t border-slate-800/80">
        <div className="mx-auto max-w-[1240px] px-6 py-20">
          <h2 className="font-display text-2xl font-bold tracking-tight text-white">
            Technology Stack & Architecture
          </h2>
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-px bg-slate-800/80 border border-slate-800/80 rounded-xl overflow-hidden">
            {STACK_ITEMS.map((item) => (
              <div key={item.group} className="bg-[#0D1322] p-6">
                <h3 className="text-sm font-semibold text-cyan-400">{item.group}</h3>
                <p className="mt-2 text-sm text-slate-300 leading-relaxed">{item.items}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#050811]">
        <div className="mx-auto flex max-w-[1240px] flex-col sm:flex-row items-center justify-between gap-4 px-6 py-8 text-xs text-slate-400">
          <div>
            <span className="font-display font-semibold text-slate-200">ElectroMind AI</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Design. Simulate. Understand.</span>
          </div>
          <div className="flex items-center gap-6">
            <Link to="/designer" className="hover:text-white transition-colors">Designer</Link>
            <Link to="/simulator" className="hover:text-white transition-colors">Simulator</Link>
            <Link to="/calculator" className="hover:text-white transition-colors">Calculators</Link>
            <Link to="/about" className="hover:text-white transition-colors">About</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
