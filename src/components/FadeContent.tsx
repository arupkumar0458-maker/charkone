import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'

export interface FadeContentProps {
  children: ReactNode
  blur?: boolean
  duration?: number
  delay?: number
  yOffset?: number
  className?: string
  immediate?: boolean
}

/**
 * Scroll- or mount-triggered fade entrance with optional subtle blur and rise.
 * Respects `prefers-reduced-motion`.
 */
export default function FadeContent({
  children,
  blur = false,
  duration = 0.45,
  delay = 0,
  yOffset = 14,
  className = '',
  immediate = false,
}: FadeContentProps) {
  const reduced = useReducedMotion()

  if (reduced) {
    return <div className={className}>{children}</div>
  }

  const initial = {
    opacity: 0,
    y: yOffset,
    ...(blur ? { filter: 'blur(6px)' } : {}),
  }

  const target = {
    opacity: 1,
    y: 0,
    ...(blur ? { filter: 'blur(0px)' } : {}),
  }

  return (
    <motion.div
      className={className}
      initial={initial}
      {...(immediate
        ? { animate: target }
        : { whileInView: target, viewport: { once: true, amount: 0.08 } })}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
