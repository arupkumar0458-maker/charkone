import { Copy, MessageCircle, Printer } from 'lucide-react'
import { SITE } from '@/constants/site'
import { STATUS_TEXT } from '@/features/billing/billing'
import { dateOf, money, pad2, prettyMobile, timeOf } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import { waLink } from '@/utils/whatsapp'
import Button, { buttonClass } from '@/components/ui/Button'
import Summary from '@/components/order/Summary'
import type { HydratedBill } from '@/types/domain'

export function billText(b: HydratedBill, reviewUrl = ''): string {
  const lines = b.items.map((l) => `${l.qty} x ${l.name}${l.desc ? ` (${l.desc})` : ''}  ${money(l.unit * l.qty)}`)
  return [`${SITE.fullName} · Bill ${b.id}`, ...(b.status === 'upi_pending' ? ['TEMPORARY PAYMENT PROOF – NOT AN OFFICIAL PAID BILL'] : []), `Table ${pad2(b.table)}${b.name ? ` · ${b.name}` : ''}`, dateOf(b.createdAt) + ' ' + timeOf(b.createdAt), ...lines,
    `Subtotal ${money(b.sub)}`, `CGST ${money(b.cgst)}  SGST ${money(b.sgst)}`, `TOTAL ${money(b.total)}`,
    b.status === 'paid' ? `Paid by ${b.payMethod}` : `Status: ${STATUS_TEXT[b.status]}`,
    ...(b.status === 'paid' && reviewUrl ? ['', `Enjoyed it? Rate us: ${reviewUrl}`] : []), `Thank you for visiting ${SITE.fullName}!`].join('\n')
}

/** One bill for the whole visit: every order the customer placed before paying. */
export default function BillView({ bill: b }: { bill: HydratedBill }) {
  const { toast, reviewUrl } = useStore()
  const copy = async () => {
    try { await navigator.clipboard.writeText(billText(b, reviewUrl)); toast('Bill copied') } catch { toast('Could not copy') }
  }
  const paid = b.status === 'paid'
  return (
    <div>
      <div className="rounded-2xl border border-dashed border-saffron-400 bg-white p-4 text-sm">
        <div className="text-center">
          <img src="/images/logo.png" alt={SITE.fullName} className="mx-auto mb-1 h-12 w-auto" />
          <p className="text-xs text-chai-500">{SITE.city} · {SITE.phone}</p>
        </div>
        <dl className="my-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
          <dt className="text-chai-500">Bill no.</dt><dd className="text-right font-bold">{b.id}</dd>
          <dt className="text-chai-500">Table</dt><dd className="text-right font-bold">{pad2(b.table)}</dd>
          <dt className="text-chai-500">Opened</dt><dd className="text-right font-bold">{dateOf(b.createdAt)} · {timeOf(b.createdAt)}</dd>
          {b.name && (<><dt className="text-chai-500">Customer</dt><dd className="text-right font-bold">{b.name}{b.mobile ? ` · ${prettyMobile(b.mobile)}` : ''}</dd></>)}
          <dt className="text-chai-500">Orders</dt><dd className="text-right font-bold">{b.orders.length} ({b.orders.map((o) => `#${o.id.slice(-3)}`).join(', ')})</dd>
        </dl>
        <div className="scrollable-content max-h-[240px] overflow-y-auto pr-1">
        <ul className="divide-y divide-saffron-100 border-y border-saffron-200 py-1">
          {b.items.map((l, i) => (
            <li key={i} className="flex justify-between gap-3 py-1.5">
              <span>{l.qty} × {l.name}{l.desc && <small className="block text-chai-500">{l.desc}</small>}</span>
              <b>{money(l.unit * l.qty)}</b>
            </li>
          ))}
        </ul>
        </div>
        <div className="mt-2"><Summary data={b} split /></div>
        <p className="mt-3 text-center text-xs text-chai-500">
          {paid ? `PAID by ${b.payMethod} · ${dateOf(b.paidAt || b.createdAt)} ${timeOf(b.paidAt)}` : b.status === 'upi_pending' ? 'TEMPORARY PAYMENT PROOF – NOT AN OFFICIAL PAID BILL · UPI submitted, cashier confirming' : `UNPAID · ${STATUS_TEXT[b.status]}`}
        </p>
        <p className="mt-1 text-center text-xs text-chai-500">Thank you for visiting {SITE.fullName}!</p>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 print:hidden">
        <a href={waLink(b.mobile, billText(b, reviewUrl))} target="_blank" rel="noopener noreferrer" className={buttonClass('success', 'w-full')}>
          <MessageCircle className="h-4 w-4" aria-hidden />{b.mobile ? 'Send bill on WhatsApp' : 'Share bill on WhatsApp'}
        </a>
        <div className="flex gap-2">
        <Button variant="outline" className="flex-1" onClick={copy}><Copy className="h-4 w-4" aria-hidden />Copy</Button>
        <Button variant="navy" className="flex-1" onClick={() => window.print()}><Printer className="h-4 w-4" aria-hidden />Print</Button>
        </div>
      </div>
    </div>
  )
}
