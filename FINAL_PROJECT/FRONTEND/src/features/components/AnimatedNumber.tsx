import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useAppStore } from '@/store/useAppStore';

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}

/**
 * Purpose: Smoothly rolls numerical readouts (confidence %, kg doses, operational counts)
 * with tabular-nums alignment and instant snap under reduced-motion preferences.
 */
export function AnimatedNumber({
  value,
  decimals = 1,
  suffix = '',
  prefix = '',
  className = '',
}: AnimatedNumberProps) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  const [display, setDisplay] = useState(value);

  useEffect(() => {
    if (reduce) {
      setDisplay(value);
      return;
    }
    const startVal = display;
    const diff = value - startVal;
    if (Math.abs(diff) < 0.0001) {
      setDisplay(value);
      return;
    }
    const duration = 520;
    const t0 = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(startVal + diff * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, reduce]);

  const formatted = display.toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
