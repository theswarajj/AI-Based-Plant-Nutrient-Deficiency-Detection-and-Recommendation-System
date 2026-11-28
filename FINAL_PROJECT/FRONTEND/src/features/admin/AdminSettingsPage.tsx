import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Check,
  FileText,
  Globe,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  Sparkles,
} from 'lucide-react';
import { UNIT_LABELS, type AreaUnit } from '@/config/units';
import { bootstrapBackend } from '@/lib/api';
import { useAppStore } from '@/store/useAppStore';
import { PageReveal } from '@/features/components/MotionPrimitives';
import { FertileafLogo } from '@/features/intro/LeafMark';
import type { LandingPageSettings, PdfReportSettings } from '@/types';

export function AdminSettingsPage() {
  const announcementBanner = useAppStore((s) => s.announcementBanner);
  const defaultUnit = useAppStore((s) => s.defaultUnit);
  const language = useAppStore((s) => s.language);
  const reduceMotion = useAppStore((s) => s.reduceMotion);
  const backendHealth = useAppStore((s) => s.backendHealth);
  const pdfSettings = useAppStore((s) => s.pdfSettings);
  const landingSettings = useAppStore((s) => s.landingSettings);

  const setAnnouncementBanner = useAppStore((s) => s.setAnnouncementBanner);
  const setDefaultUnit = useAppStore((s) => s.setDefaultUnit);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const setReduceMotion = useAppStore((s) => s.setReduceMotion);
  const setIntroSeen = useAppStore((s) => s.setIntroSeen);
  const setPdfSettings = useAppStore((s) => s.setPdfSettings);
  const setLandingSettings = useAppStore((s) => s.setLandingSettings);
  const resetPdfSettings = useAppStore((s) => s.resetPdfSettings);
  const resetLandingSettings = useAppStore((s) => s.resetLandingSettings);
  const setBackendHealth = useAppStore((s) => s.setBackendHealth);
  const hydrateFromBackend = useAppStore((s) => s.hydrateFromBackend);
  const addAudit = useAppStore((s) => s.addAudit);

  const [bannerDraft, setBannerDraft] = useState(announcementBanner);
  const [pdfDraft, setPdfDraft] = useState<PdfReportSettings>(pdfSettings);
  const [landingDraft, setLandingDraft] = useState<LandingPageSettings>(landingSettings);
  const [probing, setProbing] = useState(false);

  useEffect(() => {
    setPdfDraft(pdfSettings);
  }, [pdfSettings]);

  useEffect(() => {
    setLandingDraft(landingSettings);
  }, [landingSettings]);

  const handleSaveBanner = (e: React.FormEvent) => {
    e.preventDefault();
    setAnnouncementBanner(bannerDraft.trim());
    addAudit('Updated Banner', 'Farmer Console', bannerDraft.trim() || 'Cleared announcement banner.');
    toast.success('Updated farmer announcement banner');
  };

  const handleSavePdfSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setPdfSettings(pdfDraft);
    addAudit(
      'Updated PDF Template',
      pdfDraft.brandName || 'Fertileaf AI',
      `Updated PDF header, software details, watermark (${pdfDraft.watermarkEnabled ? 'on' : 'off'}), and advisory text.`,
    );
    toast.success('Saved PDF report template & watermark settings');
  };

  const handleResetPdfSettings = () => {
    resetPdfSettings();
    addAudit('Reset PDF Template', 'System Defaults', 'Restored default PDF template & watermark settings.');
    toast.success('Restored default PDF settings');
  };

  const handleSaveLandingSettings = (e: React.FormEvent) => {
    e.preventDefault();
    setLandingSettings(landingDraft);
    addAudit(
      'Updated Landing Page',
      landingDraft.brandName || 'Fertileaf AI',
      'Updated Landing Page hero, highlights, workflow cards, and CTA copy.',
    );
    toast.success('Saved Landing Page content');
  };

  const handleResetLandingSettings = () => {
    resetLandingSettings();
    addAudit('Reset Landing Page', 'System Defaults', 'Restored default Landing Page copy.');
    toast.success('Restored default Landing Page content');
  };

  const handleProbeBackend = async () => {
    setProbing(true);
    try {
      const payload = await bootstrapBackend();
      if (payload) {
        hydrateFromBackend(payload, true);
        setBannerDraft(payload.state?.settings?.announcementBanner ?? bannerDraft);
        if (payload.state?.settings?.pdfSettings) {
          setPdfDraft(payload.state.settings.pdfSettings);
        }
        if (payload.state?.settings?.landingSettings) {
          setLandingDraft(payload.state.settings.landingSettings);
        }
        toast.success(`Synced with app.py backend (${payload.health.device})`);
      } else {
        setBackendHealth({ connected: false, device: 'DEMO', cropsReady: 8 });
        toast.info('Backend offline — run: python app.py --serve');
      }
    } finally {
      setProbing(false);
    }
  };

  return (
    <PageReveal className="space-y-8 max-w-5xl">
      <div className="border-b border-line pb-5">
        <h1 className="font-display text-4xl text-ink">System Settings & Backend Bridge</h1>
        <p className="text-sm text-muted mt-1">
          Configure workspace defaults, farmer announcements, animations, and the local Python inference connection.
        </p>
      </div>

      {/* Announcement Banner */}
      <form
        onSubmit={handleSaveBanner}
        className="rounded-card border border-line bg-paper p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-xl text-ink">Farmer Workspace Announcement Banner</h2>
            <p className="text-xs text-muted">
              Displayed at the top of the Farmer workbench for seasonal alerts or spray notices.
            </p>
          </div>
          <Sparkles className="h-5 w-5 text-leaf-600" />
        </div>

        <input
          value={bannerDraft}
          onChange={(e) => setBannerDraft(e.target.value)}
          placeholder="Enter seasonal advisory notice (leave empty to hide)..."
          className="w-full rounded-control border border-line px-4 py-2.5 text-sm"
        />

        <div className="flex justify-end gap-3">
          {bannerDraft && (
            <button
              type="button"
              onClick={() => {
                setBannerDraft('');
                setAnnouncementBanner('');
                toast.success('Cleared banner');
              }}
              className="rounded-control border border-line px-4 py-2 text-xs font-semibold text-muted hover:text-ink"
            >
              Clear banner
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-control bg-leaf-600 px-5 py-2 text-sm font-semibold text-white hover:bg-leaf-700"
          >
            <Check className="h-4 w-4" />
            Save Banner
          </button>
        </div>
      </form>

      {/* Defaults & Motion Preferences */}
      <div className="grid grid-cols-2 gap-6">
        <div className="rounded-card border border-line bg-paper p-6 space-y-4">
          <h2 className="font-display text-xl text-ink">Regional Defaults</h2>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink">Default field area unit</label>
            <select
              value={defaultUnit}
              onChange={(e) => {
                setDefaultUnit(e.target.value as AreaUnit);
                toast.success(`Default unit set to ${UNIT_LABELS[e.target.value as AreaUnit]}`);
              }}
              className="w-full rounded-control border border-line bg-paper px-3.5 py-2.5 text-sm"
            >
              {(Object.keys(UNIT_LABELS) as AreaUnit[]).map((u) => (
                <option key={u} value={u}>
                  {UNIT_LABELS[u]}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink">Workspace locale code</label>
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                toast.success(`Locale updated to ${e.target.value}`);
              }}
              className="w-full rounded-control border border-line bg-paper px-3.5 py-2.5 text-sm"
            >
              {['EN', 'HI', 'TE', 'TA', 'KN', 'MR'].map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="rounded-card border border-line bg-paper p-6 space-y-4">
          <h2 className="font-display text-xl text-ink">Animation & Intro Curtain</h2>

          <label className="flex items-start justify-between gap-4 rounded-control border border-line bg-mist/60 p-4 cursor-pointer">
            <div>
              <div className="text-sm font-semibold text-ink">Reduce motion across Fertileaf AI</div>
              <div className="text-xs text-muted mt-0.5">
                Disables curtain choreography, spring transitions, and number roll-ups.
              </div>
            </div>
            <input
              type="checkbox"
              checked={reduceMotion}
              onChange={(e) => setReduceMotion(e.target.checked)}
              className="mt-1 h-4 w-4 accent-leaf-600"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              setIntroSeen(false);
              toast.success('Replaying Fertileaf AI botanical entrance curtain');
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-control border border-line bg-paper py-2.5 text-sm font-semibold text-ink hover:border-leaf-600"
          >
            <Play className="h-4 w-4 text-leaf-600" />
            Replay Botanical Intro Curtain
          </button>
        </div>
      </div>

      {/* Backend Bridge Status */}
      <div className="rounded-card border border-line bg-paper p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-control bg-leaf-50 text-leaf-700">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl text-ink">Python `app.py` Inference Server</h2>
              <p className="text-xs text-muted">
                Status:{' '}
                <strong className={backendHealth.connected ? 'text-leaf-700' : 'text-marigold-ink'}>
                  {backendHealth.connected
                    ? `Connected · Device ${backendHealth.device} · ${backendHealth.cropsReady} crops ready`
                    : 'Offline (Preview Mode active)'}
                </strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={probing}
            onClick={handleProbeBackend}
            className="inline-flex items-center gap-2 rounded-control bg-leaf-600 px-4 py-2 text-xs font-semibold text-white hover:bg-leaf-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
            Re-check connection
          </button>
        </div>

        <div className="rounded-control border border-line bg-mist p-4 text-xs text-ink font-mono">
          python app.py --serve --port 8000
        </div>
      </div>

      {/* PDF Report Content & Watermark Editor */}
      <form
        onSubmit={handleSavePdfSettings}
        className="rounded-card border border-line bg-paper p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-control bg-leaf-50 text-leaf-700">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl text-ink">PDF Report Content & Watermark</h2>
              <p className="text-xs text-muted">
                Edit branding, software provenance line, advisory box, footer, and center logo watermark inside exported PDFs.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetPdfSettings}
            className="inline-flex items-center gap-1.5 rounded-control border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink hover:border-leaf-500 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset PDF defaults
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink">PDF Header Brand Name</label>
            <input
              value={pdfDraft.brandName}
              onChange={(e) => setPdfDraft((d) => ({ ...d, brandName: e.target.value }))}
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink">Report Subtitle</label>
            <input
              value={pdfDraft.reportSubtitle}
              onChange={(e) => setPdfDraft((d) => ({ ...d, reportSubtitle: e.target.value }))}
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>

          <div className="col-span-2 space-y-1">
            <label className="text-xs font-semibold text-ink">Software & Engine Details Line</label>
            <input
              value={pdfDraft.softwareDetails}
              onChange={(e) => setPdfDraft((d) => ({ ...d, softwareDetails: e.target.value }))}
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>

          <div className="col-span-2 space-y-1">
            <label className="text-xs font-semibold text-ink">Page Footer Text</label>
            <input
              value={pdfDraft.footerText}
              onChange={(e) => setPdfDraft((d) => ({ ...d, footerText: e.target.value }))}
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>

          <div className="col-span-2 space-y-1">
            <label className="text-xs font-semibold text-ink">Field Advisory & Compliance Note (Page 2)</label>
            <textarea
              rows={3}
              value={pdfDraft.advisoryNote}
              onChange={(e) => setPdfDraft((d) => ({ ...d, advisoryNote: e.target.value }))}
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="rounded-control border border-leaf-200/80 bg-leaf-50/40 p-4 grid grid-cols-12 gap-4 items-center">
          <label className="col-span-4 flex items-center gap-2.5 text-sm font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={pdfDraft.watermarkEnabled}
              onChange={(e) =>
                setPdfDraft((d) => ({ ...d, watermarkEnabled: e.target.checked }))
              }
              className="h-4 w-4 accent-leaf-600"
            />
            Show centered logo watermark
          </label>

          <div className="col-span-4 space-y-1">
            <label className="text-[11px] font-semibold text-muted">Watermark label</label>
            <input
              value={pdfDraft.watermarkText}
              disabled={!pdfDraft.watermarkEnabled}
              onChange={(e) => setPdfDraft((d) => ({ ...d, watermarkText: e.target.value }))}
              className="w-full rounded-control border border-line bg-paper px-3 py-1.5 text-sm disabled:opacity-50"
            />
          </div>

          <div className="col-span-4 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-semibold text-muted">
              <span>Watermark opacity</span>
              <span className="tabular-nums text-leaf-700">
                {(pdfDraft.watermarkOpacity * 100).toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={0.02}
              max={0.15}
              step={0.005}
              disabled={!pdfDraft.watermarkEnabled}
              value={pdfDraft.watermarkOpacity}
              onChange={(e) =>
                setPdfDraft((d) => ({ ...d, watermarkOpacity: Number(e.target.value) }))
              }
              className="w-full accent-leaf-600"
            />
          </div>
        </div>

        {/* Live PDF Header & Centered Logo Watermark Preview */}
        <div className="relative overflow-hidden rounded-card border border-line bg-paper p-5 space-y-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            Live PDF Header & Center Watermark Preview
          </div>
          <div className="relative rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 p-4 text-white flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control bg-white/95 p-1">
              <FertileafLogo size={34} />
            </span>
            <div className="min-w-0">
              <div className="font-display text-lg font-semibold leading-tight truncate">
                {pdfDraft.brandName || 'Fertileaf AI'}
              </div>
              <div className="text-[11px] text-leaf-50/90 truncate">
                {pdfDraft.reportSubtitle}
              </div>
              <div className="text-[10px] text-leaf-50/75 truncate mt-0.5">
                Software: {pdfDraft.softwareDetails}
              </div>
            </div>
          </div>

          <div className="relative h-32 rounded-control border border-dashed border-line bg-mist/40 flex flex-col items-center justify-center overflow-hidden">
            {pdfDraft.watermarkEnabled ? (
              <div
                className="flex flex-col items-center gap-1 select-none pointer-events-none transition-opacity"
                style={{ opacity: pdfDraft.watermarkOpacity }}
              >
                <FertileafLogo size={76} />
                <span className="font-display text-sm font-semibold tracking-wider text-leaf-700">
                  {(pdfDraft.watermarkText || pdfDraft.brandName || 'FERTILEAF AI').toUpperCase()}
                </span>
              </div>
            ) : (
              <span className="text-xs text-muted">Watermark disabled on exported pages</span>
            )}
            <div className="absolute bottom-2 inset-x-4 border-t border-line pt-1 flex items-center justify-between text-[10px] text-muted">
              <span className="truncate max-w-[75%]">{pdfDraft.footerText}</span>
              <span>Page 1 of 2</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="hover-sheen inline-flex items-center gap-2 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-5 py-2.5 text-sm font-semibold text-white hover:shadow-md transition-all"
          >
            <Check className="h-4 w-4" />
            Save PDF Settings
          </button>
        </div>
      </form>

      {/* Landing Page Content Editor */}
      <form
        onSubmit={handleSaveLandingSettings}
        className="rounded-card border border-line bg-paper p-6 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-control bg-leaf-50 text-leaf-700">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl text-ink">Landing Page Content</h2>
              <p className="text-xs text-muted">
                Customize all public Landing Page headings, CTAs, highlight cards, workflow steps, and bottom banner copy.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleResetLandingSettings}
            className="inline-flex items-center gap-1.5 rounded-control border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink hover:border-leaf-500 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Landing defaults
          </button>
        </div>

        {/* Hero & Top Nav */}
        <div className="space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-leaf-700">
            Brand & Hero Spread
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">Brand Wordmark</label>
              <input
                value={landingDraft.brandName}
                onChange={(e) => setLandingDraft((d) => ({ ...d, brandName: e.target.value }))}
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">Primary Hero Button</label>
              <input
                value={landingDraft.primaryCtaLabel}
                onChange={(e) =>
                  setLandingDraft((d) => ({ ...d, primaryCtaLabel: e.target.value }))
                }
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">Secondary Hero Button</label>
              <input
                value={landingDraft.secondaryCtaLabel}
                onChange={(e) =>
                  setLandingDraft((d) => ({ ...d, secondaryCtaLabel: e.target.value }))
                }
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink">Hero Headline</label>
            <input
              value={landingDraft.heroTitle}
              onChange={(e) => setLandingDraft((d) => ({ ...d, heroTitle: e.target.value }))}
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink">Hero Subtitle</label>
            <textarea
              rows={2}
              value={landingDraft.heroSubtitle}
              onChange={(e) => setLandingDraft((d) => ({ ...d, heroSubtitle: e.target.value }))}
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            {landingDraft.stats.slice(0, 3).map((st, idx) => (
              <div key={idx} className="rounded-control border border-line bg-mist/50 p-3 space-y-2">
                <div className="text-[11px] font-semibold uppercase text-muted">
                  Stat Card {idx + 1}
                </div>
                <input
                  value={st.value}
                  onChange={(e) => {
                    const stats = landingDraft.stats.map((item, i) =>
                      i === idx ? { ...item, value: e.target.value } : item,
                    );
                    setLandingDraft((d) => ({ ...d, stats }));
                  }}
                  placeholder="Value"
                  className="w-full rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs font-semibold"
                />
                <input
                  value={st.label}
                  onChange={(e) => {
                    const stats = landingDraft.stats.map((item, i) =>
                      i === idx ? { ...item, label: e.target.value } : item,
                    );
                    setLandingDraft((d) => ({ ...d, stats }));
                  }}
                  placeholder="Caption"
                  className="w-full rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Confidence Preview Section */}
        <div className="space-y-3 border-t border-line pt-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-leaf-700">
            Ranked Confidence Section
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">Section Eyebrow</label>
              <input
                value={landingDraft.confidenceEyebrow}
                onChange={(e) =>
                  setLandingDraft((d) => ({ ...d, confidenceEyebrow: e.target.value }))
                }
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">Section Title</label>
              <input
                value={landingDraft.confidenceTitle}
                onChange={(e) =>
                  setLandingDraft((d) => ({ ...d, confidenceTitle: e.target.value }))
                }
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink">Section Description</label>
            <textarea
              rows={2}
              value={landingDraft.confidenceDescription}
              onChange={(e) =>
                setLandingDraft((d) => ({ ...d, confidenceDescription: e.target.value }))
              }
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {landingDraft.confidenceBullets.slice(0, 3).map((b, idx) => (
              <div key={idx} className="space-y-1">
                <label className="text-[11px] font-semibold text-muted">
                  Highlight Pill {idx + 1}
                </label>
                <input
                  value={b}
                  onChange={(e) => {
                    const confidenceBullets = landingDraft.confidenceBullets.map((item, i) =>
                      i === idx ? e.target.value : item,
                    );
                    setLandingDraft((d) => ({ ...d, confidenceBullets }));
                  }}
                  className="w-full rounded-control border border-line px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Workflow Steps & Bottom CTA */}
        <div className="space-y-3 border-t border-line pt-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-leaf-700">
            4-Step Workflow & Bottom CTA Banner
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">Workflow Title</label>
              <input
                value={landingDraft.workflowTitle}
                onChange={(e) =>
                  setLandingDraft((d) => ({ ...d, workflowTitle: e.target.value }))
                }
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">Workflow Subtitle</label>
              <input
                value={landingDraft.workflowSubtitle}
                onChange={(e) =>
                  setLandingDraft((d) => ({ ...d, workflowSubtitle: e.target.value }))
                }
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {landingDraft.workflowSteps.slice(0, 4).map((ws, idx) => (
              <div key={idx} className="rounded-control border border-line bg-mist/50 p-3 space-y-2">
                <div className="text-[11px] font-semibold uppercase text-muted">
                  Step {ws.step || `0${idx + 1}`}
                </div>
                <input
                  value={ws.title}
                  onChange={(e) => {
                    const workflowSteps = landingDraft.workflowSteps.map((item, i) =>
                      i === idx ? { ...item, title: e.target.value } : item,
                    );
                    setLandingDraft((d) => ({ ...d, workflowSteps }));
                  }}
                  placeholder="Step title"
                  className="w-full rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs font-semibold"
                />
                <input
                  value={ws.detail}
                  onChange={(e) => {
                    const workflowSteps = landingDraft.workflowSteps.map((item, i) =>
                      i === idx ? { ...item, detail: e.target.value } : item,
                    );
                    setLandingDraft((d) => ({ ...d, workflowSteps }));
                  }}
                  placeholder="Step description"
                  className="w-full rounded-control border border-line bg-paper px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-ink">CTA Banner Heading</label>
              <input
                value={landingDraft.ctaBannerTitle}
                onChange={(e) =>
                  setLandingDraft((d) => ({ ...d, ctaBannerTitle: e.target.value }))
                }
                className="w-full rounded-control border border-line px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Farmer CTA Label</label>
                <input
                  value={landingDraft.ctaFarmerLabel}
                  onChange={(e) =>
                    setLandingDraft((d) => ({ ...d, ctaFarmerLabel: e.target.value }))
                  }
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-ink">Admin CTA Label</label>
                <input
                  value={landingDraft.ctaAdminLabel}
                  onChange={(e) =>
                    setLandingDraft((d) => ({ ...d, ctaAdminLabel: e.target.value }))
                  }
                  className="w-full rounded-control border border-line px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-ink">CTA Banner Description</label>
            <textarea
              rows={2}
              value={landingDraft.ctaBannerDescription}
              onChange={(e) =>
                setLandingDraft((d) => ({ ...d, ctaBannerDescription: e.target.value }))
              }
              className="w-full rounded-control border border-line px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-control bg-leaf-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-leaf-700 transition-colors"
          >
            <Check className="h-4 w-4" />
            Save Landing Page Content
          </button>
        </div>
      </form>
    </PageReveal>
  );
}
