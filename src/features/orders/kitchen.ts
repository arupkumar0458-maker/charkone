import type { KitchenStage, Order, OrderStatus } from '@/types/domain'

/**
 * Kitchen flow: New → Preparing → Ready → Served.
 * The customer's tracker is unchanged: "Preparing your food" stays the current step until the food is ready.
 */
export function kitchenStage(o: Pick<Order, 'status' | 'prepAt'>): KitchenStage {
  if (o.status >= 5) return 'served'
  if (o.status >= 4) return 'ready'
  return o.prepAt ? 'preparing' : 'new'
}

export const STAGE_TEXT: Record<KitchenStage, string> = { new: 'New', preparing: 'Preparing', ready: 'Ready', served: 'Served' }
export const STAGE_TONE: Record<KitchenStage, 'blue' | 'yellow' | 'green' | 'gray'> = { new: 'blue', preparing: 'yellow', ready: 'green', served: 'gray' }
export const STAGE_ACTION: Record<Exclude<KitchenStage, 'served'>, string> = { new: 'Start preparing', preparing: 'Mark food ready', ready: 'Mark served' }

/** Moves an order one stage forward. Returns the same object when nothing changes. */
export function advance(o: Order, now: string = new Date().toISOString()): Order {
  const stage = kitchenStage(o)
  if (stage === 'served') return o
  if (stage === 'new') return { ...o, prepAt: now }
  const times = [...o.times]
  if (stage === 'preparing') {
    times[2] = now
    times[3] = now
    return { ...o, status: 4 as OrderStatus, times }
  }
  times[4] = now
  return { ...o, status: 5 as OrderStatus, times }
}
