import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Calculator,
  Camera,
  Layers,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { CROP_LIST } from '@/config/crops';
import { INITIAL_SCANS } from '@/data/mockData';
import { useAppStore } from '@/store/useAppStore';
import { FertileafLogo, LeafMark, LeafVeinDivider } from '@/features/intro/LeafMark';
import { ConfidencePanel } from '@/features/components/ConfidencePanel';

const HARITA_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function LandingPage() {
  const navigate = useNavigate();
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const setIntroSeen = useAppStore((s) => s.setIntroSeen);
  const ls = useAppStore((s) => s.landingSettings);
  const reduce = Boolean(sysReduce || appReduce);

  const heroTitleRef = useRef<HTMLDivElement>(null);
  const demoScans = INITIAL_SCANS.slice(0, 3);
  const [activeScanIdx, setActiveScanIdx] = useState(0);
  const [isShowcasePaused, setIsShowcasePaused] = useState(false);
  const [hoveredStatIdx, setHoveredStatIdx] = useState<number | null>(null);
  const [hoveredBulletIdx, setHoveredBulletIdx] = useState<number | null>(0);
  const [hoveredStepIdx, setHoveredStepIdx] = useState<number | null>(null);

  const activeDemoScan = demoScans[activeScanIdx] || INITIAL_SCANS[0];

  // Purpose: GSAP editorial headline, eyebrow badge, CTA & stat architecture choreography
  useEffect(() => {
    if (reduce || !heroTitleRef.current) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero-line', {
        y: 34,
        opacity: 0,
        duration: 0.78,
        stagger: 0.1,
        ease: 'power3.out',
      });
      gsap.from('.hero-stat-card', {
        y: 26,
        opacity: 0,
        scale: 0.96,
        duration: 0.68,
        stagger: 0.11,
        delay: 0.32,
        ease: 'power3.out',
      });
    }, heroTitleRef);
    return () => ctx.revert();
  }, [reduce]);

  // Purpose: gently cycle live demo specimen every 4.8s unless user hovers/interacts
  useEffect(() => {
    if (reduce || isShowcasePaused || demoScans.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveScanIdx((prev) => (prev + 1) % demoScans.length);
    }, 4800);
    return () => window.clearInterval(timer);
  }, [reduce, isShowcasePaused, demoScans.length]);

  return (
    <div className="min-h-screen bg-paper text-ink selection:bg-leaf-200/60 selection:text-leaf-900">
      {/* Top Desktop Editorial Navigation */}
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-12 py-3.5">
          <Link to="/" className="group flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-card border border-leaf-200/80 bg-leaf-50/70 p-1 shadow-[0_6px_16px_-6px_rgba(27,122,76,0.3)] transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
              <FertileafLogo size={30} glow className="animate-fertileaf-emblem" />
            </span>
            <span className="wordmark-breath text-2xl font-semibold text-ink tracking-tight">
              {ls.brandName || 'Fertileaf AI'}
            </span>
          </Link>

          <nav className="flex items-center gap-8 text-sm font-medium text-muted">
            <a
              href="#workflow"
              className="relative py-1 hover:text-ink transition-colors after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-leaf-600 after:transition-all after:duration-300 hover:after:w-full"
            >
              How it works
            </a>
            <a
              href="#crops"
              className="relative py-1 hover:text-ink transition-colors after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-leaf-600 after:transition-all after:duration-300 hover:after:w-full"
            >
              8 Supported Crops
            </a>
            <button
              type="button"
              onClick={() => setIntroSeen(false)}
              className="relative py-1 hover:text-leaf-600 transition-colors after:absolute after:bottom-0 after:left-0 after:h-[1.5px] after:w-0 after:bg-leaf-600 after:transition-all after:duration-300 hover:after:w-full"
            >
              Replay intro
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              to="/login?role=admin"
              className="rounded-control border border-leaf-600/75 bg-paper px-4 py-2 text-sm font-semibold text-leaf-700 hover:border-leaf-700 hover:bg-leaf-50/70 transition-all"
            >
              {ls.ctaAdminLabel || 'Admin login'}
            </Link>
            <Link
              to="/login?role=farmer"
              className="hover-sheen group inline-flex items-center gap-2 rounded-control border border-leaf-600 bg-gradient-to-r from-leaf-700 to-leaf-600 px-5 py-2 text-sm font-semibold text-white shadow-[0_8px_18px_-8px_rgba(21,97,60,0.55)] hover:shadow-[0_12px_24px_-8px_rgba(21,97,60,0.65)] transition-all"
            >
              <span>{ls.ctaFarmerLabel || 'Farmer login'}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Atmospheric Botanical Hero Spread */}
      <section className="relative overflow-hidden border-b border-line/60">
        {/* Masked Botanical Vein Dot Field */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-vein-grid opacity-80 [mask-image:radial-gradient(ellipse_70%_65%_at_50%_38%,black_25%,transparent_100%)]"
        />

        {/* Soft Breathing Botanical Halo */}
        <div
          aria-hidden="true"
          className="animate-halo pointer-events-none absolute top-[-120px] left-1/2 h-[540px] w-[860px] rounded-full bg-[radial-gradient(closest-side,rgba(27,122,76,0.14),rgba(79,171,118,0.05)_55%,transparent_100%)] blur-2xl"
        />

        {/* Faint Architectural Orbital Rings */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 h-[640px] w-[640px] rounded-full border border-leaf-600/[0.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-28 left-1/2 -translate-x-1/2 h-[480px] w-[480px] rounded-full border border-dashed border-leaf-600/[0.08]"
        />

        <div className="relative mx-auto max-w-[1440px] px-12 pt-16 pb-16">
          <div ref={heroTitleRef} className="mx-auto max-w-4xl text-center space-y-6">
            {/* Live Precision Badge */}
            <div className="hero-line flex justify-center">
              <div className="inline-flex items-center gap-2.5 rounded-chip border border-leaf-200 bg-paper/90 px-4 py-1.5 text-xs font-semibold text-leaf-700 shadow-[0_6px_18px_-10px_rgba(27,122,76,0.3)] backdrop-blur-sm">
                <span className="relative flex h-2 w-2">
                  {!reduce && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-leaf-400 opacity-75" />
                  )}
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-leaf-600" />
                </span>
                <span>Botanical AI Workbench · Multi-Backbone Diagnostics</span>
              </div>
            </div>

            <div className="overflow-hidden">
              <h1 className="hero-line font-display text-[clamp(2.85rem,4.8vw,4.35rem)] leading-[1.07] tracking-[-0.024em] text-ink">
                {ls.heroTitle}
              </h1>
            </div>

            <p className="hero-line text-lg text-muted max-w-2xl mx-auto leading-relaxed">
              {ls.heroSubtitle}
            </p>

            {/* Primary & Secondary Hero Actions */}
            <div className="hero-line flex items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={() => navigate('/login?role=farmer')}
                className="hover-sheen group inline-flex items-center gap-2.5 rounded-control bg-gradient-to-r from-leaf-700 to-leaf-600 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_14px_28px_-12px_rgba(21,97,60,0.58)] hover:shadow-[0_20px_36px_-12px_rgba(21,97,60,0.72)] hover:-translate-y-0.5 transition-all duration-300"
              >
                <span>{ls.primaryCtaLabel}</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </button>
              <Link
                to="/register"
                className="inline-flex items-center gap-2 rounded-control border border-leaf-600/80 bg-paper/90 px-7 py-3.5 text-sm font-semibold text-leaf-700 hover:bg-leaf-50 hover:border-leaf-700 hover:-translate-y-0.5 transition-all duration-300 backdrop-blur-sm"
              >
                {ls.secondaryCtaLabel}
              </Link>
            </div>

            {/* Premium Glass-Emerald Architectural Stat Bento Cards */}
            <div className="grid grid-cols-3 gap-5 pt-6 max-w-4xl mx-auto">
              {ls.stats.slice(0, 3).map((stat, idx) => {
                const StatIcon = idx === 0 ? Layers : idx === 1 ? Sparkles : ScanLine;
                const isHovered = hoveredStatIdx === idx;
                const isDimmed = hoveredStatIdx !== null && hoveredStatIdx !== idx;
                return (
                  <motion.div
                    key={idx}
                    onMouseEnter={() => setHoveredStatIdx(idx)}
                    onMouseLeave={() => setHoveredStatIdx(null)}
                    whileHover={reduce ? undefined : { y: -5 }}
                    transition={{ duration: 0.28, ease: HARITA_EASE }}
                    className={`group hero-stat-card hover-sheen relative rounded-card border bg-gradient-to-br from-leaf-700 via-leaf-700 to-leaf-600 px-6 py-5 text-left text-white transition-all duration-300 ${
                      isHovered
                        ? 'border-leaf-400 shadow-[0_22px_40px_-16px_rgba(21,97,60,0.68)] ring-1 ring-leaf-200/35 opacity-100'
                        : isDimmed
                          ? 'border-leaf-600/70 opacity-75 shadow-[0_12px_22px_-16px_rgba(21,97,60,0.4)]'
                          : 'border-leaf-500/80 shadow-[0_16px_30px_-18px_rgba(21,97,60,0.52)] opacity-100'
                    }`}
                  >
                    {/* Faint Corner Leaf Watermark inside each tile */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-3 -bottom-3 text-white/[0.08] transition-transform duration-500 group-hover:scale-110"
                    >
                      <LeafMark size={76} />
                    </div>

                    <div className="relative flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block h-0.5 w-8 rounded-full bg-leaf-200/70 mb-2.5" />
                        <div className="font-display text-2xl font-semibold tracking-tight text-white tabular-nums">
                          {stat.value}
                        </div>
                      </div>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control border border-white/20 bg-white/10 text-leaf-50">
                        <StatIcon className="h-4 w-4" />
                      </span>
                    </div>
                    <p className="relative mt-2 text-xs leading-relaxed text-leaf-50/90 pr-4">
                      {stat.label}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 8-Crop Drifting Botanical Marquee (Unfilled green-bordered & lettered pills with edge fade) */}
      <section id="crops" className="border-b border-leaf-200/80 bg-paper py-5 overflow-hidden">
        <div className="marquee-mask mx-auto max-w-[1440px]">
          <div className="flex w-max animate-marquee gap-4 py-1">
            {[...CROP_LIST, ...CROP_LIST].map((crop, idx) => (
              <div
                key={`${crop.key}-${idx}`}
                className="group flex items-center gap-3 rounded-chip border border-leaf-600/80 bg-transparent px-5 py-2.5 shrink-0 hover:border-leaf-700 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-14px_rgba(27,122,76,0.4)] transition-all duration-300"
              >
                <span className="h-2 w-2 rounded-full bg-leaf-600 transition-transform duration-300 group-hover:scale-125" />
                <span className="font-display text-base font-medium text-leaf-700">
                  {crop.displayName}
                </span>
                <span className="text-xs italic text-leaf-600/90">{crop.botanicalName}</span>
                <span className="rounded-chip border border-leaf-600/80 bg-transparent px-2.5 py-0.5 text-[11px] font-semibold text-leaf-700">
                  {crop.classes.length} classes · Ready
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Ranked Confidence Preview Section */}
      <section className="mx-auto max-w-[1440px] px-12 py-20">
        <div className="grid grid-cols-12 gap-10 items-start">
          <motion.div
            initial={reduce ? false : { opacity: 0, x: -24 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.65, ease: HARITA_EASE }}
            className="col-span-5 space-y-5"
          >
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-leaf-700">
              <span className="h-1.5 w-1.5 rounded-full bg-leaf-600" />
              {ls.confidenceEyebrow}
            </div>
            <h2 className="font-display text-ink">{ls.confidenceTitle}</h2>
            <p className="text-base text-muted leading-relaxed">
              {ls.confidenceDescription}
            </p>

            {/* Interactive Highlight Bullets with Auto-Dimming/Brightening */}
            <ul className="space-y-3 pt-2 text-sm text-white">
              {[Sparkles, Layers, ShieldCheck].map((Icon, idx) => {
                const isFocused = hoveredBulletIdx === idx;
                const isDimmed = hoveredBulletIdx !== null && hoveredBulletIdx !== idx;
                return (
                  <motion.li
                    key={idx}
                    onMouseEnter={() => {
                      setHoveredBulletIdx(idx);
                      if (idx < demoScans.length) {
                        setActiveScanIdx(idx);
                        setIsShowcasePaused(true);
                      }
                    }}
                    onMouseLeave={() => setIsShowcasePaused(false)}
                    onClick={() => {
                      setHoveredBulletIdx(idx);
                      if (idx < demoScans.length) {
                        setActiveScanIdx(idx);
                      }
                    }}
                    whileHover={reduce ? undefined : { x: 4 }}
                    className={`hover-sheen cursor-pointer flex items-center gap-3.5 rounded-control border bg-gradient-to-r from-leaf-700 to-leaf-600 px-4 py-3 transition-all duration-300 ${
                      isFocused
                        ? 'border-leaf-400 shadow-[0_14px_28px_-14px_rgba(21,97,60,0.62)] ring-1 ring-leaf-200/35 opacity-100 scale-[1.01]'
                        : isDimmed
                          ? 'border-leaf-600/60 opacity-65 hover:opacity-95'
                          : 'border-leaf-500 opacity-100 shadow-[0_8px_18px_-12px_rgba(21,97,60,0.45)]'
                    }`}
                  >
                    <span className="rounded-control border border-leaf-200/35 bg-white/15 p-2 text-leaf-50 shrink-0">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-medium leading-snug">
                      {ls.confidenceBullets[idx] || ''}
                    </span>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>

          {/* Interactive Specimen Switcher + Live Animated Confidence Panel */}
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: HARITA_EASE }}
            onMouseEnter={() => setIsShowcasePaused(true)}
            onMouseLeave={() => setIsShowcasePaused(false)}
            className="col-span-7 space-y-3"
          >
            {/* Specimen Switcher Pill Bar */}
            {demoScans.length > 1 && (
              <div className="flex items-center justify-between gap-3 rounded-card border border-line bg-mist/75 px-3.5 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted pl-1">
                  Interactive specimen preview
                </span>
                <div className="flex items-center gap-1.5">
                  {demoScans.map((sc, idx) => {
                    const active = idx === activeScanIdx;
                    return (
                      <button
                        key={sc.scanId}
                        type="button"
                        onClick={() => setActiveScanIdx(idx)}
                        className={`relative rounded-chip px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 ${
                          active
                            ? 'text-white opacity-100'
                            : 'text-muted hover:text-ink opacity-75 hover:opacity-100'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="landing-demo-pill"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-chip bg-gradient-to-r from-leaf-700 to-leaf-600 shadow-sm"
                          />
                        )}
                        <span className="relative z-10">
                          {sc.cropDisplay} · {sc.predictedLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="relative">
              {/* Subtle Ambient Emerald Halo Behind Panel */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-3 rounded-panel bg-[radial-gradient(circle_at_70%_25%,rgba(27,122,76,0.16),transparent_65%)] blur-xl"
              />

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeDemoScan.scanId}
                  initial={reduce ? false : { opacity: 0, y: 8, scale: 0.99 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, y: -6, scale: 0.99 }}
                  transition={{ duration: 0.28, ease: HARITA_EASE }}
                  className="relative"
                >
                  <ConfidencePanel scan={activeDemoScan} darkGreen />
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </section>

      <LeafVeinDivider className="mx-auto max-w-[1440px] px-12" />

      {/* 4-Step Workflow Sequence with Connected Progress Rail & Sibling Dimming */}
      <section id="workflow" className="mx-auto max-w-[1440px] px-12 py-20 space-y-10">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6, ease: HARITA_EASE }}
          className="max-w-2xl"
        >
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-leaf-700 mb-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-leaf-600" />
            {ls.workflowEyebrow}
          </div>
          <h2 className="font-display text-ink">{ls.workflowTitle}</h2>
          <p className="text-base text-muted mt-2">{ls.workflowSubtitle}</p>
        </motion.div>

        <div className="relative">
          {/* Connecting Dashed Rail Behind Desktop Cards */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-11 left-12 right-12 h-px border-t border-dashed border-leaf-300"
          />

          <div className="relative grid grid-cols-4 gap-6">
            {[Layers, Camera, Sparkles, Calculator].map((Icon, idx) => {
              const item = ls.workflowSteps[idx];
              if (!item) return null;
              const isFocused = hoveredStepIdx === idx;
              const isDimmed = hoveredStepIdx !== null && hoveredStepIdx !== idx;
              return (
                <motion.div
                  key={item.step || idx}
                  initial={reduce ? false : { opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{
                    duration: 0.55,
                    delay: reduce ? 0 : idx * 0.09,
                    ease: HARITA_EASE,
                  }}
                  whileHover={reduce ? undefined : { y: -6 }}
                  onMouseEnter={() => setHoveredStepIdx(idx)}
                  onMouseLeave={() => setHoveredStepIdx(null)}
                  className={`hover-sheen group relative rounded-card border bg-gradient-to-br from-leaf-700 via-leaf-700 to-leaf-600 p-6 space-y-4 text-white transition-all duration-300 ${
                    isFocused
                      ? 'border-leaf-400 shadow-[0_24px_44px_-16px_rgba(21,97,60,0.68)] ring-1 ring-leaf-200/35 opacity-100'
                      : isDimmed
                        ? 'border-leaf-600/60 opacity-75 shadow-[0_12px_24px_-18px_rgba(21,97,60,0.38)]'
                        : 'border-leaf-500 shadow-[0_16px_32px_-18px_rgba(21,97,60,0.5)] opacity-100'
                  }`}
                >
                  {/* Subtle Corner Leaf Motif */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-4 -bottom-4 text-white/[0.07] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6"
                  >
                    <LeafMark size={92} />
                  </div>

                  <div className="relative flex items-center justify-between">
                    <span className="inline-flex items-center justify-center rounded-control border border-leaf-200/40 bg-white/15 px-3 py-1 font-display text-lg font-semibold text-white tabular-nums">
                      {item.step}
                    </span>
                    <span className="rounded-control border border-leaf-200/35 bg-white/15 p-2.5 text-leaf-50 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>

                  <div className="relative space-y-2">
                    <h3 className="font-display text-xl text-white">{item.title}</h3>
                    <p className="text-sm text-leaf-50/90 leading-relaxed">{item.detail}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Flagship Bottom CTA Banner */}
      <section className="mx-auto max-w-[1440px] px-12 pb-16">
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.65, ease: HARITA_EASE }}
          className="relative overflow-hidden rounded-panel border border-leaf-500 bg-gradient-to-r from-leaf-700 via-leaf-700 to-leaf-600 px-12 py-12 text-white flex items-center justify-between gap-8 shadow-[0_24px_48px_-20px_rgba(21,97,60,0.58)]"
        >
          {/* Floating Low-Opacity Leaf Watermarks inside CTA Banner */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 text-white/[0.06] rotate-12"
          >
            <LeafMark size={240} />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/3 -bottom-16 h-48 w-96 rounded-full bg-leaf-400/15 blur-2xl"
          />

          <div className="relative space-y-2.5 max-w-2xl">
            <h2 className="font-display text-3xl text-white">{ls.ctaBannerTitle}</h2>
            <p className="text-sm text-leaf-50/90 leading-relaxed">{ls.ctaBannerDescription}</p>
          </div>

          <div className="relative flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/login?role=farmer')}
              className="hover-sheen group inline-flex items-center gap-2 rounded-control bg-paper px-6 py-3 text-sm font-semibold text-leaf-700 shadow-sm hover:bg-leaf-50 transition-all"
            >
              <span>{ls.ctaFarmerLabel}</span>
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={() => navigate('/login?role=admin')}
              className="rounded-control border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 backdrop-blur-sm transition-all"
            >
              {ls.ctaAdminLabel}
            </button>
          </div>
        </motion.div>
      </section>

      {/* Editorial Footer Strip */}
      <footer className="border-t border-line/80 bg-mist/50">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-12 py-6 text-xs text-muted">
          <div className="flex items-center gap-2.5">
            <FertileafLogo size={20} />
            <span className="font-semibold text-ink">{ls.brandName || 'Fertileaf AI'}</span>
            <span>· Botanical Nutrient Diagnostics & Precision Fertilizer Workbench</span>
          </div>
          <div>8 Calibrated Crop Ensembles · Grad-CAM++ · Integrated Gradients</div>
        </div>
      </footer>
    </div>
  );
}
