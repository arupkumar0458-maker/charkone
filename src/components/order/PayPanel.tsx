import { useState } from 'react'
import { Link } from 'react-router'
import { Banknote, Check, Clock, Receipt } from 'lucide-react'
import { money } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import Badge from '@/components/ui/Badge'
import Button, { buttonClass } from '@/components/ui/Button'
import { PayMethodPicker, UpiPayBlock, type PayChoice } from './PaymentOptions'
import type { HydratedBill, Result } from '@/types/domain'

/** Payment for the whole running bill. Two ways to pay: UPI, or at the counter. */
export default function PayPanel({ bill, onReceipt }: { bill: HydratedBill; onReceipt: () => void }) {
  const { reviewUrl, requestCounter, cancelPayRequest, submitUpi, toast } = useStore()
  const [method, setMethod] = useState<PayChoice>('upi')
  const [ref, setRef] = useState('')
  const [busy, setBusy] = useState(false)
  /** Runs a payment step; the toast only shows once it really reached the café. */
  const run = async (step: () => Promise<Result>, done: string) => {
    if (busy) return
    setBusy(true)
    try { const r = await step(); if (r.ok) toast(done) } finally { setBusy(false) }
  }

  if (bill.status === 'paid') {
    return (
      <div className="space-y-3 text-sm">
        <p className="flex items-center justify-between"><span>Status</span><Badge tone="green"><Check className="h-3 w-3" aria-hidden />PAID</Badge></p>
        <p className="flex items-center justify-between"><span>Paid by</span><b>{bill.payMethod}</b></p>
        <Button variant="outline" className="w-full" onClick={onReceipt}><Receipt className="h-4 w-4" aria-hidden />View bill</Button>
        {reviewUrl && <a href={reviewUrl} target="_blank" rel="noopener noreferrer" className={buttonClass('primary', 'w-full')}>Enjoyed it? Rate us on Google</a>}
        <Link to="/reviews" className={buttonClass('ghost', 'w-full')}>Leave a review here</Link>
      </div>
    )
  }

  if (bill.status === 'upi_pending') {
    return (
      <div className="space-y-3 text-sm">
        <p className="flex items-center justify-between"><span>Status</span><Badge tone="yellow"><Clock className="h-3 w-3" aria-hidden />Confirming UPI</Badge></p>
        <p className="rounded-xl border border-dashed border-saffron-500 bg-saffron-100 p-3 text-xs">
          <b>TEMPORARY PAYMENT PROOF – NOT AN OFFICIAL PAID BILL.</b> You said you paid {money(bill.upiAmount ?? bill.total)} by UPI{bill.upiRef ? ` (ref ${bill.upiRef})` : ''}. The cashier will confirm it shortly and your bill will be closed. This bill is locked, so any new order goes on a new bill.
        </p>
        <Button variant="outline" className="w-full" onClick={onReceipt}><Receipt className="h-4 w-4" aria-hidden />View bill</Button>
      </div>
    )
  }

  if (bill.status === 'counter') {
    return (
      <div className="space-y-3 text-sm">
        <p className="flex items-center justify-between"><span>Status</span><Badge tone="yellow"><Banknote className="h-3 w-3" aria-hidden />Pay at counter</Badge></p>
        <p className="rounded-xl border border-dashed border-saffron-500 bg-saffron-100 p-3 text-xs">
          The counter has been told. Please come to the counter and pay <b>{money(bill.total)}</b> by cash or UPI. Your bill will appear here as soon as the cashier confirms your payment. You can still order more; they will be added to this same bill.
        </p>
        <Button variant="ghost" className="w-full" onClick={() => cancelPayRequest(bill.id)}>Change payment method</Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <PayMethodPicker value={method} onChange={setMethod} />

      {method === 'upi' ? (
        <UpiPayBlock amount={bill.total} note={`Bill ${bill.id}`} upiRef={ref} onRef={setRef} hint="On a phone, tap “Open UPI app”. Or scan this QR from another phone.">
          <Button variant="navy" className="w-full" loading={busy} onClick={() => run(() => submitUpi(bill.id, ref), 'Sent to the cashier for confirmation')}>I have paid {money(bill.total)}</Button>
        </UpiPayBlock>
      ) : (
        <Button variant="navy" className="w-full" loading={busy} onClick={() => run(() => requestCounter(bill.id), 'Counter notified')}>
          <Banknote className="h-4 w-4" aria-hidden />Pay {money(bill.total)} at counter
        </Button>
      )}
      <p className="text-center text-xs text-chai-500">Order as many times as you like. Everything stays on one bill until you pay.</p>
    </div>
  )
}
