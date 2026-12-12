import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { LogOut, Pencil, Receipt } from 'lucide-react'
import PageBanner from '@/components/layout/PageBanner'
import StampCard from '@/components/order/StampCard'
import BillView from '@/components/order/BillView'
import Badge from '@/components/ui/Badge'
import Button, { buttonClass } from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import Sheet from '@/components/ui/Sheet'
import { STATUS_TEXT, canSeeBill, isUnpaid } from '@/features/billing/billing'
import OrderTracker from '@/components/order/OrderTracker'
import { dateOf, isMobile, money, pad2, prettyMobile, timeOf } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import { CLOUD } from '@/services/supabase/client'
import type { HydratedBill } from '@/types/domain'

function Login() {
  const { accounts, requestLogin, login } = useStore()
  const [step, setStep] = useState<'mobile' | 'otp' | 'name'>('mobile')
  const [mobile, setMobile] = useState('')
  const [otp, setOtp] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [err, setErr] = useState('')

  const send = (e: FormEvent) => {
    e.preventDefault()
    const r = requestLogin(mobile)
    if (!r.ok) return setErr(r.error)
    setErr('')
    // Live café: no SMS service on the free tier, so the number is simply saved on this phone (no fake OTP).
    if (CLOUD) return setStep('name')
    setCode(r.value ?? ''); setStep('otp')
  }
  const verify = (e: FormEvent) => {
    e.preventDefault()
    if (otp !== code) return setErr('That code is not correct')
    setErr('')
    if (accounts[mobile]) login(mobile)
    else setStep('name')
  }
  const finish = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setErr('Please enter your name')
    if (!isMobile(mobile)) return setErr('Enter a valid 10-digit mobile number')
    login(mobile, name.trim())
  }

  const box = 'mx-auto max-w-sm space-y-4 rounded-3xl border border-saffron-200 bg-cream-50 p-6 shadow-soft'
  if (step === 'mobile') return (
    <form onSubmit={send} noValidate className={box}>
      <h2 className="text-2xl font-bold">Log in or sign up</h2>
      <p className="text-sm text-chai-500">Optional. You can always order without logging in. Ordering with your name and number creates your profile automatically.</p>
      <Field label="Mobile number" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))} error={err} placeholder="10-digit mobile" />
      <Button type="submit" variant="navy" className="w-full">{CLOUD ? 'Continue' : 'Send OTP'}</Button>
    </form>
  )
  if (step === 'otp') return (
    <form onSubmit={verify} noValidate className={box}>
      <h2 className="text-2xl font-bold">Enter OTP</h2>
      <p className="text-sm text-chai-500">Sent to {prettyMobile(mobile)}.</p>
      <p className="rounded-xl border border-dashed border-saffron-500 bg-saffron-100 p-2 text-xs">Demo: no SMS is sent. Your code is <b>{code}</b>.</p>
      <Field label="4-digit code" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))} error={err} autoFocus />
      <Button type="submit" variant="navy" className="w-full">Verify</Button>
      <button type="button" onClick={() => { setStep('mobile'); setOtp(''); setErr('') }} className="mx-auto block min-h-11 text-sm font-semibold underline">Change number</button>
    </form>
  )
  return (
    <form onSubmit={finish} noValidate className={box}>
      <h2 className="text-2xl font-bold">Almost done</h2>
      <p className="text-sm text-chai-500">What should we call you?{CLOUD && <> Your profile is saved on this phone for {prettyMobile(mobile)}.</>}</p>
      <Field label="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={err} autoFocus />
      <Button type="submit" variant="navy" className="w-full">Create account</Button>
    </form>
  )
}

