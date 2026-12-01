import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, LogOut } from 'lucide-react';
import { PageReveal } from '@/features/components/MotionPrimitives';
import { UserPlotsManager } from '@/features/components/UserPlotsManager';
import { UserProfileEditor } from '@/features/components/UserProfileEditor';
import { useAppStore } from '@/store/useAppStore';

export function ProfilePage() {
  const navigate = useNavigate();
  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const users = useAppStore((s) => s.users);
  const scans = useAppStore((s) => s.scans);
  const reduceMotion = useAppStore((s) => s.reduceMotion);
  const setReduceMotion = useAppStore((s) => s.setReduceMotion);
  const updateUserProfile = useAppStore((s) => s.updateUserProfile);
  const addPlotToUser = useAppStore((s) => s.addPlotToUser);
  const updateUserPlot = useAppStore((s) => s.updateUserPlot);
  const deleteUserPlot = useAppStore((s) => s.deleteUserPlot);
  const logout = useAppStore((s) => s.logout);

  const user = users.find((u) => u.id === (impersonateUserId || currentUserId));

  if (!user) return null;

  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const handleExportData = () => {
    const userScans = scans.filter((s) => !s.farmerName || s.farmerName === user.name);
    const payload = { user, scans: userScans };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fertileaf-${user.id}-export.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Account & scan data exported');
  };

  return (
    <PageReveal className="space-y-7">
      <div className="border-b border-line pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-ink">Plots & profile</h1>
          <p className="text-sm text-muted mt-1">
            Edit your farmer profile details, crops, notes, and saved land plots.
          </p>
        </div>
        <span className="rounded-chip border border-leaf-200 bg-leaf-50 px-3 py-1 text-xs font-semibold capitalize text-leaf-700">
          {user.role} · {user.status}
        </span>
      </div>

      <div className="grid grid-cols-12 gap-7">
        {/* Editable Account & Profile Form */}
        <div className="col-span-6 space-y-5">
          <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-5">
            <div className="flex items-center justify-between gap-3.5 border-b border-line pb-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-gradient-to-br from-leaf-700 to-leaf-600 font-display text-lg font-semibold text-white shadow-sm">
                  {initials || 'F'}
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-xl text-ink leading-tight truncate">{user.name}</h2>
                  <div className="text-xs text-muted mt-0.5 truncate">
                    {user.contact} · {user.location}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] text-muted">Registered plots</div>
                <div className="font-display text-xl font-semibold text-leaf-700 tabular-nums">
                  {user.plots.length}
                </div>
              </div>
            </div>

            <UserProfileEditor
              user={user}
              compact
              onSave={(patch) => {
                updateUserProfile(user.id, patch);
                toast.success('Saved profile changes');
              }}
            />
          </div>

          <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-4">
            <h2 className="font-display text-xl text-ink">Interface preferences</h2>
            <label className="flex items-center justify-between text-sm cursor-pointer">
              <div>
                <div className="font-medium text-ink">Reduce motion</div>
                <div className="text-xs text-muted">Disables sliding transitions and SVG loops</div>
              </div>
              <input
                type="checkbox"
                checked={reduceMotion}
                onChange={(e) => setReduceMotion(e.target.checked)}
                className="h-4 w-4 accent-leaf-600"
              />
            </label>
          </div>

          <div className="rounded-card border border-line bg-mist p-5 flex items-center justify-between">
            <button
              type="button"
              onClick={handleExportData}
              className="inline-flex items-center gap-2 rounded-control border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink hover:border-leaf-600"
            >
              <Download className="h-3.5 w-3.5" />
              Export my data (JSON)
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                toast.success('Signed out');
                navigate('/');
              }}
              className="inline-flex items-center gap-1.5 rounded-control border border-red-200 bg-danger-50 px-3.5 py-2 text-xs font-semibold text-danger"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>

        {/* Saved Plots (Create / Edit / Delete) */}
        <div className="harita-surface col-span-6 rounded-card border border-line bg-paper p-6 space-y-5">
          <div>
            <h2 className="font-display text-xl text-ink">Saved land plots</h2>
            <p className="text-xs text-muted mt-0.5">
              Add, rename, resize, or remove your land plots for instant bag calculation.
            </p>
          </div>

          <UserPlotsManager
            userId={user.id}
            plots={user.plots}
            compact
            onAddPlot={addPlotToUser}
            onUpdatePlot={updateUserPlot}
            onDeletePlot={deleteUserPlot}
          />
        </div>
      </div>
    </PageReveal>
  );
}
