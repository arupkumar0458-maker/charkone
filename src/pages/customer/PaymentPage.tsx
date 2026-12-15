import { useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, Clock, Receipt } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import Button, { buttonClass } from '@/components/ui/Button'
import Summary from '@/components/order/Summary'
import PayPreferenceCards from '@/components/order/PayPreferenceCards'
import type { PayChoice } from '@/components/order/PaymentOptions'
import { STATUS_TEXT } from '@/features/billing/billing'
import { useT } from '@/hooks/useT'
import { useUiSound } from '@/hooks/useUiSound'
import { useStore } from '@/context/StoreProvider'
import { cn } from '@/utils/cn'
import { dateTimeOf, money, pad2, timeOf } from '@/utils/format'
import type { Order } from '@/types/domain'

const panel = 'overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 shadow-soft'
const head = 'flex items-center justify-between gap-2 bg-ink-900 px-5 py-3 font-display text-lg font-bold text-white'

/** The tick drawn inside the success circle (pathLength is an SVG-only motion value). */
const DRAW_TICK: object = { initial: { pathLength: 0 }, animate: { pathLength: 1 } }

function Reveal({ delay = 0, children }: { delay?: number; children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, duration: 0.35, ease: 'easeOut' }}>
      {children}
    </motion.div>
  )
}

/** Food progress, kept fully separate from payment: a served order is not a paid bill. */
function foodStatus(o: Order): string {
  if (o.cancelledAt) return 'Cancelled'
  if (o.status >= 5) return 'Served'
  if (o.status >= 4) return 'Food Ready'
  if (o.prepAt) return 'Preparing'
  return 'Received · Pending Confirmation'
}

/** Shown only when a preference save failed because its database function is missing (migration 0005 not applied yet). */
function friendlyError(err: string | undefined): string {
  if (err && /could not find the function|rc_set_pay_preference/i.test(err))
    return 'Your payment preference could not be saved right now. Please tell the cashier at the counter — nothing has been charged.'
  return err || 'Payment preference could not be saved. Please try again.'
}

/**
 * Payment Page: shown right after a successful Place Order.
 * Everything on screen comes from the saved order/bill (realtime-updated in the store):
 * choosing a payment method records an intention only — the bill becomes Paid solely
 * when the cashier settles it.
 */
