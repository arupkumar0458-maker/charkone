import { motion } from 'motion/react'
import { spring } from '@/constants/motion'
import { cn } from '@/utils/cn'

export default function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors', checked ? 'bg-leaf-600' : 'bg-ink-300')}
    >
      <motion.span layout transition={spring} className={cn('block h-6 w-6 rounded-full bg-white shadow', checked ? 'ml-auto' : 'ml-0')} />
    </button>
  )
}
