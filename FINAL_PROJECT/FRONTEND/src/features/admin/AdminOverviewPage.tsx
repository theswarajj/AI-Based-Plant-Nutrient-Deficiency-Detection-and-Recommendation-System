import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, CheckSquare, FlaskConical, Users } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { formatDateTime } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { AnimatedNumber } from '@/features/components/AnimatedNumber';
import { PageReveal, StaggerItem } from '@/features/components/MotionPrimitives';

/**
 * Admin Operations Overview.
 * Strictly displays operational telemetry and scan confidence trends —
 * NO model accuracy, macro-F1, or confusion matrix benchmarks.
 */
export function AdminOverviewPage() {
  const navigate = useNavigate();
  const users = useAppStore((s) => s.users);
  const scans = useAppStore((s) => s.scans);
  const auditLog = useAppStore((s) => s.auditLog);
  const backendHealth = useAppStore((s) => s.backendHealth);

  const activeFarmers = users.filter((u) => u.role === 'farmer' && u.status === 'active').length;
  const pendingCount = users.filter((u) => u.status === 'pending').length;
  const avgConfidencePct = scans.length
    ? (scans.reduce((acc, s) => acc + s.confidence, 0) / scans.length) * 100
    : 0;

  const cropCounts = useMemo(
    () =>
      CROP_LIST.map((crop) => ({
        name: crop.displayName,
        scans: scans.filter((s) => s.crop === crop.key).length,
      })),
    [scans],
  );

  return (
    <PageReveal className="space-y-8">
      <div className="flex items-end justify-between border-b border-line pb-5">
        <div>
          <h1 className="font-display text-4xl text-ink">Admin overview</h1>
          <p className="text-sm text-muted mt-1">
            Farmer activity, pending approvals, and specimen testing.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/admin/workbench')}
          className="hover-sheen inline-flex items-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgba(21,97,60,0.55)] hover:shadow-[0_12px_24px_-8px_rgba(21,97,60,0.68)] transition-all"
        >
          <FlaskConical className="h-4 w-4" />
          Open Crop Workbench
        </button>
      </div>

      {/* Operational KPI Strip */}
      <div className="grid grid-cols-4 gap-5">
        <StaggerItem index={0} hoverLift className="harita-surface rounded-card border border-line bg-paper p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-muted">
            <span>Active farmers</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-control bg-leaf-50 text-leaf-600">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div className="font-display text-4xl font-semibold text-ink">
            <AnimatedNumber value={activeFarmers} decimals={0} />
          </div>
        </StaggerItem>

        <StaggerItem index={1} hoverLift>
          <div
            onClick={() => navigate('/admin/approvals')}
            className="harita-surface-hover rounded-card border border-line bg-paper p-5 space-y-2.5 cursor-pointer hover:border-leaf-600 transition-colors"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-muted">
              <span>Pending approvals</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-control bg-marigold-50 text-marigold">
                <CheckSquare className="h-4 w-4" />
              </span>
            </div>
            <div className="font-display text-4xl font-semibold text-marigold-ink">
              <AnimatedNumber value={pendingCount} decimals={0} />
            </div>
          </div>
        </StaggerItem>

        <StaggerItem index={2} hoverLift className="harita-surface rounded-card border border-line bg-paper p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-muted">
            <span>Scans recorded</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-control bg-leaf-50 text-leaf-600">
              <Activity className="h-4 w-4" />
            </span>
          </div>
          <div className="font-display text-4xl font-semibold text-ink">
            <AnimatedNumber value={scans.length} decimals={0} />
          </div>
        </StaggerItem>

        <StaggerItem index={3} hoverLift className="hover-sheen rounded-card border border-leaf-500 bg-gradient-to-br from-leaf-700 to-leaf-600 p-5 space-y-2.5 text-white shadow-[0_14px_28px_-14px_rgba(21,97,60,0.55)]">
          <div className="flex items-center justify-between text-xs font-semibold text-leaf-50/90">
            <span>Mean scan confidence</span>
            <span className="h-2.5 w-2.5 rounded-full bg-leaf-200" />
          </div>
          <div className="font-display text-4xl font-semibold text-white">
            <AnimatedNumber value={avgConfidencePct} decimals={1} suffix="%" />
          </div>
        </StaggerItem>
      </div>

      {/* Charts & Recent Activity */}
      <div className="grid grid-cols-12 gap-6">
        <div className="harita-surface col-span-7 rounded-card border border-line bg-paper p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ink">Scans across all 8 crops</h2>
            <span className="text-xs text-muted">
              Backend: {backendHealth.connected ? `Live (${backendHealth.device})` : 'Preview Mode'}
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cropCounts} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="#E3ECE6" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#51645A', fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: '#51645A', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E3ECE6',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="scans" name="Scans" fill="#1B7A4C" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="harita-surface col-span-5 rounded-card border border-line bg-paper p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ink">Recent leaf predictions</h2>
            <button
              type="button"
              onClick={() => navigate('/admin/workbench')}
              className="text-xs font-semibold text-leaf-600 hover:underline"
            >
              Test specimen
            </button>
          </div>
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {scans.slice(0, 6).map((sc) => (
              <div
                key={sc.scanId}
                onClick={() => navigate(`/admin/workbench?scanId=${sc.scanId}`)}
                className="flex items-center justify-between rounded-control border border-line bg-mist/60 px-3.5 py-2.5 cursor-pointer hover:border-leaf-600 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-ink truncate">
                    {sc.cropDisplay} · {sc.predictedLabel}
                  </div>
                  <div className="text-xs text-muted truncate">
                    {sc.imageName} · {sc.farmerName || 'Field Scan'}
                  </div>
                </div>
                <span className="font-display text-lg font-semibold text-leaf-700 tabular-nums shrink-0 ml-3">
                  {(sc.confidence * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Audit Stream Preview */}
      <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl text-ink">Recent activity stream</h2>
          <button
            type="button"
            onClick={() => navigate('/admin/audit')}
            className="text-xs font-semibold text-leaf-600 hover:underline"
          >
            View full audit log
          </button>
        </div>
        <div className="divide-y divide-line">
          {auditLog.slice(0, 5).map((ev) => (
            <div key={ev.id} className="py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 rounded-full bg-leaf-600" />
                <span className="font-semibold text-ink">{ev.actor}</span>
                <span className="text-muted">{ev.action}</span>
                <span className="font-medium text-ink">{ev.target}</span>
              </div>
              <span className="text-muted tabular-nums">{formatDateTime(ev.timestamp)}</span>
            </div>
          ))}
        </div>
      </div>
    </PageReveal>
  );
}