export default function PaymentPage() {
  const { id } = useParams()
  const t = useT()
  const { play: uiSound } = useUiSound()
  const { orders, bills, requestCounter, setPayPreference, toast } = useStore()
  const order = orders.find((x) => x.id === id)
  const bill = order ? bills.find((b) => b.id === order.billId) : undefined

  const [selection, setSelection] = useState<PayChoice | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [justConfirmed, setJustConfirmed] = useState(false)
  const lock = useRef(false)

  if (!order) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-white/70 p-10 text-center">
        <Receipt className="mx-auto mb-3 h-12 w-12 text-saffron-600" aria-hidden />
        <h1 className="text-3xl font-bold">Order not found</h1>
        <p className="mb-5 mt-1 text-chai-500">This order isn’t saved on this device yet. If you just placed it, give it a moment and refresh.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/bill" className={buttonClass('primary')}>View My Bill</Link>
          <Link to="/menu" className={buttonClass('outline')}>{t('backMenu')}</Link>
        </div>
      </div>
    )
  }

  const paid = bill?.status === 'paid'
  const upiPending = bill?.status === 'upi_pending'
  /** Preference already recorded with the café (counter status counts, as the older flow set it without payPref). */
  const confirmedPref: PayChoice | null = bill ? (bill.status === 'counter' ? 'counter' : (bill.payPref ?? null)) : null
  const effective: PayChoice = selection ?? confirmedPref ?? 'counter'
  const alreadyConfirmed = effective === confirmedPref && !justConfirmed
  const itemCount = order.items.reduce((n, l) => n + l.qty, 0)
  const customerName = order.name || bill?.name || ''

  const pick = (v: PayChoice) => {
    setSelection(v)
    setError(null)
    setJustConfirmed(false)
    uiSound('click')
  }

  const confirm = async () => {
    if (!bill || lock.current || paid || upiPending) return
    lock.current = true
    setBusy(true)
    setError(null)
    // Counter uses the long-standing rc_request_counter; UPI-at-Counter records a preference only (migration 0005).
    const r = effective === 'counter' ? await requestCounter(bill.id) : await setPayPreference(bill.id, 'upi')
    lock.current = false
    setBusy(false)
    if (r.ok) {
      uiSound('add')
      setJustConfirmed(true)
      toast('Payment preference saved')
    } else {
      uiSound('error')
      setError(friendlyError(r.error))
    }
  }

  return (
    <>
      <header className="text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 18 }}
          className="mx-auto mb-3 grid h-24 w-24 place-items-center rounded-full bg-leaf-600 shadow-[0_0_0_12px_rgba(27,127,59,.15)]"
        >
          <svg viewBox="0 0 24 24" className="h-12 w-12" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <motion.path d="M5 12.5l4.5 4.5L19 7.5" {...DRAW_TICK} transition={{ delay: 0.25, duration: 0.5 }} />
          </svg>
        </motion.div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-saffron-600">Payment</p>
        <h1 className="mt-1 font-display text-3xl font-bold md:text-4xl">Your Order Has Been Placed!</h1>
        <p className="mt-1 font-semibold text-chai-700">Your delicious food is being prepared.</p>
      </header>

      <Reveal delay={0.1}>
        <section className={panel + ' mt-8'} aria-label="Order details">
          <h2 className={head}><span>Order Details</span><Badge tone="navy">{foodStatus(order)}</Badge></h2>
          <div className="p-5">
            <dl className="grid grid-cols-2 gap-3 text-center sm:grid-cols-3 lg:grid-cols-6">
              <div><dt className="text-xs text-chai-500">Order ID</dt><dd className="text-sm font-bold">#{order.id}</dd></div>
              <div><dt className="text-xs text-chai-500">{t('table')}</dt><dd className="text-sm font-bold">{pad2(order.table)}</dd></div>
              <div><dt className="text-xs text-chai-500">Items</dt><dd className="text-sm font-bold">{itemCount}</dd></div>
              <div><dt className="text-xs text-chai-500">Date &amp; time</dt><dd className="text-sm font-bold">{dateTimeOf(order.createdAt)}</dd></div>
              {customerName && <div><dt className="text-xs text-chai-500">Customer</dt><dd className="text-sm font-bold">{customerName}</dd></div>}
              {bill && <div><dt className="text-xs text-chai-500">Bill ID</dt><dd className="text-sm font-bold">{bill.id.slice(3)}</dd></div>}
            </dl>
          </div>
        </section>
      </Reveal>

      <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5">
          <Reveal delay={0.18}>
            <section className={panel} aria-label="Bill summary">
              <h2 className={head}>
                <span>Bill Summary</span>
                {bill && <Badge tone={paid ? 'green' : 'yellow'}>{STATUS_TEXT[bill.status]}</Badge>}
              </h2>
              <div className="p-5">
                <div className="scrollable-content max-h-[300px] overflow-y-auto pr-1">
                <ul className="divide-y divide-saffron-100">
                  {(bill?.items ?? order.items).map((l, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                      <span className="min-w-0">
                        <b>{l.name}</b>
                        <small className="block text-chai-500">{l.desc || 'Regular'}{l.note ? ` · Note: ${l.note}` : ''}</small>
                      </span>
                      <span className="shrink-0 text-right">
                        <b>{money(l.unit * l.qty)}</b>
                        <small className="block text-chai-500">{money(l.unit)} × {l.qty}</small>
                      </span>
                    </li>
                  ))}
                </ul>
                </div>
                <div className="mt-3 border-t border-dashed border-saffron-300 pt-2"><Summary data={bill ?? order} split /></div>
                {bill && bill.orders.length > 1 && (
                  <p className="mt-3 rounded-xl border border-dashed border-saffron-500 bg-saffron-100 p-3 text-xs">
                    This bill covers all {bill.orders.length} orders at your table so far — {money(bill.total)} is the full amount to pay, once.
                  </p>
                )}
              </div>
            </section>
          </Reveal>

          <Reveal delay={0.26}>
            <section className={panel} aria-label="Payment status">
              <h2 className={head}><span>Payment Status</span></h2>
              <div className="p-5">
                <AnimatePresence mode="wait" initial={false}>
                  {paid ? (
                    <motion.div key="paid" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }} className="text-center">
                      <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }} className="mx-auto mb-2 grid h-14 w-14 place-items-center rounded-full bg-leaf-600 text-white shadow-[0_0_0_10px_rgba(27,127,59,.15)]" aria-hidden>
                        <Check className="h-8 w-8" strokeWidth={3} />
                      </motion.span>
                      <p className="font-display text-xl font-bold text-leaf-700">Payment Successful</p>
                      <p className="mt-0.5 text-xs font-extrabold uppercase tracking-wider text-leaf-700">Official Paid Bill #{bill.id.slice(3)}</p>
                      <p className="mt-1 text-sm text-chai-500">Your payment has been received. Thank you!</p>
                      <p className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
                        <Badge tone="green">Paid</Badge>
                        {bill.payMethod && <span>by <b>{bill.payMethod}</b></span>}
                        {bill.paidAt && <span>· {dateTimeOf(bill.paidAt)}</span>}
                        <span>· <b>{money(bill.paidTotal ?? bill.total)}</b></span>
                      </p>
                    </motion.div>
                  ) : (
                    <motion.div key="pending" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center">
                      <span className="animate-ring mx-auto mb-2 grid h-14 w-14 place-items-center rounded-full bg-saffron-100 text-saffron-600" aria-hidden>
                        {upiPending ? <Clock className="h-7 w-7" /> : <span className="h-3.5 w-3.5 rounded-full bg-gold" />}
                      </span>
                      <p className="font-display text-xl font-bold">Payment Pending</p>
                      <p className="mt-1 text-sm text-chai-500">
                        {upiPending
                          ? `Confirming your UPI payment of ${money(bill?.upiAmount ?? bill?.total ?? 0)} with the cashier.`
                          : 'Waiting for payment at the counter.'}
                      </p>
                      <p className="mt-3"><Badge tone="yellow">Pending</Badge></p>
                      {upiPending && bill && (
                        <div className="mt-4 rounded-2xl border-2 border-dashed border-saffron-500 bg-saffron-100/60 p-4 text-left">
                          <p className="text-center text-xs font-extrabold tracking-wide text-saffron-700">TEMPORARY PAYMENT PROOF – NOT AN OFFICIAL PAID BILL</p>
                          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                            <dt className="text-chai-500">Temporary Ref</dt><dd className="text-right font-bold">{bill.id}</dd>
                            <dt className="text-chai-500">Order</dt><dd className="text-right font-bold">#{order.id}</dd>
                            <dt className="text-chai-500">Table</dt><dd className="text-right font-bold">{pad2(order.table)}</dd>
                            <dt className="text-chai-500">Amount submitted</dt><dd className="text-right font-bold">{money(bill.upiAmount ?? bill.total)}</dd>
                            <dt className="text-chai-500">Submitted</dt><dd className="text-right font-bold">{bill.upiAt ? dateTimeOf(bill.upiAt) : '—'}</dd>
                            <dt className="text-chai-500">Method</dt><dd className="text-right font-bold">UPI</dd>
                            <dt className="text-chai-500">Status</dt><dd className="text-right font-bold text-saffron-700">Awaiting Cashier Confirmation</dd>
                          </dl>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </section>
          </Reveal>
        </div>

        <Reveal delay={0.22}>
          <section className={panel} aria-label="How will you pay?">
            <h2 className={head}><span>How will you pay?</span></h2>
            <div className="p-5">
              {paid ? (
                <p className="rounded-2xl border border-leaf-600/30 bg-leaf-50 p-4 text-sm text-leaf-700">
                  This bill is settled — no further payment is needed. Thank you for dining with us!
                </p>
              ) : upiPending ? (
                <p className="rounded-2xl border border-dashed border-saffron-500 bg-saffron-100 p-4 text-sm">
                  You told us you paid by UPI{bill?.upiRef ? ` (ref ${bill.upiRef})` : ''}. The cashier will confirm it
                  shortly and this page will update automatically. No further action is needed.
                </p>
              ) : (
                <>
                  <PayPreferenceCards value={effective} onChange={pick} />
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div key={effective} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
                      {effective === 'counter' ? (
                        <p className="mt-4 rounded-2xl bg-saffron-100 p-3.5 text-sm">Please visit the counter to complete your payment.</p>
                      ) : (
                        <div className="mt-4 space-y-2">
                          <p className="rounded-2xl bg-saffron-100 p-3.5 text-sm">Please ask the cashier for the official UPI QR code or payment details.</p>
                          <p className="flex items-start gap-2 rounded-2xl border border-dashed border-chili-600/40 bg-chili-50 p-3 text-xs font-semibold text-chili-600">
                            Do not send payment to an unverified UPI ID.
                          </p>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                  {error && (
                    <p role="alert" className="mt-3 rounded-2xl border border-chili-600/40 bg-chili-50 p-3 text-sm font-semibold text-chili-600">{error}</p>
                  )}
                  <Button
                    variant={justConfirmed || alreadyConfirmed ? 'success' : 'navy'}
                    className="mt-4 w-full"
                    loading={busy}
                    disabled={alreadyConfirmed || justConfirmed}
                    onClick={confirm}
                  >
                    {justConfirmed || alreadyConfirmed ? <><Check className="h-4 w-4" strokeWidth={3} aria-hidden />Preference confirmed</> : 'Confirm Payment Preference'}
                  </Button>
                  <p className="mt-3 text-center text-xs text-chai-500">
                    Confirming only tells us how you plan to pay. Your bill is marked paid once the cashier confirms the payment.
                  </p>
                </>
              )}
            </div>
          </section>
        </Reveal>
      </div>

      <Reveal delay={0.3}>
        <nav className="mt-6 grid gap-2 sm:flex sm:flex-wrap sm:items-center" aria-label="Next steps">
          <Link to={`/order/${order.id}`} className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
            Track My Order <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link to="/bill" className={cn(buttonClass('outline'), 'w-full sm:w-auto')}>
            <Receipt className="h-4 w-4" aria-hidden /> View My Bill
          </Link>
          <Link to="/menu" className={cn(buttonClass('ghost'), 'w-full sm:w-auto')}>{t('backMenu')}</Link>
          <span className="w-full text-xs text-chai-500 sm:w-auto sm:flex-1 sm:text-right">Ordered {timeOf(order.createdAt)} · Table {pad2(order.table)}</span>
        </nav>
      </Reveal>
    </>
  )
}
