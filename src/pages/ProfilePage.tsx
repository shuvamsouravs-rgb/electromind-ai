import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../layouts/AppShell';
import { useAuth } from '../hooks/useAuth';
import { extractApiError, fetchProfile, updateProfileName } from '../services/api';

export function ProfilePage() {
  const { user, isAuthenticated, setUser, signOut } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [stats, setStats] = useState<{
    circuits: number;
    simulations: number;
    reports: number;
    tutorQuestions: number;
  } | null>(null);
  const [status, setStatus] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetchProfile()
      .then((data) => {
        setFullName(data.user.fullName);
        setStats(data.stats);
      })
      .catch(() => {});
  }, [isAuthenticated]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const updated = await updateProfileName(fullName);
      setUser(updated.user);
      setStatus({ type: 'ok', text: 'Profile updated successfully.' });
    } catch (err) {
      setStatus({ type: 'error', text: extractApiError(err) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="User Profile"
      subtitle="Manage your student account and view your saved laboratory totals"
    >
      {!isAuthenticated || !user ? (
        <div className="max-w-lg rounded-xl border border-slate-800 bg-[#0D1322] p-8 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Not signed in</h2>
          <p className="text-sm text-slate-400">
            Sign in or create a student account to persist your profile, circuits, simulations, and lab reports locally in SQLite.
          </p>
          <div className="flex gap-3">
            <Link to="/login" className="rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-500">
              Sign In
            </Link>
            <Link to="/register" className="rounded-lg border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800">
              Create Account
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSave} className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#0D1322] p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">Account Information</h2>

            {status && (
              <div
                className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                  status.type === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                }`}
              >
                {status.text}
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070B14] px-3.5 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Email Address</label>
              <input
                type="email"
                disabled
                value={user.email}
                className="w-full rounded-lg border border-slate-800 bg-[#070B14]/60 px-3.5 py-2.5 text-sm text-slate-400"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Member Since</label>
              <p className="font-mono text-xs text-slate-300">
                {new Date(user.createdAt).toLocaleDateString()}
              </p>
            </div>

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-blue-600 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  navigate('/');
                }}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
              >
                Sign Out
              </button>
            </div>
          </form>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4 content-start">
            {[
              { label: 'Saved Circuits', value: stats?.circuits ?? 0 },
              { label: 'Simulations Run', value: stats?.simulations ?? 0 },
              { label: 'Lab Reports', value: stats?.reports ?? 0 },
              { label: 'Tutor Questions', value: stats?.tutorQuestions ?? 0 },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-800 bg-[#0D1322] p-5">
                <p className="text-xs text-slate-400">{item.label}</p>
                <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-white">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
