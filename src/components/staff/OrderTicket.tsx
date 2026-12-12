import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import Badge from '@/components/ui/Badge'
import { payBadge } from '@/features/billing/billing'
import { STAGE_TEXT, STAGE_TONE, kitchenStage } from '@/features/orders/kitchen'
import { minutesSince, pad2, timeOf } from '@/utils/format'
import type { Bill, Order } from '@/types/domain'
import { card } from './styles'

interface Props { order: Order; bill?: Bill; children?: ReactNode }

/** One order as the kitchen and waiter see it: table, stage, payment state, items and notes. */
export default function OrderTicket({ order: o, bill, children }: Props) {
  const stage = kitchenStage(o)
  const pay = payBadge(bill)
  return (
    <motion.li layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className={card}>
      <div className="flex items-center justify-between"><b className="font-display text-xl">Table {pad2(o.table)}</b><Badge tone={STAGE_TONE[stage]}>{STAGE_TEXT[stage]}</Badge></div>
      <p className="text-xs text-chai-500">#{o.id} · {timeOf(o.createdAt)} ({minutesSince(o.createdAt)} min){o.name ? ` · ${o.name}` : ''}</p>
      {pay && <p className="mt-1"><Badge tone={pay.tone}>{pay.text}</Badge></p>}
      <ul className="my-3 space-y-1 text-sm">{o.items.map((l, i) => <li key={i}><b>{l.qty}×</b> {l.name}{l.desc ? <span className="text-chai-500"> ({l.desc})</span> : null}{l.note ? <em className="block text-xs text-chili-600">Note: {l.note}</em> : null}</li>)}</ul>
      {children}
    </motion.li>
  )
}
