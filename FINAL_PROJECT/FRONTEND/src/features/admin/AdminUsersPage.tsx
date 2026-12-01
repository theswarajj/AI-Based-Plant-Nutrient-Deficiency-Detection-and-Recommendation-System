import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { formatDateTime } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { PageReveal, SlideDrawer } from '@/features/components/MotionPrimitives';
import { UserPlotsManager } from '@/features/components/UserPlotsManager';
import { UserProfileEditor } from '@/features/components/UserProfileEditor';
import type { AccountStatus, CropKey, UserAccount, UserRole } from '@/types';

export function AdminUsersPage() {
  const navigate = useNavigate();
  const currentUserId = useAppStore((s) => s.currentUserId);
  const users = useAppStore((s) => s.users);
  const scans = useAppStore((s) => s.scans);
  const updateUserProfile = useAppStore((s) => s.updateUserProfile);
  const createUserAccount = useAppStore((s) => s.createUserAccount);
  const deleteUserAccount = useAppStore((s) => s.deleteUserAccount);
  const addPlotToUser = useAppStore((s) => s.addPlotToUser);
  const updateUserPlot = useAppStore((s) => s.updateUserPlot);
  const deleteUserPlot = useAppStore((s) => s.deleteUserPlot);
  const updateUserStatus = useAppStore((s) => s.updateUserStatus);
  const setImpersonateUser = useAppStore((s) => s.setImpersonateUser);

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'farmer' | 'admin'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'suspended'>('all');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  // New Farmer / Admin form draft
  const [newName, setNewName] = useState('');
  const [newContact, setNewContact] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('farmer');
  const [newStatus, setNewStatus] = useState<AccountStatus>('active');
  const [newLanguage, setNewLanguage] = useState('EN');
  const [newCrops, setNewCrops] = useState<CropKey[]>(['rice']);
  const [newNotes, setNewNotes] = useState('');

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter !== 'all' && u.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.contact.toLowerCase().includes(q) ||
      u.location.toLowerCase().includes(q) ||
      (u.notes || '').toLowerCase().includes(q)
    );
  });

  const currentDetail: UserAccount | null = selectedUserId
    ? users.find((u) => u.id === selectedUserId) || null
    : null;
  const userScans = currentDetail
    ? scans.filter((s) => s.farmerName === currentDetail.name)
    : [];

  const handleToggleNewCrop = (key: CropKey) => {
    setNewCrops((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((c) => c !== key)
          : prev
        : [...prev, key],
    );
  };

  const handleCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newContact.trim()) {
      toast.error('Name and contact are required.');
      return;
    }
    const created = createUserAccount({
      name: newName.trim(),
      contact: newContact.trim(),
      location: newLocation.trim() || 'India',
      role: newRole,
      status: newStatus,
      language: newLanguage,
      crops: newCrops,
      plots: [],
      notes: newNotes.trim(),
    });
    setCreateOpen(false);
    setSelectedUserId(created.id);
    setNewName('');
    setNewContact('');
    setNewLocation('');
    setNewRole('farmer');
    setNewStatus('active');
    setNewLanguage('EN');
    setNewCrops(['rice']);
    setNewNotes('');
    toast.success(`Added ${created.role} profile for ${created.name}`);
  };

  return (
    <PageReveal className="space-y-7">
      <div className="border-b border-line pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-ink">Farmers & admins directory</h1>
          <p className="text-sm text-muted mt-1">
            Edit any farmer or admin name, contact, location, language, crops, notes, and land plots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, contact, district..."
              className="rounded-control border border-line bg-paper pl-9 pr-4 py-2 text-xs w-60"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
            className="rounded-control border border-line bg-paper px-3 py-2 text-xs font-medium"
          >
            <option value="all">All roles ({users.length})</option>
            <option value="farmer">Farmers ({users.filter((u) => u.role === 'farmer').length})</option>
            <option value="admin">Admins ({users.filter((u) => u.role === 'admin').length})</option>
          </select>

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

          <button
            type="button"
            onClick={() => {
              setSelectedUserId(null);
              setCreateOpen(true);
            }}
            className="hover-sheen inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-4 py-2 text-xs font-semibold text-white shadow-sm"
          >
            <Plus className="h-3.5 w-3.5" />
            Add farmer / admin
          </button>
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
              <th className="px-4 py-3 text-right font-semibold">Profile</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((u) => {
              const selected = currentDetail?.id === u.id;
              return (
                <tr
                  key={u.id}
                  onClick={() => setSelectedUserId(u.id)}
                  className={`cursor-pointer transition-all duration-150 ${
                    selected
                      ? 'bg-leaf-50/80 opacity-100'
                      : currentDetail
                        ? 'opacity-75 hover:opacity-100 hover:bg-mist/50'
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
                          .filter(Boolean)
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
                      className={`rounded-chip border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                        u.status === 'active'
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
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedUserId(u.id);
                      }}
                      className="inline-flex items-center gap-1 rounded-control border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:border-leaf-600 transition-colors"
                    >
                      <Pencil className="h-3 w-3 text-leaf-700" />
                      Edit
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Smooth Slide-Over Full Profile & Plots Editor Drawer */}
      <SlideDrawer open={Boolean(currentDetail)} onClose={() => setSelectedUserId(null)} widthClass="w-[580px]">
        {currentDetail && (
          <div className="space-y-6">
            <div className="flex items-start justify-between border-b border-line pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-3xl text-ink">{currentDetail.name}</h2>
                  <span
                    className={`rounded-chip border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      currentDetail.role === 'admin'
                        ? 'border-leaf-600 bg-leaf-600 text-white'
                        : 'border-leaf-200 bg-leaf-50 text-leaf-700'
                    }`}
                  >
                    {currentDetail.role}
                  </span>
                </div>
                <div className="text-xs text-muted mt-1">
                  {currentDetail.contact} · {currentDetail.location} · Language {currentDetail.language}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="rounded-control border border-line p-2 text-muted hover:text-ink hover:border-leaf-500 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Editable Profile Fields for this Farmer / Admin */}
            <div className="rounded-card border border-line bg-mist/45 p-4 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted">
                Edit profile & access details
              </div>
              <UserProfileEditor
                user={currentDetail}
                canEditAccess
                isCurrentAdminSession={currentDetail.id === currentUserId}
                compact
                saveLabel="Save profile changes"
                onSave={(patch) => {
                  updateUserProfile(currentDetail.id, patch);
                  toast.success(`Saved profile for ${patch.name || currentDetail.name}`);
                }}
              />
            </div>

            {/* Quick Account Actions */}
            <div className="rounded-card border border-line bg-mist p-4 space-y-3">
              <div className="text-xs font-semibold text-muted">Quick workspace actions</div>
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
                {currentDetail.status === 'active' && currentDetail.id !== currentUserId && (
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
                {currentDetail.id !== currentUserId && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetName = currentDetail.name;
                      deleteUserAccount(currentDetail.id);
                      setSelectedUserId(null);
                      toast.success(`Removed profile "${targetName}"`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-control border border-red-200 bg-paper px-3.5 py-1.5 text-xs font-semibold text-danger hover:bg-danger-50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete profile
                  </button>
                )}
              </div>
            </div>

            {/* Full Plot CRUD for this Farmer / Admin */}
            <div className="space-y-2.5">
              <h3 className="font-display text-lg text-ink">
                Registered land plots ({currentDetail.plots.length})
              </h3>
              <UserPlotsManager
                userId={currentDetail.id}
                plots={currentDetail.plots}
                compact
                onAddPlot={addPlotToUser}
                onUpdatePlot={updateUserPlot}
                onDeletePlot={deleteUserPlot}
              />
            </div>

            {/* User Scans with Confidence Score & Ranked Confidences */}
            <div className="space-y-3">
              <h3 className="font-display text-lg text-ink">Scan history ({userScans.length})</h3>
              {userScans.length === 0 ? (
                <p className="text-xs text-muted">No scans recorded under this account yet.</p>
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

      {/* Slide-Over Create New Farmer / Admin Drawer */}
      <SlideDrawer open={createOpen} onClose={() => setCreateOpen(false)} widthClass="w-[520px]">
        <form onSubmit={handleCreateUser} className="space-y-5">
          <div className="flex items-start justify-between border-b border-line pb-4">
            <div>
              <h2 className="font-display text-3xl text-ink">Add farmer or admin</h2>
              <p className="text-xs text-muted mt-1">
                Create a new farmer or administrator account with complete profile details.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-control border border-line p-2 text-muted hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Full name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full name"
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Email or phone</label>
              <input
                type="text"
                required
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                placeholder="user@fertileaf.ai"
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Location / Station</label>
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="District, State"
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Language</label>
              <select
                value={newLanguage}
                onChange={(e) => setNewLanguage(e.target.value)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink"
              >
                {['EN', 'HI', 'ML', 'TA', 'TE', 'KN', 'MR'].map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Role</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink"
              >
                <option value="farmer">Farmer</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Status</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value as AccountStatus)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink"
              >
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5">Crops</label>
            <div className="flex flex-wrap gap-1.5">
              {CROP_LIST.map((crop) => {
                const active = newCrops.includes(crop.key);
                return (
                  <button
                    key={crop.key}
                    type="button"
                    onClick={() => handleToggleNewCrop(crop.key)}
                    className={`rounded-chip border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'border-leaf-600 bg-leaf-600 text-white'
                        : 'border-line bg-mist text-muted hover:text-ink'
                    }`}
                  >
                    {crop.displayName}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-muted mb-1">Profile notes / bio</label>
            <textarea
              rows={2}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="Optional specialization, title, or farm details..."
              className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs text-ink resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-control border border-line bg-paper px-4 py-2 text-xs font-semibold text-muted hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="hover-sheen rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Create profile
            </button>
          </div>
        </form>
      </SlideDrawer>
    </PageReveal>
  );
}
