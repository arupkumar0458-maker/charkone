import { money } from '@/utils/format'
import { useT } from '@/hooks/useT'
import type { Totals } from '@/types/domain'

/** Subtotal / GST / grand total block. Accepts cart totals or a bill. */
export default function Summary({ data, split = false }: { data: Totals; split?: boolean }) {
  const t = useT()
  const row = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-1.5 text-sm'
  return (
    <div>
      <div className={row}><span>{t('subtotal')}</span><b>{money(data.sub)}</b></div>
      {split ? (
        <>
          <div className={row}><span>CGST (2.5%)</span><b>{money(data.cgst)}</b></div>
          <div className={row}><span>SGST (2.5%)</span><b>{money(data.sgst)}</b></div>
        </>
      ) : (
        <div className={row}><span>{t('gst')}</span><b>{money(data.gst)}</b></div>
      )}
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-saffron-400 px-3 py-3 text-base font-extrabold sm:px-4 sm:text-lg">
        <span className="min-w-0">{t('grand')}</span><span className="whitespace-nowrap text-right font-display">{money(data.total)}</span>
      </div>
    </div>
  )
}
