import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileDown,
  FlaskConical,
  Image as ImageIcon,
  Loader2,
  Upload,
} from 'lucide-react';
import { CROP_BY_KEY, CROP_LIST } from '@/config/crops';
import { runCropDiagnosis } from '@/lib/api';
import { evaluateConditionGrade } from '@/lib/conditionGrade';
import { inspectLeafPhoto, type ImageQualityReport } from '@/lib/imageCheck';
import { generateScanReportPdf, type FieldPlanSnapshot } from '@/lib/pdfReport';
import { formatDateTime } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';
import { ConditionGradeCard } from '@/features/components/ConditionGradeCard';
import { ConfidencePanel } from '@/features/components/ConfidencePanel';
import { FieldFertilizerPlanner } from '@/features/components/FieldFertilizerPlanner';
import { PageReveal } from '@/features/components/MotionPrimitives';
import { SpecimenPlate } from '@/features/components/SpecimenPlate';
import { LeafMark } from '@/features/intro/LeafMark';
import type { CropKey, RankedConfidence, ScanResult } from '@/types';

const PIPELINE_STAGES = [
  'Preparing RGB specimen tensor',
  'Computing quality & illumination metrics',
  'Evaluating crop ensemble forward pass',
  'Generating Grad-CAM++ & Integrated Gradients maps',
];

/**
 * Admin 8-Crop Diagnostic Workbench.
 * Lets admins run live backend or preview inference across all 8 crops,
 * inspect `?scanId=` specimens from farmer history, and compare ranked confidence
 * outputs side-by-side with the interactive Specimen Plate.
 * Strictly omits model benchmark / accuracy / confusion-matrix analytics.
 */
