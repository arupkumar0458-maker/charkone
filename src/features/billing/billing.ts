import { calcTotals } from '@/utils/pricing'
import type { Account, Bill, BillStatus, CartLine, HydratedBill, Order } from '@/types/domain'

// A bill stays "running" while the customer keeps ordering. Statuses:
//   open         running bill, nothing requested yet
//   counter      customer chose "Pay at Counter" (still accepts new orders)
//   upi_pending  customer says they paid by UPI, waiting for the cashier to confirm (locked)
//   paid         closed
export const ACCEPTS_ORDERS: BillStatus[] = ['open', 'counter']
export const UNPAID: BillStatus[] = ['open', 'counter', 'upi_pending']
export const isUnpaid = (b: Bill | null | undefined): boolean => !!b && UNPAID.includes(b.status)

/**
 * The customer's invoice opens once the money is on its way: right after "I have paid" by UPI,
 * or after the cashier closes a Pay-at-Counter bill. Before that they only see what they ordered and the amount due.
 * (Staff and admin always see every bill.)
 */
export const canSeeBill = (b: Bill | null | undefined): boolean => !!b && (b.status === 'paid' || b.status === 'upi_pending')

/** Stamp card: every paid visit is one stamp, 10 stamps = 1 free chai. */
export const STAMPS_FOR_REWARD = 10
export interface StampInfo { visits: number; redeemed: number; stamps: number; ready: boolean }
export function stampInfo(acc: Pick<Account, 'visits' | 'redeemed'> | null | undefined): StampInfo {
  const visits = acc?.visits || 0
  const redeemed = acc?.redeemed || 0
  const progress = visits - redeemed * STAMPS_FOR_REWARD
  return { visits, redeemed, stamps: Math.min(STAMPS_FOR_REWARD, Math.max(0, progress)), ready: progress >= STAMPS_FOR_REWARD }
}

/** Merge identical lines (same item, option and note) across all orders of one bill. */
export function mergeItems(orders: Pick<Order, 'items'>[]): CartLine[] {
  const map = new Map<string, CartLine>()
  orders.forEach((o) => o.items.forEach((l) => {
    const k = `${l.id}|${l.desc}|${l.note}|${l.unit}`
    const cur = map.get(k)
    map.set(k, cur ? { ...cur, qty: cur.qty + l.qty } : { ...l })
  }))
  return [...map.values()]
}

/** Bill + its orders + merged items + totals. Totals are computed on the whole bill, so GST rounds once. */
export function hydrateBill(bill: Bill, allOrders: Order[]): HydratedBill {
  const orders = allOrders.filter((o) => o.billId === bill.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const items = mergeItems(orders)
  return { ...bill, orders, items, ...calcTotals(items) }
}

export const STATUS_TEXT: Record<BillStatus, string> = {
  open: 'Running',
  counter: 'Pay at counter',
  upi_pending: 'UPI paid · confirming',
  paid: 'Paid',
}

/** Badge colour per bill status (staff counter, customer history). */
export const STATUS_TONE: Record<BillStatus, 'gray' | 'red' | 'yellow' | 'green'> = { open: 'gray', counter: 'red', upi_pending: 'yellow', paid: 'green' }

/** Short payment label used on kitchen / waiter cards. */
export function payBadge(b: Bill | undefined): { tone: 'green' | 'blue' | 'yellow'; text: string } | null {
  if (!b) return null
  if (b.status === 'paid') return { tone: 'green', text: 'Bill paid' }
  if (b.status === 'upi_pending') return { tone: 'blue', text: 'UPI paid' }
  return { tone: 'yellow', text: 'Not paid yet' }
}
