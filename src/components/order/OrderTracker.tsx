import { motion, useReducedMotion } from 'motion/react'
import { BadgeCheck, BellRing, Check, ChefHat, MapPin, Receipt, UtensilsCrossed, type LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'
import { timeOf } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import type { Order } from '@/types/domain'

type Stage = { en: string; bn: string; icon: LucideIcon; at?: string; done: boolean; started: boolean }

/**
 * Live order timeline built only from backend timestamps:
 * Received = times[0] (placement), Accepted = times[1] (backend confirms at placement),
 * Preparing = prepAt, Ready = times[3] (status 4), Served = times[4] (status 5).
 * Nothing is marked complete without its backend timestamp/status.
 */
export default function OrderTracker({ order }: { order: Order }) {
  const { lang } = useStore()
  const reduced = useReducedMotion()
  const bn = lang === 'bn'
  const stages: Stage[] = [
    { en: 'Received', bn: 'প্রাপ্ত', icon: Receipt, at: order.times[0] || order.createdAt, done: true, started: true },
    { en: 'Accepted', bn: 'গৃহীত', icon: BadgeCheck, at: order.times[1], done: !!order.times[1], started: !!order.times[1] },
    { en: 'Preparing', bn: 'প্রস্তুত হচ্ছে', icon: ChefHat, at: order.prepAt, done: order.status >= 4, started: !!order.prepAt },
    { en: 'Ready', bn: 'প্রস্তুত', icon: BellRing, at: order.times[3], done: order.status >= 4, started: order.status >= 4 },
    { en: 'Served', bn: 'পরিবেশিত', icon: UtensilsCrossed, at: order.times[4], done: order.status >= 5, started: order.status >= 5 },
  ]
  const currentIdx = stages.findIndex((s) => !s.done)
  const fill = !order.cancelledAt && currentIdx === -1 ? 1 : currentIdx === -1 ? 1 : currentIdx / (stages.length - 1)
  const showShimmer = !reduced && !order.cancelledAt && currentIdx !== -1

  return (
    <div className="relative">
      {/* Decorative watermark */}
      <span aria-hidden className="pointer-events-none absolute -right-6 top-1/2 hidden -translate-y-1/2 rotate-12 text-ink-900/[0.05] sm:block">
        <ChefHat className="h-40 w-40" strokeWidth={1} />
      </span>
      {/* Decorative dashed journey route behind the nodes (desktop) */}
      <svg aria-hidden viewBox="0 0 800 40" preserveAspectRatio="none" className="absolute left-[10%] top-0 hidden h-10 w-[80%] sm:block">
        <path d="M0,20 C150,4 250,36 400,20 C550,4 650,36 800,20" fill="none" stroke="#F47700" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" strokeDasharray="0.1 11" />
        <circle cx="0" cy="20" r="4" fill="#FFC629" />
        <circle cx="800" cy="20" r="4" fill="#F47700" />
      </svg>
    <ol className="relative flex flex-col gap-5 sm:grid sm:grid-cols-5 sm:gap-1 sm:text-center" aria-label="Order progress">
      {/* Vertical connector (mobile) */}
      <div className="absolute bottom-5 left-5 top-5 w-1 rounded-full bg-ink-300/40 sm:hidden" aria-hidden>
        <motion.div className="relative h-full w-full origin-top overflow-hidden rounded-full bg-gold" initial={{ scaleY: 0 }} animate={{ scaleY: reduced ? 1 : fill }} transition={{ duration: 0.8, ease: 'easeOut' }}>
          {showShimmer && <motion.span aria-hidden className="absolute inset-x-0 h-10 bg-gradient-to-b from-transparent via-white/50 to-transparent" animate={{ top: ['-2.5rem', '100%'] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} />}
        </motion.div>
      </div>
      {/* Horizontal connector (desktop) */}
      <div className="absolute left-[10%] right-[10%] top-5 hidden h-1 rounded-full bg-ink-300/40 sm:block" aria-hidden>
        <motion.div className="relative h-full origin-left overflow-hidden rounded-full bg-gold" initial={{ scaleX: 0 }} animate={{ scaleX: reduced ? 1 : fill }} transition={{ duration: 0.8, ease: 'easeOut' }}>
          {showShimmer && <motion.span aria-hidden className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/50 to-transparent" animate={{ left: ['-4rem', '100%'] }} transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }} />}
        </motion.div>
      </div>
      {stages.map((s, i) => {
        const current = i === currentIdx && !order.cancelledAt
        const Icon = s.icon
        const statusText = s.done
          ? (s.at ? timeOf(s.at) : 'Done')
          : current
            ? (s.started ? 'In progress' : s.en === 'Preparing' ? 'Awaiting kitchen' : 'In progress')
            : 'Pending'
        return (
          <li key={s.en} className="relative flex items-center gap-3 sm:flex-col sm:gap-0" aria-current={current ? 'step' : undefined}>
            <motion.span
              className={cn(
                'relative grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors',
                s.done && 'bg-gold text-ink-900 shadow-[0_6px_16px_-6px_rgba(255,198,41,0.9)] ring-4 ring-gold/25',
                current && 'bg-navy text-white ring-[3px] ring-gold',
                !s.done && !current && 'border-2 border-dashed border-ink-300/80 bg-ink-300/50 text-ink-700',
              )}
              animate={current && !reduced ? { scale: [1, 1.08, 1] } : { scale: 1 }}
              transition={current && !reduced ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.3 }}
              aria-hidden
            >
              {current && !reduced && (
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-full border-[3px] border-gold"
                  animate={{ opacity: [0.7, 0], scale: [1, 1.7] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                />
              )}
              {s.done ? (
                <motion.span initial={reduced ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15 + i * 0.1, duration: 0.35, ease: 'easeOut' }} className="grid place-items-center">
                  <Check className="h-5 w-5" strokeWidth={3} />
                </motion.span>
              ) : current && !reduced && s.en === 'Ready' ? (
                <motion.span animate={{ rotate: [0, -14, 10, -6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} className="grid place-items-center">
                  <Icon className="h-5 w-5" />
                </motion.span>
              ) : current && !reduced && s.en === 'Served' ? (
                <motion.span animate={{ rotate: [0, 5, -5, 0] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} className="grid place-items-center">
                  <Icon className="h-5 w-5" />
                </motion.span>
              ) : (
                <Icon className="h-5 w-5" />
              )}
              {current && s.started && s.en === 'Preparing' && !reduced && (
                <span aria-hidden className="absolute -top-3.5 left-1/2 flex -translate-x-1/2 items-end gap-1">
                  {[0, 1, 2].map((w) => (
                    <motion.span key={w} className="block w-1 rounded-full bg-saffron-400" animate={{ height: [4, 11, 4], opacity: [0, 0.9, 0], y: [2, -4, 2] }} transition={{ duration: 1.6, delay: w * 0.25, repeat: Infinity, ease: 'easeInOut' }} style={{ height: 6 }} />
                  ))}
                </span>
              )}
              {i === stages.length - 1 && (
                <span aria-hidden className={cn('absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full text-white shadow', s.done ? 'bg-saffron-600' : 'bg-ink-300')}>
                  <MapPin className="h-3 w-3" strokeWidth={2.5} />
                </span>
              )}
            </motion.span>
            <span className="min-w-0 sm:mt-2">
              <span className={cn('relative block truncate pb-1 text-xs font-bold leading-tight sm:text-sm', s.done ? 'text-ink-900' : current ? 'text-navy' : 'text-chai-500')}>
                {bn ? s.bn : s.en}
                {current && <span aria-hidden className="absolute bottom-0 left-0 h-[3px] w-8 rounded-full bg-gold sm:left-1/2 sm:-translate-x-1/2" />}
              </span>
              <span className={cn('mt-0.5 block text-[11px] font-semibold sm:text-xs', s.done ? 'text-ink-700' : current ? 'text-saffron-600' : 'text-chai-500')}>{statusText}</span>
            </span>
          </li>
        )
      })}
    </ol>
    </div>
  )
}
