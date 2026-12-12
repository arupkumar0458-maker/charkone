import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { spring } from '@/constants/motion'
import { cn } from '@/utils/cn'

/** Segmented control with an animated pill. Give each Tabs on a page a unique `id`. */
export interface TabItem<T extends string> { value: T; label: ReactNode; icon?: ReactNode }
interface Props<T extends string> { tabs: TabItem<T>[]; value: T; onChange: (v: T) => void; id?: string; className?: string }

export default function Tabs<T extends string>({ tabs, value, onChange, id = 'tabs', className }: Props<T>) {
  return (
    <div role="tablist" className={cn('scroll-hide flex gap-1 overflow-x-auto rounded-full bg-white/70 p-1', className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className="relative min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold"
        >
          {value === t.value && <motion.span layoutId={id} transition={spring} className="absolute inset-0 rounded-full bg-saffron-400" />}
          <span className="relative z-10 flex items-center gap-1.5">
            {t.icon}
            {t.label}
          </span>
        </button>
      ))}
    </div>
  )
}
