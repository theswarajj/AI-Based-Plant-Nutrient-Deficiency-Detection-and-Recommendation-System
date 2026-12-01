import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { PageReveal } from '@/features/components/MotionPrimitives';
import { UserPlotsManager } from '@/features/components/UserPlotsManager';
import { UserProfileEditor } from '@/features/components/UserProfileEditor';
import { useAppStore } from '@/store/useAppStore';

export function AdminProfilePage() {
  const navigate = useNavigate();
  const currentUserId = useAppStore((s) => s.currentUserId);
  const users = useAppStore((s) => s.users);
  const updateUserProfile = useAppStore((s) => s.updateUserProfile);
  const addPlotToUser = useAppStore((s) => s.addPlotToUser);
  const updateUserPlot = useAppStore((s) => s.updateUserPlot);
  const deleteUserPlot = useAppStore((s) => s.deleteUserPlot);

  const admin = users.find((u) => u.id === currentUserId);
  if (!admin) return null;

  const adminCount = users.filter((u) => u.role === 'admin').length;
  const farmerCount = users.filter((u) => u.role === 'farmer').length;

  const initials = admin.name
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <PageReveal className="space-y-7 max-w-6xl">
      <div className="border-b border-line pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-ink">Admin profile & credentials</h1>
          <p className="text-sm text-muted mt-1">
            Edit your admin name, contact email/phone, station location, crop scope, and bio.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/users')}
          className="inline-flex items-center gap-2 rounded-control border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink hover:border-leaf-600 transition-colors"
        >
          <Users className="h-3.5 w-3.5 text-leaf-600" />
          Edit all farmers & admins ({farmerCount} farmers · {adminCount} admins)
          <ArrowRight className="h-3.5 w-3.5 text-muted" />
        </button>
      </div>

      <div className="grid grid-cols-12 gap-7">
        <div className="col-span-7 harita-surface rounded-card border border-line bg-paper p-6 space-y-5">
          <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-gradient-to-br from-leaf-700 to-leaf-600 font-display text-lg font-semibold text-white shadow-sm">
                {initials || 'A'}
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-2xl text-ink leading-tight truncate">{admin.name}</h2>
                <div className="text-xs text-muted mt-0.5 truncate">
                  {admin.contact} · {admin.location}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-chip border border-leaf-200 bg-leaf-50 px-3 py-1 text-xs font-semibold text-leaf-700 shrink-0">
              <ShieldCheck className="h-3.5 w-3.5" />
              Active Admin
            </span>
          </div>

          <UserProfileEditor
            user={admin}
            canEditAccess
            isCurrentAdminSession
            saveLabel="Save admin profile"
            onSave={(patch) => {
              updateUserProfile(admin.id, patch);
              toast.success('Updated admin profile');
            }}
          />
        </div>

        <div className="col-span-5 space-y-5">
          <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl text-ink">Verification plots</h2>
              <p className="text-xs text-muted mt-0.5">
                Optional reference blocks associated with your agronomy workbench account.
              </p>
            </div>
            <UserPlotsManager
              userId={admin.id}
              plots={admin.plots}
              compact
              onAddPlot={addPlotToUser}
              onUpdatePlot={updateUserPlot}
              onDeletePlot={deleteUserPlot}
            />
          </div>

          <div className="rounded-card border border-line bg-mist/70 p-5 space-y-2.5 text-xs">
            <div className="font-semibold text-ink">Where your admin name appears</div>
            <p className="text-muted leading-relaxed">
              Updating your name here immediately updates the sidebar profile badge, Crop Workbench PDF report signatory fallback, Audit Log entries you record, and the Demo Admin sign-in card.
            </p>
          </div>
        </div>
      </div>
    </PageReveal>
  );
}
