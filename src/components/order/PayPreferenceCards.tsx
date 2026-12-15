import { motion } from 'motion/react'
import { Banknote, Check, Smartphone, type LucideIcon } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { PayChoice } from './PaymentOptions'

const OPTIONS: { key: PayChoice; Icon: LucideIcon; title: string; desc: string }[] = [
  { key: 'counter', Icon: Banknote, title: 'Pay at Counter', desc: 'Pay your bill directly at the restaurant counter.' },
  { key: 'upi', Icon: Smartphone, title: 'UPI at Counter', desc: 'Pay using any UPI app directly to the cashier.' },
]

/** The two premium payment-preference cards on the Payment Page. Choosing one only records an intention: it never pays the bill. */
export default function PayPreferenceCards({ value, onChange }: { value: PayChoice; onChange: (v: PayChoice) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="How will you pay at the counter?">
      {OPTIONS.map(({ key, Icon, title, desc }) => {
        const selected = value === key
        return (
          <motion.button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(key)}
            whileTap={{ scale: 0.98 }}
            whileHover={{ y: -2 }}
            transition={{ type: 'spring', stiffness: 400, damping: 28 }}
            className={cn(
              'relative flex min-h-24 items-start gap-3 rounded-3xl border-2 p-4 text-left transition-colors',
              selected
                ? 'border-gold bg-white shadow-lift'
                : 'border-saffron-200 bg-white/60 hover:border-saffron-300 hover:bg-white',
            )}
          >
            <span className={cn('grid h-12 w-12 shrink-0 place-items-center rounded-2xl', selected ? 'bg-gold text-ink-900' : 'bg-saffron-100 text-ink-700')}>
              <Icon className="h-6 w-6" aria-hidden />
            </span>
            <span className="min-w-0">
              <b className="block font-display text-base">{title}</b>
              <small className="mt-0.5 block text-sm leading-snug text-chai-500">{desc}</small>
            </span>
            {selected && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-leaf-600 text-white"
                aria-hidden
              >
                <Check className="h-4 w-4" strokeWidth={3} />
              </motion.span>
            )}
          </motion.button>
        )
      })}
    </div>
  )
}
