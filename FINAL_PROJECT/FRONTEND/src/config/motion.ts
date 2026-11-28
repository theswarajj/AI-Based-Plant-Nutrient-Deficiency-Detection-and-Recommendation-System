export const ease = {
  out: [0.22, 1, 0.36, 1],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const dur = {
  instant: 0.12,
  quick: 0.22,
  base: 0.38,
  slow: 0.7,
  story: 1.4,
} as const;

export const spring = {
  type: 'spring',
  stiffness: 260,
  damping: 28,
} as const;
