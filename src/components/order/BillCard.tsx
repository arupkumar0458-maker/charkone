import { useState } from 'react'
import { Link } from 'react-router'
import { buttonClass } from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import Sheet from '@/components/ui/Sheet'
import { money, pad2, prettyMobile, timeOf } from '@/utils/format'
import { STATUS_TEXT, canSeeBill } from '@/features/billing/billing'
import BillView from '@/components/order/BillView'
import PayPanel from '@/components/order/PayPanel'
import Summary from '@/components/order/Summary'
import type { HydratedBill } from '@/types/domain'

const panel = 'overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 shadow-soft'
const head = 'flex items-center justify-between gap-2 bg-ink-900 px-5 py-3 font-display text-lg font-bold text-white'

/** The customer's running bill: every order so far, the total, and how to pay. */
export default function BillCard({ bill }: { bill: HydratedBill }) {
  const [receipt, setReceipt] = useState(false)
  const paid = bill.status === 'paid'
  if (!canSeeBill(bill)) {
    // Pay at Counter and not paid yet: show what was ordered and the amount due, but not the invoice.
    return (
      <>
        <section className={panel} aria-label="Your orders">
          <h2 className={head}><span>Your orders</span><Badge tone="yellow">{STATUS_TEXT[bill.status]}</Badge></h2>
          <div className="p-5">
            <p className="mb-3 text-xs text-chai-500">Table {pad2(bill.table)}{bill.name ? ` · ${bill.name}` : ''} · {bill.orders.length} {bill.orders.length === 1 ? 'order' : 'orders'}</p>
            <div className="scrollable-content max-h-[260px] overflow-y-auto pr-1">
            <ul className="divide-y divide-saffron-100 border-y border-saffron-100">
              {bill.items.map((l, i) => <li key={i} className="py-2 text-sm">{l.qty} × {l.name}<small className="block text-chai-500">{l.desc || 'Regular'}</small></li>)}
            </ul>
            </div>
            <ul className="mt-2 space-y-0.5 text-xs text-chai-500">
              {bill.orders.map((o) => <li key={o.id}>#{o.id} · {timeOf(o.createdAt)} · {o.status >= 5 ? 'served' : o.status >= 4 ? 'ready' : 'preparing'}</li>)}
            </ul>
            <p className="mt-3 flex items-center justify-between rounded-xl bg-saffron-100 px-3 py-2 font-bold"><span>Amount to pay</span><span className="font-display text-2xl text-leaf-600">{money(bill.total)}</span></p>
            <p className="mt-2 text-xs text-chai-500">Your bill is shown here once the cashier confirms your payment.</p>
          </div>
        </section>
        <section className={panel + ' mt-5'} aria-label="Payment">
          <h2 className={head}>Payment</h2>
          <div className="p-5">
            <PayPanel bill={bill} onReceipt={() => {}} />
            {(bill.status === 'open' || bill.status === 'counter') && <Link to="/menu" className={buttonClass('outline', 'mt-3 w-full')}>+ Order more</Link>}
          </div>
        </section>
      </>
    )
  }
  return (
    <>
      <section className={panel} aria-label="Your bill">
        <h2 className={head}><span>Bill {bill.id.slice(3)}</span><Badge tone={paid ? 'green' : 'yellow'}>{STATUS_TEXT[bill.status]}</Badge></h2>
        <div className="p-5">
          <p className="mb-3 text-xs text-chai-500">Table {pad2(bill.table)}{bill.name ? ` · ${bill.name}` : ''}{bill.mobile ? ` · ${prettyMobile(bill.mobile)}` : ''} · {bill.orders.length} {bill.orders.length === 1 ? 'order' : 'orders'}</p>
          {!paid && <p className="mb-3 rounded-xl border-2 border-dashed border-saffron-500 bg-saffron-100 px-3 py-2 text-center text-xs font-extrabold tracking-wide text-saffron-700">TEMPORARY PAYMENT PROOF – NOT AN OFFICIAL PAID BILL</p>}
          <div className="scrollable-content max-h-[260px] overflow-y-auto pr-1">
          <ul className="divide-y divide-saffron-100 border-y border-saffron-100">
            {bill.items.map((l, i) => (
              <li key={i} className="flex justify-between gap-3 py-2 text-sm">
                <span>{l.qty} × {l.name}<small className="block text-chai-500">{l.desc || 'Regular'}</small></span>
                <b>{money(l.unit * l.qty)}</b>
              </li>
            ))}
          </ul>
          </div>
          <ul className="mt-2 space-y-0.5 text-xs text-chai-500">
            {bill.orders.map((o) => <li key={o.id}>#{o.id} · {timeOf(o.createdAt)} · {o.status >= 5 ? 'served' : o.status >= 4 ? 'ready' : 'preparing'}</li>)}
          </ul>
          <div className="mt-3"><Summary data={bill} /></div>
        </div>
      </section>

      <section className={panel + ' mt-5'} aria-label="Payment">
        <h2 className={head}>Payment</h2>
        <div className="p-5">
          <PayPanel bill={bill} onReceipt={() => setReceipt(true)} />
          {(bill.status === 'open' || bill.status === 'counter') && <Link to="/menu" className={buttonClass('outline', 'mt-3 w-full')}>+ Order more</Link>}
        </div>
      </section>
      <Sheet open={receipt} onClose={() => setReceipt(false)} title="Your bill"><BillView bill={bill} /></Sheet>
    </>
  )
}
