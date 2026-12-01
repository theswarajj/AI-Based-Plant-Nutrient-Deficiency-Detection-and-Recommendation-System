import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  FileDown,
  Loader2,
  MessageSquarePlus,
} from 'lucide-react';
import { CROP_BY_KEY } from '@/config/crops';
import { evaluateConditionGrade } from '@/lib/conditionGrade';
import { generateScanReportPdf, type FieldPlanSnapshot } from '@/lib/pdfReport';
import { useAppStore } from '@/store/useAppStore';
import { SpecimenPlate } from '@/features/components/SpecimenPlate';
import { ConfidencePanel } from '@/features/components/ConfidencePanel';
import { ConditionGradeCard } from '@/features/components/ConditionGradeCard';
import { FieldFertilizerPlanner } from '@/features/components/FieldFertilizerPlanner';
import { NutrientExplainer } from '@/features/components/NutrientExplainer';
import { PageReveal } from '@/features/components/MotionPrimitives';
import { LeafMark } from '@/features/intro/LeafMark';
import type { RankedConfidence } from '@/types';

export function ScanResultPage() {
  const { scanId } = useParams();
  const navigate = useNavigate();

  const scans = useAppStore((s) => s.scans);
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const recommendations = useAppStore((s) => s.recommendations);
  const submitFeedback = useAppStore((s) => s.submitFeedback);
  const pdfSettings = useAppStore((s) => s.pdfSettings);

  const activeUser = users.find((u) => u.id === (impersonateUserId || currentUserId));
  const scan = scans.find((s) => s.scanId === scanId) || scans[0];
  const [selectedClass, setSelectedClass] = useState<RankedConfidence | null>(null);
  const [planSnapshot, setPlanSnapshot] = useState<FieldPlanSnapshot | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [showExplainer, setShowExplainer] = useState(false);
  const [showCorrection, setShowCorrection] = useState(false);
  const [correctedLabel, setCorrectedLabel] = useState('');
  const [feedbackNote, setFeedbackNote] = useState('');

  if (!scan) {
    return (
      <div className="rounded-card border border-line bg-paper p-12 text-center space-y-4">
        <h2 className="font-display text-2xl text-ink">Scan not found</h2>
        <button
          type="button"
          onClick={() => navigate('/app')}
          className="rounded-control bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Scan a leaf
        </button>
      </div>
    );
  }

  const cropCfg = CROP_BY_KEY[scan.crop];
  const activeClass = selectedClass || scan.ranked[0];
  const activeRec =
    recommendations[scan.crop]?.[activeClass.rawClass] || activeClass.recommendation;
  const gradeEval = evaluateConditionGrade({
    scan,
    activeClass,
    activeRec,
    planSnapshot,
  });

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const { blob, filename } = await generateScanReportPdf({
        scan,
        cropCfg,
        activeClass,
        activeRec,
        farmerName: activeUser?.name || scan.farmerName || 'Farmer',
        farmerLocation: activeUser?.location || scan.plotName || 'Field Plot',
        planSnapshot,
        pdfSettings,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error('Could not generate PDF report. Please try again.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <PageReveal className="space-y-7">
      {/* Focused Header */}
      <div className="flex items-center justify-between border-b border-line pb-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('/app')}
            className="rounded-control border border-line bg-paper p-2 text-muted hover:text-ink hover:border-leaf-600 transition-colors"
            title="Back to Scan"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <div className="text-xs text-muted">{scan.cropDisplay} · {scan.imageName}</div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="font-display text-3xl text-ink">
                {activeClass.label}
              </h1>
              <span className={`inline-flex items-center gap-1.5 rounded-chip border px-3 py-1 text-xs font-semibold ${gradeEval.meta.badgeClass}`}>
                Grade {gradeEval.grade} · {gradeEval.meta.title} ({gradeEval.meta.actionWindow})
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate(`/app?crop=${scan.crop}`)}
          className="inline-flex items-center gap-2 rounded-control bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-leaf-700 transition-colors"
        >
          <Camera className="h-4 w-4" />
          Scan another leaf
        </button>
      </div>

      {scan.warning && (
        <div className="flex items-center gap-2.5 rounded-card border border-amber-200 bg-marigold-50 px-5 py-3 text-xs text-marigold-ink">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{scan.warning}</span>
        </div>
      )}

      {/* Primary Results: Specimen Visual + Ranked Confidence */}
      <div className="grid grid-cols-12 gap-7 items-start">
        <div className="col-span-7">
          <SpecimenPlate scan={scan} />
        </div>

        <div className="col-span-5 space-y-5">
          <ConfidencePanel
            scan={scan}
            selectedRawClass={activeClass.rawClass}
            onSelectClass={(item) => setSelectedClass(item)}
          />

          {/* Concise Action Advice */}
          <div className="rounded-card border border-line bg-paper p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg text-ink">What to do now</h3>
              <span className="text-xs text-muted">{activeRec.region}</span>
            </div>
            <p className="text-xs text-muted leading-relaxed">{activeRec.description}</p>
            <div className="rounded-control border border-leaf-200 bg-leaf-50 p-3.5 text-xs">
              <div className="font-semibold text-leaf-700">Recommended action</div>
              <div className="text-ink font-medium mt-1">{activeRec.action}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Premium A–E Condition Grading Scale, SHAP Detail & Required Fertilizer Prescription */}
      <ConditionGradeCard
        scan={scan}
        activeClass={activeClass}
        activeRec={activeRec}
        planSnapshot={planSnapshot}
      />

      {/* Integrated Land Area, Deficiency Intensity, Fertilizer Options, Price & Order Links */}
      <FieldFertilizerPlanner
        scan={scan}
        activeClass={activeClass}
        onPlanChange={setPlanSnapshot}
      />

      {/* Optional Collapsible Nutrient Explainer (keeps page clean until expanded) */}
      <div className="rounded-card border border-line bg-paper overflow-hidden">
        <button
          type="button"
          onClick={() => setShowExplainer((s) => !s)}
          className="w-full flex items-center justify-between px-5 py-3.5 text-xs font-semibold text-ink hover:bg-mist/50 transition-colors"
        >
          <span>Why does this nutrient matter? (Visual symptom guide)</span>
          {showExplainer ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showExplainer && (
          <div className="border-t border-line p-5">
            <NutrientExplainer predictedClass={activeClass.rawClass} />
          </div>
        )}
      </div>

      {/* Compact Field Feedback */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-line bg-mist px-5 py-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold text-ink">Did this match your leaf in the field?</span>
          {scan.farmerFeedback ? (
            <span className="text-xs text-leaf-700 font-medium inline-flex items-center gap-1.5">
              <Check className="h-4 w-4" />
              Saved: {scan.farmerFeedback.verdict === 'confirmed' ? 'Confirmed' : scan.farmerFeedback.correctedLabel}
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  submitFeedback(scan.scanId, 'confirmed');
                  toast.success('Feedback saved');
                }}
                className="rounded-control bg-leaf-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-leaf-700"
              >
                Yes, matches
              </button>
              <button
                type="button"
                onClick={() => setShowCorrection((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-control border border-line bg-paper px-3 py-1.5 text-xs font-semibold text-ink hover:border-leaf-600"
              >
                <MessageSquarePlus className="h-3.5 w-3.5" />
                Adjust label
              </button>
            </>
          )}
        </div>

        {showCorrection && !scan.farmerFeedback && (
          <div className="flex items-center gap-2 w-full pt-1">
            <select
              value={correctedLabel}
              onChange={(e) => setCorrectedLabel(e.target.value)}
              className="rounded-control border border-line bg-paper px-3 py-1.5 text-xs"
            >
              <option value="">Select observed condition…</option>
              {cropCfg.classes.map((c) => (
                <option key={c.raw} value={c.label}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={feedbackNote}
              onChange={(e) => setFeedbackNote(e.target.value)}
              placeholder="Optional note"
              className="rounded-control border border-line bg-paper px-3 py-1.5 text-xs flex-1"
            />
            <button
              type="button"
              onClick={() => {
                if (!correctedLabel) return;
                submitFeedback(scan.scanId, 'corrected', correctedLabel, feedbackNote);
                setShowCorrection(false);
                toast.success('Observation saved');
              }}
              className="rounded-control bg-leaf-600 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              Save
            </button>
          </div>
        )}

        <span className="text-[11px] text-muted">
          Confirm persistent field issues with a local soil test before heavy dosing.
        </span>
      </div>

      {/* Full Detailed PDF Report Download Card */}
      <div className="relative overflow-hidden rounded-panel border border-leaf-500 bg-gradient-to-r from-leaf-700 to-leaf-600 p-6 text-white flex flex-wrap items-center justify-between gap-6 shadow-[0_20px_44px_-22px_rgba(21,97,60,0.6)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -bottom-10 text-white/[0.07] rotate-12"
        >
          <LeafMark size={180} />
        </div>
        <div className="relative space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-leaf-50/85">
            <span>
              {pdfSettings.brandName || 'Fertileaf AI'} Official Diagnostic Report ·{pdfSettings.watermarkEnabled ? ' Watermarked ' : ' '}2-Page PDF
            </span>
            <span className="rounded-chip border border-white/30 bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
              Condition Grade {gradeEval.grade} · {gradeEval.meta.urgencyLabel}
            </span>
          </div>
          <h2 className="font-display text-2xl text-white">
            Download complete scan & fertilizer plan report
          </h2>
          <p className="text-xs text-leaf-50/90 leading-relaxed">
            Includes A–E condition grading ({gradeEval.grade}: {gradeEval.meta.actionWindow}), SHAP (IG) & Grad-CAM++ figures, sharp condition detail, required fertilizer guide ({gradeEval.fertilizerHeadline}), and selected field order
            {planSnapshot
              ? ` (${planSnapshot.areaValue} ${planSnapshot.unit} · ${planSnapshot.intensity} intensity · ${planSnapshot.grandTotalBags} bags · ₹${planSnapshot.grandTotalCost.toLocaleString('en-IN')}).`
              : '.'}
          </p>
        </div>

        <button
          type="button"
          disabled={downloadingPdf}
          onClick={() => void handleDownloadPdf()}
          className="hover-sheen relative inline-flex items-center gap-2.5 rounded-control bg-paper px-6 py-3.5 text-sm font-semibold text-leaf-700 shadow-sm hover:bg-leaf-50 hover:-translate-y-0.5 disabled:opacity-60 transition-all shrink-0"
        >
          {downloadingPdf ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Preparing PDF…
            </>
          ) : (
            <>
              <FileDown className="h-4 w-4" />
              Download Full Scan Report (PDF)
            </>
          )}
        </button>
      </div>
    </PageReveal>
  );
}
