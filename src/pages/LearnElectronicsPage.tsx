import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, BookOpen, CheckCircle2, HelpCircle, Sparkles } from 'lucide-react';
import { AppShell } from '../layouts/AppShell';

interface Lesson {
  id: string;
  category: string;
  title: string;
  theory: string;
  formula: string;
  example: string;
  labLink: string;
  labLabel: string;
  quiz: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
}

const LESSONS: Lesson[] = [
  {
    id: 'basic-ee',
    category: 'Basic Electrical Engineering',
    title: "Ohm's Law & Power Dissipation",
    theory:
      'Voltage (V) pushes electric charge, current (I) is the rate of flow, and resistance (R) opposes that flow. Power (P) measures how fast electrical energy is converted into heat.',
    formula: 'V = I × R   |   P = V × I = I²R',
    example: 'If V = 12 V and R = 470 Ω, then I = 12 / 470 ≈ 25.5 mA and P = 12 × 0.0255 ≈ 0.306 W.',
    labLink: '/calculator?tool=ohms_law',
    labLabel: "Open Ohm's Law Calculator",
    quiz: {
      question: 'If you double the resistance while keeping voltage constant, what happens to the current?',
      options: ['Current doubles', 'Current halves', 'Current stays the same', 'Current becomes zero'],
      correctIndex: 1,
      explanation: 'Since I = V / R, current is inversely proportional to resistance.',
    },
  },
  {
    id: 'circuit-theory',
    category: 'Circuit Theory',
    title: "Kirchhoff's Laws (KCL & KVL) & Voltage Dividers",
    theory:
      'KCL states that total current entering a node equals total current leaving it. KVL states that the algebraic sum of all voltages around any closed loop is zero.',
    formula: '∑I_in = ∑I_out   |   V_out = V_in × R₂ / (R₁ + R₂)',
    example: 'With Vin = 10 V, R1 = 1 kΩ, R2 = 1 kΩ, Vout = 10 × (1000 / 2000) = 5.0 V.',
    labLink: '/build-and-learn',
    labLabel: 'Build a Voltage Divider',
    quiz: {
      question: 'In a series voltage divider with R1 = R2, what is Vout?',
      options: ['Vin', '0.5 × Vin', '0.25 × Vin', '2 × Vin'],
      correctIndex: 1,
      explanation: 'Equal resistors split the input voltage equally: R2 / (R1 + R2) = 1/2.',
    },
  },
  {
    id: 'analog',
    category: 'Analog Electronics',
    title: 'RC Charging & Time Constant (τ)',
    theory:
      'A capacitor opposes sudden changes in voltage. When charged through a resistor R, it reaches 63.2% of the supply voltage in one time constant τ = R × C, and ~99.3% in 5τ.',
    formula: 'τ = R × C   |   Vc(t) = Vs × (1 − e^(−t/τ))',
    example: 'For R = 10 kΩ and C = 10 µF, τ = 10,000 × 10×10⁻⁶ = 0.1 s (100 ms).',
    labLink: '/simulator',
    labLabel: 'Simulate RC Transient',
    quiz: {
      question: 'After 1 time constant (t = τ), a charging capacitor reaches roughly what percentage of Vs?',
      options: ['50%', '63.2%', '86.5%', '99.3%'],
      correctIndex: 1,
      explanation: '1 − e⁻¹ ≈ 0.632, which is 63.2% of the final voltage.',
    },
  },
  {
    id: 'digital',
    category: 'Digital Electronics',
    title: 'Logic Levels, Pull-Up Resistors & Switching',
    theory:
      'Digital circuits represent binary 1 (HIGH, e.g., 3.3 V or 5 V) and 0 (LOW, 0 V). Pull-up or pull-down resistors prevent floating inputs when switches are open.',
    formula: 'V_IH(min) ≤ V_HIGH   |   V_IL(max) ≥ V_LOW',
    example: 'A 10 kΩ pull-up to 5 V draws only 0.5 mA when a button shorts the pin to GND.',
    labLink: '/designer',
    labLabel: 'Open Circuit Designer',
    quiz: {
      question: 'Why do we use a pull-up resistor on a microcontroller button input?',
      options: ['To increase current', 'To prevent a floating undefined state', 'To block DC', 'To amplify AC'],
      correctIndex: 1,
      explanation: 'Without a pull-up/pull-down, an open switch leaves the input pin floating and noisy.',
    },
  },
  {
    id: 'devices',
    category: 'Electronic Devices',
    title: 'Diodes, LEDs & Current Limiting',
    theory:
      'A silicon diode drops ~0.7 V when forward-biased, while a red LED drops ~1.8–2.0 V. Always place a series resistor to limit current and protect the LED.',
    formula: 'R_limit = (V_supply − V_LED) / I_LED',
    example: 'For Vs = 5 V, V_LED = 2 V, I_LED = 15 mA: R = (5 − 2) / 0.015 = 200 Ω (use 220 Ω).',
    labLink: '/calculator?tool=ohms_law',
    labLabel: 'Calculate LED Resistor',
    quiz: {
      question: 'What happens if you connect an LED directly across a 5 V supply with no resistor?',
      options: ['It dims safely', 'Excessive current damages the LED', 'It acts as a capacitor', 'Nothing happens'],
      correctIndex: 1,
      explanation: 'Once forward-biased, an LED has very low dynamic resistance and will draw destructive current.',
    },
  },
  {
    id: 'signals',
    category: 'Signals and Systems',
    title: 'Sinusoids, Frequency, Phase & RMS',
    theory:
      'AC signals vary periodically. Frequency f (Hz) is cycles per second (T = 1/f). RMS voltage (Vrms = Vp / √2) represents the equivalent DC heating value.',
    formula: 'v(t) = Vp · sin(2πft + φ)   |   Vrms = Vp / √2',
    example: 'A 10 V peak sine wave has Vpp = 20 V and Vrms = 10 / 1.414 ≈ 7.07 V.',
    labLink: '/waveforms',
    labLabel: 'Open Waveform Studio',
    quiz: {
      question: 'What is the time period T of a 1 kHz sine wave?',
      options: ['1 s', '10 ms', '1 ms', '0.1 ms'],
      correctIndex: 2,
      explanation: 'T = 1 / f = 1 / 1000 Hz = 0.001 s = 1 ms.',
    },
  },
  {
    id: 'comms',
    category: 'Communication Systems',
    title: 'RLC Resonance & Band-Selectivity',
    theory:
      'In a series RLC circuit, inductive reactance (XL = 2πfL) equals capacitive reactance (XC = 1/2πfC) at the resonant frequency f₀, minimizing impedance to R.',
    formula: 'f₀ = 1 / (2π√(LC))',
    example: 'For L = 10 mH and C = 1 µF, f₀ = 1 / (2π√(10⁻² × 10⁻⁶)) ≈ 1.59 kHz.',
    labLink: '/calculator?tool=resonance',
    labLabel: 'Calculate Resonance',
    quiz: {
      question: 'At resonance in a series RLC circuit, the total impedance Z equals:',
      options: ['Zero', 'Infinity', 'R (purely resistive)', 'XL + XC'],
      correctIndex: 2,
      explanation: 'At f₀, XL and XC cancel each other out, leaving only R.',
    },
  },
  {
    id: 'filters',
    category: 'Filter Design',
    title: 'Passive RC Low-Pass & High-Pass Filters',
    theory:
      'An RC low-pass filter passes low frequencies and attenuates high frequencies above the −3 dB cutoff frequency fc, where output power drops by half.',
    formula: 'f_c = 1 / (2πRC)   |   |H(f_c)| = 1/√2 ≈ −3.01 dB',
    example: 'With R = 1 kΩ and C = 0.1 µF, fc = 1 / (2π × 1000 × 0.1×10⁻⁶) ≈ 1591.5 Hz.',
    labLink: '/filters',
    labLabel: 'Open Filter Design Studio',
    quiz: {
      question: 'At the cutoff frequency fc of a first-order RC low-pass filter, what is the gain in dB?',
      options: ['0 dB', '−3 dB', '−20 dB', '−40 dB'],
      correctIndex: 1,
      explanation: 'At fc, |H| = 1/√2, which is 20·log10(1/√2) ≈ −3.01 dB.',
    },
  },
];

