import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import {
  Activity,
  CheckSquare,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Pencil,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import { bootstrapBackend } from '@/lib/api';
import { dur, ease } from '@/config/motion';
import { useAppStore } from '@/store/useAppStore';
import { FertileafLogo } from '@/features/intro/LeafMark';

export function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const currentUserId = useAppStore((s) => s.currentUserId);
  const users = useAppStore((s) => s.users);
  const backendHealth = useAppStore((s) => s.backendHealth);
  const logout = useAppStore((s) => s.logout);

  const admin = users.find((u) => u.id === currentUserId);
  const pendingCount = users.filter((u) => u.status === 'pending').length;
  const isProfileActive = location.pathname.startsWith('/admin/profile');

  const navItems = [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/approvals', label: 'Approvals', icon: CheckSquare, badge: pendingCount },
    { to: '/admin/users', label: 'Farmers & Admins', icon: Users },
    { to: '/admin/workbench', label: 'Crop Workbench', icon: FlaskConical },
    { to: '/admin/catalogue', label: 'Fertilizers & Advice', icon: FileSpreadsheet },
    { to: '/admin/audit', label: 'Audit Log', icon: Activity },
    { to: '/admin/profile', label: 'My Profile', icon: UserCheck },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex bg-paper text-ink">
      {/* Unified Botanical Sidebar matching Farmer Workspace */}
      <aside className="w-[268px] shrink-0 border-r border-line bg-gradient-to-b from-mist via-mist/70 to-paper flex flex-col justify-between p-4 sticky top-0 h-screen">
        <div className="space-y-5">
          <div className="border-b border-line pb-4">
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="hover-sheen w-full flex items-center gap-2.5 rounded-card border border-line/80 bg-paper px-3 py-2.5 text-left group shadow-[0_4px_14px_-8px_rgba(16,40,28,0.14)] hover:border-leaf-500 transition-all"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control border border-leaf-200/80 bg-leaf-50/70 p-1 shadow-xs transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
                <FertileafLogo size={30} glow className="animate-fertileaf-emblem" />
              </span>
              <div>
                <div className="wordmark-breath text-lg font-semibold leading-none text-ink">
                  Fertileaf AI
                </div>
                <div className="text-[11px] font-medium text-muted mt-1">Admin Console</div>
              </div>
            </button>
          </div>

          <div>
            <div className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted/80">
              Operations
            </div>
            <nav className="space-y-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = item.end
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={`relative flex items-center justify-between rounded-control px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-leaf-700/40 ${isActive
                      ? 'text-white'
                      : 'text-muted hover:bg-paper/80 hover:text-ink'
                      }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="admin-nav-pill"
                        transition={{ duration: reduce ? 0 : dur.quick, ease: ease.out }}
                        className="absolute inset-0 rounded-control bg-gradient-to-r from-leaf-600 to-leaf-700 shadow-[0_8px_18px_-10px_rgba(27,122,76,0.65)]"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`relative z-10 rounded-chip border px-2 py-0.5 text-[11px] font-bold tabular-nums ${isActive
                          ? 'border-white/30 bg-white/20 text-white'
                          : 'border-amber-200 bg-marigold-50 text-marigold-ink'
                          }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="space-y-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={async () => {
              const payload = await bootstrapBackend();
              if (payload) {
                useAppStore.getState().hydrateFromBackend(payload, !useAppStore.getState().hydratedFromBackend);
                toast.success(`Synced with app.py (${payload.health.device})`);
              } else {
                toast.info('Start server with: python app.py --serve');
              }
            }}
            title="Click to sync with app.py backend"
            className="w-full text-left rounded-card border border-line bg-paper p-3 text-xs shadow-[0_2px_10px_-6px_rgba(16,40,28,0.08)] hover:border-leaf-500 transition-colors"
          >
            <div className="flex items-center justify-between">
              <span className="text-muted">Inference engine</span>
              <span
                className={`inline-flex items-center gap-1.5 font-semibold ${backendHealth.connected ? 'text-leaf-700' : 'text-marigold-ink'
                  }`}
              >
                <span className="relative flex h-2 w-2">
                  {backendHealth.connected && !reduce && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-leaf-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${backendHealth.connected ? 'bg-leaf-600' : 'bg-marigold'
                      }`}
                  />
                </span>
                {backendHealth.connected ? `Live (${backendHealth.device})` : 'Preview Mode'}
              </span>
            </div>
          </button>

          <div
            className={`rounded-card border p-1.5 flex items-center justify-between gap-1.5 transition-colors shadow-[0_4px_14px_-8px_rgba(16,40,28,0.1)] ${
              isProfileActive ? 'border-leaf-500 bg-leaf-50/80' : 'border-line bg-paper'
            }`}
          >
            <button
              type="button"
              onClick={() => navigate('/admin/profile')}
              title="Open & edit Admin profile"
              className="flex-1 min-w-0 flex items-center justify-between gap-2 rounded-control p-1.5 text-left hover:bg-mist/60 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink truncate leading-tight">
                  {admin?.name || 'Admin'}
                </div>
                <div className="text-[11px] text-muted truncate mt-0.5">
                  {admin?.contact || 'admin@fertileaf.ai'}
                </div>
              </div>
              <Pencil className="h-3.5 w-3.5 text-muted shrink-0" />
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

      <div className="flex-1 flex flex-col min-w-0">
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
    </div>
  );
}
