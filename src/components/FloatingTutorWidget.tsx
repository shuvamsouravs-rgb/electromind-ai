import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, RotateCcw, Send, X } from 'lucide-react';
import { askTutor, extractApiError } from '../services/api';

interface ChatMsg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  formula?: string;
  calculatedResult?: string;
}

const QUICK_PROMPTS = [
  "Explain Ohm's Law",
  'Calculate current for V=12, R=470',
  'How does an RC low-pass filter work?',
  'Explain JK Flip-Flop',
];

export function FloatingTutorWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ask about electrical laws, components, simulation results, or numerical circuit problems. All calculations run locally with zero paid APIs.',
    },
  ]);

  const sendQuestion = async (raw: string) => {
    const q = raw.trim();
    if (!q || sending) return;
    setInput('');
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    setSending(true);
    try {
      const res = await askTutor(q);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          formula: res.formula,
          calculatedResult: res.calculatedResult,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { id: `e-${Date.now()}`, role: 'assistant', text: extractApiError(err) },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="em-glass-strong fixed bottom-22 right-5 z-50 flex h-[470px] w-[356px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl"
          >
            <div className="flex items-center justify-between border-b border-violet-300/20 bg-[#23124A]/85 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#A855F7] to-[#38BDF8] shadow-[0_0_18px_rgba(168,85,247,0.45)]">
                  <Bot className="h-4 w-4 text-white" />
                </div>
                <div>
                  <p className="font-display text-xs font-semibold text-white">Electronics Tutor</p>
                  <p className="text-[10px] text-violet-200/75">Local rule-based assistant</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMessages([
                      {
                        id: 'reset',
                        role: 'assistant',
                        text: 'Chat cleared. Ask about any circuit law, filter, logic gate, or calculation.',
                      },
                    ])
                  }
                  title="Reset chat"
                  className="rounded-md p-1.5 text-violet-200/70 hover:bg-violet-500/20 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close tutor"
                  className="rounded-md p-1.5 text-violet-200/70 hover:bg-violet-500/20 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'ml-8 bg-[#8B5CF6]/35 border border-violet-400/35 text-white'
                      : 'mr-4 bg-[#170A33]/80 border border-violet-300/18 text-violet-100'
                  }`}
                >
                  <p>{m.text}</p>
                  {m.formula && (
                    <p className="mt-1.5 rounded bg-[#0F0622]/75 px-2 py-1 font-mono text-[11px] text-cyan-300">
                      {m.formula}
                    </p>
                  )}
                  {m.calculatedResult && (
                    <p className="mt-1 font-mono text-[11px] text-emerald-300">
                      {m.calculatedResult}
                    </p>
                  )}
                </motion.div>
              ))}
              {sending && (
                <p className="text-[11px] font-mono text-violet-300/70 px-1">Calculating…</p>
              )}
            </div>

            {messages.length <= 2 && (
              <div className="flex flex-wrap gap-1.5 px-3.5 pb-2">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => void sendQuestion(qp)}
                    className="rounded-lg border border-violet-300/20 bg-violet-500/10 px-2 py-1 text-[10px] text-violet-100 hover:border-cyan-400/50 hover:text-white transition-colors"
                  >
                    {qp}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-violet-300/20 bg-[#1B0D39]/90 p-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a circuit question…"
                className="flex-1 rounded-lg border border-violet-300/20 bg-[#120728] px-3 py-2 text-xs text-white placeholder:text-violet-300/45 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label="Send question"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8] text-white hover:brightness-110 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Toggle floating AI electronics tutor"
        className="fixed bottom-5 right-5 z-50 flex h-13 w-13 items-center justify-center rounded-full border border-violet-200/40 bg-gradient-to-br from-[#8B5CF6] via-[#A855F7] to-[#38BDF8] text-white shadow-[0_0_28px_rgba(168,85,247,0.5)] transition-transform duration-200 hover:scale-105 active:scale-95"
      >
        {open ? <X className="h-5 w-5" /> : <Bot className="h-5 w-5" />}
      </button>
    </>
  );
}
