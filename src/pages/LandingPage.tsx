import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Bot,
  Calculator,
  CircuitBoard,
  Cpu,
  FileText,
  SlidersHorizontal,
  Waves,
} from 'lucide-react';
import { HeroCircuitBulb3D } from '../components/HeroCircuitBulb3D';
import { AnimatedCircuitBackdrop } from '../components/AnimatedCircuitBackdrop';
import { TiltCard } from '../components/GlassUI';
import { PlotlyChart } from '../components/PlotlyChart';

const FEATURES = [
  {
    icon: CircuitBoard,
    index: '01',
    title: 'Interactive Glass Circuit Studio',
    desc: 'Place 65+ schematic symbols across passive, semiconductor, analog IC, filter, and digital logic families with orthogonal wires, live current animations, and pop-out glass windows.',
    to: '/designer',
  },
  {
    icon: Activity,
    index: '02',
    title: 'Real Numerical Simulation',
    desc: 'Solve DC operating points via Modified Nodal Analysis (MNA), RC/RL/RLC transients using RK4 integration, complex AC sweeps, and live Boolean truth tables.',
    to: '/simulator',
  },
  {
    icon: Calculator,
    index: '03',
    title: 'Engineering Calculators',
    desc: 'Compute Ohm’s Law, KCL, KVL, series/parallel networks, voltage dividers, time constants, RLC impedance, resonance, and RMS values with step-by-step derivations.',
    to: '/calculator',
  },
  {
    icon: Waves,
    index: '04',
    title: 'Futuristic Waveform Studio',
    desc: 'Visualize sine, square, triangle, and sawtooth signals with real-time phase, frequency, amplitude, DC offset, and dual-channel oscilloscope readouts.',
    to: '/waveforms',
  },
  {
    icon: SlidersHorizontal,
    index: '05',
    title: 'Filter Design Studio',
    desc: 'Design RC low-pass and high-pass filters with exact cutoff frequency calculations, phase angles, linear gain, and logarithmic Bode magnitude plots.',
    to: '/filters',
  },
  {
    icon: FileText,
    index: '06',
    title: 'Lab Reports & Local Tutor',
    desc: 'Generate formatted PDF laboratory reports locally and ask the built-in electronics assistant about laws, components, and equations without any paid APIs.',
    to: '/reports',
  },
];

const WORKFLOW_STEPS = [
  { title: 'Design', desc: 'Assemble analog, filter, or digital schematics inside a crisp translucent workspace.' },
  { title: 'Simulate', desc: 'Execute genuine math solvers and watch state-driven wire and LED animations respond.' },
  { title: 'Understand', desc: 'Inspect formulas, truth tables, Bode curves, and contextual tutor explanations side by side.' },
];

