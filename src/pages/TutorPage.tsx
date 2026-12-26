import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BookOpen, Search, Send } from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { askTutor, extractApiError, fetchTutorTopics } from '../services/api';
import type { TutorResponse } from '../types/electronics';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  response?: TutorResponse;
}

interface TopicSummary {
  id: string;
  title: string;
  formula: string;
  explanation: string;
  steps: string[];
  related: string[];
}

const SUGGESTED_QUESTIONS = [
  'Calculate current for V=12, R=470',
  'Find resonance frequency for L=10mH, C=1uF',
  'Calculate RC time constant for R=1k, C=10uF',
  'Explain RC low-pass filter cutoff frequency',
  'What is the difference between KCL and KVL?',
  'Explain phase difference in capacitors and inductors',
];

export function TutorPage() {
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [topicQuery, setTopicQuery] = useState('');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Welcome to the local rule-based Electronics Tutor.',
      response: {
        topic: 'How to Use',
        supported: true,
        answer:
          'This assistant uses a verified local electronics knowledge base and exact mathematical solvers. It does not call OpenAI, Gemini, or any paid external AI service. Ask conceptual questions or include circuit values like V=12, R=470 or R=1k, C=10uF for worked step-by-step calculations.',
        formula: 'V = I × R   |   τ = RC   |   f₀ = 1 / (2π√LC)',
        steps: [
          'Ask a concept question (e.g., KCL, KVL, RLC resonance, passive filters).',
          'Provide numeric parameters to trigger automatic SI-prefix parsing and computation.',
          'Use the Topic Dictionary on the right to browse all supported engineering entries.',
        ],
        relatedTopics: ["Ohm's Law", 'RC Circuits and Time Constant', 'Resonance Frequency'],
        engineMode: 'local-rule-based',
      },
    },
  ]);

  useEffect(() => {
    fetchTutorTopics()
      .then(setTopics)
      .catch(() => {});
  }, []);

  const filteredTopics = useMemo(() => {
    const q = topicQuery.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.formula.toLowerCase().includes(q) ||
        t.explanation.toLowerCase().includes(q)
    );
  }, [topics, topicQuery]);

  const sendQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    setInput('');
    setLoading(true);
    try {
      const response = await askTutor(q);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: response.answer,
          response,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: extractApiError(err, 'Unable to evaluate question.'),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(input);
  };

  return (
    <AppShell
      title="Electronics Tutor"
      subtitle="Local rule-based assistant with formula retrieval and numerical solving (no paid APIs)"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chat Column */}
        <div className="lg:col-span-8 flex flex-col rounded-xl border border-slate-800 bg-[#0D1322] h-[660px]">
          <div className="border-b border-slate-800 px-5 py-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-white">Interactive Q&A Workspace</span>
            <span className="font-mono text-[11px] text-cyan-400">
              Engine: Local Rule-Based · Optional Ollama Hook Ready
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] rounded-xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-800 bg-[#070B14] text-slate-200 space-y-2.5'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <p>{msg.text}</p>
                  ) : msg.response ? (
                    <>
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold text-cyan-400">
                          {msg.response.topic}
                        </span>
                        {!msg.response.supported && (
                          <span className="text-[11px] text-amber-400">Out of scope</span>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-slate-200 whitespace-pre-line">
                        {msg.response.answer}
                      </p>
                      {msg.response.formula && (
                        <div className="rounded-lg border border-slate-800 bg-[#0D1322] px-3 py-2 font-mono text-xs text-cyan-300">
                          {msg.response.formula}
                        </div>
                      )}
                      {msg.response.steps.length > 0 && (
                        <ol className="space-y-1 text-xs text-slate-300 list-decimal list-inside">
                          {msg.response.steps.map((s, idx) => (
                            <li key={idx}>{s}</li>
                          ))}
                        </ol>
                      )}
                    </>
                  ) : (
                    <p className="text-rose-300">{msg.text}</p>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_QUESTIONS.slice(0, 3).map((q) => (
                <button
                  key={q}
                  onClick={() => sendQuestion(q)}
                  className="rounded-lg border border-slate-700 bg-[#070B14] px-2.5 py-1 text-[11px] text-slate-300 hover:border-blue-500/50 hover:text-white transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask e.g. Find f0 for L=10mH, C=1uF or Explain KVL..."
                className="flex-1 rounded-lg border border-slate-700 bg-[#070B14] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                Ask
              </button>
            </form>
          </div>
        </div>

        {/* Searchable Topic Dictionary */}
        <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0D1322] flex flex-col h-[660px]">
          <div className="p-4 border-b border-slate-800 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <BookOpen className="h-4 w-4 text-cyan-400" />
              <span>Topic Dictionary ({topics.length})</span>
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
                placeholder="Search topics or formulas…"
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {filteredTopics.map((topic) => (
              <button
                key={topic.id}
                onClick={() => sendQuestion(`Explain ${topic.title}`)}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14] p-3 text-left hover:border-blue-500/40 transition-colors"
              >
                <p className="text-xs font-semibold text-slate-100">{topic.title}</p>
                <p className="mt-1 font-mono text-[11px] text-cyan-400">{topic.formula}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
