import type { Variants } from 'framer-motion';

export const CIVIX_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const M3_SPRING_SPATIAL = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 28,
  mass: 0.9,
};

export const M3_SPRING_EXPRESSIVE = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 24,
  mass: 0.85,
};

export const M3_SPRING_EFFECTS = {
  type: 'spring' as const,
  stiffness: 520,
  damping: 38,
};

export const pageTransitionVariants: Variants = {
  initial: { opacity: 0, y: 14, scale: 0.992 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      ...M3_SPRING_SPATIAL,
      opacity: { duration: 0.24, ease: CIVIX_EASE },
    },
  },
  exit: {
    opacity: 0,
    y: -8,
    scale: 0.994,
    transition: { duration: 0.18, ease: CIVIX_EASE },
  },
};

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.03,
    },
  },
};

export const fadeUpItem: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      ...M3_SPRING_SPATIAL,
      opacity: { duration: 0.24, ease: CIVIX_EASE },
    },
  },
};

export const modalBackdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: M3_SPRING_EFFECTS },
  exit: { opacity: 0, transition: { duration: 0.16, ease: CIVIX_EASE } },
};

export const modalPanelVariants: Variants = {
  hidden: { opacity: 0, scale: 0.93, y: 18 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: {
      ...M3_SPRING_EXPRESSIVE,
      opacity: { duration: 0.2, ease: CIVIX_EASE },
    },
  },
  exit: {
    opacity: 0,
    scale: 0.95,
    y: 10,
    transition: { duration: 0.16, ease: CIVIX_EASE },
  },
};

export const drawerRightVariants: Variants = {
  hidden: { x: '100%', opacity: 0.7 },
  visible: {
    x: 0,
    opacity: 1,
    transition: {
      ...M3_SPRING_SPATIAL,
      opacity: { duration: 0.22, ease: CIVIX_EASE },
    },
  },
  exit: {
    x: '100%',
    opacity: 0.4,
    transition: { duration: 0.2, ease: CIVIX_EASE },
  },
};
