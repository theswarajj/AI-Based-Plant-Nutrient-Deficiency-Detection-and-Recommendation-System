import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Eye, EyeOff, Maximize2, Minimize2, MoveHorizontal, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { ScanResult } from '@/types';
import { ease } from '@/config/motion';
import { useAppStore } from '@/store/useAppStore';

type PlateTab = 'split' | 'overlay' | 'ig' | 'ig-signed';

interface SpecimenPlateProps {
  scan: ScanResult;
  title?: string;
}

/**
 * Desktop Specimen Plate — signature explainability workbench.
 * Features split comparison slider, smooth Grad-CAM++ opacity blend,
 * Integrated Gradients view, synchronized zoom/pan, hold-to-compare,
 * and botanical annotation callout to the strongest focus coordinate.
 */
export function SpecimenPlate({ scan, title }: SpecimenPlateProps) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const hasSplitRgba = Boolean(scan.gradcamHeatmapUrl);
  const [tab, setTab] = useState<PlateTab>(hasSplitRgba ? 'split' : 'overlay');
  const [sliderPct, setSliderPct] = useState(54);
  const [opacity, setOpacity] = useState(0.75);
  const [holdingRaw, setHoldingRaw] = useState(false);
  const [showAnnotation, setShowAnnotation] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [draggingPan, setDraggingPan] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const panOriginRef = useRef({ x: 0, y: 0, startPanX: 0, startPanY: 0 });

  useEffect(() => {
    setTab(scan.gradcamHeatmapUrl ? 'split' : 'overlay');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSliderPct(54);
  }, [scan.scanId, scan.gradcamHeatmapUrl]);

  // Keyboard shortcuts for desktop precision analysis
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setHoldingRaw(true);
      } else if (e.key === 'ArrowLeft') {
        setSliderPct((v) => Math.max(4, v - 3));
      } else if (e.key === 'ArrowRight') {
        setSliderPct((v) => Math.min(96, v + 3));
      } else if (e.key === '+' || e.key === '=') {
        setZoom((z) => Math.min(3.5, Number((z + 0.35).toFixed(2))));
      } else if (e.key === '-') {
        setZoom((z) => {
          const next = Math.max(1, Number((z - 0.35).toFixed(2)));
          if (next === 1) setPan({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key.toLowerCase() === 'a') {
        setShowAnnotation((s) => !s);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setHoldingRaw(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const updateSplitFromPointer = useCallback((clientX: number) => {
    if (!stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
    setSliderPct((x / rect.width) * 100);
  }, []);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggingSplit) {
      updateSplitFromPointer(e.clientX);
    } else if (draggingPan && zoom > 1) {
      const dx = e.clientX - panOriginRef.current.x;
      const dy = e.clientY - panOriginRef.current.y;
      setPan({ x: panOriginRef.current.startPanX + dx, y: panOriginRef.current.startPanY + dy });
    }
  };

  const stopDrags = () => {
    setDraggingSplit(false);
    setDraggingPan(false);
  };

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const originalSrc = scan.originalUrl || scan.gradcamOverlayUrl || '';
  const heatmapSrc = scan.gradcamHeatmapUrl || scan.gradcamOverlayUrl || originalSrc;
  const overlaySrc = scan.gradcamOverlayUrl || originalSrc;
  const igSrc = scan.igOverlayUrl || overlaySrc;
  const igSignedSrc = scan.igSignedUrl || igSrc;

  const focusX = (scan.focusPoint?.x ?? 0.5) * 100;
  const focusY = (scan.focusPoint?.y ?? 0.5) * 100;
  const labelAnchorX = focusX > 55 ? Math.max(14, focusX - 24) : Math.min(82, focusX + 22);
  const labelAnchorY = focusY > 65 ? Math.max(14, focusY - 22) : Math.min(84, focusY + 18);

  const tabs: { id: PlateTab; label: string; available: boolean }[] = [
    { id: 'split', label: 'Split Compare', available: Boolean(scan.gradcamHeatmapUrl) },
    { id: 'overlay', label: 'Grad-CAM++ Blend', available: Boolean(scan.gradcamOverlayUrl) },
    { id: 'ig', label: 'Positive Evidence (IG)', available: Boolean(scan.igOverlayUrl) },
    { id: 'ig-signed', label: 'Signed Attribution', available: Boolean(scan.igSignedUrl) },
  ];

  return (
    <div
      className={`harita-surface rounded-panel border border-line bg-paper p-5 flex flex-col gap-4 transition-shadow ${
        isFullscreen ? 'fixed inset-6 z-40 shadow-floating bg-paper' : ''
      }`}
    >
      {/* Top Workbench Header & Layer Switcher */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <div className="text-xs font-medium text-muted">
            {title || `${scan.cropDisplay} Specimen Plate`} · {scan.imageName}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            <span className="inline-block h-2 w-2 rounded-full bg-leaf-600" />
            <span>
              Attention focus: <strong className="text-ink">{scan.gradcamFocus.focus_type}</strong> ({scan.gradcamFocus.zone} ·{' '}
              <span className="tabular-nums">{scan.gradcamFocus.coverage_pct.toFixed(1)}%</span> leaf region)
            </span>
          </div>
        </div>

        {/* Tab Pills with shared layoutId indicator */}
        <div className="flex items-center gap-1 rounded-chip border border-line bg-mist p-1">
          {tabs
            .filter((t) => t.available)
            .map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`relative rounded-chip px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active ? 'text-white' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="specimen-tab-pill"
                      transition={{ duration: reduce ? 0 : 0.22, ease: ease.out }}
                      className="absolute inset-0 rounded-chip bg-leaf-600"
                    />
                  )}
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
        </div>
      </div>

      {/* Main Interactive Plate Canvas */}
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseUp={stopDrags}
        onMouseLeave={stopDrags}
        onMouseDown={(e) => {
          if (zoom > 1 && !draggingSplit) {
            setDraggingPan(true);
            panOriginRef.current = {
              x: e.clientX,
              y: e.clientY,
              startPanX: pan.x,
              startPanY: pan.y,
            };
          }
        }}
        className={`relative w-full overflow-hidden rounded-card border border-line bg-mist select-none ${
          isFullscreen ? 'flex-1 min-h-[420px]' : 'aspect-[4/3]'
        } ${zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'}`}
      >
        {/* Synchronized Zoom/Pan Viewport */}
        <div
          className="relative h-full w-full transition-transform duration-150 ease-out"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          {/* Base Layer: Raw Leaf */}
          {tab !== 'ig' && tab !== 'ig-signed' && (
            <img
              src={originalSrc}
              alt={`${scan.cropDisplay} specimen leaf`}
              className="h-full w-full object-contain pointer-events-none"
            />
          )}

          {/* Split Compare Mode: RGBA Heatmap wiped with CSS clip-path (animates sweep on first view) */}
          {tab === 'split' && !holdingRaw && (
            <motion.div
              className="absolute inset-0 pointer-events-none"
              initial={reduce ? false : { clipPath: 'inset(0 100% 0 0)' }}
              animate={{ clipPath: `inset(0 ${100 - sliderPct}% 0 0)` }}
              transition={{ duration: draggingSplit || reduce ? 0 : 0.85, ease: ease.out }}
            >
              <img
                src={heatmapSrc}
                alt="Grad-CAM++ heatmap overlay"
                className="h-full w-full object-contain"
                style={{ opacity }}
              />
            </motion.div>
          )}

          {/* Overlay Blend Mode */}
          {tab === 'overlay' && !holdingRaw && (
            <img
              src={scan.gradcamHeatmapUrl ? heatmapSrc : overlaySrc}
              alt="Grad-CAM++ attention overlay"
              className="absolute inset-0 h-full w-full object-contain pointer-events-none"
              style={{ opacity: scan.gradcamHeatmapUrl ? opacity : Math.max(opacity, 0.25) }}
            />
          )}

          {/* Integrated Gradients Modes */}
          {tab === 'ig' && (
            <img
              src={holdingRaw ? originalSrc : igSrc}
              alt="Integrated Gradients positive pixel evidence"
              className="h-full w-full object-contain pointer-events-none"
            />
          )}
          {tab === 'ig-signed' && (
            <img
              src={holdingRaw ? originalSrc : igSignedSrc}
              alt="Signed Integrated Gradients attribution map"
              className="h-full w-full object-contain pointer-events-none"
            />
          )}

          {/* Thin Botanical Annotation Callout to Strongest Focus Region */}
          {showAnnotation && !holdingRaw && (tab === 'split' || tab === 'overlay') && (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full pointer-events-none"
            >
              <line
                x1={focusX}
                y1={focusY}
                x2={labelAnchorX}
                y2={labelAnchorY}
                stroke="#10281C"
                strokeWidth="0.35"
                strokeDasharray="1.2 0.9"
              />
              <circle cx={focusX} cy={focusY} r="1.4" fill="#FFFFFF" stroke="#1B7A4C" strokeWidth="0.55" />
            </svg>
          )}
        </div>

        {/* Annotation Label Pill (not scaled by zoom so text stays crisp) */}
        {showAnnotation && !holdingRaw && (tab === 'split' || tab === 'overlay') && zoom === 1 && (
          <div
            className="pointer-events-none absolute rounded-control border border-line bg-paper/95 px-2.5 py-1 text-[11px] font-medium text-ink shadow-floating"
            style={{
              left: `${labelAnchorX}%`,
              top: `${labelAnchorY}%`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            Peak focus · {scan.gradcamFocus.zone}
          </div>
        )}

        {/* Split Comparison Divider Handle */}
        {tab === 'split' && !holdingRaw && (
          <div
            onMouseDown={(e) => {
              e.stopPropagation();
              setDraggingSplit(true);
            }}
            className="absolute inset-y-0 z-20 w-0.5 bg-paper shadow-[0_0_12px_rgba(16,40,28,0.45)] cursor-ew-resize"
            style={{ left: `${sliderPct}%` }}
          >
            <button
              type="button"
              aria-label="Drag comparison slider"
              onMouseDown={(e) => {
                e.stopPropagation();
                setDraggingSplit(true);
              }}
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border border-leaf-500 bg-paper text-ink shadow-[0_6px_20px_-4px_rgba(21,97,60,0.45)] ring-4 ring-leaf-600/10 hover:scale-110 hover:border-leaf-600 transition-transform"
            >
              <MoveHorizontal className="h-4 w-4 text-leaf-600" />
            </button>
          </div>
        )}

        {/* Hold-to-Compare Badge */}
        {holdingRaw && (
          <div className="absolute top-3 left-3 rounded-chip bg-leaf-900/90 px-3 py-1 text-xs font-medium text-white">
            Original raw leaf
          </div>
        )}
      </div>

      {/* Precision Controls Bar */}
      <div className="flex items-center justify-between gap-4 border-t border-line pt-3.5 flex-wrap">
        <div className="flex items-center gap-4">
          {(tab === 'split' || tab === 'overlay') && (
            <label className="flex items-center gap-2.5 text-xs font-medium text-muted">
              <span>Heatmap opacity</span>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(Number(e.target.value))}
                className="w-28 accent-leaf-600 cursor-pointer"
              />
              <span className="tabular-nums w-9 text-ink">{Math.round(opacity * 100)}%</span>
            </label>
          )}

          <button
            type="button"
            onMouseDown={() => setHoldingRaw(true)}
            onMouseUp={() => setHoldingRaw(false)}
            onMouseLeave={() => setHoldingRaw(false)}
            className="inline-flex items-center gap-1.5 rounded-control border border-line bg-mist px-3 py-1.5 text-xs font-medium text-ink hover:border-leaf-600 transition-colors"
          >
            {holdingRaw ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            Hold to compare original
          </button>

          <button
            type="button"
            onClick={() => setShowAnnotation((s) => !s)}
            className={`rounded-control border px-3 py-1.5 text-xs font-medium transition-colors ${
              showAnnotation
                ? 'border-leaf-200 bg-leaf-50 text-leaf-700'
                : 'border-line bg-paper text-muted hover:text-ink'
            }`}
          >
            Focus callout {showAnnotation ? 'On' : 'Off'}
          </button>
        </div>

        {/* Synchronized Zoom Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setZoom((z) => {
                const next = Math.max(1, Number((z - 0.35).toFixed(2)));
                if (next === 1) setPan({ x: 0, y: 0 });
                return next;
              })
            }
            className="rounded-control border border-line bg-paper p-1.5 text-muted hover:text-ink"
            title="Zoom out (-)"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="w-11 text-center text-xs font-semibold tabular-nums text-ink">
            {zoom.toFixed(1)}×
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3.5, Number((z + 0.35).toFixed(2))))}
            className="rounded-control border border-line bg-paper p-1.5 text-muted hover:text-ink"
            title="Zoom in (+)"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={resetZoom}
            className="rounded-control border border-line bg-paper p-1.5 text-muted hover:text-ink"
            title="Reset view"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="rounded-control border border-line bg-paper p-1.5 text-muted hover:text-ink ml-1"
            title="Toggle expanded specimen view"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Desktop Keyboard Shortcuts Strip */}
      <div className="flex items-center justify-between text-[11px] text-muted bg-mist rounded-control px-3 py-1.5">
        <span>
          <strong className="text-ink">Turbo scale:</strong> Cool blue (low) → Green/Amber → Red (peak symptom region)
        </span>
        <span className="space-x-3">
          <span><kbd className="rounded border border-line bg-paper px-1.5 py-0.5">Space</kbd> Compare raw</span>
          <span><kbd className="rounded border border-line bg-paper px-1.5 py-0.5">←</kbd><kbd className="rounded border border-line bg-paper px-1.5 py-0.5">→</kbd> Slide</span>
          <span><kbd className="rounded border border-line bg-paper px-1.5 py-0.5">+</kbd>/<kbd className="rounded border border-line bg-paper px-1.5 py-0.5">-</kbd> Zoom</span>
        </span>
      </div>
    </div>
  );
}
