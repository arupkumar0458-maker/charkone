import { useState } from 'react'
import Button from '@/components/ui/Button'
import Sheet from '@/components/ui/Sheet'
import BillView from '@/components/order/BillView'
import { STATUS_TEXT } from '@/features/billing/billing'
import type { HydratedBill } from '@/types/domain'
import { dateOf, money, prettyMobile } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'

const card = 'rounded-2xl border border-saffron-200 bg-cream-50 p-4'

export default function CustomersTab() {
  const { accounts, bills } = useStore()
  const [selId, setSelId] = useState<string | null>(null)
  const [bill, setBill] = useState<HydratedBill | null>(null)
  const list = Object.values(accounts).map((a) => {
    const mine = bills.filter((x) => x.mobile === a.mobile).sort((x, y) => y.createdAt.localeCompare(x.createdAt))
    return { ...a, mine, spent: mine.filter((x) => x.status === 'paid').reduce((t, x) => t + (x.paidTotal ?? x.total), 0) }
  }).sort((a, b) => b.spent - a.spent)
  const sel = list.find((a) => a.mobile === selId)
  return (
    <>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((a) => (
          <li key={a.mobile}><button onClick={() => setSelId(a.mobile)} className={`${card} w-full text-left transition hover:shadow-lift focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink-900`}>
            <b>{a.name}</b><p className="text-xs text-chai-500">{prettyMobile(a.mobile)}</p>
            <p className="mt-2 text-sm">{a.mine.length} bills · <b className="text-leaf-600">{money(a.spent)}</b></p>
          </button></li>
        ))}
        {!list.length && <li className="col-span-full rounded-2xl bg-white/60 p-10 text-center text-chai-500">No customer profiles yet. They are created when a customer orders with a name and number, or the counter adds one.</li>}
      </ul>
      <Sheet open={!!sel} onClose={() => setSelId(null)} title={sel?.name || ''}>
        {sel && (
          <div className="space-y-2">
            <p className="text-sm text-chai-500">{prettyMobile(sel.mobile)} · since {dateOf(sel.created)} · {sel.visits} paid visits</p>
            {sel.mine.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-xl bg-white/70 p-3 text-sm"><span>{dateOf(b.createdAt)} · {money(b.total)} · {STATUS_TEXT[b.status]}</span><Button variant="ghost" onClick={() => setBill(b)}>Bill</Button></div>
            ))}
            {!sel.mine.length && <p className="text-sm text-chai-500">No bills.</p>}
          </div>
        )}
      </Sheet>
      <Sheet open={!!bill} onClose={() => setBill(null)} title="Bill">{bill && <BillView bill={bills.find((x) => x.id === bill.id) || bill} />}</Sheet>
    </>
  )
}
