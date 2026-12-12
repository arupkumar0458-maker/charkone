import type { Account, Bill, CartLine, MenuItem, Order, OrderStatus, PayMethod } from '@/types/domain'
import { hydrateBill } from '@/features/billing/billing'
import { calcTotals } from '@/utils/pricing'
import { dayKey, pad2 } from '@/utils/format'

const rng = (seed: number) => () => {
  let s = seed
  s = (s + 0x6d2b79f5) | 0
  let t = Math.imul(s ^ (s >>> 15), 1 | s)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const PEOPLE: [string, string][] = [['Soumik Paul', '9830011122'], ['Arjun Das', '9831122233'], ['Priya Sen', '9903344455'], ['Sayan Ghosh', '9874455566'], ['Rahul Roy', '9051566677'], ['Tanishree Basu', '9836677788'], ['Riya Mukherjee', '9007788899'], ['Ananya Das', '9163399911']]

/** Demo data. Each demo bill has 1-3 orders. Everything is flagged demo:true. */
export interface DemoData { orders: Order[]; bills: Bill[]; accounts: Record<string, Account> }

export function buildDemo(menu: MenuItem[]): DemoData {
  const r = rng(42)
  const now = new Date()
  const day = dayKey(now)
  const orders: Order[] = []
  const bills: Bill[] = []
  const accounts: Record<string, Account> = {}
  const hours = [11, 12, 13, 14, 15, 17, 18, 19, 20, 20]
  hours.forEach((h, i) => {
    const billId = `RCB${day}D${pad2(i + 1)}`
    const person = i < 8 ? PEOPLE[i] : null
    const table = 1 + Math.floor(r() * 20)
    const start = new Date(now)
    start.setHours(h, Math.floor(r() * 40), 0, 0)
    const t0 = Math.min(start.getTime(), now.getTime() - 60000 * (hours.length - i) * 3)
    const rounds = 1 + Math.floor(r() * 3)
    const late = i >= hours.length - 2
    for (let k = 0; k < rounds; k += 1) {
      const iso = new Date(t0 + k * 25 * 60000).toISOString()
      const items: CartLine[] = Array.from({ length: 1 + Math.floor(r() * 3) }, () => {
        const m = menu[Math.floor(r() * menu.length)]
        return { id: m.id, name: m.name, desc: m.sizes ? m.sizes[0].n : '', note: '', unit: m.price, qty: 1 + Math.floor(r() * 2) }
      })
      const status: OrderStatus = late && k === rounds - 1 ? (i % 2 ? 2 : 4) : 5
      orders.push({
        id: `RC${day}D${pad2(i + 1)}${k + 1}`, demo: true, billId, table, items, ...calcTotals(items), status,
        times: [iso, iso, iso, iso, iso].slice(0, status), createdAt: iso, mobile: person ? person[1] : null, name: person ? person[0] : '',
      })
    }
    const createdAt = new Date(t0).toISOString()
    const base: Omit<Bill, 'status'> = { id: billId, demo: true, table, mobile: person ? person[1] : null, name: person ? person[0] : '', createdAt }
    if (late) {
      bills.push({ ...base, status: i % 2 ? 'counter' : 'open' })
    } else {
      const method: PayMethod = i % 3 === 0 ? 'UPI' : 'Cash'
      const paidAt = new Date(t0 + rounds * 25 * 60000 + 20 * 60000).toISOString()
      bills.push({ ...base, status: 'paid', payMethod: method, paidAt })
      if (person) {
        const a = accounts[person[1]] || { mobile: person[1], name: person[0], created: createdAt, visits: 0 }
        a.visits += 1
        accounts[person[1]] = a
      }
    }
  })
  bills.forEach((b) => { b.paidTotal = b.status === 'paid' ? hydrateBill(b, orders).total : undefined })
  return { orders: orders.reverse(), bills: bills.reverse(), accounts }
}
