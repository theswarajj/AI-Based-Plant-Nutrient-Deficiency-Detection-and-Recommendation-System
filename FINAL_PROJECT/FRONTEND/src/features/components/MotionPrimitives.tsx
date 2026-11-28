import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { dur, ease } from '@/config/motion';
import { useAppStore } from '@/store/useAppStore';

export function PageReveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: dur.base, ease: ease.out }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  index = 0,
  className = '',
  hoverLift = false,
}: {
  children: ReactNode;
  index?: number;
  className?: string;
  hoverLift?: boolean;
}) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  if (reduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={hoverLift ? { y: -3 } : undefined}
      transition={{
        duration: dur.quick,
        delay: Math.min(index * 0.045, 0.3),
        ease: ease.out,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Shared spring slide-over drawer with blurred botanical backdrop.
 */
export function SlideDrawer({
  open,
  onClose,
  children,
  widthClass = 'w-[480px]',
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  widthClass?: string;
}) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          onClick={onClose}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? undefined : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-ink/30 backdrop-blur-[2px] flex justify-end"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? false : { x: '100%' }}
            animate={{ x: 0 }}
            exit={reduce ? undefined : { x: '100%' }}
            transition={{ duration: 0.3, ease: ease.out }}
            className={`${widthClass} h-full bg-paper border-l border-line p-8 flex flex-col justify-between overflow-y-auto shadow-[0_24px_64px_-16px_rgba(16,40,28,0.28)]`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Shared centered modal dialog with smooth scale + backdrop fade.
 */
export function ModalFrame({
  open,
  onClose,
  children,
  widthClass = 'w-[1060px]',
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  widthClass?: string;
}) {
  const sysReduce = useReducedMotion();
  const appReduce = useAppStore((s) => s.reduceMotion);
  const reduce = Boolean(sysReduce || appReduce);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          onClick={onClose}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduce ? undefined : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] flex items-center justify-center p-10"
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={reduce ? false : { opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.26, ease: ease.out }}
            className={`${widthClass} max-h-[88vh] overflow-y-auto rounded-panel border border-line bg-paper p-8 shadow-[0_28px_72px_-20px_rgba(16,40,28,0.32)]`}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
