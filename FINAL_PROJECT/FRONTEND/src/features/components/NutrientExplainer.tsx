import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Pause, Play } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

type NutrientId = 'N' | 'P' | 'K' | 'Mg' | 'general';

function resolveNutrientId(predictedClass: string): NutrientId {
  const c = predictedClass.toLowerCase();
  if (c.includes('phosphorus') || c === 'p' || c === 'phosphorus-p') return 'P';
  if (c.includes('magnesium') || c.includes('mg')) return 'Mg';
  if ((c.includes('potassium') || c.includes('potasium') || c === 'k') && !c.includes('nitrogen') && !c.includes('n_k')) return 'K';
  if (c.includes('nitrogen') || c === 'n' || c.includes('n_k')) return 'N';
  return 'general';
}

const EXPLAINER_COPY: Record<NutrientId, { title: string; badge: string; color: string; summary: string }> = {
  N: {
    title: 'Nitrogen (N) — Chlorophyll & Canopy',
    badge: 'Mobile nutrient',
    color: '#2A6FDB',
    summary: 'Nitrogen powers chlorophyll synthesis. When short, older lower leaves pale evenly to yellow as N moves to support new shoots.',
  },
  P: {
    title: 'Phosphorus (P) — Roots & Energy Transfer',
    badge: 'Early establishment',
    color: '#C2620F',
    summary: 'Phosphorus drives root branching and flowering buds. Deficiency shows as dark dull green or purplish older leaves.',
  },
  K: {
    title: 'Potassium (K) — Stomata & Margin Strength',
    badge: 'Water & fruit quality',
    color: '#7C4DDB',
    summary: 'Potassium regulates leaf turgor and sugar transport. Deficit scorches and curls the outer tips and margins of older leaves.',
  },
  Mg: {
    title: 'Magnesium (Mg) — Interveinal Chlorophyll Core',
    badge: 'Central atom',
    color: '#1B7A4C',
    summary: 'Magnesium sits at the center of chlorophyll molecules. Veins stay green while the leaf tissue between veins turns yellow.',
  },
  general: {
    title: 'Balanced Micronutrient & Foliar Flow',
    badge: 'Trace elements',
    color: '#1B7A4C',
    summary: 'Immobile nutrients (Ca, B, Fe, Mn, Zn) show symptoms first on the newest leaves, curled tips, or interveinal mottling.',
  },
};

/**
 * Hand-built animated botanical SVG explainers + Healthy-to-Symptom morph slider.
 */
