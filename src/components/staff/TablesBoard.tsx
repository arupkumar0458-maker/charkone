import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { SITE } from '@/constants/site'
import { useStore } from '@/context/StoreProvider'
import { tableState, unpaidBillsAt } from '@/features/tables/tables'
import { money, pad2, timeOf } from '@/utils/format'
import { card } from './styles'

/**
 * Table occupancy, kept separate from payment.
 * Paying never frees a table. "Customer left" frees it, and only once every bill on it is paid.
 */
export default function TablesBoard() {
  const { tables, bills, seatTable, releaseTable, toast } = useStore()
  const nums = Array.from({ length: SITE.tables }, (_, i) => i + 1)
  const busy = nums.filter((n) => tableState(n, tables).status === 'occupied').length
  return (
    <>
      <p className="mb-4 rounded-2xl bg-white/60 p-3 text-sm"><b>{busy}</b> of {SITE.tables} tables occupied. A table is freed only after its bill is fully paid <b>and</b> the guests have left.</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {nums.map((n) => {
          const t = tableState(n, tables)
          const unpaid = unpaidBillsAt(n, bills)
          const due = unpaid.reduce((a, b) => a + b.total, 0)
          const taken = t.status === 'occupied' || unpaid.length > 0
          return (
            <li key={n} className={`${card} flex flex-col gap-2 ${taken ? 'ring-2 ring-saffron-400' : ''}`}>
              <div className="flex items-center justify-between gap-2"><b className="font-display text-xl">Table {pad2(n)}</b><Badge tone={taken ? 'yellow' : 'green'}>{taken ? 'Occupied' : 'Free'}</Badge></div>
              <p className="text-xs text-chai-500">
                {taken ? (t.since ? `Seated ${timeOf(t.since)}` : 'Seated') : t.leftAt ? `Free since ${timeOf(t.leftAt)}` : 'Ready for guests'}
              </p>
              {unpaid.length > 0
                ? <p className="rounded-xl bg-chili-50 p-2 text-xs font-semibold text-chili-600">Bill not paid · {money(due)}</p>
                : taken && <p className="rounded-xl bg-leaf-50 p-2 text-xs font-semibold text-leaf-600">Bill paid</p>}
              <div className="mt-auto">
                {!taken
                  ? <Button variant="outline" className="w-full" onClick={() => seatTable(n)}>Seat guests</Button>
                  : <Button variant="success" className="w-full" disabled={unpaid.length > 0} title={unpaid.length ? 'Close the bill first' : undefined}
                      onClick={() => { const r = releaseTable(n); toast(r.ok ? `Table ${pad2(n)} is free` : r.error) }}>Customer left · free table</Button>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