export function AdminWorkbenchPage() {
  const [params, setParams] = useSearchParams();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const scans = useAppStore((s) => s.scans);
  const users = useAppStore((s) => s.users);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const backendHealth = useAppStore((s) => s.backendHealth);
  const backendSamples = useAppStore((s) => s.backendSamples);
  const backendCropMeta = useAppStore((s) => s.backendCropMeta);
  const recommendations = useAppStore((s) => s.recommendations);
  const pdfSettings = useAppStore((s) => s.pdfSettings);
  const addScan = useAppStore((s) => s.addScan);
  const addAudit = useAppStore((s) => s.addAudit);

  const currentAdmin = users.find((u) => u.id === currentUserId);

  const queryScanId = params.get('scanId');
  const matchedQueryScan = useMemo(
    () => (queryScanId ? scans.find((s) => s.scanId === queryScanId) ?? null : null),
    [queryScanId, scans],
  );

  const [selectedCrop, setSelectedCrop] = useState<CropKey>(
    matchedQueryScan?.crop || 'tomato',
  );
  const [activeScan, setActiveScan] = useState<ScanResult | null>(
    matchedQueryScan || scans[0] || null,
  );
  const [selectedClass, setSelectedClass] = useState<RankedConfidence | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [sampleName, setSampleName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [quality, setQuality] = useState<ImageQualityReport | null>(null);
  const [includeIg, setIncludeIg] = useState(true);
  const [camMethod, setCamMethod] = useState<'gradcam++' | 'gradcam'>('gradcam++');
  const [allModels, setAllModels] = useState(false);
  const [eggplantLr, setEggplantLr] = useState<'5e-05' | '1e-05'>('5e-05');
  const [running, setRunning] = useState(false);
  const [stageIdx, setStageIdx] = useState(0);
  const [planSnapshot, setPlanSnapshot] = useState<FieldPlanSnapshot | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync when navigating from Overview / Users with ?scanId=...
  useEffect(() => {
    if (matchedQueryScan) {
      setActiveScan(matchedQueryScan);
      setSelectedCrop(matchedQueryScan.crop);
      setSelectedClass(null);
    }
  }, [matchedQueryScan]);

  const cropCfg = CROP_BY_KEY[selectedCrop];
  const cropMeta = backendCropMeta[selectedCrop];
  const sampleFiles = backendSamples[selectedCrop]?.length
    ? backendSamples[selectedCrop]
    : cropCfg.sampleFiles;

  const handleSelectCrop = (crop: CropKey) => {
    setSelectedCrop(crop);
    setFile(null);
    setSampleName(null);
    setPreviewUrl(null);
    setQuality(null);
    setAllModels(false);
  };

  const handleFilePicked = async (picked: File) => {
    setFile(picked);
    setSampleName(null);
    const localUrl = URL.createObjectURL(picked);
    setPreviewUrl(localUrl);
    const report = await inspectLeafPhoto(picked);
    setQuality(report);
  };

  const handleSamplePicked = (fname: string) => {
    setFile(null);
    setSampleName(fname);
    if (backendHealth.connected) {
      const sampleUrl = `/api/samples/${selectedCrop}/${encodeURIComponent(fname)}`;
      setPreviewUrl(sampleUrl);
      inspectLeafPhoto(sampleUrl)
        .then(setQuality)
        .catch(() => setQuality(null));
    } else {
      setPreviewUrl(null);
      setQuality({
        width: 1024,
        height: 1024,
        brightness: 136,
        sharpness: 68,
        passed: true,
        nudges: [],
      });
    }
  };

  const handleRunWorkbench = async () => {
    if (!file && !sampleName) {
      toast.error('Select a bundled crop specimen or drop a leaf photo first.');
      return;
    }

    setRunning(true);
    setStageIdx(0);
    const timer = window.setInterval(() => {
      setStageIdx((i) => Math.min(i + 1, PIPELINE_STAGES.length - 1));
    }, 520);

    try {
      const { scan, live } = await runCropDiagnosis({
        crop: selectedCrop,
        file,
        sampleName,
        includeIg,
        camMethod,
        allModels,
        eggplantLr,
        farmerName: currentAdmin?.name || 'Admin Workbench',
        plotName: 'Admin Verification Bench',
        actorRole: 'admin',
      });
      window.clearInterval(timer);
      addScan(scan);
      setActiveScan(scan);
      setSelectedClass(null);
      setParams({ scanId: scan.scanId });
      toast.success(
        live
          ? `${scan.cropDisplay} (live app.py): ${scan.predictedLabel} (${(scan.confidence * 100).toFixed(1)}% confidence)`
          : `${scan.cropDisplay} (offline preview): ${scan.predictedLabel} (${(scan.confidence * 100).toFixed(1)}% confidence)`,
      );
    } catch (err) {
      window.clearInterval(timer);
      toast.error(err instanceof Error ? err.message : 'Workbench diagnosis failed');
    } finally {
      setRunning(false);
    }
  };

  const handleExportReport = () => {
    if (!activeScan) return;
    const payload = {
      scanId: activeScan.scanId,
      crop: activeScan.crop,
      cropDisplay: activeScan.cropDisplay,
      imageName: activeScan.imageName,
      predictedClass: activeScan.predictedClass,
      predictedLabel: activeScan.predictedLabel,
      confidence: activeScan.confidence,
      agreement: activeScan.agreement,
      modelInfo: activeScan.modelInfo || null,
      warning: activeScan.warning || null,
      ranked: activeScan.ranked.map((r, idx) => ({
        rank: idx + 1,
        rawClass: r.rawClass,
        label: r.label,
        confidencePct: Number((r.confidence * 100).toFixed(2)),
      })),
      gradcamFocus: activeScan.gradcamFocus,
      focusPoint: activeScan.focusPoint,
      recommendation: activeScan.recommendation,
      createdAt: activeScan.createdAt,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeScan.crop}_${activeScan.scanId}_report.json`;
    a.click();
    URL.revokeObjectURL(url);
    addAudit('Exported Report', activeScan.scanId, `Downloaded JSON report for ${activeScan.cropDisplay}.`);
    toast.success('Exported diagnostic JSON report');
  };

  const inspectedClass = selectedClass || activeScan?.ranked[0] || null;
  const inspectedRec =
    activeScan && inspectedClass
      ? recommendations[activeScan.crop]?.[inspectedClass.rawClass] || inspectedClass.recommendation
      : null;
  const inspectedGrade =
    activeScan && inspectedClass && inspectedRec
      ? evaluateConditionGrade({
          scan: activeScan,
          activeClass: inspectedClass,
          activeRec: inspectedRec,
          intensity: planSnapshot?.intensity,
          planSnapshot,
        })
      : null;

  const handleDownloadPdf = async () => {
    if (!activeScan || !inspectedClass || !inspectedRec) return;
    setDownloadingPdf(true);
    try {
      const scanCropCfg = CROP_BY_KEY[activeScan.crop] || cropCfg;
      const { blob, filename } = await generateScanReportPdf({
        scan: activeScan,
        cropCfg: scanCropCfg,
        activeClass: inspectedClass,
        activeRec: inspectedRec,
        farmerName: activeScan.farmerName || currentAdmin?.name || 'Agronomy Bench',
        farmerLocation: activeScan.plotName || 'Diagnostic Workbench',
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
      addAudit(
        'Exported PDF Report',
        activeScan.scanId,
        `Downloaded full watermarked PDF report for ${activeScan.cropDisplay}.`,
      );
      toast.success(`Downloaded ${filename}`);
    } catch {
      toast.error('Could not generate PDF report. Please try again.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <PageReveal className="space-y-7">
      {/* Header */}
      <div className="flex items-end justify-between border-b border-line pb-5">
        <div>
          <h1 className="font-display text-4xl text-ink">Crop diagnostic workbench</h1>
          <p className="text-sm text-muted mt-1">
            Test leaf specimens across all 8 crops and review farmer scans.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {scans.length > 0 && (
            <select
              value={activeScan?.scanId || ''}
              onChange={(e) => {
                const picked = scans.find((s) => s.scanId === e.target.value);
                if (picked) {
                  setActiveScan(picked);
                  setSelectedCrop(picked.crop);
                  setSelectedClass(null);
                  setParams({ scanId: picked.scanId });
                }
              }}
              className="rounded-control border border-line bg-paper px-3.5 py-2 text-xs font-medium text-ink max-w-[280px]"
            >
              {scans.slice(0, 20).map((sc) => (
                <option key={sc.scanId} value={sc.scanId}>
                  {sc.cropDisplay} · {sc.predictedLabel} ({(sc.confidence * 100).toFixed(1)}%) — {sc.imageName}
                </option>
              ))}
            </select>
          )}

          {activeScan && (
            <button
              type="button"
              onClick={handleExportReport}
              className="inline-flex items-center gap-2 rounded-control border border-line bg-paper px-4 py-2 text-xs font-semibold text-ink hover:border-leaf-600"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          )}
        </div>
      </div>

      {/* Top Row: 8-Crop Selector + Specimen Input Panel */}
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Left: 8 Crops Strip */}
        <div className="col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">1. Select crop ensemble (8 ready)</h2>
            <span className="text-xs text-muted">{cropCfg.architectureLabel}</span>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {CROP_LIST.map((crop) => {
              const selected = crop.key === selectedCrop;
              return (
                <button
                  key={crop.key}
                  type="button"
                  onClick={() => handleSelectCrop(crop.key)}
                  className={`rounded-card border p-3.5 text-left transition-all duration-200 ${
                    selected
                      ? 'border-leaf-600 bg-leaf-50 shadow-floating ring-1 ring-leaf-600/20 opacity-100 scale-[1.01]'
                      : 'border-line bg-paper opacity-65 hover:opacity-100 hover:border-leaf-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-ink">{crop.displayName}</span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selected ? 'bg-leaf-600' : 'bg-leaf-200'
                      }`}
                    />
                  </div>
                  <div className="text-[11px] italic text-muted truncate mt-0.5">
                    {crop.botanicalName}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between text-[11px] text-muted">
                    <span>{crop.classes.length} classes</span>
                    <span className="font-semibold text-leaf-700">Ready</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Quick Upload / Sample Runner */}
        <div className="col-span-5 rounded-card border border-line bg-paper p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">
              2. Specimen input ({cropCfg.displayName})
            </h2>
            <label className="flex items-center gap-1.5 text-xs text-muted cursor-pointer">
              <input
                type="checkbox"
                checked={includeIg}
                onChange={(e) => setIncludeIg(e.target.checked)}
                className="accent-leaf-600"
              />
              Include IG map
            </label>
          </div>

          {/* app.py Engine Options */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line bg-mist/60 px-3 py-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-muted font-medium">Attention:</span>
              <select
                value={camMethod}
                onChange={(e) => setCamMethod(e.target.value as 'gradcam++' | 'gradcam')}
                className="rounded border border-line bg-paper px-2 py-0.5 text-xs font-medium text-ink"
              >
                <option value="gradcam++">Grad-CAM++</option>
                <option value="gradcam">Grad-CAM</option>
              </select>
            </div>

            {cropMeta?.supportsAllModels && (
              <label className="flex items-center gap-1.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={allModels}
                  onChange={(e) => setAllModels(e.target.checked)}
                  className="accent-leaf-600"
                />
                All {cropMeta.allWeightsCount} models
              </label>
            )}

            {cropMeta?.supportsLrSwitch && (
              <div className="flex items-center gap-1.5">
                <span className="text-muted">CV LR:</span>
                <select
                  value={eggplantLr}
                  onChange={(e) => setEggplantLr(e.target.value as '5e-05' | '1e-05')}
                  className="rounded border border-line bg-paper px-2 py-0.5 text-xs font-medium text-ink"
                >
                  <option value="5e-05">5e-05</option>
                  <option value="1e-05">1e-05</option>
                </select>
              </div>
            )}
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) handleFilePicked(dropped);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-4 rounded-control border-2 border-dashed border-line bg-mist/60 p-4 cursor-pointer hover:border-leaf-600 transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) handleFilePicked(picked);
              }}
            />
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Specimen preview"
                className="h-14 w-14 rounded-control object-cover border border-line shrink-0"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-control bg-leaf-50 text-leaf-600 shrink-0">
                <Upload className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-ink truncate">
                {file ? file.name : sampleName ? `Sample: ${sampleName}` : 'Drop leaf image or browse'}
              </div>
              <div className="text-xs text-muted">
                JPG, PNG, or WEBP · Runs through {cropCfg.architectureLabel}
              </div>
            </div>
          </div>

          {/* Bundled Samples */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Sample folder presets
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sampleFiles.slice(0, 6).map((fname) => {
                const active = sampleName === fname && !file;
                const hasChoice = Boolean(sampleName || file);
                return (
                  <button
                    key={fname}
                    type="button"
                    onClick={() => handleSamplePicked(fname)}
                    className={`inline-flex items-center gap-1.5 rounded-chip border px-2.5 py-1 text-xs font-medium transition-all duration-200 ${
                      active
                        ? 'border-leaf-600 bg-leaf-600 text-white shadow-sm opacity-100 scale-[1.02]'
                        : hasChoice
                          ? 'border-line bg-mist text-ink opacity-55 hover:opacity-100 hover:border-leaf-500'
                          : 'border-line bg-mist text-ink hover:border-leaf-500'
                    }`}
                  >
                    <ImageIcon className="h-3 w-3" />
                    {fname}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quality Pill */}
          {quality && (
            <div
              className={`flex items-center gap-2 rounded-control border px-3 py-2 text-xs ${
                quality.passed
                  ? 'border-leaf-200 bg-leaf-50 text-leaf-700'
                  : 'border-amber-200 bg-marigold-50 text-marigold-ink'
              }`}
            >
              {quality.passed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {quality.width}×{quality.height}px · {quality.passed ? 'Ready for inference' : quality.nudges[0]}
              </span>
            </div>
          )}

          {running ? (
            <div className="rounded-control border border-leaf-200 bg-leaf-50/75 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-ink">
                <span className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-leaf-600" />
                  {PIPELINE_STAGES[stageIdx]}
                </span>
                <span className="tabular-nums text-leaf-700">{(stageIdx + 1) * 25}%</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {PIPELINE_STAGES.map((lbl, idx) => (
                  <div
                    key={lbl}
                    className={`h-1.5 rounded-full transition-colors duration-300 ${
                      stageIdx >= idx ? 'bg-leaf-600' : 'bg-leaf-200/70'
                    }`}
                  />
                ))}
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={!file && !sampleName}
              onClick={handleRunWorkbench}
              className="hover-sheen w-full inline-flex items-center justify-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 py-3 text-sm font-semibold text-white hover:shadow-md disabled:opacity-50 transition-all"
            >
              <FlaskConical className="h-4 w-4" />
              Run {cropCfg.displayName} Diagnostic Pass
            </button>
          )}
        </div>
      </div>

      {/* Main Split-Pane Inspection Stage */}
      {activeScan ? (
        <motion.div
          key={activeScan.scanId}
          initial={reduce ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Active Specimen Meta Bar */}
          <div className="flex items-center justify-between rounded-card border border-line bg-mist/60 px-5 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-ink">{activeScan.cropDisplay}</span>
              <span className="text-muted">Specimen: {activeScan.imageName}</span>
              <span className="text-muted">Farmer: {activeScan.farmerName || 'Field Operator'}</span>
              {activeScan.modelInfo && <span className="text-leaf-700 font-medium">{activeScan.modelInfo}</span>}
              {activeScan.dashboardUrl && (
                <a
                  href={activeScan.dashboardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-leaf-700 hover:underline"
                >
                  Open CLI dashboard PNG
                </a>
              )}
            </div>
            <div className="text-muted shrink-0">{formatDateTime(activeScan.createdAt)}</div>
          </div>

          {activeScan.warning && (
            <div className="flex items-center gap-2.5 rounded-card border border-amber-200 bg-marigold-50 px-5 py-3 text-xs text-marigold-ink">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{activeScan.warning}</span>
            </div>
          )}

          <div className="grid grid-cols-12 gap-7 items-start">
            <div className="col-span-7">
              <SpecimenPlate scan={activeScan} title="Specimen Verification Plate" />
            </div>

            <div className="col-span-5 space-y-5">
              <ConfidencePanel
                scan={activeScan}
                onSelectClass={setSelectedClass}
                selectedRawClass={inspectedClass?.rawClass || null}
              />

              {/* Field Recommendation Readout for Selected Rank */}
              {inspectedClass && inspectedRec && (
                <div className="rounded-card border border-line bg-paper p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-lg text-ink">
                      Guidance · {inspectedClass.label}
                    </h3>
                    <div className="flex items-center gap-2">
                      {inspectedGrade && (
                        <span
                          className={`inline-flex items-center rounded-pill border px-2.5 py-0.5 text-[11px] font-semibold ${inspectedGrade.meta.badgeClass}`}
                        >
                          Grade {inspectedGrade.grade} · {inspectedGrade.meta.urgencyLabel}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-leaf-700 tabular-nums">
                        {(inspectedClass.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="text-xs text-muted space-y-2">
                    <div>
                      <strong className="text-ink">Region:</strong> {inspectedRec.region}
                    </div>
                    {inspectedGrade && (
                      <div className="text-[11px] text-ink">
                        <strong>Action window:</strong> {inspectedGrade.meta.actionWindow} ·{' '}
                        <strong>Fertilizers:</strong> {inspectedGrade.fertilizerHeadline}
                      </div>
                    )}
                    <div className="rounded-control border border-leaf-200 bg-leaf-50/80 p-3 text-leaf-900">
                      <strong className="block text-xs mb-0.5">Recommended action</strong>
                      {inspectedRec.action}
                    </div>
                  </div>
                </div>
              )}

              {activeScan.farmerFeedback && (
                <div className="rounded-card border border-line bg-mist/70 p-4 space-y-1.5 text-xs">
                  <div className="font-semibold text-ink">Farmer Note</div>
                  <div className="text-muted">
                    Verdict:{' '}
                    <span className="font-semibold text-ink capitalize">
                      {activeScan.farmerFeedback.verdict}
                    </span>
                    {activeScan.farmerFeedback.correctedLabel &&
                      ` · Noted ${activeScan.farmerFeedback.correctedLabel}`}
                  </div>
                  {activeScan.farmerFeedback.note && (
                    <p className="text-ink italic">"{activeScan.farmerFeedback.note}"</p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Interactive Land Area, Intensity & Fertilizer Quantity Checker */}
          {inspectedClass && (
            <>
              {inspectedRec && (
                <ConditionGradeCard
                  scan={activeScan}
                  activeClass={inspectedClass}
                  activeRec={inspectedRec}
                  intensity={planSnapshot?.intensity}
                  planSnapshot={planSnapshot}
                />
              )}

              <FieldFertilizerPlanner
                scan={activeScan}
                activeClass={inspectedClass}
                onPlanChange={setPlanSnapshot}
              />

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
                      {pdfSettings.brandName || 'Fertileaf AI'} Official Diagnostic Report ·
                      {pdfSettings.watermarkEnabled ? ' Watermarked ' : ' '}2-Page PDF
                    </span>
                    {inspectedGrade && (
                      <span className="inline-flex items-center rounded-pill bg-white/15 px-2.5 py-0.5 text-[11px] font-bold tracking-normal text-white">
                        Grade {inspectedGrade.grade} · {inspectedGrade.meta.title} ({inspectedGrade.meta.urgencyLabel})
                      </span>
                    )}
                  </div>
                  <h2 className="font-display text-2xl text-white">
                    Download complete scan, condition grade & fertilizer report
                  </h2>
                  <p className="text-xs text-leaf-50/90 leading-relaxed">
                    Includes the A–E Condition & Urgency Grade scale{inspectedGrade ? ` (Grade ${inspectedGrade.grade} · ${inspectedGrade.meta.actionWindow})` : ''}, SHAP (Integrated Gradients) & Grad-CAM++ specimen figures, ranked confidence breakdown, clinical writing, and condition-matched fertilizers
                    {inspectedGrade ? ` (${inspectedGrade.fertilizerHeadline})` : ''}
                    {planSnapshot
                      ? ` — ${inspectedClass.label} · ${planSnapshot.areaValue} ${planSnapshot.unit} · ${planSnapshot.intensity} intensity · ${planSnapshot.grandTotalBags} bags · ₹${planSnapshot.grandTotalCost.toLocaleString('en-IN')}.`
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
            </>
          )}
        </motion.div>
      ) : (
        <div className="rounded-card border border-line bg-paper p-12 text-center text-sm text-muted">
          No scans recorded yet. Select any crop above and run a specimen diagnosis.
        </div>
      )}
    </PageReveal>
  );
}
