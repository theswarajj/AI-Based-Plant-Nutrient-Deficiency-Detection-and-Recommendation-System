import { useState } from 'react';
import { toast } from 'sonner';
import { Check, MapPin, Pencil, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { EmptySproutIllustration } from '@/features/intro/LeafMark';
import { PageReveal, StaggerItem } from '@/features/components/MotionPrimitives';
import { UserProfileEditor } from '@/features/components/UserProfileEditor';

export function AdminApprovalsPage() {
  const users = useAppStore((s) => s.users);
  const updateUserStatus = useAppStore((s) => s.updateUserStatus);
  const updateUserProfile = useAppStore((s) => s.updateUserProfile);

  const [editingId, setEditingId] = useState<string | null>(null);

  const pending = users.filter((u) => u.status === 'pending');

  return (
    <PageReveal className="space-y-7">
      <div className="border-b border-line pb-5 flex items-end justify-between">
        <div>
          <h1 className="font-display text-4xl text-ink">Pending farmer approvals</h1>
          <p className="text-sm text-muted mt-1">
            Review or edit registration details before activating field workbench access.
          </p>
        </div>
        <span className="rounded-chip border border-line bg-mist px-3.5 py-1 text-xs font-semibold tabular-nums text-ink">
          {pending.length} waiting
        </span>
      </div>

      {pending.length === 0 ? (
        <div className="harita-surface rounded-card border border-line bg-paper p-14 text-center space-y-3">
          <EmptySproutIllustration />
          <h2 className="font-display text-2xl text-ink">All approvals cleared</h2>
          <p className="text-sm text-muted">No pending farmer registrations in the queue.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5">
          {pending.map((u, idx) => {
            const isEditing = editingId === u.id;
            return (
              <StaggerItem key={u.id} index={idx} hoverLift className="harita-surface rounded-card border border-line bg-paper p-6 space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card bg-leaf-50 border border-leaf-200 font-display text-sm font-semibold text-leaf-700">
                      {u.name
                        .split(' ')
                        .map((p) => p[0])
                        .filter(Boolean)
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                    <div>
                      <h2 className="font-display text-2xl text-ink leading-tight">{u.name}</h2>
                      <div className="text-xs text-muted mt-0.5">{u.contact}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(isEditing ? null : u.id)}
                      className="inline-flex items-center gap-1 rounded-control border border-line bg-paper px-2.5 py-1 text-xs font-semibold text-ink hover:border-leaf-600 transition-colors"
                    >
                      <Pencil className="h-3 w-3 text-leaf-700" />
                      {isEditing ? 'Close editor' : 'Edit details'}
                    </button>
                    <span className="rounded-chip border border-amber-200 bg-marigold-50 px-3 py-1 text-xs font-semibold text-marigold-ink">
                      Pending review
                    </span>
                  </div>
                </div>

                {isEditing ? (
                  <div className="rounded-control border border-line bg-mist/40 p-4">
                    <UserProfileEditor
                      user={u}
                      compact
                      saveLabel="Save farmer details"
                      onCancel={() => setEditingId(null)}
                      onSave={(patch) => {
                        updateUserProfile(u.id, patch);
                        setEditingId(null);
                        toast.success(`Updated pending farmer "${patch.name || u.name}"`);
                      }}
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      <MapPin className="h-3.5 w-3.5 text-leaf-600" />
                      <span>{u.location}</span>
                      <span>·</span>
                      <span>Language: {u.language}</span>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-muted mb-1.5">Registered crops</div>
                      <div className="flex flex-wrap gap-1.5">
                        {u.crops.map((c) => (
                          <span
                            key={c}
                            className="rounded-chip border border-line bg-mist px-2.5 py-0.5 text-xs capitalize text-ink"
                          >
                            {c.replace('_', ' ')}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 border-t border-line pt-4">
                      <button
                        type="button"
                        onClick={() => {
                          updateUserStatus(u.id, 'active', 'Approved farmer registration.');
                          toast.success(`Approved ${u.name}`);
                        }}
                        className="hover-sheen inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-4 py-2 text-xs font-semibold text-white hover:shadow-md transition-all"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateUserStatus(u.id, 'suspended', 'Rejected during registration review.');
                          toast.error(`Rejected ${u.name}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-control border border-red-200 bg-danger-50 px-4 py-2 text-xs font-semibold text-danger hover:bg-red-100/70 transition-colors"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </>
                )}
              </StaggerItem>
            );
          })}
        </div>
      )}
    </PageReveal>
  );
}
