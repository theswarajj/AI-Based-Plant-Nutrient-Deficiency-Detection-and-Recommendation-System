import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Calculator, Camera, ChevronRight, Sparkles } from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { getGreetingLine } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { AnimatedNumber } from '@/features/components/AnimatedNumber';
import { PageReveal, StaggerItem } from '@/features/components/MotionPrimitives';
import { EmptySproutIllustration, LeafMark } from '@/features/intro/LeafMark';

export function FarmerHomePage() {
  const navigate = useNavigate();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const users = useAppStore((s) => s.users);
  const scans = useAppStore((s) => s.scans);

  const user = users.find((u) => u.id === (impersonateUserId || currentUserId));
  const firstName = user?.name.split(' ')[0] || 'Farmer';
  const latestScan = scans[0];
  const [hoveredCropKey, setHoveredCropKey] = useState<string | null>(null);

  return (
    <PageReveal className="space-y-8">
      {/* Clean Overview Header */}
      <div className="flex items-end justify-between gap-8 border-b border-line pb-5">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-leaf-700">{getGreetingLine()}</div>
          <h1 className="font-display text-4xl text-ink">Farm overview, {firstName}</h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/app/calculator')}
            className="inline-flex items-center gap-2 rounded-control border border-line bg-mist px-4 py-2.5 text-sm font-semibold text-ink hover:border-leaf-600 transition-colors"
          >
            <Calculator className="h-4 w-4 text-leaf-600" />
            Calculator
          </button>
          <button
            type="button"
            onClick={() => navigate('/app')}
            className="hover-sheen inline-flex items-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgba(21,97,60,0.55)] hover:shadow-[0_12px_24px_-8px_rgba(21,97,60,0.68)] transition-all"
          >
            <Camera className="h-4 w-4" />
            Scan a leaf
          </button>
        </div>
      </div>

      {/* Top Row: Latest Scan Summary + Plots Summary */}
      <div className="grid grid-cols-12 gap-6">
        <StaggerItem index={0} className="harita-surface relative overflow-hidden col-span-8 rounded-card border border-line bg-paper p-6">
          <div aria-hidden="true" className="pointer-events-none absolute -right-8 -bottom-8 text-leaf-600/[0.05]">
            <LeafMark size={160} />
          </div>
          {latestScan ? (
            <div className="relative grid grid-cols-12 gap-6 items-center">
              <div className="col-span-5 aspect-[4/3] overflow-hidden rounded-control border border-line bg-mist">
                <img
                  src={latestScan.originalUrl || ''}
                  alt={latestScan.imageName}
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="col-span-7 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="rounded-chip border border-leaf-200 bg-leaf-50 px-3 py-1 text-xs font-semibold text-leaf-700">
                    Latest · {latestScan.cropDisplay}
                  </span>
                  <span className="text-xs text-muted">{latestScan.imageName}</span>
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <h2 className="font-display text-2xl text-ink">{latestScan.predictedLabel}</h2>
                  <div className="font-display text-3xl font-semibold text-leaf-700">
                    <AnimatedNumber value={latestScan.confidence * 100} decimals={1} suffix="%" />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate(`/app/result/${latestScan.scanId}`)}
                    className="hover-sheen group inline-flex items-center gap-1.5 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-4 py-2 text-xs font-semibold text-white hover:shadow-md transition-all"
                  >
                    <span>Open diagnosis & fertilizer plan</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-10 text-center space-y-3">
              <EmptySproutIllustration />
              <p className="text-sm text-muted">No scans yet. Start with a leaf photo.</p>
            </div>
          )}
        </StaggerItem>

        {/* Saved Plots & Quick Stats */}
        <StaggerItem index={1} className="harita-surface col-span-4 rounded-card border border-line bg-mist/80 p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg text-ink">Your land plots</h3>
              <button
                type="button"
                onClick={() => navigate('/app/profile')}
                className="text-xs font-semibold text-leaf-700 hover:underline"
              >
                Manage
              </button>
            </div>
            {(user?.plots || []).length > 0 ? (
              <div className="space-y-2">
                {user!.plots.map((plot) => (
                  <div
                    key={plot.id}
                    className="rounded-control border border-line bg-paper px-3.5 py-2.5 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-semibold text-ink">{plot.name}</div>
                      <div className="text-xs text-muted capitalize">{plot.crop.replace('_', ' ')}</div>
                    </div>
                    <div className="text-xs font-semibold text-leaf-700 tabular-nums">
                      {plot.areaValue} {plot.unit}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted">No plots saved yet.</p>
            )}
          </div>

          <div className="rounded-control border border-line bg-paper p-3.5 flex items-center justify-between">
            <span className="text-xs text-muted flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-leaf-600" />
              Scans recorded
            </span>
            <span className="font-display text-xl font-semibold text-ink">
              <AnimatedNumber value={scans.length} decimals={0} />
            </span>
          </div>
        </StaggerItem>
      </div>

      {/* 8-Crop Direct Launch Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl text-ink">Quick scan by crop</h2>
          <span className="text-xs text-muted">Click any crop to scan</span>
        </div>

        <div className="grid grid-cols-4 gap-4">
          {CROP_LIST.map((crop, idx) => {
            const isHovered = hoveredCropKey === crop.key;
            const isDimmed = hoveredCropKey !== null && hoveredCropKey !== crop.key;
            return (
              <motion.button
                key={crop.key}
                type="button"
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={
                  reduce
                    ? undefined
                    : {
                        opacity: isDimmed ? 0.62 : 1,
                        scale: isHovered ? 1.015 : 1,
                        y: isHovered ? -4 : 0,
                      }
                }
                transition={{ duration: 0.22, delay: hoveredCropKey ? 0 : reduce ? 0 : idx * 0.03 }}
                onMouseEnter={() => setHoveredCropKey(crop.key)}
                onMouseLeave={() => setHoveredCropKey(null)}
                onClick={() => navigate(`/app?crop=${crop.key}`)}
                className={`group rounded-card border p-5 text-left transition-all flex flex-col justify-between gap-3 ${
                  isHovered
                    ? 'border-leaf-600 bg-leaf-50/40 shadow-[0_14px_28px_-14px_rgba(27,122,76,0.42)]'
                    : 'harita-surface border-line bg-paper hover:border-leaf-600'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-xl text-ink">{crop.displayName}</div>
                    <div className="text-xs italic text-muted">{crop.botanicalName}</div>
                  </div>
                  <span className="rounded-chip bg-leaf-50 border border-leaf-200 px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">
                    Ready
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-line pt-3 text-xs font-medium text-leaf-700">
                  <span>{crop.classes.length} classes</span>
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </PageReveal>
  );
}
