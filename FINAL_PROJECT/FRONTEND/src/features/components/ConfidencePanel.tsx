import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Info, Layers, Sparkles } from 'lucide-react';
import type { RankedConfidence, ScanResult } from '@/types';
import { ease } from '@/config/motion';
import { useAppStore } from '@/store/useAppStore';
import { AnimatedNumber } from './AnimatedNumber';

function getNutrientChipStyle(label: string, isHealthy: boolean) {
  if (isHealthy) return 'bg-leaf-50 text-leaf-700 border-leaf-200';
  const l = label.toLowerCase();
  if (l.includes('nitrogen') && l.includes('potassium')) return 'bg-blue-50 text-nutrient-n border-blue-200';
  if (l.includes('nitrogen')) return 'bg-blue-50 text-nutrient-n border-blue-200';
  if (l.includes('phosphorus')) return 'bg-orange-50 text-nutrient-p border-orange-200';
  if (l.includes('potassium')) return 'bg-purple-50 text-nutrient-k border-purple-200';
  if (l.includes('mildew')) return 'bg-marigold-50 text-marigold-ink border-amber-200';
  return 'bg-mist text-ink border-line';
}

function getBarColor(item: RankedConfidence, rankIdx: number, darkGreen = false) {
  if (darkGreen) {
    if (item.isHealthy) return 'bg-leaf-200';
    if (rankIdx === 0) return 'bg-leaf-200';
    if (item.confidence >= 0.25) return 'bg-marigold';
    return 'bg-leaf-400';
  }
  if (item.isHealthy) return 'bg-leaf-600';
  if (rankIdx === 0) return 'bg-leaf-700';
  if (item.confidence >= 0.25) return 'bg-marigold';
  return 'bg-leaf-400';
}

interface ConfidencePanelProps {
  scan: ScanResult;
  compact?: boolean;
  onSelectClass?: (item: RankedConfidence) => void;
  selectedRawClass?: string | null;
  darkGreen?: boolean;
}

/**
 * Shared confidence score & ranked confidence list shown identically in both
 * Farmer and Admin views (strictly omits model performance/accuracy/benchmark widgets).
 */
