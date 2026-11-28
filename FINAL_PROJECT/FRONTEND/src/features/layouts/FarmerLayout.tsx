import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Calculator,
  Camera,
  ChevronRight,
  Command,
  History,
  LogOut,
  Package,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { dur, ease } from '@/config/motion';
import { useAppStore } from '@/store/useAppStore';
import { FertileafLogo } from '@/features/intro/LeafMark';

export function FarmerLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const users = useAppStore((s) => s.users);
  const announcementBanner = useAppStore((s) => s.announcementBanner);
  const logout = useAppStore((s) => s.logout);
  const setImpersonateUser = useAppStore((s) => s.setImpersonateUser);

  const [paletteOpen, setPaletteOpen] = useState(false);

  const activeUser = users.find((u) => u.id === (impersonateUserId || currentUserId));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItems = [
    { to: '/app', label: 'Scan Leaf', icon: Camera, matchScan: true },
    { to: '/app/calculator', label: 'Fertilizer Plan', icon: Calculator },
    { to: '/app/fertilizers', label: 'Fertilizers', icon: Package },
    { to: '/app/history', label: 'History', icon: History },
  ];

  const isOverviewActive = location.pathname === '/app/overview';
  const isProfileActive = location.pathname.startsWith('/app/profile');

  return (
    <div className="min-h-screen flex bg-paper text-ink">
      {/* Persistent Desktop Sidebar Rail */}
      <aside className="w-[268px] shrink-0 border-r border-line bg-gradient-to-b from-mist via-mist/70 to-paper flex flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="space-y-5">
          {/* Clicking Fertileaf AI Logo + Name opens Overview Page */}
          <div className="border-b border-line pb-4">
            <button
              type="button"
              onClick={() => navigate('/app/overview')}
              title="Open Farm Overview"
              className={`hover-sheen w-full flex items-center justify-between gap-2 rounded-card border px-3 py-2.5 text-left group transition-all ${
                isOverviewActive
                  ? 'border-leaf-500 bg-leaf-50 shadow-sm'
                  : 'border-line/80 bg-paper hover:border-leaf-500 shadow-[0_4px_14px_-8px_rgba(16,40,28,0.14)]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-leaf-200/80 bg-leaf-50/70 p-1 shadow-xs transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                  <FertileafLogo size={30} glow className="animate-fertileaf-emblem" />
                </span>
                <div className="min-w-0">
                  <div className="wordmark-breath text-lg font-semibold leading-none text-ink">
                    Fertileaf AI
                  </div>
                  <div className="text-[11px] font-medium text-muted mt-1">
                    Farmer Overview
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted group-hover:text-leaf-700 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          </div>

          <div>
            <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted/80">
              Workspace
            </div>
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = item.matchScan
                  ? location.pathname === '/app' || location.pathname.startsWith('/app/scan') || location.pathname.startsWith('/app/result')
                  : location.pathname.startsWith(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={`relative flex items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf-700/40 ${
                      active ? 'text-white' : 'text-muted hover:bg-paper/80 hover:text-ink'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="farmer-nav-pill"
                        transition={{ duration: reduce ? 0 : dur.quick, ease: ease.out }}
                        className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-600 to-leaf-700 shadow-[0_8px_18px_-10px_rgba(27,122,76,0.65)]"
                      />
                    )}
                    <Icon className="relative z-10 h-4 w-4 shrink-0" />
                    <span className="relative z-10">{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="space-y-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="w-full flex items-center justify-between rounded-card border border-line bg-paper px-3 py-2.5 text-xs font-medium text-ink shadow-[0_2px_10px_-6px_rgba(16,40,28,0.08)] hover:border-leaf-500 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-control bg-leaf-50 text-leaf-700">
                <Command className="h-3.5 w-3.5" />
              </span>
              Quick jump crop
            </span>
            <kbd className="rounded border border-line bg-mist px-1.5 py-0.5 text-[10px] text-muted">Ctrl K</kbd>
          </button>

          <div
            className={`rounded-card border p-1.5 flex items-center justify-between gap-1.5 transition-colors shadow-[0_4px_14px_-8px_rgba(16,40,28,0.1)] ${
              isProfileActive ? 'border-leaf-500 bg-leaf-50/80' : 'border-line bg-paper'
            }`}
          >
            <button
              type="button"
              onClick={() => navigate('/app/profile')}
              title="Open Plots & Profile"
              className="flex-1 min-w-0 flex items-center gap-2.5 rounded-control p-1 text-left hover:bg-mist/60 transition-colors"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control border transition-colors ${
                  isProfileActive
                    ? 'border-leaf-600 bg-leaf-600 text-white'
                    : 'border-leaf-200 bg-leaf-50 text-leaf-700'
                }`}
              >
                <UserIcon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink truncate leading-tight">{activeUser?.name || 'Farmer'}</div>
                <div className="text-[11px] text-muted truncate mt-0.5">{activeUser?.location || 'Plots & Profile'}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              title="Sign out"
              className="rounded-control p-2 text-muted hover:text-danger hover:bg-danger-50 transition-colors shrink-0"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Desktop Content Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {impersonateUserId && (
          <div className="bg-marigold-50 border-b border-amber-200 px-8 py-2.5 flex items-center justify-between text-xs text-marigold-ink">
            <span className="font-semibold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Read-only Admin Preview Mode — Viewing as {activeUser?.name}
            </span>
            <button
              type="button"
              onClick={() => {
                setImpersonateUser(null);
                navigate('/admin/users');
              }}
              className="rounded-control border border-amber-300 bg-paper px-3 py-1 font-semibold hover:bg-marigold-50"
            >
              Exit to Admin Console
            </button>
          </div>
        )}

        {announcementBanner && (
          <div className="border-b border-line bg-gradient-to-r from-leaf-50/75 via-mist to-paper px-8 py-2 text-xs text-muted flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-leaf-600" />
              {announcementBanner}
            </span>
            <span className="font-semibold text-leaf-700">8 / 8 Crop Models Ready</span>
          </div>
        )}

        <main className="flex-1 px-10 py-8 max-w-[1440px] w-full mx-auto">
          <motion.div
            key={location.pathname}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur.quick, ease: ease.out }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Desktop Ctrl+K Quick Crop Command Palette */}
      <AnimatePresence>
        {paletteOpen && (
          <motion.div
            onClick={() => setPaletteOpen(false)}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] flex items-start justify-center pt-24"
          >
            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduce ? undefined : { opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: dur.quick, ease: ease.out }}
              onClick={(e) => e.stopPropagation()}
              className="w-[560px] rounded-panel border border-line bg-paper shadow-[0_28px_64px_-20px_rgba(16,40,28,0.3)] overflow-hidden"
            >
              <div className="border-b border-line bg-mist/60 px-5 py-3.5 flex items-center justify-between">
                <span className="text-sm font-semibold text-ink">Jump directly to crop scan</span>
                <kbd className="rounded border border-line bg-paper px-2 py-0.5 text-[10px] font-medium text-muted">ESC</kbd>
              </div>
              <div className="grid grid-cols-2 gap-2.5 p-4">
                {CROP_LIST.map((crop) => (
                  <button
                    key={crop.key}
                    type="button"
                    onClick={() => {
                      setPaletteOpen(false);
                      navigate(`/app?crop=${crop.key}`);
                    }}
                    className="harita-surface-hover flex items-center justify-between rounded-card border border-line bg-mist/50 px-3.5 py-2.5 text-left hover:border-leaf-600 hover:bg-leaf-50 transition-colors"
                  >
                    <div>
                      <div className="text-sm font-semibold text-ink">{crop.displayName}</div>
                      <div className="text-xs text-muted">{crop.classes.length} classes</div>
                    </div>
                    <span className="rounded-chip bg-paper border border-leaf-200 px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">
                      Scan
                    </span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
