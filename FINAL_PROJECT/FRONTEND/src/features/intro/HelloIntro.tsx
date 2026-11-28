import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ease } from '@/config/motion';
import { FertileafLogo, LeafMark } from './LeafMark';
import { useAppStore } from '@/store/useAppStore';

const GREETINGS = [
  { text: 'Hello', lang: 'English' },
  { text: 'नमस्ते', lang: 'Hindi' },
  { text: 'നമസ്കാരം', lang: 'Malayalam' },
  { text: 'வணக்கம்', lang: 'Tamil' },
  { text: 'నమస్కారం', lang: 'Telugu' },
  { text: 'ನಮஸ்கಾರ', lang: 'Kannada' },
];

/**
 * Purpose: The single page-load choreographed intro moment — leaf mark stroke draw,
 * vertical masked greeting roll across regional languages, and green botanical curtain wipe.
 */
export function HelloIntro({ onDone }: { onDone: () => void }) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const [step, setStep] = useState(0);
  const [curtainWiping, setCurtainWiping] = useState(false);
  const [showSkip, setShowSkip] = useState(false);

  useEffect(() => {
    const skipTimer = setTimeout(() => setShowSkip(true), 450);
    return () => clearTimeout(skipTimer);
  }, []);

  useEffect(() => {
    if (reduce) {
      const t = setTimeout(onDone, 600);
      return () => clearTimeout(t);
    }

    const isLast = step >= GREETINGS.length - 1;
    if (!isLast) {
      const wait = step === 0 ? 650 : 340;
      const t = setTimeout(() => setStep((s) => s + 1), wait);
      return () => clearTimeout(t);
    }

    const curtainT = setTimeout(() => setCurtainWiping(true), 700);
    const finishT = setTimeout(onDone, 1450);
    return () => {
      clearTimeout(curtainT);
      clearTimeout(finishT);
    };
  }, [step, reduce, onDone]);

  return (
    <div
      role="status"
      aria-label="Welcome to Fertileaf AI"
      className="fixed inset-0 z-50 flex items-center justify-center bg-paper overflow-hidden"
    >
      {/* Subtle Botanical Ambient Field */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-vein-grid opacity-70 [mask-image:radial-gradient(ellipse_60%_60%_at_50%_50%,black_30%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="animate-halo pointer-events-none absolute top-1/2 left-1/2 -translate-y-1/2 h-[380px] w-[520px] rounded-full bg-[radial-gradient(closest-side,rgba(27,122,76,0.14),transparent_100%)] blur-2xl"
      />

      {/* Center Fertileaf AI emblem + masked greeting roll */}
      <div className="relative z-10 flex flex-col items-center gap-6">
        <div className="flex items-center gap-4 text-leaf-600">
          <div className="relative flex h-14 w-14 items-center justify-center">
            <motion.div
              initial={reduce ? false : { opacity: 0.9, scale: 0.85 }}
              animate={{ opacity: 0, scale: 1.35 }}
              transition={{ duration: 0.9, delay: 0.25, ease: ease.out }}
              className="pointer-events-none absolute inset-0 flex items-center justify-center text-leaf-600"
            >
              <LeafMark size={48} animated />
            </motion.div>
            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.72, rotate: -6 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              transition={{ duration: 0.55, delay: reduce ? 0 : 0.15, ease: ease.out }}
            >
              <FertileafLogo size={50} glow className="animate-fertileaf-emblem" />
            </motion.div>
          </div>
          <div className="text-left">
            <span className="font-display text-3xl font-semibold tracking-tight text-ink">
              Fertileaf <span className="text-leaf-600">AI</span>
            </span>
          </div>
        </div>

        <div className="h-[1.28em] overflow-hidden text-6xl font-display text-ink px-6">
          <AnimatePresence mode="popLayout">
            <motion.span
              key={reduce ? 'static' : GREETINGS[step].text}
              className="block text-center"
              initial={reduce ? false : { y: '105%', opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduce ? undefined : { y: '-105%', opacity: 0 }}
              transition={{ duration: 0.3, ease: ease.out }}
            >
              {reduce ? 'Hello' : GREETINGS[step].text}
            </motion.span>
          </AnimatePresence>
        </div>

        <p className="text-sm text-muted tracking-wide">
          {reduce ? 'Botanical Nutrient Advisor' : GREETINGS[step].lang}
        </p>
      </div>

      {/* Skip control appears after 0.45s */}
      {showSkip && !curtainWiping && (
        <button
          type="button"
          onClick={onDone}
          className="fixed bottom-8 right-10 z-20 rounded-control border border-line bg-paper px-4 py-2 text-sm font-medium text-muted hover:text-ink hover:border-leaf-600 transition-colors"
        >
          Skip intro
        </button>
      )}

      {/* Single green botanical curtain wipe revealing the landing workspace */}
      {!reduce && (
        <motion.div
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-leaf-900 pointer-events-none"
          initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
          animate={
            curtainWiping
              ? { clipPath: ['inset(100% 0% 0% 0%)', 'inset(0% 0% 0% 0%)', 'inset(0% 0% 100% 0%)'] }
              : { clipPath: 'inset(100% 0% 0% 0%)' }
          }
          transition={{ duration: 0.78, times: [0, 0.46, 1], ease: ease.inOut }}
        />
      )}
    </div>
  );
}
