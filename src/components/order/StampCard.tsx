import { Coffee, Gift } from 'lucide-react'
import { STAMPS_FOR_REWARD, stampInfo } from '@/features/billing/billing'
import { cn } from '@/utils/cn'
import type { Account } from '@/types/domain'

/** Loyalty stamp card: one stamp per paid visit, the 10th visit earns a free chai. */
export default function StampCard({ acc, className }: { acc: Account; className?: string }) {
  const { stamps, ready, redeemed } = stampInfo(acc)
  return (
    <section className={cn('mt-6 rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft', className)} aria-label="Stamp card">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold"><Gift className="h-5 w-5 text-saffron-600" aria-hidden />Chai stamp card</h2>
        <span className="text-sm font-semibold text-chai-500">{ready ? 'Card full!' : `${stamps} of ${STAMPS_FOR_REWARD}`}</span>
      </div>
      <ol className="grid grid-cols-5 gap-2" aria-label={`${stamps} of ${STAMPS_FOR_REWARD} stamps`}>
        {Array.from({ length: STAMPS_FOR_REWARD }, (_, i) => (
          <li key={i} className={cn('grid aspect-square place-items-center rounded-full border-2', i < stamps ? 'border-saffron-400 bg-saffron-400 text-ink-900' : 'border-dashed border-saffron-300 text-saffron-300')}>
            {i === STAMPS_FOR_REWARD - 1 ? <Gift className="h-5 w-5" aria-hidden /> : <Coffee className="h-5 w-5" aria-hidden />}
          </li>
        ))}
      </ol>
      <p className={cn('mt-3 rounded-xl p-2 text-center text-sm', ready ? 'bg-leaf-50 font-bold text-leaf-600' : 'text-chai-500')}>
        {ready ? 'Your free chai is ready. Show this card at the counter!' : `Every paid visit adds a stamp. ${STAMPS_FOR_REWARD - stamps} more for a free chai.`}
      </p>
      {redeemed > 0 && <p className="mt-1 text-center text-xs text-chai-500">Free chai enjoyed: {redeemed}×</p>}
    </section>
  )
}
