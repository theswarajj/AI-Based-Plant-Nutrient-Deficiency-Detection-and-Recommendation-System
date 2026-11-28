import { motion, useReducedMotion } from 'motion/react';
import { FERTILEAF_LOGO_DATA_URL } from '@/assets/fertileafLogo';
import { ease } from '@/config/motion';

/**
 * Full-color transparent Fertileaf AI circuit-leaf emblem extracted from the project artwork.
 */
export function FertileafLogo({
  size = 36,
  glow = false,
  className = '',
}: {
  size?: number;
  glow?: boolean;
  className?: string;
}) {
  return (
    <img
      src={FERTILEAF_LOGO_DATA_URL}
      alt="Fertileaf AI logo"
      width={size}
      height={size}
      className={`object-contain select-none ${
        glow ? 'drop-shadow-[0_4px_12px_rgba(27,122,76,0.32)]' : ''
      } ${className}`}
      draggable={false}
    />
  );
}

/**
 * Monochrome / stroke-animatable vector circuit-leaf matching the Fertileaf AI emblem geometry.
 * Used for intro stroke animation, footer marks, and translucent watermarks.
 */
export function LeafMark({ size = 28, animated = false, className = '' }: { size?: number; animated?: boolean; className?: string }) {
  const reduce = useReducedMotion();
  const draw = animated && !reduce;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Outer pointed Fertileaf silhouette */}
      <motion.path
        d="M20 3C11 12 6 20 6 29C6 36.5 11.5 41.5 18 43.2C17.2 40.5 17.5 37.5 19 35C22.5 29.5 29 27 33 20C34.2 26 32.5 33 27 38.5C23.5 42 19 44.5 16.5 45.5C27.5 44 34 37.5 34 29C34 20 29 12 20 3Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={draw ? { pathLength: 0, opacity: 0.4 } : false}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.68, ease: ease.out }}
      />
      {/* Left inner cupped leaf blade */}
      <motion.path
        d="M18.2 35.5C13 33.8 10 29.5 9.8 24.5C14.2 26 17.5 29.8 18.2 35.5Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        initial={draw ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45, delay: draw ? 0.14 : 0, ease: ease.out }}
      />
      {/* Central botanical circuit traces & core node */}
      <motion.path
        d="M20 31V14M20 24L15 19V16.5M20 24L25 19V16.5M20 28L13.5 23.5V21M20 28L26.5 23.5V21"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={draw ? { pathLength: 0 } : false}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.52, delay: draw ? 0.24 : 0, ease: ease.out }}
      />
      <motion.circle
        cx="20"
        cy="23"
        r="2.4"
        fill="currentColor"
        initial={draw ? { scale: 0, opacity: 0 } : false}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.35, delay: draw ? 0.42 : 0, ease: ease.out }}
      />
      <circle cx="20" cy="12.5" r="1.4" fill="currentColor" />
      <circle cx="15" cy="15.5" r="1.3" fill="currentColor" />
      <circle cx="25" cy="15.5" r="1.3" fill="currentColor" />
    </svg>
  );
}

export function LeafVeinDivider({ className = '' }: { className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0 }}
      whileInView={{ opacity: 1 }}
      viewport={{ once: true, amount: 0.8 }}
      transition={{ duration: 0.6 }}
      className={`flex items-center gap-4 ${className}`}
      aria-hidden="true"
    >
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-leaf-300/70 to-line" />
      <div className="flex items-center gap-1.5 rounded-chip border border-leaf-200 bg-leaf-50/70 px-3 py-1 text-leaf-600 shadow-xs">
        <span className="h-1.5 w-1.5 rounded-full bg-leaf-400" />
        <svg width="24" height="14" viewBox="0 0 24 14" fill="none" className="text-leaf-600">
          <path d="M2 7H22" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M9 7C11 4.2 13.5 2.5 16 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M12 7C14 9.6 16.2 11.2 18.5 11.8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
        <span className="h-1.5 w-1.5 rounded-full bg-leaf-400" />
      </div>
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-leaf-300/70 to-line" />
    </motion.div>
  );
}

export function EmptySproutIllustration() {
  return (
    <svg width="110" height="84" viewBox="0 0 110 84" fill="none" className="mx-auto text-leaf-600" aria-hidden="true">
      <path d="M12 70H98" stroke="#D5E3DA" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M55 70V34" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M55 46C42 44 34 34 34 22C46 22 54 31 55 46Z" fill="#EEF7F1" stroke="currentColor" strokeWidth="1.5" />
      <path d="M55 37C67 35 76 25 76 14C64 14 56 23 55 37Z" fill="#EEF7F1" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}
