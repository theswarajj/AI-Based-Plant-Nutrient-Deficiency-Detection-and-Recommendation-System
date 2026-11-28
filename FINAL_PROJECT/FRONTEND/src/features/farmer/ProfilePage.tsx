import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Download, Plus, Trash2 } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { UNIT_LABELS, type AreaUnit } from '@/config/units';
import { PageReveal } from '@/features/components/MotionPrimitives';
import { useAppStore } from '@/store/useAppStore';
import type { CropKey } from '@/types';

export function ProfilePage() {
  const navigate = useNavigate();
  const currentUserId = useAppStore((s) => s.currentUserId);
  const users = useAppStore((s) => s.users);
  const scans = useAppStore((s) => s.scans);
  const reduceMotion = useAppStore((s) => s.reduceMotion);
  const language = useAppStore((s) => s.language);
  const setReduceMotion = useAppStore((s) => s.setReduceMotion);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const addPlotToUser = useAppStore((s) => s.addPlotToUser);
  const logout = useAppStore((s) => s.logout);

  const user = users.find((u) => u.id === currentUserId);
  const [plotName, setPlotName] = useState('');
  const [plotCrop, setPlotCrop] = useState<CropKey>('rice');
  const [plotArea, setPlotArea] = useState(1);
  const [plotUnit, setPlotUnit] = useState<AreaUnit>('acre');

  if (!user) return null;

  const handleAddPlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!plotName.trim()) return;
    addPlotToUser(user.id, {
      id: `plot-${Date.now()}`,
      name: plotName.trim(),
      crop: plotCrop,
      areaValue: plotArea,
      unit: plotUnit,
    });
    setPlotName('');
    toast.success('Field plot added');
  };

  const handleExportData = () => {
    const payload = { user, scans };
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
      <div className="border-b border-line pb-5">
        <h1 className="font-display text-4xl text-ink">Plots & profile</h1>
        <p className="text-sm text-muted mt-1">
          Save your farm plot sizes for instant fertilizer calculations.
        </p>
      </div>

      <div className="grid grid-cols-12 gap-7">
        {/* Account & Preferences */}
        <div className="col-span-5 space-y-5">
          <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-5">
            <div className="flex items-center gap-3.5 border-b border-line pb-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-card bg-gradient-to-br from-leaf-700 to-leaf-600 font-display text-lg font-semibold text-white shadow-sm">
                {user.name
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </div>
              <div>
                <h2 className="font-display text-xl text-ink leading-tight">{user.name}</h2>
                <div className="text-xs text-muted mt-0.5">{user.location}</div>
              </div>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between border-b border-line pb-2">
                <span className="text-muted">Contact</span>
                <span className="font-semibold text-ink">{user.contact}</span>
              </div>
              <div className="flex justify-between border-b border-line pb-2">
                <span className="text-muted">Registered plots</span>
                <span className="font-semibold text-ink tabular-nums">{user.plots.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Account status</span>
                <span className="rounded-chip bg-leaf-50 border border-leaf-200 px-2.5 py-0.5 text-xs font-semibold capitalize text-leaf-700">
                  {user.status}
                </span>
              </div>
            </div>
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

            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-ink">Language</span>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="rounded-control border border-line bg-paper px-3 py-1.5 text-xs"
              >
                <option value="EN">English</option>
                <option value="HI">Hindi</option>
                <option value="ML">Malayalam</option>
                <option value="TA">Tamil</option>
                <option value="TE">Telugu</option>
                <option value="KN">Kannada</option>
              </select>
            </div>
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
              <Trash2 className="h-3.5 w-3.5" />
              Request deletion
            </button>
          </div>
        </div>

        {/* Saved Plots */}
        <div className="harita-surface col-span-7 rounded-card border border-line bg-paper p-6 space-y-6">
          <h2 className="font-display text-xl text-ink">Saved land plots</h2>

          <div className="space-y-3">
            {user.plots.map((pl) => (
              <div
                key={pl.id}
                className="harita-surface-hover flex items-center justify-between rounded-control border border-line bg-mist/70 px-4 py-3 hover:border-leaf-500 transition-all"
              >
                <div>
                  <div className="font-semibold text-sm text-ink">{pl.name}</div>
                  <div className="text-xs text-muted capitalize">{pl.crop.replace('_', ' ')}</div>
                </div>
                <div className="font-semibold text-sm text-leaf-700 tabular-nums">
                  {pl.areaValue} {pl.unit}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddPlot} className="border-t border-line pt-5 grid grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Plot name</label>
              <input
                type="text"
                required
                value={plotName}
                onChange={(e) => setPlotName(e.target.value)}
                placeholder="East Block"
                className="w-full rounded-control border border-line px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Crop</label>
              <select
                value={plotCrop}
                onChange={(e) => setPlotCrop(e.target.value as CropKey)}
                className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs"
              >
                {CROP_LIST.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1">Area & Unit</label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={plotArea}
                  onChange={(e) => setPlotArea(Number(e.target.value))}
                  className="w-20 rounded-control border border-line px-2 py-2 text-xs tabular-nums"
                />
                <select
                  value={plotUnit}
                  onChange={(e) => setPlotUnit(e.target.value as AreaUnit)}
                  className="flex-1 rounded-control border border-line bg-paper px-2 py-2 text-xs"
                >
                  {Object.keys(UNIT_LABELS).map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-control bg-leaf-600 px-4 py-2 text-xs font-semibold text-white hover:bg-leaf-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add plot
            </button>
          </form>
        </div>
      </div>
    </PageReveal>
  );
}
