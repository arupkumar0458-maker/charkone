import { useState } from 'react'
import { Download } from 'lucide-react'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import { STATUS_TEXT } from '@/features/billing/billing'
import { downloadCsv } from '@/utils/csv'
import { dateOf, dayKey, timeOf } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'

const card = 'rounded-2xl border border-saffron-200 bg-cream-50 p-4'

const RANGES = [['today', 'Today'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['all', 'All time']] as const
const inRange = (iso: string, r: string) => r === 'all' || (r === 'today' ? dayKey(new Date(iso)) === dayKey() : Date.now() - new Date(iso).getTime() <= Number(r) * 86400000)

export default function Reports() {
  const { bills, orders, toast } = useStore()
  const [range, setRange] = useState('today')
  const stamp = new Date().toISOString().slice(0, 10)
  const billsCsv = () => {
    const rows = bills.filter((b) => inRange(b.createdAt, range)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    if (!rows.length) { toast('No bills in this period'); return }
    downloadCsv(`restocafe-bills-${range}-${stamp}.csv`, [
      ['Bill no', 'Date', 'Time', 'Table', 'Customer', 'Mobile', 'Items', 'Subtotal', 'CGST', 'SGST', 'Total', 'Status', 'Paid by', 'Paid at'],
      ...rows.map((b) => [b.id, dateOf(b.createdAt), timeOf(b.createdAt), b.table, b.name || '', b.mobile || '', b.items.map((l) => `${l.qty}x ${l.name}`).join('; '), b.sub, b.cgst, b.sgst, b.total, STATUS_TEXT[b.status], b.payMethod || '', b.paidAt ? `${dateOf(b.paidAt)} ${timeOf(b.paidAt)}` : '']),
    ])
  }
  const itemsCsv = () => {
    const map: Record<string, { qty: number; amount: number }> = {}
    orders.filter((o) => inRange(o.createdAt, range)).forEach((o) => o.items.forEach((l) => {
      const k = l.name
      map[k] = map[k] || { qty: 0, amount: 0 }
      map[k].qty += l.qty
      map[k].amount += l.unit * l.qty
    }))
    const rows = Object.entries(map).sort((a, b) => b[1].qty - a[1].qty)
    if (!rows.length) { toast('No orders in this period'); return }
    downloadCsv(`restocafe-item-sales-${range}-${stamp}.csv`, [['Item', 'Quantity sold', 'Sales before GST'], ...rows.map(([n, v]) => [n, v.qty, v.amount])])
  }
  return (
    <section className={card}>
      <h2 className="mb-1 text-lg font-bold">Download reports (Excel / CSV)</h2>
      <p className="mb-3 text-sm text-chai-500">Open the file in Excel or Google Sheets for your accounts.</p>
      <div className="flex flex-wrap items-end gap-3">
        <Field as="select" label="Period" value={range} onChange={(e) => setRange(e.target.value)} className="min-w-40">{RANGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Field>
        <Button variant="navy" onClick={billsCsv}><Download className="h-4 w-4" aria-hidden />Bills</Button>
        <Button variant="outline" onClick={itemsCsv}><Download className="h-4 w-4" aria-hidden />Item-wise sales</Button>
      </div>
    </section>
  )
}
