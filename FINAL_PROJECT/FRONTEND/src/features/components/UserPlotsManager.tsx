import { useState } from 'react';
import { toast } from 'sonner';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { UNIT_LABELS, type AreaUnit } from '@/config/units';
import type { CropKey, LandPlot } from '@/types';

interface UserPlotsManagerProps {
  userId: string;
  plots: LandPlot[];
  onAddPlot: (userId: string, plot: LandPlot) => void;
  onUpdatePlot: (userId: string, plot: LandPlot) => void;
  onDeletePlot: (userId: string, plotId: string) => void;
  compact?: boolean;
}

/**
 * Editable plot list (create, inline edit name/crop/area/unit, and delete)
 * reused across Farmer Plots & Profile and Admin User Directory drawer.
 */
export function UserPlotsManager({
  userId,
  plots,
  onAddPlot,
  onUpdatePlot,
  onDeletePlot,
  compact = false,
}: UserPlotsManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editCrop, setEditCrop] = useState<CropKey>('rice');
  const [editArea, setEditArea] = useState(1);
  const [editUnit, setEditUnit] = useState<AreaUnit>('acre');

  const [newName, setNewName] = useState('');
  const [newCrop, setNewCrop] = useState<CropKey>('rice');
  const [newArea, setNewArea] = useState(1);
  const [newUnit, setNewUnit] = useState<AreaUnit>('acre');

  const beginEdit = (pl: LandPlot) => {
    setEditingId(pl.id);
    setEditName(pl.name);
    setEditCrop(pl.crop);
    setEditArea(pl.areaValue);
    setEditUnit(pl.unit);
  };

  const handleSaveEdit = (plId: string) => {
    const trimmed = editName.trim();
    if (!trimmed) {
      toast.error('Plot name cannot be empty.');
      return;
    }
    onUpdatePlot(userId, {
      id: plId,
      name: trimmed,
      crop: editCrop,
      areaValue: Math.max(0.05, Number(editArea) || 1),
      unit: editUnit,
    });
    setEditingId(null);
    toast.success('Updated field plot');
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onAddPlot(userId, {
      id: `plot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: trimmed,
      crop: newCrop,
      areaValue: Math.max(0.05, Number(newArea) || 1),
      unit: newUnit,
    });
    setNewName('');
    toast.success('Field plot added');
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      <div className="space-y-2.5">
        {plots.length === 0 ? (
          <div className="rounded-control border border-dashed border-line bg-mist/40 px-4 py-4 text-xs text-muted">
            No registered land plots yet. Add a plot below to pre-fill area in the fertilizer calculator.
          </div>
        ) : (
          plots.map((pl) => {
            const isEditing = editingId === pl.id;
            if (isEditing) {
              return (
                <div
                  key={pl.id}
                  className="rounded-control border border-leaf-500 bg-leaf-50/40 p-3 space-y-2.5"
                >
                  <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-4'} gap-2`}>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Plot name"
                      className="rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs text-ink"
                    />
                    <select
                      value={editCrop}
                      onChange={(e) => setEditCrop(e.target.value as CropKey)}
                      className="rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs text-ink"
                    >
                      {CROP_LIST.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.displayName}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0.05}
                      step={0.05}
                      value={editArea}
                      onChange={(e) => setEditArea(Number(e.target.value))}
                      className="rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs text-ink tabular-nums"
                    />
                    <select
                      value={editUnit}
                      onChange={(e) => setEditUnit(e.target.value as AreaUnit)}
                      className="rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs text-ink"
                    >
                      {Object.keys(UNIT_LABELS).map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-control border border-line bg-paper px-2.5 py-1 text-xs font-medium text-muted hover:text-ink"
                    >
                      <X className="h-3 w-3" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(pl.id)}
                      className="inline-flex items-center gap-1 rounded-control bg-leaf-600 px-3 py-1 text-xs font-semibold text-white hover:bg-leaf-700"
                    >
                      <Check className="h-3 w-3" />
                      Save plot
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={pl.id}
                className="harita-surface-hover flex items-center justify-between gap-3 rounded-control border border-line bg-mist/70 px-4 py-3 hover:border-leaf-500 transition-all"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-ink truncate">{pl.name}</div>
                  <div className="text-xs text-muted capitalize">{pl.crop.replace('_', ' ')}</div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-semibold text-sm text-leaf-700 tabular-nums">
                    {pl.areaValue} {pl.unit}
                  </span>
                  <button
                    type="button"
                    title="Edit plot"
                    onClick={() => beginEdit(pl)}
                    className="rounded-control border border-line bg-paper p-1.5 text-muted hover:text-ink hover:border-leaf-500 transition-colors"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete plot"
                    onClick={() => {
                      onDeletePlot(userId, pl.id);
                      toast.success(`Removed plot "${pl.name}"`);
                    }}
                    className="rounded-control border border-red-200 bg-paper p-1.5 text-danger hover:bg-danger-50 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form
        onSubmit={handleAdd}
        className={`border-t border-line pt-4 grid ${compact ? 'grid-cols-2' : 'grid-cols-4'} gap-2.5 items-end`}
      >
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Plot name</label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="East Block"
            className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs text-ink"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-muted mb-1">Crop</label>
          <select
            value={newCrop}
            onChange={(e) => setNewCrop(e.target.value as CropKey)}
            className="w-full rounded-control border border-line bg-paper px-3 py-2 text-xs text-ink"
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
              min={0.05}
              step={0.05}
              value={newArea}
              onChange={(e) => setNewArea(Number(e.target.value))}
              className="w-20 rounded-control border border-line bg-paper px-2 py-2 text-xs text-ink tabular-nums"
            />
            <select
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value as AreaUnit)}
              className="flex-1 rounded-control border border-line bg-paper px-2 py-2 text-xs text-ink"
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
  );
}
