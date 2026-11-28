import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { motion, useReducedMotion } from 'motion/react';
import { AlertCircle, CheckCircle2, Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { CROP_BY_KEY, CROP_LIST } from '@/config/crops';
import { inspectLeafPhoto, type ImageQualityReport } from '@/lib/imageCheck';
import { bootstrapBackend, runCropDiagnosis } from '@/lib/api';
import { useAppStore } from '@/store/useAppStore';
import { PageReveal } from '@/features/components/MotionPrimitives';
import type { CropKey } from '@/types';

const ANALYSIS_STEPS = [
  { id: 1, label: 'Upload & EXIF alignment' },
  { id: 2, label: 'Photo quality verification' },
  { id: 3, label: 'Reading leaf ensemble' },
  { id: 4, label: 'Drawing Grad-CAM++ & IG maps' },
];

export function NewScanPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const initialCrop = (params.get('crop') as CropKey) || 'tomato';
  const [selectedCrop, setSelectedCrop] = useState<CropKey>(
    CROP_BY_KEY[initialCrop] ? initialCrop : 'tomato',
  );

  useEffect(() => {
    const qCrop = params.get('crop') as CropKey | null;
    if (qCrop && CROP_BY_KEY[qCrop]) {
      setSelectedCrop(qCrop);
    }
  }, [params]);
  const [file, setFile] = useState<File | null>(null);
  const [sampleName, setSampleName] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [quality, setQuality] = useState<ImageQualityReport | null>(null);
  const [includeIg, setIncludeIg] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentUserId = useAppStore((s) => s.currentUserId);
  const impersonateUserId = useAppStore((s) => s.impersonateUserId);
  const users = useAppStore((s) => s.users);
  const backendHealth = useAppStore((s) => s.backendHealth);
  const backendSamples = useAppStore((s) => s.backendSamples);
  const addScan = useAppStore((s) => s.addScan);
  const hydrateFromBackend = useAppStore((s) => s.hydrateFromBackend);

  const activeUser = users.find((u) => u.id === (impersonateUserId || currentUserId));
  const matchingPlot =
    activeUser?.plots.find((p) => p.crop === selectedCrop)?.name || activeUser?.plots[0]?.name;

  const cropCfg = CROP_BY_KEY[selectedCrop];
  const sampleFiles = backendSamples[selectedCrop]?.length
    ? backendSamples[selectedCrop]
    : cropCfg.sampleFiles;

  useEffect(() => {
    setSampleName(null);
    setFile(null);
    setPreviewUrl(null);
    setQuality(null);
  }, [selectedCrop]);

  const handleFilePicked = async (picked: File) => {
    setFile(picked);
    setSampleName(null);
    const url = URL.createObjectURL(picked);
    setPreviewUrl(url);
    const report = await inspectLeafPhoto(picked);
    setQuality(report);
  };

  const handleSamplePicked = async (fname: string) => {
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
        brightness: 132,
        sharpness: 64,
        passed: true,
        nudges: [],
      });
    }
  };

  const handleRunDiagnosis = async () => {
    if (!file && !sampleName) {
      toast.error('Please upload a leaf photo or select a sample specimen.');
      return;
    }
    setAnalyzing(true);
    setStepIdx(1);

    const t2 = setTimeout(() => setStepIdx(2), 260);
    const t3 = setTimeout(() => setStepIdx(3), 650);
    const t4 = setTimeout(() => setStepIdx(4), 1200);

    try {
      const { scan, live } = await runCropDiagnosis({
        crop: selectedCrop,
        file,
        sampleName,
        includeIg,
        farmerName: activeUser?.name,
        plotName: matchingPlot,
        actorRole: activeUser?.role || 'farmer',
      });
      addScan(scan);
      toast.success(
        live
          ? `Analyzed via live app.py backend (${(scan.confidence * 100).toFixed(1)}% confidence)`
          : `Demo preview generated (${(scan.confidence * 100).toFixed(1)}% confidence)`,
      );
      navigate(`/app/result/${scan.scanId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Scan failed. Please try another photo.');
    } finally {
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
      setAnalyzing(false);
    }
  };

  return (
    <PageReveal className="space-y-7">
      <div className="border-b border-line pb-5 flex items-end justify-between">
        <div>
          <h1 className="font-display text-4xl text-ink">Scan leaf specimen</h1>
          <p className="text-sm text-muted mt-1">
            Pick your crop, add a clear leaf photo, and get instant deficiency results with fertilizer quantities.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 rounded-chip border px-3 py-1 font-semibold ${
              backendHealth.connected
                ? 'border-leaf-200 bg-leaf-50 text-leaf-700'
                : 'border-amber-200 bg-marigold-50 text-marigold-ink'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${backendHealth.connected ? 'bg-leaf-600' : 'bg-marigold'}`} />
            {backendHealth.connected ? `Live Engine (${backendHealth.device})` : 'Preview Mode'}
          </span>
          {!backendHealth.connected && (
            <button
              type="button"
              onClick={async () => {
                const payload = await bootstrapBackend();
                if (payload) {
                  hydrateFromBackend(payload, true);
                  toast.success(`Connected to app.py (${payload.health.device})`);
                } else {
                  toast.info('Start server with: python app.py --serve');
                }
              }}
              className="rounded-control border border-line bg-paper px-3 py-1 font-semibold text-ink hover:border-leaf-600"
            >
              Connect
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-8 items-start">
        {/* Left: 8-Crop Selector */}
        <div className="col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-ink">1. Choose crop</h2>
            <span className="text-xs text-muted">8 crops ready</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {CROP_LIST.map((crop, idx) => {
              const active = crop.key === selectedCrop;
              return (
                <motion.button
                  key={crop.key}
                  type="button"
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={
                    reduce
                      ? undefined
                      : {
                          opacity: active ? 1 : 0.62,
                          scale: active ? 1.01 : 0.99,
                          y: 0,
                        }
                  }
                  whileHover={reduce ? undefined : { opacity: 1, scale: 1.01, y: -2 }}
                  transition={{ duration: 0.22, delay: reduce ? 0 : idx * 0.02 }}
                  onClick={() => setSelectedCrop(crop.key)}
                  className={`relative rounded-card border p-4 text-left transition-colors ${
                    active
                      ? 'border-leaf-600 bg-gradient-to-br from-leaf-50 to-paper ring-2 ring-leaf-600/20 shadow-[0_12px_24px_-14px_rgba(27,122,76,0.5)]'
                      : 'border-line bg-mist/40 hover:border-leaf-400 hover:bg-paper'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-display text-lg font-medium ${active ? 'text-leaf-900' : 'text-ink'}`}>
                      {crop.displayName}
                    </span>
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition-all ${
                        active ? 'bg-leaf-600 scale-110 shadow-[0_0_8px_rgba(27,122,76,0.65)]' : 'bg-leaf-200'
                      }`}
                    />
                  </div>
                  <div className="text-[11px] italic text-muted mt-0.5">{crop.botanicalName}</div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Right: Leaf Upload, Quality Check & Determinate 4-Step Analysis */}
        <div className="col-span-7">
          <div className="harita-surface rounded-panel border border-line bg-paper p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl text-ink">2. Add {cropCfg.displayName} leaf photo</h2>
              <label className="flex items-center gap-2 text-xs font-medium text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeIg}
                  onChange={(e) => setIncludeIg(e.target.checked)}
                  className="accent-leaf-600"
                />
                Pixel evidence map
              </label>
            </div>

            {/* Drag-and-drop Upload Area */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleFilePicked(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-card border-2 border-dashed border-leaf-200 bg-mist/60 p-8 text-center cursor-pointer hover:border-leaf-600 hover:bg-leaf-50/40 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) void handleFilePicked(picked);
                }}
              />
              {previewUrl ? (
                <div className="flex items-center gap-6 text-left">
                  <img
                    src={previewUrl}
                    alt="Selected leaf preview"
                    className="h-36 w-48 rounded-control border border-line bg-paper object-contain shrink-0"
                  />
                  <div className="space-y-1.5">
                    <div className="text-sm font-semibold text-ink">
                      {file?.name || sampleName}
                    </div>
                    <p className="text-xs text-muted">
                      Click or drop another photo to replace.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 py-4">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-leaf-50 text-leaf-600">
                    <Upload className="h-6 w-6" />
                  </div>
                  <div className="text-sm font-semibold text-ink">
                    {sampleName ? `Selected sample: ${sampleName}` : 'Drop a leaf photo here, or click to browse'}
                  </div>
                  <p className="text-xs text-muted">
                    Use a single flat leaf in clear daylight filling most of the frame.
                  </p>
                </div>
              )}
            </div>

            {/* Quick Sample Picker */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted flex items-center gap-1.5">
                <ImageIcon className="h-3.5 w-3.5 text-leaf-600" />
                Or try a sample {cropCfg.displayName} leaf
              </div>
              <div className="flex flex-wrap gap-2">
                {sampleFiles.slice(0, 5).map((fname) => {
                  const picked = sampleName === fname;
                  const anyPicked = Boolean(sampleName || file);
                  return (
                    <motion.button
                      key={fname}
                      type="button"
                      animate={
                        reduce
                          ? undefined
                          : {
                              opacity: !anyPicked ? 1 : picked ? 1 : 0.56,
                              scale: picked ? 1.02 : 1,
                            }
                      }
                      whileHover={reduce ? undefined : { opacity: 1, scale: 1.02 }}
                      onClick={() => void handleSamplePicked(fname)}
                      className={`rounded-control border px-3 py-1.5 text-xs font-medium transition-colors ${
                        picked
                          ? 'border-leaf-600 bg-leaf-600 text-white shadow-[0_6px_14px_-6px_rgba(27,122,76,0.55)]'
                          : 'border-line bg-paper text-ink hover:border-leaf-600'
                      }`}
                    >
                      {fname}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Friendly Photo Quality Pre-Check */}
            {quality && (
              <motion.div
                initial={reduce ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-control border px-4 py-3 text-xs space-y-1 ${
                  quality.passed
                    ? 'border-leaf-200 bg-leaf-50 text-leaf-700'
                    : 'border-amber-200 bg-marigold-50 text-marigold-ink'
                }`}
              >
                <div className="font-semibold flex items-center gap-2">
                  {quality.passed ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Photo looks clear for diagnosis
                    </>
                  ) : (
                    <>
                      <AlertCircle className="h-4 w-4" />
                      Photo tips
                    </>
                  )}
                </div>
                {quality.nudges.map((n) => (
                  <p key={n}>{n}</p>
                ))}
              </motion.div>
            )}

            {/* Determinate 4-Step Analysis Progress */}
            {analyzing ? (
              <div role="status" aria-live="polite" className="rounded-card border border-leaf-200 bg-leaf-50/70 p-5 space-y-3">
                <div className="flex items-center justify-between text-xs font-semibold text-ink">
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-leaf-600" />
                    Step {stepIdx} of 4: {ANALYSIS_STEPS[stepIdx - 1]?.label}
                  </span>
                  <span className="tabular-nums text-leaf-700">{stepIdx * 25}%</span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {ANALYSIS_STEPS.map((st) => (
                    <motion.div
                      key={st.id}
                      animate={{ opacity: stepIdx >= st.id ? 1 : 0.4 }}
                      transition={{ duration: reduce ? 0 : 0.2 }}
                      className={`rounded-control border p-2.5 text-[11px] font-medium ${
                        stepIdx >= st.id
                          ? 'border-leaf-600 bg-paper text-ink'
                          : 'border-line bg-paper/50 text-muted'
                      }`}
                    >
                      {st.id}. {st.label}
                    </motion.div>
                  ))}
                </div>
              </div>
            ) : (
              <motion.button
                type="button"
                whileTap={reduce ? undefined : { scale: 0.99 }}
                onClick={handleRunDiagnosis}
                disabled={!file && !sampleName}
                className="hover-sheen w-full rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 py-3.5 text-sm font-semibold text-white hover:shadow-[0_16px_30px_-14px_rgba(21,97,60,0.68)] disabled:opacity-45 disabled:cursor-not-allowed transition-all shadow-[0_10px_24px_-14px_rgba(27,122,76,0.55)]"
              >
                Analyze {cropCfg.displayName} leaf
              </motion.button>
            )}
          </div>
        </div>
      </div>
    </PageReveal>
  );
}
