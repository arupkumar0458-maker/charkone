import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ChevronLeft } from 'lucide-react'
import Summary from '@/components/order/Summary'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import { PayMethodPicker, UpiPayBlock, type PayChoice } from '@/components/order/PaymentOptions'
import { ACCEPTS_ORDERS, mergeItems } from '@/features/billing/billing'
import { isMobile, money, pad2 } from '@/utils/format'
import { useT } from '@/hooks/useT'
import { calcTotals } from '@/utils/pricing'
import { useStore } from '@/context/StoreProvider'
import { useUiSound } from '@/hooks/useUiSound'

/** Step 2: payment comes first. Choose UPI or Pay at Counter, then the order is confirmed and sent to the kitchen. */
export default function Checkout() {
  const t = useT()
  const nav = useNavigate()
  const location = useLocation()
  const { play: uiSound } = useUiSound()
  const routeMethod = (location.state as { method?: unknown } | null)?.method
  const { cart, totals, table, user, accounts, myAccount, myBill, placeOrder, toast } = useStore()
  /** A profile we already know for this number (this phone's own profile in cloud mode). */
  const known = (m: string) => accounts[m] ?? (m === user && myAccount && myAccount.name !== 'Guest' ? myAccount : undefined)
  const [name, setName] = useState((user && known(user)?.name) || '')
  const [mobile, setMobile] = useState(user || '')
  const [method, setMethod] = useState<PayChoice>(routeMethod === 'counter' ? 'counter' : 'upi')
  const [ref, setRef] = useState('')
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  if (cart.length === 0 && !busy) return <Navigate to="/cart" replace />

  // Everything on the customer's running bill so far, plus this cart, is paid together.
  const running = myBill && ACCEPTS_ORDERS.includes(myBill.status) ? myBill : null
  const due = calcTotals(mergeItems([...(running?.orders || []), { items: cart }]))
  const returning = isMobile(mobile) ? known(mobile) : undefined

  const onMobile = (v: string) => {
    const d = v.replace(/\D/g, '')
    setMobile(d)
    const k = isMobile(d) ? known(d) : undefined
    if (k && !name.trim()) setName(k.name)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (lock.current) return
    const er: Record<string, string> = {}
    if (mobile || name.trim()) {
      if (!isMobile(mobile)) er.mobile = 'Enter a valid 10-digit mobile number'
      if (!name.trim()) er.name = 'Enter your name'
    }
    setErrs(er)
    if (Object.keys(er).length) return
    lock.current = true
    setBusy(true)
    // Short pause so "Placing Your Order..." is readable; navigation happens only after the backend confirms.
    const [r] = await Promise.all([placeOrder({ name: name.trim(), mobile, method, upiRef: ref }), new Promise((ok) => setTimeout(ok, 500))])
    if (r.ok && r.value) { uiSound('add'); nav(`/order/${r.value}`, { replace: true }); return }
    lock.current = false
    setBusy(false)
    uiSound('error')
    toast(r.ok ? 'Could not place the order. Please try again.' : r.error)
  }

  return (
    <form onSubmit={submit} noValidate>
      <Link to="/cart" className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-chai-500 hover:text-ink-900"><ChevronLeft className="h-4 w-4" aria-hidden />{t('cart')}</Link>
      <h1 className="text-4xl font-bold">Payment</h1>
      <p className="mb-6 mt-1 text-chai-500">Choose how to pay. Your order is confirmed and sent to the kitchen right after.</p>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 shadow-soft" aria-label="Your order">
          <h2 className="bg-ink-900 px-5 py-3 text-lg font-bold text-white">{t('yourCart')} · {t('table')} {pad2(table)}</h2>
          <div className="p-5">
            <ul className="divide-y divide-saffron-100">
              {cart.map((l, i) => (
                <li key={i} className="flex justify-between gap-3 py-2 text-sm">
                  <span>{l.qty} × {l.name}<small className="block text-chai-500">{l.desc || 'Regular'}</small></span>
                  <b>{money(l.unit * l.qty)}</b>
                </li>
              ))}
            </ul>
            <div className="mt-3 border-t border-dashed border-saffron-300 pt-2"><Summary data={totals} /></div>
            {running && (
              <p className="mt-3 rounded-xl border border-dashed border-saffron-500 bg-saffron-100 px-3 py-2 text-xs">
                You already have {money(running.total)} on bill {running.id.slice(3)}. This order is added to it, so the full bill to pay is <b>{money(due.total)}</b>.
              </p>
            )}
          </div>
        </section>

        <div className="space-y-5">
          <section className="rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft" aria-label="Your details">
            <h2 className="text-lg font-bold">Your details <span className="text-sm font-normal text-chai-500">(recommended)</span></h2>
            <p className="mb-3 text-sm text-chai-500">With your name and mobile number, all your orders join one bill and you get a profile with live order status and history.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mobile number" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={mobile} onChange={(e) => onMobile(e.target.value)} error={errs.mobile} placeholder="10-digit mobile" />
              <Field label="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errs.name} placeholder="Name" />
            </div>
            {returning && <p className="mt-2 text-sm font-semibold text-leaf-600">Welcome back, {returning.name}! This order goes into your profile.</p>}
          </section>

          <section className="rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft" aria-label="Payment method">
            <h2 className="mb-3 text-lg font-bold">Payment method</h2>
            <PayMethodPicker value={method} onChange={setMethod} />

            {method === 'upi' ? (
              <UpiPayBlock className="mt-4" amount={due.total} note={running ? `Bill ${running.id.slice(3)}` : `Table ${table}`} upiRef={ref} onRef={setRef}
                hint="On a phone, tap “Open UPI app”. Or scan this QR from another phone. Then come back and confirm below." />
            ) : (
              <p className="mt-4 rounded-2xl border border-dashed border-saffron-500 bg-saffron-100 p-3 text-sm">
                Your order goes to the kitchen now. Pay <b>{money(due.total)}</b> at the counter in cash or UPI. You can keep ordering and everything stays on one bill.
              </p>
            )}
          </section>

          <Button type="submit" variant="navy" loading={busy} className="w-full py-3.5 text-base">
            {busy ? 'Placing Your Order...' : method === 'upi' ? `I have paid ${money(due.total)} · Confirm order` : `Confirm order · pay ${money(due.total)} at counter`}
          </Button>
        </div>
      </div>
    </form>
  )
}
