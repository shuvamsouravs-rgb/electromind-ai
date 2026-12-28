import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  BookOpen,
  Bot,
  Calculator,
  CircuitBoard,
  FileText,
  FolderOpen,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  SlidersHorizontal,
  Sparkles,
  User,
  Waves,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { AnimatedCircuitBackdrop } from '../components/AnimatedCircuitBackdrop';
import { FloatingTutorWidget } from '../components/FloatingTutorWidget';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/build-and-learn', label: 'Build & Learn Lab', icon: Sparkles },
  { to: '/learn', label: 'Learn Electronics', icon: BookOpen },
  { to: '/designer', label: 'Circuit Designer', icon: CircuitBoard },
  { to: '/calculator', label: 'Circuit Calculator', icon: Calculator },
  { to: '/simulator', label: 'Circuit Simulator', icon: Activity },
  { to: '/waveforms', label: 'Waveform Studio', icon: Waves },
  { to: '/filters', label: 'Filter Design', icon: SlidersHorizontal },
  { to: '/tutor', label: 'Electronics Tutor', icon: Bot },
  { to: '/projects', label: 'Saved Projects', icon: FolderOpen },
  { to: '/reports', label: 'Lab Reports', icon: FileText },
  { to: '/profile', label: 'Profile', icon: User },
  { to: '/about', label: 'About Project', icon: Info },
];

export function AppShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const { user, isAuthenticated, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="em-workspace-canvas em-circuit-grid em-workspace-scope relative min-h-screen overflow-x-clip flex text-[#F5F3FF]">
      <AnimatedCircuitBackdrop variant="dark" />

      {/* Desktop Glass Sidebar */}
      <aside className="relative z-20 hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col bg-[#190B36]/75 backdrop-blur-xl border-r border-violet-300/18">
        <div className="flex h-16 items-center gap-2.5 px-6 border-b border-violet-300/15">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8] shadow-[0_0_16px_rgba(139,92,246,0.45)]">
            <CircuitBoard className="h-4 w-4 text-white" />
          </div>
          <Link to="/" className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            ElectroMind AI
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
            const active = location.pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all whitespace-nowrap border ${
                  active
                    ? 'bg-gradient-to-r from-[#8B5CF6]/30 to-[#38BDF8]/15 border-violet-400/40 text-white shadow-[0_0_18px_rgba(139,92,246,0.18)]'
                    : 'text-violet-200/75 hover:bg-white/8 hover:text-white border-transparent'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-violet-300/70'}`} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-violet-300/15 p-4 bg-[#14082C]/45">
          {isAuthenticated && user ? (
            <div className="space-y-3">
              <Link to="/profile" className="flex items-center gap-2.5 min-w-0 group">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-cyan-300/50 bg-gradient-to-br from-[#8B5CF6] to-[#0EA5E9] font-display text-xs font-bold text-white">
                  {user.fullName
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase() || '')
                    .join('')}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white group-hover:text-cyan-200 transition-colors">
                    {user.fullName}
                  </p>
                  <p className="truncate text-xs text-violet-200/60">{user.email}</p>
                </div>
              </Link>
              <button
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-300/22 bg-white/6 px-3 py-1.5 text-xs font-medium text-violet-100 hover:bg-white/14 hover:text-white transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                className="rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-3 py-2 text-center text-xs font-semibold text-white hover:brightness-110 transition-all"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-xl border border-violet-300/25 bg-white/6 px-3 py-2 text-center text-xs font-medium text-violet-100 hover:bg-white/12 transition-colors"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Glass Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#0A0318]/75 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-68 max-w-[84vw] flex-col bg-[#190B36]/92 backdrop-blur-2xl border-r border-violet-300/22">
            <div className="flex h-16 items-center justify-between px-5 border-b border-violet-300/15">
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-white"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-[#8B5CF6] to-[#38BDF8]">
                  <CircuitBoard className="h-3.5 w-3.5 text-white" />
                </div>
                ElectroMind AI
              </Link>
              <button
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation"
                className="rounded-lg p-1.5 text-violet-200/80 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                const active = location.pathname === to;
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all border ${
                      active
                        ? 'bg-gradient-to-r from-[#8B5CF6]/30 to-[#38BDF8]/15 border-violet-400/40 text-white'
                        : 'text-violet-200/75 hover:bg-white/8 hover:text-white border-transparent'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-cyan-300' : 'text-violet-300/70'}`} />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-violet-300/15 p-4">
              {isAuthenticated && user ? (
                <button
                  onClick={() => {
                    setSidebarOpen(false);
                    handleSignOut();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-300/25 bg-white/8 px-3 py-2 text-xs font-medium text-violet-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setSidebarOpen(false)}
                  className="block rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#38BDF8] px-3 py-2 text-center text-xs font-semibold text-white"
                >
                  Sign In
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace Area */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-violet-300/16 bg-[#160B2B]/72 px-4 sm:px-6 lg:px-8 backdrop-blur-xl">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden rounded-lg p-2 text-violet-100 hover:bg-white/10 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-semibold tracking-tight text-white">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block truncate text-xs text-violet-200/72">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">{actions}</div>
        </header>

        <motion.main
          key={location.pathname}
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto"
        >
          {children}
        </motion.main>
      </div>

      {location.pathname !== '/tutor' && <FloatingTutorWidget />}
    </div>
  );
}
