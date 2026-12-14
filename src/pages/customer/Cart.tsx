import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ShoppingBag, Trash2 } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import Qty from '@/components/ui/Qty'
import Summary from '@/components/order/Summary'
import { MENU } from '@/constants/menu'
import { isUnpaid } from '@/features/billing/billing'
import { money, pad2 } from '@/utils/format'
import { lineTotal } from '@/utils/pricing'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'
import { spring } from '@/constants/motion'

export default function Cart() {
  const t = useT()
  const { cart, totals, table, myBill, changeQty, removeLine } = useStore()

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-white/70 p-10 text-center">
        <ShoppingBag className="mx-auto mb-3 h-12 w-12 text-saffron-600" aria-hidden />
        <h1 className="text-3xl font-bold">{t('emptyCart')}</h1>
        <p className="mb-5 mt-1 text-chai-500">Add something delicious from the menu.</p>
        <Link to="/menu" className={buttonClass('primary')}>{t('viewMenu')}</Link>
      </div>
    )
  }

  return (
    <>
      <h1 className="mb-5 text-3xl font-bold sm:text-4xl">{t('yourCart')}</h1>
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        <section className="min-w-0" aria-label="Cart items">
          <ul className="overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 shadow-soft">
            <AnimatePresence initial={false} mode="popLayout">
              {cart.map((l, i) => {
                const m = MENU.find((x) => x.id === l.id)
                return (
                  <motion.li key={`${l.id}|${l.desc}|${l.note}`} layout transition={spring} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} className="grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-2 gap-y-2 border-b border-saffron-100 p-3 last:border-0 sm:flex sm:gap-3 sm:p-4">
                    {m?.img ? <img src={m.img} alt="" loading="lazy" decoding="async" className="row-span-2 h-14 w-14 self-center rounded-xl object-cover sm:h-16 sm:w-16 sm:shrink-0" /> : <div className="row-span-2 grid h-14 w-14 place-items-center self-center rounded-xl bg-saffron-200 text-3xl sm:h-16 sm:w-16 sm:shrink-0" aria-hidden>{m?.emoji}</div>}
                    <div className="col-start-2 row-start-1 min-w-0 self-end sm:flex-1">
                      <p className="break-words text-sm font-semibold leading-snug sm:text-base">{l.name}</p>
                      <p className="break-words text-xs leading-snug text-chai-500">{l.desc || 'Regular'}</p>
                      {l.note && <p className="break-words text-xs leading-snug text-chai-500">📝 {l.note}</p>}
                      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><span className="text-xs text-chai-500">{money(l.unit)} each</span><span className="font-display font-bold text-leaf-600">{money(lineTotal(l))}</span></p>
                    </div>
                    <div className="col-start-2 row-start-2 justify-self-start sm:shrink-0"><Qty value={l.qty} onChange={(d) => changeQty(i, d)} label={l.name} /></div>
                    <button onClick={() => removeLine(i)} aria-label={`Remove ${l.name}`} className="col-start-3 row-span-2 grid h-11 w-11 shrink-0 place-items-center self-center rounded-full bg-chili-50 text-chili-600 hover:bg-chili-100"><Trash2 className="h-4 w-4" /></button>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
          <Link to="/menu" className={buttonClass('outline', 'mt-4')}><ArrowLeft className="h-4 w-4" aria-hidden />{t('cont')}</Link>
        </section>

        <aside className="min-w-0 overflow-hidden rounded-3xl bg-ink-900 shadow-lift lg:sticky lg:top-24" aria-label="Order summary">
          <h2 className="px-5 py-4 text-xl font-bold text-white">Order summary</h2>
          <div className="bg-cream-50 p-5">
            <Summary data={totals} />
            <p className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm"><span>🪑 {t('table')} {pad2(table)}</span><span className="whitespace-nowrap font-semibold text-leaf-600">● Active</span></p>
            {myBill && isUnpaid(myBill) && <p className="mt-3 rounded-xl border border-dashed border-saffron-500 bg-saffron-100 px-3 py-2 text-xs">This will be added to your running bill (so far {money(myBill.total)}).</p>}
            <Link to="/checkout" className={buttonClass('navy', 'mt-4 min-h-12 w-full whitespace-normal px-3 text-center leading-snug')}>Continue to payment →</Link>
          </div>
        </aside>
      </div>
    </>
  )
}
