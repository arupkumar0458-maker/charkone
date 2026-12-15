import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { AlertTriangle, NotebookPen, Trash2 } from 'lucide-react'
import Qty from '@/components/ui/Qty'
import { VegDot } from '@/components/menu/FoodCard'
import { MAX_ORDER_QTY } from '@/constants/order'
import { useStore } from '@/context/StoreProvider'
import { useUiSound } from '@/hooks/useUiSound'
import { money } from '@/utils/format'
import { lineTotal } from '@/utils/pricing'
import { spring } from '@/constants/motion'
import type { CartLine } from '@/types/domain'

/** One cart line: live dish photo/availability, editable kitchen instruction, qty + remove. */
export default function CartItem({
  line,
  index,
  onRemove,
}: {
  line: CartLine
  index: number
  onRemove: (line: CartLine, index: number) => void
}) {
  const { menu, changeQty, setLineNote } = useStore()
  const { play } = useUiSound()
  const item = menu.find((m) => m.id === line.id)
  const soldOut = Boolean(item?.off)

  const [draft, setDraft] = useState(line.note)
  useEffect(() => setDraft(line.note), [line.note, line.id, line.desc])

  const commitNote = () => {
    const trimmed = draft.trim().slice(0, 120)
    if (trimmed !== line.note) setLineNote(index, trimmed)
    setDraft(trimmed)
  }

  return (
    <motion.li
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40, height: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={spring}
      className="min-w-0 border-b border-saffron-100 p-3 last:border-0 sm:min-h-[10rem] sm:p-4"
    >
      <div className="grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-2.5 gap-y-2 sm:grid-cols-[4rem_minmax(0,1fr)_auto]">
        {item?.img ? (
          <img src={item.img} alt="" loading="lazy" decoding="async" className={`h-14 w-14 rounded-xl object-cover sm:h-16 sm:w-16 ${soldOut ? 'grayscale-[50%]' : ''}`} />
        ) : (
          <div className="grid h-14 w-14 place-items-center rounded-xl bg-saffron-200 text-3xl sm:h-16 sm:w-16" aria-hidden>{item?.emoji ?? '🍽️'}</div>
        )}

        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 break-words text-sm font-semibold leading-snug text-ink-900 sm:text-base">
            {item && <VegDot veg={item.veg} />}
            <span>{line.name}</span>
            {soldOut && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FDE8E6] px-2 py-0.5 text-[11px] font-bold text-[#B42318]">
                <AlertTriangle className="h-3 w-3" aria-hidden /> Sold out
              </span>
            )}
          </p>
          <p className="break-words text-xs leading-snug text-chai-500">{line.desc || 'Regular'}</p>
          <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
            <span className="text-chai-500">{money(line.unit)} each</span>
            <span className="font-display text-sm font-bold text-leaf-600">{money(lineTotal(line))}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => { play('remove'); onRemove(line, index) }}
          aria-label={`Remove ${line.name}`}
          className="grid h-11 w-11 shrink-0 place-items-center self-center justify-self-end rounded-full bg-chili-50 text-chili-600 transition hover:bg-chili-100 active:scale-95 sm:col-start-3"
        >
          <Trash2 className="h-4 w-4" />
        </button>

        <div className="col-span-3 flex flex-wrap items-center gap-2 sm:col-span-3">
          <Qty value={line.qty} onChange={(d) => changeQty(index, d)} label={line.name} />
          <span className="text-[11px] font-medium text-chai-500">max {MAX_ORDER_QTY} per dish</span>
        </div>

        <label className="col-span-3 flex min-w-0 items-center gap-2 sm:col-span-3">
          <NotebookPen className="h-4 w-4 shrink-0 text-violet-600" aria-hidden />
          <span className="sr-only">Special instructions for {line.name}</span>
          <input
            type="text"
            value={draft}
            maxLength={120}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitNote}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur() } }}
            placeholder={item?.hint ?? 'Less spicy, please…'}
            aria-label={`Special instructions for ${line.name}`}
            className="field !min-h-10 flex-1 !rounded-xl !py-2 text-sm"
          />
        </label>
        {soldOut && (
          <p className="col-span-3 text-xs font-semibold text-[#B42318]">
            This dish just sold out. Please remove it to place your order.
          </p>
        )}
      </div>
    </motion.li>
  )
}
