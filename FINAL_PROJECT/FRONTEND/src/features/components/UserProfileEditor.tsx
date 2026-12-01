import { useEffect, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import type { UserProfilePatch } from '@/store/useAppStore';
import type { AccountStatus, CropKey, UserAccount, UserRole } from '@/types';

const LANGUAGE_OPTIONS = [
  { code: 'EN', label: 'English (EN)' },
  { code: 'HI', label: 'Hindi (HI)' },
  { code: 'ML', label: 'Malayalam (ML)' },
  { code: 'TA', label: 'Tamil (TA)' },
  { code: 'TE', label: 'Telugu (TE)' },
  { code: 'KN', label: 'Kannada (KN)' },
  { code: 'MR', label: 'Marathi (MR)' },
];

interface UserProfileEditorProps {
  user: UserAccount;
  onSave: (patch: UserProfilePatch) => void;
  canEditAccess?: boolean;
  isCurrentAdminSession?: boolean;
  compact?: boolean;
  saveLabel?: string;
  onCancel?: () => void;
}

/**
 * Shared profile editor supporting every Farmer and Admin attribute
 * (name, contact, location, language, crops, notes, and optional role/status).
 */
export function UserProfileEditor({
  user,
  onSave,
  canEditAccess = false,
  isCurrentAdminSession = false,
  compact = false,
  saveLabel = 'Save profile changes',
  onCancel,
}: UserProfileEditorProps) {
  const [name, setName] = useState(user.name);
  const [contact, setContact] = useState(user.contact);
  const [location, setLocation] = useState(user.location);
  const [language, setLanguage] = useState(user.language || 'EN');
  const [role, setRole] = useState<UserRole>(user.role);
  const [status, setStatus] = useState<AccountStatus>(user.status);
  const [crops, setCrops] = useState<CropKey[]>(user.crops || []);
  const [notes, setNotes] = useState(user.notes || '');
  const [error, setError] = useState<string | null>(null);

  const cropsSignature = (user.crops || []).join(',');

  useEffect(() => {
    setName(user.name);
    setContact(user.contact);
    setLocation(user.location);
    setLanguage(user.language || 'EN');
    setRole(user.role);
    setStatus(user.status);
    setCrops(user.crops || []);
    setNotes(user.notes || '');
    setError(null);
  }, [
    user.id,
    user.name,
    user.contact,
    user.location,
    user.language,
    user.role,
    user.status,
    user.notes,
    cropsSignature,
  ]);

  const toggleCrop = (key: CropKey) => {
    setCrops((prev) =>
      prev.includes(key)
        ? prev.length > 1
          ? prev.filter((c) => c !== key)
          : prev
        : [...prev, key],
    );
  };

  const resetDraft = () => {
    setName(user.name);
    setContact(user.contact);
    setLocation(user.location);
    setLanguage(user.language || 'EN');
    setRole(user.role);
    setStatus(user.status);
    setCrops(user.crops || []);
    setNotes(user.notes || '');
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedContact = contact.trim();
    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    if (!trimmedContact) {
      setError('Email or phone contact is required.');
      return;
    }
    setError(null);
    onSave({
      name: trimmedName,
      contact: trimmedContact,
      location: location.trim() || 'India',
      language,
      crops: crops.length ? crops : ['rice'],
      notes: notes.trim(),
      ...(canEditAccess
        ? {
            role: isCurrentAdminSession ? user.role : role,
            status: isCurrentAdminSession ? user.status : status,
          }
        : {}),
    });
  };

  return (
    <form onSubmit={handleSubmit} className={compact ? 'space-y-3.5' : 'space-y-4'}>
      <div className={`grid ${compact ? 'grid-cols-1 gap-3' : 'grid-cols-2 gap-4'}`}>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Full name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={user.role === 'admin' ? 'Admin full name' : 'Farmer full name'}
            className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-leaf-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Email or phone</label>
          <input
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="name@fertileaf.ai or +91 ..."
            className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-leaf-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-muted mb-1">
            {user.role === 'admin' ? 'Station / Office location' : 'Village / District'}
          </label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="District, State"
            className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-leaf-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Preferred language</label>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink focus:border-leaf-600 focus:outline-none"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {canEditAccess && (
          <>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Account role</label>
              <select
                value={role}
                disabled={isCurrentAdminSession}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink disabled:opacity-60 focus:border-leaf-600 focus:outline-none"
              >
                <option value="farmer">Farmer</option>
                <option value="admin">Admin</option>
              </select>
              {isCurrentAdminSession && (
                <div className="text-[11px] text-muted mt-1">
                  Active admin session cannot demote itself.
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Account status</label>
              <select
                value={status}
                disabled={isCurrentAdminSession}
                onChange={(e) => setStatus(e.target.value as AccountStatus)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-sm text-ink disabled:opacity-60 focus:border-leaf-600 focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
              </select>
            </div>
          </>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-muted">
            {role === 'admin' ? 'Supervised crops' : 'Cultivated crops'}
          </label>
          <span className="text-[11px] text-muted tabular-nums">{crops.length} selected</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CROP_LIST.map((crop) => {
            const active = crops.includes(crop.key);
            return (
              <button
                key={crop.key}
                type="button"
                onClick={() => toggleCrop(crop.key)}
                className={`rounded-chip border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-leaf-600 bg-leaf-600 text-white'
                    : 'border-line bg-mist/70 text-muted hover:border-leaf-400 hover:text-ink'
                }`}
              >
                {crop.displayName}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-muted mb-1">
          {role === 'admin' ? 'Designation / agronomy bio & notes' : 'Farm notes & soil remarks'}
        </label>
        <textarea
          rows={compact ? 2 : 3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={
            role === 'admin'
              ? 'e.g. Senior Plant Pathologist · ICAR advisory panel...'
              : 'e.g. Sandy loam soil, drip irrigation, secondary phone...'
          }
          className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs text-ink focus:border-leaf-600 focus:outline-none resize-none"
        />
      </div>

      {error && (
        <div className="rounded-control border border-red-200 bg-danger-50 px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-control border border-line bg-paper px-3.5 py-2 text-xs font-semibold text-muted hover:text-ink transition-colors"
          >
            Cancel
          </button>
        ) : (
          <button
            type="button"
            onClick={resetDraft}
            className="inline-flex items-center gap-1.5 rounded-control border border-line bg-paper px-3.5 py-2 text-xs font-semibold text-muted hover:text-ink transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
        <button
          type="submit"
          className="hover-sheen inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:shadow-md transition-all"
        >
          <Check className="h-3.5 w-3.5" />
          {saveLabel}
        </button>
      </div>
    </form>
  );
}