export function ConfidencePanel({
  scan,
  compact = false,
  onSelectClass,
  selectedRawClass,
  darkGreen = false,
}: ConfidencePanelProps) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const topPct = scan.confidence * 100;
  const topItem = scan.ranked[0];
  const votesAgree = scan.votes?.agree ?? Number(scan.agreement.split('/')[0] || 1);
  const votesTotal = scan.votes?.of ?? Number(scan.agreement.split('/')[1] || 1);

  return (
    <div
      className={`rounded-card border p-6 space-y-6 ${
        darkGreen
          ? 'border-leaf-500 bg-gradient-to-br from-leaf-700 via-leaf-700 to-leaf-600 text-white shadow-[0_20px_44px_-22px_rgba(21,97,60,0.5)]'
          : 'border-line bg-paper'
      }`}
    >
      {/* Top Confidence Verdict Card */}
      <div
        className={`flex items-start justify-between gap-6 border-b pb-5 ${
          darkGreen ? 'border-leaf-500/60' : 'border-line'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-chip border px-3 py-1 text-xs font-semibold ${
                topItem?.isHealthy
                  ? darkGreen
                    ? 'border-leaf-200/40 bg-white/15 text-white'
                    : 'border-leaf-200 bg-leaf-50 text-leaf-700'
                  : 'border-amber-200 bg-marigold-50 text-marigold-ink'
              }`}
            >
              {topItem?.isHealthy ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
              {scan.cropDisplay} · Top Suggestion
            </span>
            <span className={`text-xs ${darkGreen ? 'text-leaf-50/90' : 'text-muted'}`}>Rank #1</span>
          </div>

          <h2 className={`font-display text-3xl ${darkGreen ? 'text-white' : 'text-ink'}`}>{scan.predictedLabel}</h2>
          <p className={`text-sm max-w-md ${darkGreen ? 'text-leaf-50/90' : 'text-muted'}`}>{scan.recommendation.description}</p>
        </div>

        {/* Prominent Top Confidence Score */}
        <div
          className={`shrink-0 rounded-card border px-5 py-4 text-right min-w-[185px] ${
            darkGreen ? 'border-leaf-200/35 bg-leaf-900/25' : 'border-line bg-mist'
          }`}
        >
          <div className={`text-xs font-medium ${darkGreen ? 'text-leaf-50/90' : 'text-muted'}`}>Confidence score</div>
          <div className={`mt-1 font-display text-4xl font-semibold ${darkGreen ? 'text-white' : 'text-leaf-700'}`}>
            <AnimatedNumber value={topPct} decimals={1} suffix="%" />
          </div>
          {votesTotal > 1 && (
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <div className="flex items-center gap-1" aria-label={`${votesAgree} of ${votesTotal} models agree`}>
                {Array.from({ length: votesTotal }).map((_, idx) => (
                  <motion.span
                    key={idx}
                    initial={reduce ? false : { scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: reduce ? 0 : idx * 0.08, duration: 0.25 }}
                    className={`h-2.5 w-2.5 rounded-full ${
                      idx < votesAgree
                        ? darkGreen
                          ? 'bg-leaf-200'
                          : 'bg-leaf-600'
                        : darkGreen
                          ? 'bg-white/25'
                          : 'bg-line'
                    }`}
                  />
                ))}
              </div>
              <span className={`text-xs font-medium tabular-nums ${darkGreen ? 'text-leaf-50/90' : 'text-muted'}`}>
                {votesAgree}/{votesTotal} models
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Aggregate Nutrient Risk Chips (when multi-nutrient combinations apply) */}
      {Object.keys(scan.nutrientRisks).length > 0 && (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className={`text-xs font-medium flex items-center gap-1.5 mr-1 ${darkGreen ? 'text-leaf-50/90' : 'text-muted'}`}>
            <Layers className={`h-3.5 w-3.5 ${darkGreen ? 'text-leaf-200' : 'text-leaf-600'}`} />
            Combined nutrient signal:
          </span>
          {Object.entries(scan.nutrientRisks).map(([name, val]) => (
            <span
              key={name}
              className={`rounded-chip border px-3 py-1 text-xs font-semibold tabular-nums ${
                darkGreen ? 'border-leaf-200/35 bg-white/15 text-white' : 'border-line bg-mist text-ink'
              }`}
            >
              {name}: {Math.round(val)}%
            </span>
          ))}
        </div>
      )}

      {/* Ranked Confidence Breakdown List (#1 .. #N) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className={`font-display text-lg ${darkGreen ? 'text-white' : 'text-ink'}`}>Ranked confidence breakdown</h3>
          <span className={`text-xs tabular-nums ${darkGreen ? 'text-leaf-50/90' : 'text-muted'}`}>
            {scan.ranked.length} evaluated classes · Ordered by rank
          </span>
        </div>

        <div className="space-y-2.5">
          {scan.ranked.map((item, idx) => {
            const pct = item.confidence * 100;
            const isSelected = selectedRawClass === item.rawClass;
            const barColor = getBarColor(item, idx, darkGreen);

            return (
              <div
                key={item.rawClass}
                onClick={() => onSelectClass?.(item)}
                className={`rounded-control border px-3.5 py-2.5 transition-colors ${
                  onSelectClass ? 'cursor-pointer' : ''
                } ${
                  isSelected
                    ? darkGreen
                      ? 'border-leaf-200 bg-white/20'
                      : 'border-leaf-600 bg-leaf-50/70'
                    : idx === 0
                      ? darkGreen
                        ? 'border-leaf-200/50 bg-white/15'
                        : 'border-leaf-200 bg-mist/80'
                      : darkGreen
                        ? 'border-leaf-500/50 bg-leaf-900/20 hover:bg-white/15'
                        : 'border-line bg-paper hover:bg-mist/40'
                }`}
              >
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                        idx === 0
                          ? darkGreen
                            ? 'bg-white text-leaf-700'
                            : 'bg-leaf-600 text-white'
                          : darkGreen
                            ? 'bg-white/15 text-white border border-leaf-200/35'
                            : 'bg-mist text-muted border border-line'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <span className={`font-medium text-sm truncate ${darkGreen ? 'text-white' : 'text-ink'}`}>{item.label}</span>
                    {idx === 0 && (
                      <span
                        className={`rounded-chip border px-2 py-0.5 text-[11px] font-semibold ${getNutrientChipStyle(
                          item.label,
                          item.isHealthy,
                        )}`}
                      >
                        Primary
                      </span>
                    )}
                  </div>
                  <span className={`text-sm font-semibold tabular-nums shrink-0 ${darkGreen ? 'text-white' : 'text-ink'}`}>
                    {pct.toFixed(1)}%
                  </span>
                </div>

                {/* Purpose: animates ranked confidence progress fill on result reveal */}
                <div
                  className={`h-2 w-full overflow-hidden rounded-full border ${
                    darkGreen ? 'bg-leaf-900/40 border-leaf-500/50' : 'bg-mist border-line/60'
                  }`}
                >
                  <motion.div
                    className={`h-full rounded-full ${barColor}`}
                    initial={reduce ? { width: `${Math.max(pct, 1.5)}%` } : { width: 0 }}
                    animate={{ width: `${Math.max(pct, 1.5)}%` }}
                    transition={{
                      duration: reduce ? 0 : 0.65,
                      delay: reduce ? 0 : idx * 0.05,
                      ease: ease.out,
                    }}
                  />
                </div>

                {!compact && idx === 0 && item.recommendation.region && (
                  <p className={`mt-2 text-xs ${darkGreen ? 'text-leaf-50/90' : 'text-muted'}`}>
                    <span className={`font-semibold ${darkGreen ? 'text-white' : 'text-ink'}`}>Observed zone:</span>{' '}
                    {item.recommendation.region}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {scan.modelNote && (
        <div
          className={`flex items-start gap-2.5 rounded-control border px-3.5 py-2.5 text-xs ${
            darkGreen
              ? 'border-leaf-200/35 bg-leaf-900/25 text-leaf-50/90'
              : 'border-amber-200 bg-marigold-50 text-marigold-ink'
          }`}
        >
          <Info className={`h-4 w-4 shrink-0 mt-0.5 ${darkGreen ? 'text-leaf-200' : ''}`} />
          <span>{scan.modelNote}</span>
        </div>
      )}
    </div>
  );
}
