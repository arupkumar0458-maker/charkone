import type { Transition } from 'motion/react'

export const spring: Transition = { type: 'spring', stiffness: 380, damping: 30 }
export const rise = { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.22, ease: 'easeOut' } } as const

/** Load this image first (hero / banner). Passed as a plain attribute: React 18 has no typed prop for it. */
export const HIGH_PRIORITY = { fetchpriority: 'high' } as Record<string, string>
