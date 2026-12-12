import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus } from 'lucide-react'

export default function Qty({ value, onChange, label = 'item' }: { value: number; onChange: (delta: number) => void; label?: string }) {
  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-saffron-400 text-ink-900 transition hover:bg-saffron-300 active:scale-95'
  return (
    <div className="inline-flex items-center gap-2">
      <button type="button" className={btn} onClick={() => onChange(-1)} aria-label={`Decrease ${label}`}><Minus className="h-4 w-4" /></button>
      <span className="relative grid h-8 w-8 place-items-center overflow-hidden text-center font-bold" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={value} initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.15 }}>{value}</motion.span>
        </AnimatePresence>
      </span>
      <button type="button" className={btn} onClick={() => onChange(1)} aria-label={`Increase ${label}`}><Plus className="h-4 w-4" /></button>
    </div>
  )
}