export function LearnElectronicsPage() {
  const prefersReduced = useReducedMotion();
  const [activeId, setActiveId] = useState(LESSONS[0].id);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [completed, setCompleted] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('electromind_completed_lessons') || '[]');
    } catch {
      return [];
    }
  });

  const lesson = LESSONS.find((l) => l.id === activeId) ?? LESSONS[0];
  const progressPct = Math.round((completed.length / LESSONS.length) * 100);

  const handleAnswer = (idx: number) => {
    setSelectedOption(idx);
    if (idx === lesson.quiz.correctIndex && !completed.includes(lesson.id)) {
      const next = [...completed, lesson.id];
      setCompleted(next);
      localStorage.setItem('electromind_completed_lessons', JSON.stringify(next));
    }
  };

  return (
    <AppShell
      title="Learn Electronics"
      subtitle="Interactive undergraduate ECE/EEE lessons with formulas, worked examples, and quick checks"
      actions={
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-[11px] text-[#94A3B8]">Course Progress</p>
            <p className="font-mono text-xs font-semibold text-[#14B8A6]">
              {completed.length}/{LESSONS.length} ({progressPct}%)
            </p>
          </div>
          <div className="w-24 h-2 rounded-full bg-[#111A2E] overflow-hidden border border-slate-800">
            <div className="h-full bg-[#14B8A6] transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Topic Sidebar */}
        <div className="lg:col-span-4 space-y-2">
          {LESSONS.map((item) => {
            const isDone = completed.includes(item.id);
            const isActive = item.id === lesson.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveId(item.id);
                  setSelectedOption(null);
                }}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#3B82F6] bg-[#151F33]'
                    : 'border-slate-800 bg-[#111A2E] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#22D3EE]">{item.category}</span>
                  {isDone && <CheckCircle2 className="h-4 w-4 text-[#14B8A6]" />}
                </div>
                <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">{item.title}</p>
              </button>
            );
          })}
        </div>

        {/* Lesson Content */}
        <motion.div
          key={lesson.id}
          initial={prefersReduced ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-8 space-y-5"
        >
          <div className="rounded-xl border border-slate-800 bg-[#151F33] p-6 space-y-5">
            <div>
              <span className="text-xs font-medium text-[#22D3EE]">{lesson.category}</span>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#F8FAFC]">{lesson.title}</h2>
            </div>

            <div className="space-y-2">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
                <BookOpen className="h-3.5 w-3.5 text-[#3B82F6]" />
                Core Theory
              </h3>
              <p className="text-sm leading-relaxed text-slate-200">{lesson.theory}</p>
            </div>

            <div className="rounded-lg border border-[#3B82F6]/30 bg-[#0B1020] p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#94A3B8] mb-1">Key Formula</p>
              <p className="font-mono text-sm font-semibold text-[#22D3EE]">{lesson.formula}</p>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#111A2E] p-4">
              <p className="text-[11px] uppercase tracking-wider text-[#94A3B8] mb-1">Worked Example</p>
              <p className="text-sm text-slate-200">{lesson.example}</p>
            </div>

            <div className="pt-1">
              <Link
                to={lesson.labLink}
                className="inline-flex items-center gap-2 rounded-lg bg-[#3B82F6] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {lesson.labLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          {/* Interactive Quiz */}
          <div className="rounded-xl border border-slate-800 bg-[#151F33] p-6">
            <h3 className="flex items-center gap-2 font-display text-base font-semibold text-white">
              <HelpCircle className="h-4 w-4 text-[#8B5CF6]" />
              Quick Concept Check
            </h3>
            <p className="mt-2 text-sm text-slate-200">{lesson.quiz.question}</p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {lesson.quiz.options.map((opt, idx) => {
                const isSelected = selectedOption === idx;
                const isCorrect = idx === lesson.quiz.correctIndex;
                let style = 'border-slate-700 bg-[#111A2E] text-slate-200 hover:border-[#3B82F6]';
                if (selectedOption !== null) {
                  if (isCorrect) style = 'border-[#14B8A6] bg-[#14B8A6]/15 text-[#F8FAFC]';
                  else if (isSelected) style = 'border-rose-500 bg-rose-500/15 text-rose-200';
                }
                return (
                  <button
                    key={opt}
                    onClick={() => handleAnswer(idx)}
                    className={`rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors cursor-pointer ${style}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
            {selectedOption !== null && (
              <p className="mt-3 text-xs text-[#22D3EE]">{lesson.quiz.explanation}</p>
            )}
          </div>
        </motion.div>
      </div>
    </AppShell>
  );
}
