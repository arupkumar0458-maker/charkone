import type { ReactNode } from 'react'
import { motion } from 'motion/react'

/** Fade-and-rise when scrolled into view (runs once). */
interface Props { children: ReactNode; delay?: number; className?: string; as?: 'div' | 'section' | 'li' | 'article' }

export default function Reveal({ children, delay = 0, className, as = 'div' }: Props) {
  const Tag = motion[as] as typeof motion.div
  return (
    <Tag className={className} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.5, delay, ease: 'easeOut' }}>
      {children}
    </Tag>
  )
}
