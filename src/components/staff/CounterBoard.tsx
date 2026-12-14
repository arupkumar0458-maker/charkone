import { useState, type FormEvent } from 'react'
import { Gift, User } from 'lucide-react'
import BillView from '@/components/order/BillView'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import Sheet from '@/components/ui/Sheet'
import { STAMPS_FOR_REWARD, STATUS_TEXT, STATUS_TONE, isUnpaid, stampInfo } from '@/features/billing/billing'
import { useStore } from '@/context/StoreProvider'
import { minutesSince, money, pad2, prettyMobile, timeOf } from '@/utils/format'
import type { BillStatus, HydratedBill, PayMethod } from '@/types/domain'
import { card, emptyBox } from './styles'

function AttachForm({ bill, onDone }: { bill: HydratedBill; onDone: () => void }) {
  const { attachCustomer, toast } = useStore()
  const [name, setName] = useState('')
  const [mobile, setMobile] = useState('')
  const [err, setErr] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const r = attachCustomer(bill.id, { name, mobile })
    if (!r.ok) return setErr(r.error)
    toast('Customer profile saved')
    onDone()
  }
  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-3 border-t border-dashed border-saffron-300 pt-3">
      <p className="text-xs text-chai-500">Walk-in customer. Enter name and mobile to create their profile; this bill and its history will be saved to it.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Mobile" inputMode="numeric" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} />
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {err && <p role="alert" className="text-sm font-semibold text-chili-600">{err}</p>}
      <Button type="submit" variant="navy" className="w-full">Save customer</Button>
    </form>
  )
}

