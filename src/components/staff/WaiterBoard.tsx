import { AnimatePresence } from 'motion/react'
import Button from '@/components/ui/Button'
import { kitchenStage } from '@/features/orders/kitchen'
import { useStore } from '@/context/StoreProvider'
import { pad2 } from '@/utils/format'
import OrderTicket from './OrderTicket'
import { card, emptyBox, heading } from './styles'

/** Waiter: food that is ready to carry to the table, oldest first, plus what is still cooking. */
export default function WaiterBoard() {
  const { orders, bills, advanceOrder, toast } = useStore()
  const live = orders.filter((o) => o.status < 5).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const ready = live.filter((o) => kitchenStage(o) === 'ready')
  const cooking = live.filter((o) => kitchenStage(o) !== 'ready')
  return (
    <>
      <h2 className={heading}>Ready to serve ({ready.length})</h2>
      {ready.length === 0 ? <p className={`${emptyBox} mb-6`}>Nothing to serve right now.</p> : (
        <ul className="mb-6 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence initial={false}>
            {ready.map((o) => (
              <OrderTicket key={o.id} order={o} bill={bills.find((b) => b.id === o.billId)}>
                <Button variant="navy" className="w-full" onClick={() => { advanceOrder(o.id); toast(`Order #${o.id} served · Table ${pad2(o.table)}`) }}>Mark served</Button>
              </OrderTicket>
            ))}
          </AnimatePresence>
        </ul>
      )}
      {cooking.length > 0 && (
        <>
          <h2 className={heading}>Still in the kitchen ({cooking.length})</h2>
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {cooking.map((o) => (
              <li key={o.id} className={`${card} flex items-center justify-between gap-2 text-sm`}>
                <span><b>Table {pad2(o.table)}</b> · #{o.id}</span>
                <span className="text-xs text-chai-500">{kitchenStage(o) === 'new' ? 'Not started' : 'Preparing'}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
