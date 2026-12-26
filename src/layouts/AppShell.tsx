import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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
  const { user, isAuthenticated, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#0B1020] text-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col border-r border-slate-800/80 bg-[#111A2E]">
        <div className="flex h-16 items-center px-6 border-b border-slate-800/80">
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
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30'
                    : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100 border border-transparent'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-800/80 p-4">
          {isAuthenticated && user ? (
            <div className="space-y-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-100">{user.fullName}</p>
                <p className="truncate text-xs text-slate-400">{user.email}</p>
              </div>
              <button
                onClick={handleSignOut}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Link
                to="/login"
                className="rounded-lg bg-blue-600 px-3 py-2 text-center text-xs font-medium text-white hover:bg-blue-500 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="rounded-lg border border-slate-700 px-3 py-2 text-center text-xs font-medium text-slate-300 hover:bg-slate-800 transition-colors"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex w-64 max-w-[82vw] flex-col bg-[#0A0F1C] border-r border-slate-800">
            <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800">
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="font-display text-lg font-bold tracking-tight text-white"
              >
                ElectroMind AI
              </Link>
              <button
                onClick={() => setSidebarOpen(false)}
                aria-label="Close navigation"
                className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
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
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-blue-600/15 text-blue-400 border border-blue-500/30'
                        : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-100 border border-transparent'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-slate-800 p-4">
              {isAuthenticated && user ? (
                <button
                  onClick={() => {
                    setSidebarOpen(false);
                    handleSignOut();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setSidebarOpen(false)}
                  className="block rounded-lg bg-blue-600 px-3 py-2 text-center text-xs font-medium text-white"
                >
                  Sign In
                </Link>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#070B14]/95 px-4 sm:px-6 lg:px-8 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden rounded-md p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-lg font-semibold tracking-tight text-white">
                {title}
              </h1>
              {subtitle && (
                <p className="hidden sm:block truncate text-xs text-slate-400">{subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">{actions}</div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
