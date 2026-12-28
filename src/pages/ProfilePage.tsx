import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Award,
  CircuitBoard,
  Cpu,
  Edit3,
  FileText,
  LogOut,
  Sparkles,
  Trophy,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { AppShell } from '../layouts/AppShell';
import { AnimatedCounter, AnimatedProgressRing, GlassPanel, TiltCard } from '../components/GlassUI';
import { useAuth } from '../hooks/useAuth';
import { extractApiError, fetchProfile, updateProfileName } from '../services/api';

const PROFILE_META_KEY = 'electromind_profile_meta';

type ProfileMeta = {
  specialization: string;
  semester: string;
};

type DetailModalItem = {
  title: string;
  category: string;
  metric: string;
  description: string;
  criteria: string;
  unlocked?: boolean;
};

function readMeta(): ProfileMeta {
  try {
    const raw = localStorage.getItem(PROFILE_META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProfileMeta>;
      return {
        specialization: parsed.specialization || 'Analog & Digital Circuit Design',
        semester: parsed.semester || 'ECE Engineering Student',
      };
    }
  } catch {
    // ignore storage parse failure
  }
  return {
    specialization: 'Analog & Digital Circuit Design',
    semester: 'ECE Engineering Student',
  };
}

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

export function ProfilePage() {
  const { user, isAuthenticated, setUser, signOut } = useAuth();
  const navigate = useNavigate();
  const reduce = useReducedMotion();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [meta, setMeta] = useState<ProfileMeta>(readMeta);
  const [completedChallenges, setCompletedChallenges] = useState(0);
  const [stats, setStats] = useState<{
    circuits: number;
    simulations: number;
    reports: number;
    tutorQuestions: number;
  } | null>(null);
  const [status, setStatus] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [detailItem, setDetailItem] = useState<DetailModalItem | null>(null);

  useEffect(() => {
    setCompletedChallenges(readCompletedChallenges());
    if (!isAuthenticated) return;
    fetchProfile()
      .then((data) => {
        setFullName(data.user.fullName);
        setStats(data.stats);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  useEffect(() => {
    if (!detailItem) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDetailItem(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [detailItem]);

  const initials = useMemo(() => {
    const source = (fullName || user?.fullName || 'EM').trim();
    return source
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
  }, [fullName, user?.fullName]);

  const totals = useMemo(
    () => ({
      circuits: stats?.circuits ?? 0,
      simulations: stats?.simulations ?? 0,
      reports: stats?.reports ?? 0,
      tutorQuestions: stats?.tutorQuestions ?? 0,
      challenges: completedChallenges,
    }),
    [stats, completedChallenges]
  );

  const progressPct = useMemo(() => {
    const score =
      Math.min(25, totals.circuits * 5) +
      Math.min(35, totals.simulations * 5) +
      Math.min(15, totals.reports * 5) +
      Math.min(10, totals.tutorQuestions * 2) +
      Math.min(15, totals.challenges * 5);
    return Math.min(100, score);
  }, [totals]);

  const achievements = useMemo(
    () => [
      {
        id: 'first-circuit',
        title: 'Schematic Architect',
        desc: 'Save your first interactive schematic to your workspace.',
        unlocked: totals.circuits >= 1,
        progress: `${Math.min(totals.circuits, 1)} / 1`,
        icon: CircuitBoard,
        criteria: 'Create and save at least 1 circuit inside Circuit Designer.',
      },
      {
        id: 'solver-runner',
        title: 'Numerical Verifier',
        desc: 'Run 5 verified DC, transient, or AC simulations.',
        unlocked: totals.simulations >= 5,
        progress: `${Math.min(totals.simulations, 5)} / 5`,
        icon: Waves,
        criteria: 'Complete 5 simulation runs using the local MNA, RK4, or AC engines.',
      },
      {
        id: 'lab-author',
        title: 'Lab Documenter',
        desc: 'Generate and archive a structured electronics lab report.',
        unlocked: totals.reports >= 1,
        progress: `${Math.min(totals.reports, 1)} / 1`,
        icon: FileText,
        criteria: 'Save at least 1 experiment document in the Lab Reports page.',
      },
      {
        id: 'challenge-solver',
        title: 'Lab Challenger',
        desc: 'Clear hands-on missions inside Build & Learn Lab.',
        unlocked: totals.challenges >= 1,
        progress: `${Math.min(totals.challenges, 3)} / 3`,
        icon: Trophy,
        criteria: 'Solve interactive challenges in the Build & Learn Lab.',
      },
    ],
    [totals]
  );

  const skillBadges = useMemo(
    () => [
      {
        name: 'DC Nodal Analysis',
        level: totals.simulations >= 3 ? 'Active' : 'Starter',
        unlocked: totals.simulations >= 1,
        desc: 'Solve branch currents and node voltages with Modified Nodal Analysis.',
      },
      {
        name: 'Passive & Analog Design',
        level: totals.circuits >= 2 ? 'Practiced' : 'Starter',
        unlocked: totals.circuits >= 1,
        desc: 'Assemble dividers, RC/RL/RLC networks, diodes, and amplifier blocks.',
      },
      {
        name: 'Signal & Filter Intuition',
        level: totals.reports >= 1 ? 'Documented' : 'In Progress',
        unlocked: totals.simulations >= 2 || totals.reports >= 1,
        desc: 'Analyze phase shift, cutoff frequencies, and Bode magnitude plots.',
      },
      {
        name: 'Digital Logic Foundations',
        level: totals.challenges >= 1 ? 'Verified' : 'Ready',
        unlocked: totals.challenges >= 1 || totals.tutorQuestions >= 1,
        desc: 'Work with gates, flip-flops, truth tables, and combinational adders.',
      },
    ],
    [totals]
  );

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      localStorage.setItem(PROFILE_META_KEY, JSON.stringify(meta));
      const updated = await updateProfileName(fullName);
      setUser(updated.user);
      setStatus({ type: 'ok', text: 'Profile updated successfully.' });
      setEditing(false);
    } catch (err) {
      setStatus({ type: 'error', text: extractApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Student Profile"
      subtitle="Track your engineering progress, specialization, saved lab totals, and earned badges"
    >
      {!isAuthenticated || !user ? (
        <GlassPanel variant="dark-strong" className="max-w-xl p-8 space-y-5">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-cyan-300/60 bg-gradient-to-br from-[#8B5CF6]/45 to-[#38BDF8]/30 font-display text-xl font-bold text-white shadow-[0_0_24px_rgba(56,189,248,0.28)]">
              EM
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">Guest Engineer</h2>
              <p className="text-sm text-violet-200/75">Sign in to sync your saved circuits, simulations, and badges.</p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-violet-100/75">
            Create a local student account to persist your profile, saved schematics, simulation logs, and PDF lab reports in SQLite.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/login"
              className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-5 py-2.5 text-xs font-semibold text-white hover:brightness-110 transition-all"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="rounded-xl border border-violet-300/30 bg-white/8 px-5 py-2.5 text-xs font-semibold text-violet-50 hover:bg-white/15 transition-colors"
            >
              Create Account
            </Link>
          </div>
        </GlassPanel>
      ) : (
        <div className="space-y-6">
          {/* Hero Profile Glass Panel */}
          <GlassPanel variant="dark-strong" className="relative overflow-hidden p-6 sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 right-0 h-60 w-60 rounded-full bg-[#A855F7]/25 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-12 h-52 w-52 rounded-full bg-[#38BDF8]/18 blur-3xl"
            />

            <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
                <div className="relative shrink-0">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-cyan-300/70 bg-gradient-to-br from-[#8B5CF6] via-[#6D28D9] to-[#0EA5E9] font-display text-2xl font-bold text-white shadow-[0_0_32px_rgba(168,85,247,0.45)]">
                    {initials || 'EM'}
                  </div>
                </div>
                <div className="min-w-0 space-y-1">
                  <h2 className="truncate font-display text-2xl font-bold text-white">{user.fullName}</h2>
                  <p className="truncate text-sm text-cyan-200/90">{meta.specialization}</p>
                  <p className="text-xs text-violet-200/70">
                    <span>{user.email}</span>
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>Joined {new Date(user.createdAt).toLocaleDateString()}</span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5">
                <AnimatedProgressRing
                  value={progressPct}
                  size={92}
                  stroke={7}
                  label={`${progressPct}%`}
                  subLabel="Mastery"
                  color="#A855F7"
                  accentColor="#38BDF8"
                />
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-300/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/18 transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {editing ? 'Cancel Edit' : 'Edit Profile'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await signOut();
                      navigate('/');
                    }}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-300/25 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/20 transition-colors whitespace-nowrap"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            </div>

            {status && (
              <div
                className={`relative mt-5 rounded-xl border px-4 py-2.5 text-xs ${
                  status.type === 'ok'
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                    : 'border-rose-400/40 bg-rose-500/15 text-rose-100'
                }`}
              >
                {status.text}
              </div>
            )}

            <AnimatePresence initial={false}>
              {editing && (
                <motion.form
                  onSubmit={handleSave}
                  initial={reduce ? { opacity: 1 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: reduce ? 0 : 0.25 }}
                  className="relative overflow-hidden"
                >
                  <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-violet-300/15 pt-6">
                    <div>
                      <label className="block text-xs text-violet-200/80 mb-1.5">Full Name</label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full rounded-xl border border-violet-300/25 bg-[#110724]/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-violet-200/80 mb-1.5">Engineering Specialization</label>
                      <input
                        type="text"
                        value={meta.specialization}
                        onChange={(e) => setMeta((m) => ({ ...m, specialization: e.target.value }))}
                        placeholder="e.g. Embedded Systems & Signal Processing"
                        className="w-full rounded-xl border border-violet-300/25 bg-[#110724]/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-violet-200/80 mb-1.5">Track / Year</label>
                      <input
                        type="text"
                        value={meta.semester}
                        onChange={(e) => setMeta((m) => ({ ...m, semester: e.target.value }))}
                        placeholder="e.g. ECE Year 3"
                        className="w-full rounded-xl border border-violet-300/25 bg-[#110724]/80 px-3.5 py-2.5 text-sm text-white focus:border-cyan-300 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="mt-4 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="rounded-xl border border-violet-300/20 px-4 py-2 text-xs font-medium text-violet-200 hover:bg-white/10 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-5 py-2 text-xs font-semibold text-white hover:brightness-110 transition-all disabled:opacity-60"
                    >
                      {saving ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>
          </GlassPanel>

          {/* Animated Stat Counters (click for glass detail modal) */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              {
                label: 'Circuits Created',
                value: totals.circuits,
                color: 'text-violet-300',
                desc: 'Total schematic projects saved in your local workspace database.',
                criteria: 'Save circuits directly from the Circuit Designer toolbar.',
              },
              {
                label: 'Simulations Run',
                value: totals.simulations,
                color: 'text-cyan-300',
                desc: 'Completed DC Modified Nodal Analysis, RK4 transient, and AC sweep runs.',
                criteria: 'Run analyses in Circuit Designer or Circuit Simulator.',
              },
              {
                label: 'Lab Reports',
                value: totals.reports,
                color: 'text-pink-300',
                desc: 'Structured PDF-ready experiment summaries archived in SQLite.',
                criteria: 'Generate and save lab reports from the Lab Reports workspace.',
              },
              {
                label: 'Tutor Questions',
                value: totals.tutorQuestions,
                color: 'text-purple-300',
                desc: 'Questions answered by the local rule-based electronics tutor.',
                criteria: 'Ask formulas or troubleshooting questions from the floating tutor or Tutor page.',
              },
              {
                label: 'Challenges Cleared',
                value: totals.challenges,
                color: 'text-emerald-300',
                desc: 'Interactive engineering challenges solved in Build & Learn Lab.',
                criteria: 'Complete circuit missions in Build & Learn Lab to grow this counter.',
              },
            ].map((item) => (
              <TiltCard
                key={item.label}
                maxTilt={4}
                onClick={() =>
                  setDetailItem({
                    title: item.label,
                    category: 'Workspace Metric',
                    metric: `${item.value}`,
                    description: item.desc,
                    criteria: item.criteria,
                  })
                }
                className="em-glass rounded-2xl p-5 hover:border-cyan-300/40 transition-colors"
              >
                <p className="text-xs text-violet-200/80">{item.label}</p>
                <p className={`mt-2 font-mono text-3xl font-semibold tabular-nums ${item.color}`}>
                  <AnimatedCounter value={item.value} />
                </p>
                <p className="mt-1 text-[11px] text-violet-200/55">Click for details</p>
              </TiltCard>
            ))}
          </div>

          {/* Achievements + Skill Badges */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <GlassPanel className="lg:col-span-7 p-6">
              <div className="mb-4 flex items-center gap-2">
                <Award className="h-4 w-4 text-cyan-300" />
                <h3 className="font-display text-base font-semibold text-white">Recent Achievements</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {achievements.map((ach) => {
                  const Icon = ach.icon;
                  return (
                    <button
                      key={ach.id}
                      type="button"
                      onClick={() =>
                        setDetailItem({
                          title: ach.title,
                          category: ach.unlocked ? 'Unlocked Achievement' : 'Locked Achievement',
                          metric: ach.progress,
                          description: ach.desc,
                          criteria: ach.criteria,
                          unlocked: ach.unlocked,
                        })
                      }
                      className={`text-left rounded-xl border p-4 transition-all ${
                        ach.unlocked
                          ? 'border-cyan-300/35 bg-gradient-to-br from-[#24134A]/80 to-[#11203D]/70 hover:border-cyan-300/60'
                          : 'border-violet-300/15 bg-[#120826]/55 hover:border-violet-300/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
                            ach.unlocked
                              ? 'border-cyan-300/40 bg-cyan-400/20 text-cyan-200'
                              : 'border-violet-300/20 bg-white/5 text-violet-300/65'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <span className="font-mono text-[11px] tabular-nums text-violet-200/75">
                          {ach.progress}
                        </span>
                      </div>
                      <p className="mt-3 text-sm font-semibold text-white">{ach.title}</p>
                      <p className="mt-1 text-xs leading-relaxed text-violet-200/70">{ach.desc}</p>
                    </button>
                  );
                })}
              </div>
            </GlassPanel>

            <GlassPanel className="lg:col-span-5 p-6">
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-pink-300" />
                <h3 className="font-display text-base font-semibold text-white">Skill Badges</h3>
              </div>
              <div className="space-y-3">
                {skillBadges.map((badge) => (
                  <button
                    key={badge.name}
                    type="button"
                    onClick={() =>
                      setDetailItem({
                        title: badge.name,
                        category: `Skill Badge · ${badge.level}`,
                        metric: badge.unlocked ? 'Active' : 'Starter',
                        description: badge.desc,
                        criteria: 'Keep running simulations, saving schematics, and solving labs to strengthen this badge.',
                        unlocked: badge.unlocked,
                      })
                    }
                    className="w-full text-left flex items-center gap-3.5 rounded-xl border border-violet-300/18 bg-[#120826]/60 px-4 py-3.5 hover:border-violet-300/45 hover:bg-[#1c0e3a]/80 transition-colors"
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        badge.unlocked
                          ? 'border-violet-300/45 bg-violet-500/25 text-violet-100'
                          : 'border-violet-300/15 bg-white/5 text-violet-300/60'
                      }`}
                    >
                      {badge.unlocked ? <Zap className="h-4 w-4" /> : <Cpu className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-white">{badge.name}</p>
                      <p className="truncate text-xs text-violet-200/70">{badge.desc}</p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-cyan-300">{badge.level}</span>
                  </button>
                ))}
              </div>
            </GlassPanel>
          </div>
        </div>
      )}

      {/* Detail Glass Modal */}
      <AnimatePresence>
        {detailItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.16 }}
            onClick={() => setDetailItem(null)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0418]/75 backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: reduce ? 0 : 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="em-glass-strong w-full max-w-md rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-cyan-300">
                    {detailItem.category}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-white">{detailItem.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  aria-label="Close details"
                  className="rounded-lg p-1.5 text-violet-200/75 hover:bg-white/10 hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="rounded-xl border border-violet-300/20 bg-[#120826]/70 px-4 py-3 flex items-center justify-between">
                <span className="text-xs text-violet-200/75">Current Status</span>
                <span className="font-mono text-lg font-semibold tabular-nums text-white">{detailItem.metric}</span>
              </div>
              <p className="text-sm leading-relaxed text-violet-100/85">{detailItem.description}</p>
              <p className="text-xs leading-relaxed text-violet-200/70">
                <span className="font-semibold text-white">How to progress: </span>
                {detailItem.criteria}
              </p>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="rounded-xl border border-violet-300/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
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