export function LandingPage() {
  const reduce = useReducedMotion();

  const previewChart = useMemo(() => {
    const t: number[] = [];
    const vc: number[] = [];
    const vin: number[] = [];
    const tau = 0.001;
    for (let i = 0; i <= 120; i++) {
      const timeMs = (i / 120) * 5;
      t.push(timeMs);
      vin.push(5);
      vc.push(5 * (1 - Math.exp(-(timeMs * 1e-3) / tau)));
    }
    return [
      {
        x: t,
        y: vin,
        name: 'Step Input (5 V)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#C4B5FD', width: 1.5, dash: 'dash' },
      },
      {
        x: t,
        y: vc,
        name: 'Vc(t) = 5(1 − e⁻ᵗ/τ)',
        type: 'scatter',
        mode: 'lines',
        line: { color: '#38BDF8', width: 2.6 },
      },
    ];
  }, []);

  return (
    <div className="em-lavender-canvas em-circuit-grid-light relative min-h-screen overflow-x-clip text-[#211535]">
      <AnimatedCircuitBackdrop variant="light" />

      {/* Strict 3-Zone Glass Header */}
      <header className="sticky top-0 z-40 border-b border-white/60 bg-white/40 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-8 px-6">
          <Link
            to="/"
            className="font-display text-lg font-extrabold tracking-tight text-[#211535] whitespace-nowrap shrink-0"
          >
            ElectroMind AI
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#422B6B]">
            <a href="#features" className="hover:text-[#211535] transition-colors whitespace-nowrap shrink-0">
              Features
            </a>
            <a href="#preview" className="hover:text-[#211535] transition-colors whitespace-nowrap shrink-0">
              Oscilloscope
            </a>
            <a href="#tutor" className="hover:text-[#211535] transition-colors whitespace-nowrap shrink-0">
              Assistant
            </a>
            <Link to="/learn" className="hover:text-[#211535] transition-colors whitespace-nowrap shrink-0">
              Learn
            </Link>
            <Link to="/about" className="hover:text-[#211535] transition-colors whitespace-nowrap shrink-0">
              About
            </Link>
          </nav>

          <div className="flex items-center shrink-0">
            <Link
              to="/dashboard"
              className="rounded-xl bg-[#8B5CF6] px-4 py-2 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(139,92,246,0.35)] hover:bg-[#7C3AED] transition-colors whitespace-nowrap shrink-0"
            >
              Open Lab
            </Link>
          </div>
        </div>
      </header>

      {/* Full-Screen Cinematic 3D Hero */}
      <section className="relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1280px] items-center px-6 py-12 lg:py-16">
        <div className="grid w-full grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-6">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <p className="text-xs font-semibold tracking-wider text-[#6D28D9]">
              Design · Simulate · Understand
            </p>
            <h1 className="font-display text-[clamp(2.9rem,6vw,5.1rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-[#211535]">
              ENGINEER
              <br />
              <span className="bg-gradient-to-r from-[#6D28D9] via-[#8B5CF6] to-[#0284C7] bg-clip-text text-transparent">
                THE FUTURE.
              </span>
            </h1>
            <p className="max-w-lg text-base sm:text-lg leading-relaxed text-[#3E2863]">
              Design circuits. Explore electronics. Understand every connection.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/designer"
                className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-6 py-3 text-sm font-semibold text-white shadow-[0_12px_32px_rgba(124,58,237,0.34)] hover:bg-[#6D28D9] transition-all whitespace-nowrap"
              >
                Explore Circuit Lab
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/build-and-learn"
                className="em-glass-light-solid rounded-xl px-5 py-3 text-sm font-semibold text-[#211535] hover:bg-white/85 transition-colors whitespace-nowrap"
              >
                Start Learning
              </Link>
              <a
                href="#features"
                className="px-3 py-3 text-sm font-semibold text-[#5B21B6] hover:text-[#211535] transition-colors whitespace-nowrap"
              >
                Discover Features
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 relative flex items-center justify-center"
          >
            <div className="w-full max-w-[580px]">
              <HeroCircuitBulb3D />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Workflow Strip */}
      <section className="relative z-10 mx-auto max-w-[1280px] px-6 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {WORKFLOW_STEPS.map((step, i) => (
            <motion.div
              key={step.title}
              initial={reduce ? false : { opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.45, delay: i * 0.08 }}
              className="em-glass-light rounded-2xl p-6"
            >
              <p className="font-mono text-xs font-semibold text-[#7C3AED]">0{i + 1}</p>
              <h2 className="mt-2 font-display text-xl font-bold text-[#211535]">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#422B6B]">{step.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="relative z-10 mx-auto max-w-[1280px] px-6 py-16">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold tracking-wider text-[#6D28D9] mb-2">Platform Modules</p>
          <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#211535]">
            Built like a modern engineering instrument.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, index, title, desc, to }, i) => (
            <motion.div
              key={title}
              initial={reduce ? false : { opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: i * 0.05 }}
            >
              <TiltCard light className="em-glass-light h-full rounded-2xl p-6">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B5CF6]/15 text-[#6D28D9]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs text-[#6D28D9]/70">{index}</span>
                </div>
                <h3 className="mt-4 font-display text-lg font-bold text-[#211535]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#422B6B]">{desc}</p>
                <Link
                  to={to}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#6D28D9] hover:text-[#211535]"
                >
                  Launch module
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Dark Violet Oscilloscope Preview Window */}
      <section id="preview" className="relative z-10 mx-auto max-w-[1280px] px-6 py-16">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55 }}
          className="em-glass-strong overflow-hidden rounded-3xl p-6 sm:p-8 text-[#F5F3FF]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <p className="text-xs font-semibold tracking-wider text-cyan-300">
                Deep Violet Workspace Preview
              </p>
              <h2 className="font-display text-3xl font-bold leading-tight text-white">
                Step inside a luminous midnight-violet lab.
              </h2>
              <p className="text-sm leading-relaxed text-violet-100/80">
                When you launch any studio tool, ElectroMind AI shifts into a low-glare deep purple environment engineered for schematics, waveforms, Bode plots, and real-time node measurements.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  to="/waveforms"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition-all"
                >
                  Open Waveform Studio
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/simulator"
                  className="rounded-xl border border-violet-300/30 px-4 py-2.5 text-xs font-semibold text-violet-100 hover:bg-violet-500/20 transition-colors"
                >
                  Run Simulations
                </Link>
              </div>
            </div>
            <div className="lg:col-span-7 relative">
              <div className="relative overflow-hidden rounded-2xl border border-violet-300/20 bg-[#130826]/85 p-3">
                <div className="em-scope-scanline pointer-events-none absolute inset-0 z-10" />
                <PlotlyChart
                  data={previewChart}
                  layout={{
                    margin: { l: 48, r: 16, t: 24, b: 38 },
                    xaxis: { title: 'Time (ms)', gridcolor: 'rgba(196,181,253,0.14)' },
                    yaxis: { title: 'Voltage (V)', range: [0, 5.8], gridcolor: 'rgba(196,181,253,0.14)' },
                  }}
                  height={280}
                />
              </div>
            </div>
          </div>
        </motion.div>
      </section>

      {/* AI Tutor Introduction */}
      <section id="tutor" className="relative z-10 mx-auto max-w-[1280px] px-6 py-16">
        <div className="em-glass-light rounded-3xl p-8 sm:p-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8] text-white shadow-[0_10px_28px_rgba(139,92,246,0.35)]">
                <Bot className="h-5 w-5" />
              </div>
              <h2 className="font-display text-3xl font-bold text-[#211535]">
                Local Electronics Tutor — zero paid keys required.
              </h2>
              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-[#422B6B]">
                Get instant explanations of Ohm’s Law, Kirchhoff’s rules, RC filters, diodes, flip-flops, and numerical problems directly inside the floating glass assistant using deterministic local algorithms.
              </p>
              <Link
                to="/tutor"
                className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#6D28D9] transition-colors"
              >
                Open Electronics Tutor
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="lg:col-span-5 space-y-3">
              <div className="em-glass-light-solid rounded-2xl p-4 text-xs text-[#211535]">
                <p className="font-semibold text-[#6D28D9] flex items-center gap-1.5">
                  <Cpu className="h-3.5 w-3.5" /> Example Prompt
                </p>
                <p className="mt-1.5 font-medium">“Calculate current for V = 12, R = 470”</p>
              </div>
              <div className="rounded-2xl bg-[#20103D] p-4 text-xs text-[#F5F3FF] border border-violet-400/25 shadow-xl">
                <p className="font-mono text-cyan-300">I = V / R = 12 / 470</p>
                <p className="mt-1.5 font-mono text-emerald-300">I = 0.025532 A (25.53 mA)</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clean Footer */}
      <footer className="relative z-10 border-t border-white/50 bg-white/30 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] flex-col sm:flex-row items-center justify-between gap-4 px-6 py-6 text-xs text-[#422B6B]">
          <p className="font-display font-bold text-[#211535]">ElectroMind AI</p>
          <p>Design. Simulate. Understand. · Local numerical computation engine</p>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-[#211535]">Dashboard</Link>
            <Link to="/designer" className="hover:text-[#211535]">Circuit Studio</Link>
            <Link to="/about" className="hover:text-[#211535]">About</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
