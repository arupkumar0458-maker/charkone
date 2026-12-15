import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { MAX_ORDER_QTY } from '@/constants/order'
import { useUiSound } from '@/hooks/useUiSound'

export default function Qty({ value, onChange, label = 'item' }: { value: number; onChange: (delta: number) => void; label?: string }) {
  const [draft, setDraft] = useState(String(value))
  const { play } = useUiSound()
  useEffect(() => setDraft(String(value)), [value])
  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-saffron-400 text-ink-900 transition hover:bg-saffron-300 active:scale-95'
  const step = (delta: number) => { play(delta < 0 && value <= 1 ? 'remove' : 'click'); onChange(delta) }
  return (
    <div className="inline-flex items-center gap-2">
      <button type="button" className={btn} onClick={() => step(-1)} aria-label={`Decrease ${label}`}><Minus className="h-4 w-4" /></button>
      <span className="relative grid h-11 w-10 place-items-center overflow-hidden text-center font-bold" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.input type="number" min={1} max={MAX_ORDER_QTY} value={draft} aria-label={`${label} quantity`} onChange={(e) => {
            const raw = e.target.value
            setDraft(raw)
            const next = Number(raw)
            if (raw && Number.isInteger(next) && next >= 1 && next <= MAX_ORDER_QTY) onChange(next - value)
          }} onBlur={() => {
            const next = Number(draft)
            if (!Number.isInteger(next) || next < 1 || next > MAX_ORDER_QTY) setDraft(String(value))
          }} className="w-10 appearance-none bg-transparent text-center font-bold outline-none" initial={{ y: 12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -12, opacity: 0 }} transition={{ duration: 0.15 }} />
        </AnimatePresence>
      </span>
      <button type="button" className={btn} onClick={() => step(1)} aria-label={`Increase ${label}`}><Plus className="h-4 w-4" /></button>
    </div>
  )
}
