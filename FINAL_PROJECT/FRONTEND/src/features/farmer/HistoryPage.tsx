import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowLeftRight, ExternalLink, X } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { formatDateTime } from '@/lib/utils';
import { ModalFrame, PageReveal } from '@/features/components/MotionPrimitives';
import { useAppStore } from '@/store/useAppStore';
import type { CropKey, ScanResult } from '@/types';

export function HistoryPage() {
  const navigate = useNavigate();
  const scans = useAppStore((s) => s.scans);

  const [cropFilter, setCropFilter] = useState<CropKey | 'all'>('all');
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const filtered = useMemo(
    () => scans.filter((s) => cropFilter === 'all' || s.crop === cropFilter),
    [scans, cropFilter],
  );

  const chartData = useMemo(
    () =>
      [...filtered]
        .reverse()
        .map((s, idx) => ({
          idx: `#${idx + 1}`,
          image: s.imageName,
          crop: s.cropDisplay,
          confidencePct: Number((s.confidence * 100).toFixed(1)),
        })),
    [filtered],
  );

  const toggleCompare = (scanId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(scanId)) return prev.filter((id) => id !== scanId);
      if (prev.length >= 2) return [prev[1], scanId];
      return [...prev, scanId];
    });
  };

  const comparedScans = compareIds
    .map((id) => scans.find((s) => s.scanId === id))
    .filter((s): s is ScanResult => Boolean(s));

  return (
    <PageReveal className="space-y-7">
      <div className="flex items-end justify-between border-b border-line pb-5">
        <div>
          <h1 className="font-display text-4xl text-ink">Scan history</h1>
          <p className="text-sm text-muted mt-1">
            Review past leaf scans and compare two specimens side by side.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value as CropKey | 'all')}
            className="rounded-control border border-line bg-paper px-3.5 py-2 text-xs font-semibold text-ink"
          >
            <option value="all">All 8 crops</option>
            {CROP_LIST.map((c) => (
              <option key={c.key} value={c.key}>
                {c.displayName}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={comparedScans.length !== 2}
            onClick={() => setShowCompare(true)}
            className="inline-flex items-center gap-2 rounded-control bg-leaf-600 px-4 py-2 text-xs font-semibold text-white hover:bg-leaf-700 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Compare selected ({comparedScans.length}/2)
          </button>
        </div>
      </div>

      {/* Confidence Trend Chart (Strictly prediction confidence across scans, NOT model accuracy) */}
      <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-ink">Scan confidence trend</h2>
            <p className="text-xs text-muted">Top prediction confidence percentage across recorded field specimens</p>
          </div>
          <span className="text-xs text-muted tabular-nums">{filtered.length} scans plotted</span>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
              <CartesianGrid stroke="#E3ECE6" strokeDasharray="3 3" />
              <XAxis dataKey="idx" tick={{ fill: '#51645A', fontSize: 11 }} />
              <YAxis domain={[0, 100]} tick={{ fill: '#51645A', fontSize: 11 }} unit="%" />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E3ECE6',
                  borderRadius: '10px',
                  fontSize: '12px',
                }}
              />
              <Line
                type="monotone"
                dataKey="confidencePct"
                name="Confidence"
                stroke="#1B7A4C"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#1B7A4C' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Desktop Scan History Table */}
      <div className="harita-surface overflow-hidden rounded-card border border-line bg-paper">
        <table className="w-full text-sm">
          <thead className="bg-mist text-xs text-muted border-b border-line">
            <tr>
              <th className="px-4 py-3 text-left font-semibold">Compare</th>
              <th className="px-4 py-3 text-left font-semibold">Specimen</th>
              <th className="px-4 py-3 text-left font-semibold">Crop</th>
              <th className="px-4 py-3 text-left font-semibold">Top Prediction & Ranked Confidences</th>
              <th className="px-4 py-3 text-right font-semibold">Confidence Score</th>
              <th className="px-4 py-3 text-left font-semibold">Recorded</th>
              <th className="px-4 py-3 text-right font-semibold">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((sc) => {
              const checked = compareIds.includes(sc.scanId);
              const hasSelections = compareIds.length > 0;
              return (
                <tr
                  key={sc.scanId}
                  className={`transition-all duration-200 ${
                    checked
                      ? 'bg-leaf-50/80 opacity-100'
                      : hasSelections
                        ? 'opacity-70 hover:opacity-100 hover:bg-mist/40'
                        : 'hover:bg-mist/40'
                  }`}
                >
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleCompare(sc.scanId)}
                      className="h-4 w-4 accent-leaf-600 cursor-pointer"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={sc.originalUrl || ''}
                        alt={sc.imageName}
                        className="h-10 w-12 rounded border border-line object-cover bg-mist shrink-0"
                      />
                      <div>
                        <div className="font-semibold text-ink">{sc.imageName}</div>
                        <div className="text-xs text-muted">{sc.gradcamFocus.zone} · {sc.gradcamFocus.focus_type}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-ink">{sc.cropDisplay}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-ink">{sc.predictedLabel}</div>
                  </td>
                  <td className="px-4 py-3 text-right font-display text-lg font-semibold text-leaf-700 tabular-nums">
                    {(sc.confidence * 100).toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-xs text-muted tabular-nums">{formatDateTime(sc.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/app/result/${sc.scanId}`)}
                      className="inline-flex items-center gap-1 rounded-control border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:border-leaf-600"
                    >
                      Inspect <ExternalLink className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Animated Side-by-Side Comparison Modal */}
      <ModalFrame open={showCompare && comparedScans.length === 2} onClose={() => setShowCompare(false)}>
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-line pb-4">
            <div>
              <h2 className="font-display text-2xl text-ink">Side-by-side specimen comparison</h2>
              <p className="text-xs text-muted">Comparing ranked confidence scores and spatial attention</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCompare(false)}
              className="rounded-control border border-line p-2 text-muted hover:text-ink hover:border-leaf-500 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-6">
            {comparedScans.map((sc) => (
              <div key={sc.scanId} className="rounded-card border border-line bg-mist/60 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-ink">
                    {sc.cropDisplay} · {sc.imageName}
                  </span>
                  <span className="font-display text-2xl font-semibold text-leaf-700 tabular-nums">
                    {(sc.confidence * 100).toFixed(1)}%
                  </span>
                </div>
                <img
                  src={sc.gradcamOverlayUrl || sc.originalUrl || ''}
                  alt={sc.imageName}
                  className="h-56 w-full rounded-control border border-line bg-paper object-contain"
                />
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-muted">Ranked confidence breakdown</div>
                  {sc.ranked.slice(0, 4).map((r, i) => (
                    <div key={r.rawClass} className="flex items-center justify-between text-xs bg-paper rounded px-3 py-1.5 border border-line">
                      <span>#{i + 1} {r.label}</span>
                      <span className="font-semibold tabular-nums">{(r.confidence * 100).toFixed(1)}%</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </ModalFrame>
    </PageReveal>
  );
}
