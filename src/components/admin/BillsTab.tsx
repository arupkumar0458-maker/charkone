import { useState } from 'react'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Sheet from '@/components/ui/Sheet'
import BillView from '@/components/order/BillView'
import { STATUS_TEXT } from '@/features/billing/billing'
import type { HydratedBill } from '@/types/domain'
import { dateOf, money, pad2, prettyMobile, timeOf } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'

export default function BillsTab() {
  const { bills } = useStore()
  const [open, setOpen] = useState<HydratedBill | null>(null)
  const list = [...bills].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  return (
    <>
      <div className="overflow-x-auto rounded-2xl border border-saffron-200 bg-cream-50">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-saffron-100 text-xs uppercase"><tr>{['Bill', 'Opened', 'Table', 'Customer', 'Orders', 'Total', 'Status', ''].map((h) => <th key={h} scope="col" className="p-3">{h}</th>)}</tr></thead>
          <tbody>
            {list.map((b) => (
              <tr key={b.id} className="border-t border-saffron-200">
                <td className="p-3 font-semibold">{b.id.slice(3)}</td><td className="p-3">{dateOf(b.createdAt)} {timeOf(b.createdAt)}</td><td className="p-3">{pad2(b.table)}</td>
                <td className="p-3">{b.name && b.mobile ? `${b.name} · ${prettyMobile(b.mobile)}` : 'Walk-in'}</td><td className="p-3">{b.orders.length}</td><td className="p-3">{money(b.total)}</td>
                <td className="p-3"><Badge tone={b.status === 'paid' ? 'green' : b.status === 'open' ? 'gray' : 'yellow'}>{b.status === 'paid' ? `Paid · ${b.payMethod}` : STATUS_TEXT[b.status]}</Badge></td>
                <td className="p-3 text-right"><Button variant="ghost" onClick={() => setOpen(b)}>Bill</Button></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={8} className="p-8 text-center text-chai-500">No bills yet. Use Settings to load demo data.</td></tr>}
          </tbody>
        </table>
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title="Bill">{open && <BillView bill={bills.find((x) => x.id === open.id) || open} />}</Sheet>
    </>
  )
}