export function NutrientExplainer({ predictedClass }: { predictedClass: string }) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const [playing, setPlaying] = useState(true);
  const [morphPct, setMorphPct] = useState(50);

  const nutrient = resolveNutrientId(predictedClass);
  const meta = EXPLAINER_COPY[nutrient];
  const animateSvg = playing && !reduce;

  return (
    <div className="harita-surface rounded-card border border-line bg-paper p-6 space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span
            className="inline-block rounded-chip px-2.5 py-0.5 text-xs font-semibold text-white"
            style={{ backgroundColor: meta.color }}
          >
            {meta.badge}
          </span>
          <h3 className="mt-2 font-display text-xl text-ink">{meta.title}</h3>
          <p className="mt-1 text-sm text-muted max-w-xl">{meta.summary}</p>
        </div>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 rounded-control border border-line bg-mist px-3 py-1.5 text-xs font-medium text-ink hover:border-leaf-600"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-5">
        {/* Left: Physiological SVG Mechanism Explainer */}
        <div className="rounded-card border border-line bg-mist p-4 flex flex-col justify-between">
          <div className="text-xs font-semibold text-muted mb-2">Physiological mechanism</div>
          <svg viewBox="0 0 260 150" className="w-full h-36" aria-hidden="true">
            <rect width="260" height="150" rx="12" fill="#FFFFFF" />
            {nutrient === 'N' && (
              <>
                <motion.path
                  d="M45 110 C68 46, 154 28, 214 64 C182 122, 108 134, 45 110 Z"
                  animate={
                    animateSvg
                      ? { fill: ['#D5D962', '#3FA35C', '#1B7A4C', '#D5D962'] }
                      : { fill: '#3FA35C' }
                  }
                  transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                  stroke="#10281C"
                  strokeWidth="1.5"
                />
                <path d="M34 114 C90 96, 156 78, 210 64" stroke="#EEF7F1" strokeWidth="2.5" fill="none" />
              </>
            )}
            {nutrient === 'P' && (
              <>
                <path d="M130 68 V24" stroke="#1B7A4C" strokeWidth="3" strokeLinecap="round" />
                <motion.circle
                  cx="130"
                  cy="22"
                  fill="#C2620F"
                  animate={animateSvg ? { r: [4, 9, 4] } : { r: 7 }}
                  transition={{ duration: 4.5, repeat: Infinity }}
                />
                <motion.path
                  d="M130 68 C116 90, 96 106, 74 128 M130 68 C144 92, 166 108, 188 128 M130 84 V134"
                  stroke="#C2620F"
                  strokeWidth="2.2"
                  fill="none"
                  initial={animateSvg ? { pathLength: 0.2 } : { pathLength: 1 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 3.5, repeat: Infinity, repeatType: 'reverse' }}
                />
              </>
            )}
            {nutrient === 'K' && (
              <>
                <motion.path
                  d="M128 130 C118 92, 124 58, 130 28"
                  stroke="#1B7A4C"
                  strokeWidth="4"
                  fill="none"
                  strokeLinecap="round"
                />
                {[0, 1, 2].map((i) => (
                  <motion.circle
                    key={i}
                    cx="128"
                    r="4"
                    fill="#7C4DDB"
                    animate={animateSvg ? { cy: [125, 36], opacity: [0, 1, 0] } : { cy: 80, opacity: 0.9 }}
                    transition={{ duration: 3.2, delay: i * 1.0, repeat: Infinity }}
                  />
                ))}
                <path d="M130 48 C154 42, 178 46, 192 58 C170 68, 148 64, 130 48Z" fill="#7C4DDB" fillOpacity="0.22" stroke="#7C4DDB" strokeWidth="1.5" />
              </>
            )}
            {(nutrient === 'Mg' || nutrient === 'general') && (
              <>
                <motion.path
                  d="M45 110 C68 46, 154 28, 214 64 C182 122, 108 134, 45 110 Z"
                  animate={animateSvg ? { fill: ['#3FA35C', '#E8D258', '#3FA35C'] } : { fill: '#E8D258' }}
                  transition={{ duration: 5.5, repeat: Infinity }}
                  stroke="#10281C"
                  strokeWidth="1.5"
                />
                <path
                  d="M34 114 C90 96, 156 78, 210 64 M95 96 L112 56 M140 83 L156 48 M108 92 L134 116"
                  stroke="#1B7A4C"
                  strokeWidth="2.6"
                  fill="none"
                  strokeLinecap="round"
                />
              </>
            )}
          </svg>
        </div>

        {/* Right: Interactive Symptom Morph (Healthy -> Typical Deficiency) */}
        <div className="rounded-card border border-line bg-mist p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-semibold text-muted mb-2">
            <span>Symptom morph slider</span>
            <span className="font-normal">Typical look, varies by crop</span>
          </div>

          <div className="relative h-28 w-full overflow-hidden rounded-control border border-line bg-paper">
            {/* Healthy layer */}
            <svg viewBox="0 0 240 120" className="h-full w-full">
              <path d="M35 88 C65 26, 150 18, 204 54 C172 102, 92 108, 35 88Z" fill="#2C8C4E" stroke="#10281C" strokeWidth="1.5" />
              <path d="M24 91 C82 76, 148 64, 200 54" stroke="#D5EAD9" strokeWidth="2" fill="none" />
            </svg>
            {/* Symptomatic layer clipped by slider */}
            <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - morphPct}% 0 0)` }}>
              <svg viewBox="0 0 240 120" className="h-full w-full">
                <path d="M35 88 C65 26, 150 18, 204 54 C172 102, 92 108, 35 88Z" fill="#D4AF37" stroke="#7A4B00" strokeWidth="1.5" />
                <path d="M180 42 C196 48, 204 54, 194 68" stroke="#8C4A1C" strokeWidth="3.5" fill="none" strokeLinecap="round" />
                <path d="M24 91 C82 76, 148 64, 200 54" stroke="#4D8C46" strokeWidth="2" fill="none" />
              </svg>
            </div>
            <div className="absolute inset-y-0 w-0.5 bg-leaf-700 shadow-[0_0_8px_rgba(21,97,60,0.45)]" style={{ left: `${morphPct}%` }}>
              <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-4 w-2 rounded-full bg-paper border border-leaf-600 shadow-sm" />
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-3 text-xs text-muted">
            <span>Healthy</span>
            <input
              type="range"
              min={0}
              max={100}
              value={morphPct}
              onChange={(e) => setMorphPct(Number(e.target.value))}
              className="flex-1 accent-leaf-600 cursor-pointer"
            />
            <span>Affected</span>
          </div>
        </div>
      </div>
    </div>
  );
}
