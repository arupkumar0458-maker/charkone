import { motion } from 'motion/react'
import { Check } from 'lucide-react'
import { STEPS, STEPS_BN } from '@/constants/menu'
import { cn } from '@/utils/cn'
import { timeOf } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import type { Order } from '@/types/domain'

/** 5-step live tracker. `status` = number of completed steps (2 = placed + confirmed). */
export default function OrderTracker({ order }: { order: Order }) {
  const { lang } = useStore()
  const labels = lang === 'bn' ? STEPS_BN : STEPS
  const fill = Math.min(order.status, 4) / 4
  return (
    <ol className="relative grid grid-cols-5 gap-1 text-center" aria-label="Order progress">
      <div className="absolute left-[10%] right-[10%] top-5 h-1 rounded-full bg-ink-300/40" aria-hidden>
        <motion.div className="h-full origin-left rounded-full bg-leaf-600" initial={{ scaleX: 0 }} animate={{ scaleX: fill }} transition={{ duration: 0.8, ease: 'easeOut' }} />
      </div>
      {labels.map((label, i) => {
        const done = i < order.status
        const current = i === order.status
        return (
          <li key={label} className="relative flex flex-col items-center" aria-current={current ? 'step' : undefined}>
            <span className={cn('grid h-10 w-10 place-items-center rounded-full text-sm font-bold text-white transition-colors', done ? 'bg-leaf-600' : current ? 'animate-ring bg-saffron-400 text-ink-900' : 'bg-ink-300')}>
              {done ? <Check className="h-5 w-5" aria-hidden /> : i + 1}
            </span>
            <span className="mt-2 text-[11px] font-bold leading-tight sm:text-xs">{label}</span>
            <span className={cn('mt-0.5 text-[10px] font-semibold sm:text-[11px]', done ? 'text-leaf-600' : current ? 'text-saffron-600' : 'text-chai-500')}>
              {done ? timeOf(order.times[i]) : current ? 'In progress' : 'Pending'}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
