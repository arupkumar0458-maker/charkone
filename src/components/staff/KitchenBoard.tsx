import { AnimatePresence } from 'motion/react'
import Button from '@/components/ui/Button'
import { STAGE_ACTION, kitchenStage } from '@/features/orders/kitchen'
import { useStore } from '@/context/StoreProvider'
import type { KitchenStage, Order } from '@/types/domain'
import OrderTicket from './OrderTicket'
import { emptyBox, heading } from './styles'

const LANES: { stage: Exclude<KitchenStage, 'served'>; title: string }[] = [
  { stage: 'new', title: 'New' },
  { stage: 'preparing', title: 'Preparing' },
  { stage: 'ready', title: 'Ready · waiting for the waiter' },
]

/** Kitchen: New → Preparing → Ready. Serving is the waiter's job (staff and admin can do both). */
export default function KitchenBoard() {
  const { orders, bills, auth, advanceOrder } = useStore()
  const live = orders.filter((o) => o.status < 5).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  if (!live.length) return <p className={emptyBox}>All caught up. No orders in the kitchen.</p>
  const lane = (s: KitchenStage): Order[] => live.filter((o) => kitchenStage(o) === s)
  return (
    <>
      {LANES.map(({ stage, title }) => {
        const list = lane(stage)
        if (!list.length) return null
        const canAct = stage !== 'ready' || !!auth.waiter
        return (
          <section key={stage} className="mb-6" aria-label={title}>
            <h2 className={heading}>{title} ({list.length})</h2>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence initial={false}>
                {list.map((o) => (
                  <OrderTicket key={o.id} order={o} bill={bills.find((b) => b.id === o.billId)}>
                    {canAct
                      ? <Button variant="navy" className="w-full" onClick={() => advanceOrder(o.id)}>{STAGE_ACTION[stage]}</Button>
                      : <p className="rounded-xl bg-leaf-50 p-2 text-center text-xs font-bold text-leaf-600">Ready on the pass · waiter will serve</p>}
                  </OrderTicket>
                ))}
              </AnimatePresence>
            </ul>
          </section>
        )
      })}
    </>
  )
}