function BillCardStaff({ b, onView }: { b: HydratedBill; onView: (b: HydratedBill) => void }) {
  const { settleBill, rejectUpi, redeemStamp, accounts, toast } = useStore()
  const acc = b.mobile ? accounts[b.mobile] : undefined
  const st = acc ? stampInfo(acc) : null
  const [attach, setAttach] = useState(false)
  const [method, setMethod] = useState<PayMethod>('Cash')
  const [paying, setPaying] = useState(false)
  const pay = async (m: PayMethod) => {
    if (paying) return
    setPaying(true)
    const result = await settleBill(b.id, m)
    setPaying(false)
    if (result.ok) toast(`Bill ${b.id.slice(3)} paid · ${m}`)
    else toast(result.error)
  }
  const hot = b.status === 'counter' || b.status === 'upi_pending'
  return (
    <li className={`${card} ${hot ? 'ring-2 ring-saffron-400' : ''}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <b className="font-display text-xl">Table {pad2(b.table)}</b>
          <p className="text-xs text-chai-500">Bill {b.id.slice(3)} · {b.orders.length} {b.orders.length === 1 ? 'order' : 'orders'} · since {timeOf(b.createdAt)} ({minutesSince(b.createdAt)} min)</p>
        </div>
        <Badge tone={STATUS_TONE[b.status]}>{STATUS_TEXT[b.status]}</Badge>
      </div>
      {b.mobile ? (
        <p className="mt-2 flex items-center gap-2 rounded-xl bg-white/70 px-3 py-2 text-sm"><User className="h-4 w-4 text-ink-500" aria-hidden /><b>{b.name}</b><span className="text-chai-500">{prettyMobile(b.mobile)}</span></p>
      ) : (
        <p className="mt-2 text-sm text-chai-500">Walk-in (no name / number)</p>
      )}
      {st && b.mobile && (st.ready ? (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-leaf-50 p-2 text-xs font-bold text-leaf-600">
          <span className="flex items-center gap-1.5"><Gift className="h-4 w-4" aria-hidden />Stamp card full: free chai due</span>
          <Button variant="success" className="min-h-9 px-3 py-1 text-xs" onClick={() => { redeemStamp(b.mobile as string); toast('Free chai marked as given') }}>Free chai given</Button>
        </div>
      ) : <p className="mt-1 text-xs text-chai-500">Stamp card {st.stamps}/{STAMPS_FOR_REWARD}</p>)}
      <ul className="my-3 space-y-0.5 text-sm">{b.items.map((l, i) => <li key={i} className="flex justify-between gap-2"><span>{l.qty}× {l.name}{l.desc ? <span className="text-chai-500"> ({l.desc})</span> : null}</span><span>{money(l.unit * l.qty)}</span></li>)}</ul>
      <p className="flex justify-between border-t border-dashed border-saffron-300 pt-2 text-lg font-bold"><span>Total (incl. GST)</span><span className="font-display text-leaf-600">{money(b.total)}</span></p>

      {b.status === 'upi_pending' && (
        <p className="mt-2 rounded-xl bg-saffron-100 p-2 text-xs">Customer says paid <b>{money(b.upiAmount ?? b.total)}</b> by UPI{b.upiRef ? ` · ref ${b.upiRef}` : ''}. Check your UPI app, then confirm.</p>
      )}
      {b.status === 'counter' && <p className="mt-2 rounded-xl bg-chili-50 p-2 text-xs font-semibold text-chili-600">Customer is coming to pay at the counter.</p>}

      <div className="mt-3 grid gap-2">
        {b.status === 'upi_pending' ? (
          <div className="flex gap-2"><Button variant="success" className="flex-1" loading={paying} onClick={() => void pay('UPI')}>UPI received</Button><Button variant="danger" className="flex-1" onClick={() => rejectUpi(b.id)}>Not received</Button></div>
        ) : (
          <div className="flex gap-2">
            <select aria-label="Payment received as" value={method} onChange={(e) => setMethod(e.target.value as PayMethod)} className="field !w-auto"><option>Cash</option><option>UPI</option></select>
            <Button variant="success" className="flex-1" loading={paying} onClick={() => void pay(method)}>Received · close bill</Button>
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={() => onView(b)}>View bill</Button>
          {!b.mobile && !attach && <Button variant="outline" className="flex-1" onClick={() => setAttach(true)}>Add customer</Button>}
        </div>
      </div>
      {attach && !b.mobile && <AttachForm bill={b} onDone={() => setAttach(false)} />}
    </li>
  )
}

const rank: Record<BillStatus, number> = { counter: 0, upi_pending: 1, open: 2, paid: 3 }

/** Counter: collect Cash / UPI and close bills. Closing a bill does not free the table (see Tables). */
export default function CounterBoard() {
  const { bills } = useStore()
  const [receipt, setReceipt] = useState<HydratedBill | null>(null)
  const live = bills.filter((b) => isUnpaid(b)).sort((a, b) => rank[a.status] - rank[b.status] || a.createdAt.localeCompare(b.createdAt))
  const waiting = live.filter((b) => b.status !== 'open') // customer chose a way to pay: counter or UPI
  const notYet = live.filter((b) => b.status === 'open') // no payment chosen yet
  const due = live.reduce((a, b) => a + b.total, 0)
  const done = bills.filter((b) => b.status === 'paid').sort((a, b) => (b.paidAt || '').localeCompare(a.paidAt || '')).slice(0, 12)
  const list = (arr: HydratedBill[]) => <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{arr.map((b) => <BillCardStaff key={b.id} b={b} onView={setReceipt} />)}</ul>
  return (
    <>
      <p className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3 ${live.length ? 'bg-chili-50 text-chili-600' : 'bg-leaf-50 text-leaf-600'}`}>
        <b className="text-lg">{live.length ? `${live.length} ${live.length === 1 ? 'bill' : 'bills'} not paid yet` : 'Every bill is paid'}</b>
        {live.length > 0 && <span className="font-display text-2xl font-bold">{money(due)} to collect</span>}
      </p>
      {waiting.length > 0 && (<><h2 className="mb-2 text-xl font-bold">Waiting for you to confirm payment ({waiting.length})</h2>{list(waiting)}</>)}
      {notYet.length > 0 && (<><h2 className="mb-2 mt-6 text-xl font-bold">Ordered, no payment chosen yet ({notYet.length})</h2>{list(notYet)}</>)}
      {!live.length && <p className={emptyBox}>No open bills.</p>}
      {done.length > 0 && (
        <>
          <h2 className="mb-2 mt-8 text-xl font-bold">Recently paid</h2>
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {done.map((b) => (
              <li key={b.id} className={`${card} flex items-center justify-between gap-2`}>
                <div><b>Table {pad2(b.table)} · {money(b.total)}</b><p className="text-xs text-chai-500">{b.name || 'Walk-in'} · {b.payMethod} · {timeOf(b.paidAt ?? b.createdAt)}</p></div>
                <Button variant="ghost" onClick={() => setReceipt(b)}>Receipt</Button>
              </li>
            ))}
          </ul>
        </>
      )}
      <Sheet open={!!receipt} onClose={() => setReceipt(null)} title="Bill">{receipt && <BillView bill={bills.find((x) => x.id === receipt.id) || receipt} />}</Sheet>
    </>
  )
}
