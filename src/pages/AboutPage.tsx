import { Link } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';

const EQUATIONS = [
  { name: "Ohm's Law", eq: 'V = I × R,  P = V × I' },
  { name: 'Resistors in Series / Parallel', eq: 'R_s = ∑Rᵢ,  1/R_p = ∑(1/Rᵢ)' },
  { name: 'Capacitor Current', eq: 'i(t) = C · dv/dt' },
  { name: 'Inductor Voltage', eq: 'v(t) = L · di/dt' },
  { name: 'RC & RL Time Constants', eq: 'τ_RC = R·C,  τ_RL = L/R' },
  { name: 'Series RLC Impedance', eq: 'Z = R + j(ωL − 1/(ωC))' },
  { name: 'Resonance Frequency', eq: 'f₀ = 1 / (2π√(LC))' },
  { name: 'RC Low-Pass Transfer Function', eq: 'H(jω) = 1 / (1 + jωRC)' },
  { name: 'RC High-Pass Transfer Function', eq: 'H(jω) = jωRC / (1 + jωRC)' },
];

export function AboutPage() {
  return (
    <AppShell
      title="About ElectroMind AI"
      subtitle="Engineering methodology, numerical solvers, and open local architecture"
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0D1322] p-6 space-y-4">
            <h2 className="font-display text-2xl font-bold text-white">
              Design. Simulate. Understand.
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              ElectroMind AI is an Electronics and Communication Engineering laboratory platform combining interactive schematic design, genuine numerical simulation, signal visualization, filter Bode plotting, PDF lab reporting, and a local rule-based learning assistant.
            </p>
            <p className="text-sm leading-relaxed text-slate-400">
              All calculations execute locally using deterministic algorithms with zero paid API dependencies, zero external LLM keys, and zero fabricated telemetry.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link to="/designer" className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500">
                Open Circuit Designer
              </Link>
              <Link to="/simulator" className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800">
                Launch Simulator
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 overflow-hidden rounded-xl border border-slate-800 bg-[#0D1322] min-h-[240px]">
            <img
              src="/src/assets/images/about_pcb_macro_1798286152752.jpg"
              alt="Top-down architectural macro photograph of a dark slate multilayer printed circuit board"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              title: 'Modified Nodal Analysis (MNA)',
              body: 'DC operating-point schematics are reduced into electrical nets via Union-Find, stamped into the [G B; C D] matrix, and solved via Gaussian elimination with partial pivoting.',
            },
            {
              title: 'Runge-Kutta (RK4) Integration',
              body: 'RC, RL, and series RLC transient step responses integrate exact state-space differential equations using sub-stepped fourth-order Runge-Kutta integration.',
            },
            {
              title: 'Local Rule-Based Tutor',
              body: 'Matches student queries against a verified 16-topic ECE dictionary and parses SI-prefixed numerical inputs directly into the mathematical solver—architected for optional future Ollama local LLM integration.',
            },
          ].map((card) => (
            <div key={card.title} className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
              <h3 className="font-display text-base font-semibold text-white">{card.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{card.body}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0D1322] p-6">
          <h2 className="font-display text-base font-semibold text-white mb-4">Governing Equations Implemented</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-4 font-medium">Concept</th>
                  <th className="py-2 font-medium">Equation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {EQUATIONS.map((row) => (
                  <tr key={row.name}>
                    <td className="py-2.5 pr-4 text-slate-200 font-medium">{row.name}</td>
                    <td className="py-2.5 font-mono text-cyan-300">{row.eq}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
