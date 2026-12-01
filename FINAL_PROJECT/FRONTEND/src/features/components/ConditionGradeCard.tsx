import { AlertTriangle, CheckCircle2, Clock, FlaskConical, Layers, ShieldAlert, Sparkles } from 'lucide-react';
import type { DeficiencyIntensity } from '@/features/calculator/plan';
import { evaluateConditionGrade, type GradeKey } from '@/lib/conditionGrade';
import type { FieldPlanSnapshot } from '@/lib/pdfReport';
import type { RankedConfidence, RecommendationItem, ScanResult } from '@/types';

interface ConditionGradeCardProps {
  scan: ScanResult;
  activeClass: RankedConfidence;
  activeRec: RecommendationItem;
  intensity?: DeficiencyIntensity;
  planSnapshot?: FieldPlanSnapshot | null;
}

const GRADE_ICON: Record<GradeKey, typeof CheckCircle2> = {
  A: CheckCircle2,
  B: Sparkles,
  C: Clock,
  D: AlertTriangle,
  E: ShieldAlert,
};

/**
 * Premium A–E Leaf Condition Grading & Fertilizer Guide card shown on both
 * Farmer Scan Result and Admin Workbench pages, mirrored directly in the PDF report.
 */
export function ConditionGradeCard({
  scan,
  activeClass,
  activeRec,
  intensity,
  planSnapshot,
}: ConditionGradeCardProps) {
  const evalResult = evaluateConditionGrade({
    scan,
    activeClass,
    activeRec,
    intensity,
    planSnapshot,
  });

  const { grade, healthScore, meta, sharpSummary, shapEvidence, fertilizersNeeded, scale } = evalResult;
  const ActiveIcon = GRADE_ICON[grade];

  return (
    <section className="rounded-card border border-line bg-paper p-6 space-y-5 shadow-[0_14px_34px_-24px_rgba(16,40,28,0.35)]">
      {/* Top Header: Grade Emblem + Condition & Urgency Status */}
      <div className="flex flex-wrap items-start justify-between gap-5 border-b border-line pb-5">
        <div className="flex items-start gap-4">
          <div
            className={`flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-card border-2 shadow-sm ${meta.tileActiveClass}`}
            aria-label={`Condition Grade ${grade}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-widest opacity-85">Grade</span>
            <span className="font-display text-3xl font-semibold leading-none">{grade}</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-chip border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}>
                <ActiveIcon className="h-3.5 w-3.5" />
                {meta.title} · {meta.urgencyLabel}
              </span>
              <span className="rounded-chip border border-line bg-mist px-2.5 py-0.5 text-xs font-medium text-muted tabular-nums">
                Action Window: <strong className="text-ink">{meta.actionWindow}</strong>
              </span>
            </div>
            <h3 className="font-display text-2xl text-ink">
              {activeClass.label} — Condition Grade {grade} ({meta.conditionBand})
            </h3>
            <p className="text-xs text-muted leading-relaxed max-w-2xl">{sharpSummary}</p>
          </div>
        </div>

        <div className={`shrink-0 rounded-card border px-4 py-3 text-right min-w-[148px] ${meta.cardClass}`}>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">Leaf Health Index</div>
          <div className="mt-0.5 font-display text-3xl font-semibold tabular-nums" style={{ color: meta.hexColor }}>
            {healthScore}
            <span className="text-sm font-medium text-muted"> / 100</span>
          </div>
          <div className="text-[11px] text-muted mt-0.5">A = Best · E = Urgent</div>
        </div>
      </div>

      {/* Interactive-Style A -> E Visual Grading Scale Strip */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-muted">
          <span>A–E Condition & Urgency Grading Scale</span>
          <span>A (Optimal) ───────────────▶ E (Immediate Emergency)</span>
        </div>

        <div className="grid grid-cols-5 gap-2.5">
          {scale.map((step) => {
            const isActive = step.grade === grade;
            return (
              <div
                key={step.grade}
                className={`rounded-control border px-3 py-2.5 transition-all ${
                  isActive
                    ? `${step.tileActiveClass} ring-2 ring-offset-1 ring-leaf-600/15 scale-[1.01]`
                    : 'border-line bg-mist/60 text-muted opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-display text-lg font-semibold leading-none">
                    {step.grade}
                  </span>
                  <span className={`text-[10px] font-semibold uppercase tracking-wide ${isActive ? 'text-white/90' : 'text-muted'}`}>
                    {step.shortLabel}
                  </span>
                </div>
                <div className={`mt-1.5 text-[11px] font-medium truncate ${isActive ? 'text-white' : 'text-ink'}`}>
                  {step.urgencyLabel}
                </div>
                <div className={`text-[10px] truncate ${isActive ? 'text-white/85' : 'text-muted'}`}>
                  {step.actionWindow}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Sharp Condition & SHAP/XAI Detail + Exact Fertilizers Needed */}
      <div className="grid grid-cols-12 gap-5 items-stretch">
        {/* Left: Sharp Condition & SHAP Attribution Detail */}
        <div className="col-span-6 rounded-card border border-line bg-mist/55 p-4 space-y-3 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                <Layers className="h-4 w-4 text-leaf-600" />
                Sharp Condition & SHAP (IG) Evidence
              </span>
              <span className="text-[11px] font-semibold text-leaf-700 tabular-nums">
                {scan.gradcamFocus.coverage_pct.toFixed(1)}% area · {scan.gradcamFocus.zone}
              </span>
            </div>

            <p className="text-xs text-ink leading-relaxed">{activeRec.description}</p>
            <p className="text-xs text-muted leading-relaxed rounded-control border border-line bg-paper px-3 py-2">
              {shapEvidence}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted">
            <span className="rounded-chip border border-line bg-paper px-2.5 py-0.5 font-medium text-ink">
              Target Zone: {activeRec.region}
            </span>
            <span className="rounded-chip border border-line bg-paper px-2.5 py-0.5 font-medium text-ink">
              Focus: {scan.gradcamFocus.focus_type}
            </span>
            {scan.agreement && (
              <span className="rounded-chip border border-line bg-paper px-2.5 py-0.5 font-medium text-ink tabular-nums">
                Ensemble: {scan.agreement}
              </span>
            )}
          </div>
        </div>

        {/* Right: Fertilizers Needed as per Condition & Grade */}
        <div className="col-span-6 rounded-card border border-leaf-200 bg-leaf-50/45 p-4 space-y-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-leaf-900">
              <FlaskConical className="h-4 w-4 text-leaf-600" />
              Fertilizers Needed ({activeClass.label} · Grade {grade})
            </span>
            <span className={`rounded-chip border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}>
              {meta.actionWindow}
            </span>
          </div>

          <div className="space-y-2">
            {fertilizersNeeded.map((fert) => (
              <div key={`${fert.role}-${fert.name}`} className="rounded-control border border-leaf-200/80 bg-paper px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">{fert.name}</span>
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-leaf-700 shrink-0">
                    {fert.role}
                  </span>
                </div>
                <p className="text-[11px] text-muted mt-0.5 leading-snug">{fert.guidance}</p>
              </div>
            ))}
          </div>

          <div className="text-[11px] text-leaf-900 font-medium border-t border-leaf-200/70 pt-2">
            Protocol: {activeRec.action}
          </div>
        </div>
      </div>
    </section>
  );
}
