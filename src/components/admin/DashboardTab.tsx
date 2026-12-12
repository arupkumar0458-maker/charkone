import { useMemo } from 'react'
import { motion } from 'motion/react'
import { SITE } from '@/constants/site'
import { isUnpaid } from '@/features/billing/billing'
import { dayKey, money } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'

const card = 'rounded-2xl border border-saffron-200 bg-cream-50 p-4'

export default function DashboardTab() {
  const { orders, bills } = useStore()
  const s = useMemo(() => {
    const today = dayKey()
    const t = orders.filter((o) => o.id.startsWith('RC' + today))
    const tb = bills.filter((x) => x.id.startsWith('RCB' + today))
    const paid = tb.filter((x) => x.status === 'paid')
    const revenue = paid.reduce((a, x) => a + (x.paidTotal ?? x.total), 0)
    const unpaid = tb.filter((b) => isUnpaid(b)).reduce((a, x) => a + x.total, 0)
    const hours = Array.from({ length: SITE.closeHour - SITE.openHour }, (_, i) => ({ h: SITE.openHour + i, v: 0 }))
    t.forEach((o) => { const h = new Date(o.createdAt).getHours(); const k = hours.find((x) => x.h === h); if (k) k.v += o.total })
    const items: Record<string, number> = {}
    t.forEach((o) => o.items.forEach((l) => { items[l.name] = (items[l.name] || 0) + l.qty }))
    const top = Object.entries(items).sort((a, b) => b[1] - a[1]).slice(0, 5)
    const pay: Record<string, number> = {}
    paid.forEach((x) => { const m = x.payMethod ?? 'Cash'; pay[m] = (pay[m] || 0) + (x.paidTotal ?? x.total) })
    const since = Date.now() - 30 * 86400000
    const busy = Array.from({ length: SITE.closeHour - SITE.openHour }, (_, i) => ({ h: SITE.openHour + i, v: 0 }))
    orders.filter((o) => new Date(o.createdAt).getTime() >= since).forEach((o) => { const k = busy.find((x) => x.h === new Date(o.createdAt).getHours()); if (k) k.v += 1 })
    const peak = [...busy].filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 3)
    return { busy, peak, orders: t.length, bills: tb.length, revenue, unpaid, avg: paid.length ? revenue / paid.length : 0, hours, top, pay, open: t.filter((o) => o.status < 5).length }
  }, [orders, bills])
  const max = Math.max(1, ...s.hours.map((x) => x.v))
  const bmax = Math.max(1, ...s.busy.map((x) => x.v))
  const hr = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
  const kpis: [string, string | number][] = [['Orders today', s.orders], ['Bills today', s.bills], ['Revenue (paid)', money(s.revenue)], ['Unpaid bills', money(s.unpaid)], ['Avg. bill', money(Math.round(s.avg))], ['In kitchen', s.open]]
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">{kpis.map(([k, v]) => <div key={k} className={card}><p className="text-xs font-semibold uppercase text-chai-500">{k}</p><p className="font-display text-3xl font-bold">{v}</p></div>)}</div>
      <section className={card} aria-label="Sales by hour">
        <h2 className="mb-3 text-lg font-bold">Orders by hour</h2>
        <div className="flex h-40 items-end gap-1">
          {s.hours.map((x, i) => (
            <div key={x.h} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <motion.div className="w-full rounded-t-md bg-saffron-400" initial={{ height: 0 }} animate={{ height: `${(x.v / max) * 100}%` }} transition={{ duration: 0.6, delay: i * 0.03 }} title={money(x.v)} />
              <span className="text-[10px] text-chai-500">{x.h > 12 ? x.h - 12 : x.h}</span>
            </div>
          ))}
        </div>
      </section>
      <section className={card} aria-label="Busiest hours">
        <h2 className="text-lg font-bold">Busiest hours (last 30 days)</h2>
        <p className="mb-3 text-sm text-chai-500">{s.peak.length ? `Rush time: ${s.peak.map((x) => `${hr(x.h)} (${x.v} orders)`).join(' · ')}. Plan staff and stock for these hours.` : 'Not enough orders yet.'}</p>
        <div className="flex h-28 items-end gap-1">
          {s.busy.map((x) => (
            <div key={x.h} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div className="w-full rounded-t-md bg-ink-700" style={{ height: `${(x.v / bmax) * 100}%` }} title={`${hr(x.h)}: ${x.v} orders`} />
              <span className="text-[10px] text-chai-500">{x.h > 12 ? x.h - 12 : x.h}</span>
            </div>
          ))}
        </div>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className={card}><h2 className="mb-2 text-lg font-bold">Top items</h2>{s.top.length ? <ol className="space-y-1 text-sm">{s.top.map(([n, q]) => <li key={n} className="flex justify-between"><span>{n}</span><b>{q}</b></li>)}</ol> : <p className="text-sm text-chai-500">No data yet.</p>}</section>
        <section className={card}><h2 className="mb-2 text-lg font-bold">Payments received</h2>{Object.keys(s.pay).length ? <ul className="space-y-1 text-sm">{Object.entries(s.pay).map(([n, v]) => <li key={n} className="flex justify-between"><span>{n}</span><b>{money(v)}</b></li>)}</ul> : <p className="text-sm text-chai-500">No data yet.</p>}</section>
      </div>
    </div>
  )
}
