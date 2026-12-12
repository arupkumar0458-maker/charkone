import { Link, useParams } from 'react-router'
import { motion } from 'motion/react'
import BillCard from '@/components/order/BillCard'
import OrderTracker from '@/components/order/OrderTracker'
import Summary from '@/components/order/Summary'
import { buttonClass } from '@/components/ui/Button'
import { money, pad2, timeOf } from '@/utils/format'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'

/** Draws the tick (pathLength is an SVG-only motion value the types do not list for motion.path). */
const DRAW_TICK: object = { initial: { pathLength: 0 }, animate: { pathLength: 1 } }

export default function Confirmed() {
  const { id } = useParams()
  const t = useT()
  const { orders, bills } = useStore()
  const o = orders.find((x) => x.id === id)
  const bill = o && bills.find((b) => b.id === o.billId)

  if (!o) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-white/70 p-10 text-center">
        <h1 className="text-3xl font-bold">Order not found</h1>
        <p className="mb-5 mt-1 text-chai-500">This order isn’t saved on this device.</p>
        <Link to="/menu" className={buttonClass('primary')}>{t('backMenu')}</Link>
      </div>
    )
  }

  const panel = 'overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 shadow-soft'
  const head = 'bg-ink-900 px-5 py-3 font-display text-lg font-bold text-white'
  return (
    <>
      <header className="text-center">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18 }} className="mx-auto mb-3 grid h-24 w-24 place-items-center rounded-full bg-leaf-600 shadow-[0_0_0_12px_rgba(27,127,59,.15)]">
          <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <motion.path d="M5 12.5l4.5 4.5L19 7.5" {...DRAW_TICK} transition={{ delay: 0.25, duration: 0.5 }} />
          </svg>
        </motion.div>
        <h1 className="text-3xl font-bold md:text-4xl">{t('orderOK')}</h1>
        <p className="mt-1 font-semibold">{t('thanks')} ♡</p>
        <p className="text-chai-500">{t('prep')}</p>
      </header>

      <div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_1.2fr]">
        <section className={panel} aria-label={t('orderDet')}>
          <h2 className={head}>{t('orderDet')}</h2>
          <div className="p-5">
            <dl className="mb-3 grid grid-cols-3 gap-2 text-center text-xs">
              <div><dt className="text-chai-500">Order ID</dt><dd className="text-sm font-bold">#{o.id}</dd></div>
              <div><dt className="text-chai-500">{t('table')}</dt><dd className="text-sm font-bold">{pad2(o.table)}</dd></div>
              <div><dt className="text-chai-500">Time</dt><dd className="text-sm font-bold">{timeOf(o.createdAt)}</dd></div>
            </dl>
            <ul className="divide-y divide-saffron-100 border-y border-saffron-100">
              {o.items.map((l, i) => (
                <li key={i} className="flex justify-between gap-3 py-2 text-sm">
                  <span>{l.qty} × {l.name}<small className="block text-chai-500">{l.desc || 'Regular'}{l.note ? ` · 📝 ${l.note}` : ''}</small></span>
                  <b>{money(l.unit * l.qty)}</b>
                </li>
              ))}
            </ul>
            <div className="mt-3"><Summary data={o} /></div>
          </div>
        </section>

        <div className="space-y-5">
          <section className={panel} aria-label={t('track')}>
            <h2 className={head}>{t('track')}</h2>
            <div className="p-5"><OrderTracker order={o} /></div>
          </section>
          {bill && <BillCard bill={bill} />}
        </div>
      </div>

      <p className="mt-8 text-center"><Link to="/menu" className={buttonClass('primary')}>← {t('backMenu')}</Link></p>
    </>
  )
}
