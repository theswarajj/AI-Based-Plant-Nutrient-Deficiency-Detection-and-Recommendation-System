import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Eye, Search, X } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { PageReveal, SlideDrawer } from '@/features/components/MotionPrimitives';
import type { UserAccount } from '@/types';

export function AdminUsersPage() {
  const navigate = useNavigate();
  const users = useAppStore((s) => s.users);
  const scans = useAppStore((s) => s.scans);
  const updateUserStatus = useAppStore((s) => s.updateUserStatus);
  const updateUserRole = useAppStore((s) => s.updateUserRole);
  const setImpersonateUser = useAppStore((s) => s.setImpersonateUser);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'suspended'>('all');
  const [selectedUser, setSelectedUser] = useState<UserAccount | null>(null);

  const filtered = users.filter((u) => {
    if (statusFilter !== 'all' && u.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.contact.toLowerCase().includes(q) ||
      u.location.toLowerCase().includes(q)
    );
  });

  const currentDetail = selectedUser ? users.find((u) => u.id === selectedUser.id) || selectedUser : null;
  const userScans = currentDetail
    ? scans.filter((s) => s.farmerName === currentDetail.name)
    : [];

  return (
    <PageReveal className="space-y-7">
      <div className="border-b border-line pb-5 flex items-end justify-between">
        <div>
          <h1 className="font-display text-4xl text-ink">Farmers & account directory</h1>
          <p className="text-sm text-muted mt-1">
            Inspect farmer profiles, scan confidence histories, and manage account access.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, contact, district..."
              className="rounded-control border border-line bg-paper pl-9 pr-4 py-2 text-xs w-64"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="rounded-control border border-line bg-paper px-3 py-2 text-xs font-medium"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="pending">Pending</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </div>

      <div className="harita-surface overflow-hidden rounded-card border border-line bg-paper">
        <table className="w-full text-sm">
          <thead className="bg-mist text-xs text-muted border-b border-line">
            <tr>
              <th className="px-4 py-3 text-left font-semibold">User</th>
              <th className="px-4 py-3 text-left font-semibold">Location</th>
              <th className="px-4 py-3 text-left font-semibold">Crops</th>
              <th className="px-4 py-3 text-left font-semibold">Role</th>
              <th className="px-4 py-3 text-left font-semibold">Status</th>
              <th className="px-4 py-3 text-left font-semibold">Last active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((u) => {
              const selected = currentDetail?.id === u.id;
              return (
                <tr
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className={`cursor-pointer transition-all duration-150 ${
                    selected
                      ? 'bg-leaf-50/80 opacity-100'
                      : currentDetail
                        ? 'opacity-70 hover:opacity-100 hover:bg-mist/50'
                        : 'hover:bg-mist/50'
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-xs font-semibold ${
                          u.role === 'admin'
                            ? 'bg-leaf-600 text-white'
                            : 'bg-leaf-50 border border-leaf-200 text-leaf-700'
                        }`}
                      >
                        {u.name
                          .split(' ')
                          .map((p) => p[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </span>
                      <div>
                        <div className="font-semibold text-ink">{u.name}</div>
                        <div className="text-xs text-muted">{u.contact}</div>
                      </div>
                    </div>
                  </td>
                <td className="px-4 py-3 text-xs text-ink">{u.location}</td>
                <td className="px-4 py-3 text-xs text-muted capitalize">
                  {u.crops.slice(0, 3).map((c) => c.replace('_', ' ')).join(', ')}
                  {u.crops.length > 3 ? ` +${u.crops.length - 3}` : ''}
                </td>
                <td className="px-4 py-3 text-xs font-semibold capitalize text-ink">{u.role}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-chip border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${u.status === 'active'
                      ? 'border-leaf-200 bg-leaf-50 text-leaf-700'
                      : u.status === 'pending'
                        ? 'border-amber-200 bg-marigold-50 text-marigold-ink'
                        : 'border-red-200 bg-danger-50 text-danger'
                      }`}
                  >
                    {u.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-muted tabular-nums">{formatDateTime(u.lastActive)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Smooth Slide-Over User Detail Drawer */}
      <SlideDrawer open={Boolean(currentDetail)} onClose={() => setSelectedUser(null)} widthClass="w-[540px]">
        {currentDetail && (
          <div className="space-y-6">
            <div className="flex items-start justify-between border-b border-line pb-4">
              <div>
                <h2 className="font-display text-3xl text-ink">{currentDetail.name}</h2>
                <div className="text-xs text-muted mt-1">
                  {currentDetail.contact} · {currentDetail.location}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="rounded-control border border-line p-2 text-muted hover:text-ink hover:border-leaf-500 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Admin Actions */}
            <div className="rounded-card border border-line bg-mist p-4 space-y-3">
              <div className="text-xs font-semibold text-muted">Account controls</div>
              <div className="flex flex-wrap gap-2">
                {currentDetail.status !== 'active' && (
                  <button
                    type="button"
                    onClick={() => {
                      updateUserStatus(currentDetail.id, 'active', 'Activated from user drawer.');
                      toast.success(`Approved ${currentDetail.name}`);
                    }}
                    className="hover-sheen rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Activate account
                  </button>
                )}
                {currentDetail.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => {
                      updateUserStatus(currentDetail.id, 'suspended', 'Suspended by admin.');
                      toast.error(`Suspended ${currentDetail.name}`);
                    }}
                    className="rounded-control border border-red-200 bg-danger-50 px-3.5 py-1.5 text-xs font-semibold text-danger"
                  >
                    Suspend account
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const nextRole = currentDetail.role === 'admin' ? 'farmer' : 'admin';
                    updateUserRole(currentDetail.id, nextRole);
                    toast.success(`Role changed to ${nextRole}`);
                  }}
                  className="rounded-control border border-line bg-paper px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-leaf-500 transition-colors"
                >
                  Switch role to {currentDetail.role === 'admin' ? 'Farmer' : 'Admin'}
                </button>
                {currentDetail.role === 'farmer' && (
                  <button
                    type="button"
                    onClick={() => {
                      setImpersonateUser(currentDetail.id);
                      navigate('/app');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-control border border-leaf-600 bg-leaf-50 px-3.5 py-1.5 text-xs font-semibold text-leaf-700 hover:bg-leaf-100/70 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview as farmer
                  </button>
                )}
              </div>
            </div>

            {/* Land Plots */}
            <div className="space-y-2.5">
              <h3 className="font-display text-lg text-ink">Registered plots ({currentDetail.plots.length})</h3>
              {currentDetail.plots.map((pl) => (
                <div key={pl.id} className="flex justify-between rounded-control border border-line px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-ink">{pl.name} ({pl.crop})</span>
                  <span className="tabular-nums text-leaf-700 font-semibold">{pl.areaValue} {pl.unit}</span>
                </div>
              ))}
            </div>

            {/* User Scans with Confidence Score & Ranked Confidences */}
            <div className="space-y-3">
              <h3 className="font-display text-lg text-ink">Scan history ({userScans.length})</h3>
              {userScans.length === 0 ? (
                <p className="text-xs text-muted">No scans recorded under this farmer yet.</p>
              ) : (
                userScans.map((sc) => (
                  <div
                    key={sc.scanId}
                    onClick={() => navigate(`/admin/workbench?scanId=${sc.scanId}`)}
                    className="harita-surface-hover rounded-control border border-line p-3.5 cursor-pointer hover:border-leaf-600 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-ink">{sc.cropDisplay} · {sc.predictedLabel}</span>
                      <span className="font-bold text-leaf-700 tabular-nums">{(sc.confidence * 100).toFixed(1)}%</span>
                    </div>
                    <div className="text-[11px] text-muted tabular-nums">
                      {sc.ranked.slice(0, 3).map((r, i) => `#${i + 1} ${r.label} (${(r.confidence * 100).toFixed(1)}%)`).join(' · ')}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </SlideDrawer>
    </PageReveal>
  );
}