function Dashboard() {
  const { user, myAccount, bills, orders, logout, renameAccount, toast } = useStore()
  const [open, setOpen] = useState<HydratedBill | null>(null)
  const [edit, setEdit] = useState(false)
  const [nm, setNm] = useState('')
  const acc = myAccount ?? { name: 'Guest', mobile: user ?? '', created: new Date().toISOString(), visits: 0 }
  const mine = bills.filter((b) => b.mobile === user).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const current = mine.find((b) => isUnpaid(b))
  const paid = mine.filter((b) => b.status === 'paid')
  const spent = paid.reduce((a, b) => a + (b.paidTotal ?? b.total), 0)
  const orderCount = orders.filter((o) => o.mobile === user).length
  const live = orders.filter((o) => o.mobile === user && o.status < 5).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const fav = useMemo(() => {
    const c: Record<string, number> = {}
    mine.forEach((b) => b.items.forEach((l) => { c[l.name] = (c[l.name] || 0) + l.qty }))
    return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 3)
  }, [mine])
  const saveName = async (e: FormEvent) => {
    e.preventDefault()
    if (user && await renameAccount(user, nm)) { toast('Name updated'); setEdit(false) }
  }
  const stat = (v: string | number, l: string, c = '') => <div><p className={`font-display text-2xl font-bold ${c}`}>{v}</p><p className="text-xs text-chai-500">{l}</p></div>
  return (
    <>
      <section className="flex flex-wrap items-center gap-4 rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft">
        <span className="grid h-14 w-14 place-items-center rounded-full bg-ink-900 text-2xl font-bold text-saffron-400" aria-hidden>{acc.name[0]?.toUpperCase()}</span>
        <div className="mr-auto">
          <h2 className="flex items-center gap-2 text-2xl font-bold">{acc.name}
            <button onClick={() => { setNm(acc.name); setEdit(true) }} aria-label="Edit name" className="grid h-9 w-9 place-items-center rounded-full hover:bg-saffron-100"><Pencil className="h-4 w-4" /></button>
          </h2>
          <p className="text-sm text-chai-500">{prettyMobile(acc.mobile)} · member since {dateOf(acc.created)}</p>
        </div>
        <div className="flex gap-6 text-center">{stat(paid.length, 'Visits')}{stat(orderCount, 'Orders')}{stat(money(spent), 'Total spent', 'text-leaf-600')}</div>
        <Button variant="outline" onClick={logout}><LogOut className="h-4 w-4" aria-hidden />Log out</Button>
      </section>

      <StampCard acc={acc} />

      {current && (
        <section className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-ink-900 p-5 text-white">
          <div><p className="text-sm text-saffron-300">Running bill · {STATUS_TEXT[current.status]}</p><p className="font-display text-3xl font-bold">{money(current.total)}</p><p className="text-xs text-white/70">{current.orders.length} orders · Table {pad2(current.table)}</p></div>
          <Link to="/bill" className={buttonClass('primary')}>View &amp; pay</Link>
        </section>
      )}

      {live.length > 0 && (
        <section className="mt-6" aria-label="Live orders">
          <h2 className="mb-3 flex items-center gap-2 text-2xl font-bold"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-leaf-600" aria-hidden />Live orders</h2>
          <ul className="grid gap-3 lg:grid-cols-2">
            {live.map((o) => (
              <li key={o.id} className="rounded-2xl border border-saffron-200 bg-cream-50 p-4">
                <div className="flex items-center justify-between"><b>Order #{o.id}</b><Badge tone="blue">Table {pad2(o.table)}</Badge></div>
                <p className="mb-2 text-xs text-chai-500">{timeOf(o.createdAt)} · {o.items.map((l) => `${l.qty}× ${l.name}`).join(', ')}</p>
                <OrderTracker order={o} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {fav.length > 0 && <p className="mt-6 text-sm"><b>You often order:</b> {fav.map(([n, q]) => `${n} (${q})`).join(' · ')}</p>}

      <h2 className="mb-3 mt-6 text-2xl font-bold">Order history</h2>
      {mine.length === 0 ? (
        <p className="rounded-2xl bg-white/60 p-8 text-center text-chai-500">No orders yet. Your visits and bills appear here after you order.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {mine.map((b) => (
            <li key={b.id} className="rounded-2xl border border-saffron-200 bg-cream-50 p-4">
              <div className="flex items-center justify-between"><b>Bill {b.id.slice(3)}</b><Badge tone={b.status === 'paid' ? 'green' : 'yellow'}>{STATUS_TEXT[b.status]}</Badge></div>
              <p className="text-xs text-chai-500">{dateOf(b.createdAt)} · Table {pad2(b.table)} · {b.orders.length} {b.orders.length === 1 ? 'order' : 'orders'}</p>
              <p className="mt-1 text-xs font-semibold">{b.status === 'paid' ? `Paid ${dateOf(b.paidAt ?? b.createdAt)} ${timeOf(b.paidAt ?? b.createdAt)} · ${b.payMethod ?? ''}` : b.status === 'upi_pending' ? `UPI payment sent${b.upiAt ? ` ${timeOf(b.upiAt)}` : ''} · cashier is confirming` : b.status === 'counter' ? 'Chose to pay at the counter · not paid yet' : 'Not paid yet'}</p>
              <p className="mt-2 text-sm">{b.items.map((l) => `${l.qty}× ${l.name}`).join(', ')}</p>
              <div className="mt-3 flex items-center justify-between gap-2">
                <b className="font-display text-xl text-leaf-600">{money(b.total)}</b>
                {canSeeBill(b) ? <Button variant="outline" className="px-3" onClick={() => setOpen(b)}><Receipt className="h-4 w-4" aria-hidden />Bill</Button> : <span className="text-xs text-chai-500">Bill shows after payment</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <Sheet open={!!open} onClose={() => setOpen(null)} title="Bill">{open && <BillView bill={bills.find((x) => x.id === open.id) || open} />}</Sheet>
      <Sheet open={edit} onClose={() => setEdit(false)} title="Edit name">
        <form onSubmit={saveName} className="space-y-3"><Field label="Your name" value={nm} onChange={(e) => setNm(e.target.value)} autoFocus /><Button type="submit" variant="navy" className="w-full">Save</Button></form>
      </Sheet>
    </>
  )
}

export default function Account() {
  const { user } = useStore()
  return (
    <>
      <PageBanner image="/images/logowall.jpg" alt="RestoCafe logo wall" title="My profile" subtitle="Your name, visits, orders and bills in one place." position="center 40%" />
      {user ? <Dashboard /> : <Login />}
    </>
  )
}
