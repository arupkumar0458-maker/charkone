import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { AlertTriangle, BadgeCheck, Banknote, CalendarDays, Check, ChefHat, ChevronRight, ClipboardList, Clock3, Hourglass, Lock, MapPin, MessageSquareHeart, NotebookPen, Receipt, Smartphone, Star, User, UtensilsCrossed } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import Button, { buttonClass } from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import Sheet from '@/components/ui/Sheet'
import Stars from '@/components/ui/Stars'
import BillView from '@/components/order/BillView'
import OrderTracker from '@/components/order/OrderTracker'
import PayPanel from '@/components/order/PayPanel'
import Summary from '@/components/order/Summary'
import { STATUS_TEXT, canSeeBill } from '@/features/billing/billing'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'
import { CLOUD, useCloudStatus } from '@/services/supabase/client'
import { cn } from '@/utils/cn'
import { dateOf, dateTimeOf, money, pad2, timeOf } from '@/utils/format'
import type { Bill } from '@/types/domain'

/** Draws the tick (pathLength is an SVG-only motion value the types do not list for motion.path). */
const DRAW_TICK: object = { initial: { pathLength: 0 }, animate: { pathLength: 1 } }

/** One-shot golden burst around the success badge (rendered only when motion is allowed). */
const SUCCESS_PARTICLES = [
  { dx: -58, dy: -34, size: 7, color: '#FFC629' },
  { dx: -30, dy: -58, size: 5, color: '#F47700' },
  { dx: 6, dy: -66, size: 8, color: '#FFC629' },
  { dx: 42, dy: -52, size: 5, color: '#E8A317' },
  { dx: 64, dy: -18, size: 7, color: '#FFC629' },
  { dx: 60, dy: 24, size: 5, color: '#F47700' },
  { dx: 34, dy: 56, size: 8, color: '#FFC629' },
  { dx: -6, dy: 66, size: 5, color: '#E8A317' },
  { dx: -44, dy: 50, size: 7, color: '#FFC629' },
  { dx: -66, dy: 12, size: 5, color: '#F47700' },
] as const

const panel = 'overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 shadow-soft'
const head = 'bg-ink-900 px-5 py-3 font-display text-lg font-bold text-white'

function Rise({ delay = 0, children, className }: { delay?: number; children: ReactNode; className?: string }) {
  const reduced = useReducedMotion()
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.div>
  )
}

type LocalReview = { stars: number; text: string; at: number }
const reviewKey = (orderId: string) => `rc2.reviewed.${orderId}`
function readLocalReview(orderId: string): LocalReview | null {
  try {
    const raw = localStorage.getItem(reviewKey(orderId))
    if (!raw) return null
    const v = JSON.parse(raw) as LocalReview
    return typeof v.stars === 'number' && typeof v.text === 'string' ? v : null
  } catch { return null }
}

/** Bill payment label — kept fully separate from food preparation status. */
function paymentLabel(bill: Bill | undefined): string {
  if (!bill) return 'Payment Pending'
  if (bill.status === 'paid') return 'Paid'
  if (bill.status === 'upi_pending' || bill.status === 'counter') return 'Payment Requested'
  return 'Payment Pending'
}
function paymentMethodLabel(bill: Bill | undefined): string {
  if (!bill) return 'Not chosen yet'
  if (bill.status === 'paid') return bill.payMethod || '—'
  if (bill.status === 'upi_pending') return 'UPI'
  return bill.payPref === 'upi' ? 'UPI (at counter)' : bill.payPref === 'counter' ? 'Cash at Counter' : 'Not chosen yet'
}

export default function Confirmed() {
  const { id } = useParams()
  const t = useT()
  const reduced = useReducedMotion()
  const { orders, bills, menu, user, accounts, myAccount, addReview, toast } = useStore()
  const { mode } = useCloudStatus()
  const o = orders.find((x) => x.id === id)
  const bill = o && bills.find((b) => b.id === o.billId)

  const [receipt, setReceipt] = useState(false)
  const [stars, setStars] = useState(0)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const lockRef = useRef(false)
  const [reviewed, setReviewed] = useState<LocalReview | null>(() => (id ? readLocalReview(id) : null))

  const notes = useMemo(() => [...new Set(o ? o.items.map((l) => l.note?.trim()).filter(Boolean) as string[] : [])], [o])
  const lastUpdate = useMemo(() => {
    if (!o) return undefined
    const all = [o.createdAt, o.prepAt, ...o.times].filter(Boolean) as string[]
    return all.length ? all.sort().at(-1) : undefined
  }, [o])

  if (!o) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-white/70 p-10 text-center">
        <Receipt className="mx-auto mb-3 h-12 w-12 text-saffron-600" aria-hidden />
        <h1 className="text-3xl font-bold">Order not found</h1>
        <p className="mb-5 mt-1 text-chai-500">This order isn’t saved on this device yet. If you just placed it, give it a moment and refresh.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link to="/bill" className={buttonClass('primary')}>View My Orders</Link>
          <Link to="/menu" className={buttonClass('outline')}>{t('backMenu')}</Link>
        </div>
      </div>
    )
  }

  const paid = bill?.status === 'paid'
  const served = o.status >= 5 && !o.cancelledAt
  const live = CLOUD && mode !== 'error'
  const customerName = o.name || bill?.name || ''
  const profileName = (user && accounts[user]?.name) || (myAccount && myAccount.name !== 'Guest' ? myAccount.name : '')

  const submitReview = async (e: FormEvent) => {
    e.preventDefault()
    if (lockRef.current || busy) return
    if (stars < 1 || stars > 5) { setErr('Please choose a star rating.'); return }
    if (!text.trim()) { setErr('Please write a few words about your experience.'); return }
    lockRef.current = true
    setBusy(true)
    setErr('')
    const r = await addReview({ name: profileName || customerName || 'Guest', stars, text: text.trim() })
    lockRef.current = false
    setBusy(false)
    if (!r.ok) {
      setErr(r.error || 'Your review could not be saved. Please try again.')
      return
    }
    const saved: LocalReview = { stars, text: text.trim(), at: Date.now() }
    try { localStorage.setItem(reviewKey(o.id), JSON.stringify(saved)) } catch { /* private mode — form simply reappears next visit */ }
    setReviewed(saved)
    toast('Thank you for your review')
  }

  return (
    <div className="relative mx-auto w-full max-w-[1180px] pb-5">
      {/* Ambient golden glows in the page background (behind cards) */}
      <div aria-hidden className="pointer-events-none absolute -top-16 right-[6%] -z-10 h-72 w-72 rounded-full bg-gold/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute bottom-10 left-[2%] -z-10 h-64 w-64 rounded-full bg-saffron-300/20 blur-3xl" />
      {/* Page header */}
      <motion.header initial={reduced ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: 'easeOut' }}>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs font-semibold text-chai-500 sm:text-sm">
          <Link to="/" className="transition hover:text-ink-900">{t('home')}</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <Link to="/bill" className="transition hover:text-ink-900">My Orders</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          <span aria-current="page" className="text-ink-900">Order Status</span>
        </nav>
        <h1 className="mt-2 font-display text-[1.7rem] font-bold leading-tight text-ink-900 sm:text-4xl">Track Your Order</h1>
        <p className="mt-1 text-sm text-chai-500 sm:text-[15px]">Your food journey, from kitchen to table.</p>
        <motion.p initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25, duration: 0.5 }} className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-ink-700 sm:text-sm">
          <span>Order <b>#{o.id}</b></span>
          <span aria-hidden className="text-saffron-500">•</span>
          <span>{dateTimeOf(o.createdAt)}</span>
        </motion.p>
      </motion.header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left column */}
        <div className="min-w-0 space-y-5">
          {/* Success hero — only reachable for a backend-confirmed order */}
          <Rise delay={0.05}>
            <section aria-label="Order placed" className="relative overflow-hidden rounded-3xl border border-gold/60 bg-cream-50 p-6 shadow-[0_0_0_4px_rgba(255,198,41,0.12),0_10px_30px_-14px_rgba(16,29,64,0.25)]">
              <span aria-hidden className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-gold via-saffron-400 to-gold" />
              <motion.span aria-hidden initial={reduced ? false : { opacity: 0, scale: 0.5, rotate: -20 }} animate={{ opacity: 1, scale: 1, rotate: 12 }} transition={{ delay: 0.9, duration: 0.5, ease: 'easeOut' }} className="absolute right-5 top-4 hidden text-gold/70 sm:block">
                <Star className="h-5 w-5 fill-current" />
              </motion.span>
              <motion.span aria-hidden initial={reduced ? false : { opacity: 0, scale: 0.5, rotate: 20 }} animate={{ opacity: 1, scale: 1, rotate: -12 }} transition={{ delay: 1.05, duration: 0.5, ease: 'easeOut' }} className="absolute bottom-4 right-8 hidden text-saffron-400/60 sm:block">
                <Star className="h-4 w-4 fill-current" />
              </motion.span>
              <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
                <span className="relative shrink-0">
                  <span aria-hidden className="absolute -inset-8 rounded-full bg-[radial-gradient(circle,rgba(255,198,41,0.5),transparent_65%)]" />
                  {!reduced && SUCCESS_PARTICLES.map((p, i) => (
                    <motion.span
                      key={i}
                      aria-hidden
                      className="absolute left-1/2 top-1/2 grid place-items-center"
                      initial={{ x: 0, y: 0, opacity: 0, scale: 0.3 }}
                      animate={{ x: p.dx, y: p.dy, opacity: [0, 1, 0], scale: [0.4, 1, 0.5] }}
                      transition={{ delay: 0.4 + i * 0.07, duration: 1.5, ease: 'easeOut' }}
                    >
                      {i % 3 === 0 ? (
                        <Star className="h-3.5 w-3.5 fill-[#FFC629] text-[#FFC629]" />
                      ) : (
                        <span className="block rounded-full" style={{ width: p.size, height: p.size, backgroundColor: p.color }} />
                      )}
                    </motion.span>
                  ))}
                  <motion.span
                    initial={reduced ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.15 }}
                    className="relative grid h-14 w-14 place-items-center rounded-full bg-leaf-600 shadow-[0_0_0_10px_rgba(27,127,59,.15)]"
                    aria-hidden
                  >
                    <svg viewBox="0 0 24 24" className="h-8 w-8" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <motion.path d="M5 12.5l4.5 4.5L19 7.5" {...DRAW_TICK} transition={{ delay: 0.35, duration: 0.45, ease: 'easeOut' }} />
                    </svg>
                  </motion.span>
                </span>
                <div className="min-w-0">
                  <motion.h2 initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.45, ease: 'easeOut' }} className="font-display text-[22px] font-bold text-ink-900 sm:text-2xl">Order Placed Successfully!</motion.h2>
                  <motion.p initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.42, duration: 0.45, ease: 'easeOut' }} className="mt-0.5 text-sm text-chai-500 sm:text-[15px]">Your order has been received by our restaurant.</motion.p>
                  <motion.p initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.54, duration: 0.45, ease: 'easeOut' }} className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm font-bold text-ink-900 sm:justify-start">
                    <span>Order #{o.id}</span>
                    <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-saffron-600" aria-hidden /> Table {pad2(o.table)}</span>
                  </motion.p>
                </div>
              </div>
            </section>
          </Rise>

          {o.cancelledAt && (
            <p role="alert" className="flex items-start gap-2 rounded-2xl border border-chili-600/40 bg-chili-50 px-4 py-3 text-sm font-semibold text-chili-600">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <span>This order was cancelled{o.cancelReason ? ` — ${o.cancelReason}` : ''}. If this is a mistake, please contact the restaurant.</span>
            </p>
          )}

          {/* Live timeline */}
          <Rise delay={0.12}>
            <section className={panel} aria-label="Your Order Journey">
              <h2 className={cn(head, 'flex items-center justify-between gap-2')}><span>Your Order Journey</span><ChefHat className="h-5 w-5 text-gold/80" aria-hidden /></h2>
              <div aria-hidden className="h-1.5 bg-gradient-to-r from-gold via-saffron-400 to-gold" />
              <div className="p-5 [background-image:radial-gradient(rgba(16,29,64,0.07)_1.2px,transparent_1.2px)] [background-size:20px_20px] sm:p-6">
                <OrderTracker order={o} />
                <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-dashed border-saffron-200 pt-3 text-xs font-semibold text-chai-500">
                  <span aria-hidden className="relative flex h-2.5 w-2.5 shrink-0">
                    {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-60 motion-reduce:animate-none" />}
                    <span className={cn('relative inline-flex h-2.5 w-2.5 rounded-full', live ? 'bg-green-500' : 'bg-saffron-400')} />
                  </span>
                  {live ? 'Live Updates' : 'Status updates automatically'}
                  {lastUpdate && (
                    <motion.span key={lastUpdate} initial={reduced ? false : { opacity: 0.2, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: 'easeOut' }}>
                      · Last updated {dateTimeOf(lastUpdate)}
                    </motion.span>
                  )}
                </p>
              </div>
            </section>
          </Rise>

          {/* Ordered items */}
          <Rise delay={0.18}>
            <section className={panel} aria-label="Your Ordered Items">
              <h2 className={cn(head, 'flex items-center justify-between gap-2')}><span>Your Ordered Items</span><UtensilsCrossed className="h-5 w-5 text-gold/80" aria-hidden /></h2>
              <div className="scrollable-content max-h-[360px] overflow-y-auto p-3 sm:p-4">
                <ul className="divide-y divide-saffron-100">
                  {o.items.map((l, i) => {
                    const dish = menu.find((m) => m.id === l.id)
                    return (
                      <motion.li
                        key={i}
                        initial={reduced ? false : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 + i * 0.05, duration: 0.35, ease: 'easeOut' }}
                        className="group flex min-h-[85px] items-center gap-3 py-2.5 sm:gap-4"
                      >
                        <span className="relative shrink-0">
                          <motion.span
                            className="block"
                            initial={reduced ? false : { opacity: 0, scale: 1.18 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.28 + i * 0.06, duration: 0.5, ease: 'easeOut' }}
                          >
                            {dish?.img ? (
                              <img src={dish.img} alt="" loading="lazy" decoding="async" className="h-[58px] w-[58px] rounded-xl object-cover ring-1 ring-transparent transition duration-300 group-hover:scale-105 group-hover:ring-2 group-hover:ring-gold/70 sm:h-16 sm:w-16" />
                            ) : (
                              <span className="grid h-[58px] w-[58px] place-items-center rounded-xl bg-saffron-100 text-2xl sm:h-16 sm:w-16" aria-hidden>{dish?.emoji ?? '🍽️'}</span>
                            )}
                          </motion.span>
                          <span aria-hidden className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-navy px-1 text-[11px] font-bold text-gold shadow">×{l.qty}</span>
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] font-bold text-ink-900 sm:text-base">{l.name}</span>
                          <small className="block truncate text-xs text-chai-500">{l.desc || 'Regular'}{l.note ? ` · Note: ${l.note}` : ''}</small>
                          <small className="mt-0.5 block text-[13px] text-chai-500">{money(l.unit)} × {l.qty}</small>
                        </span>
                        <motion.b initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 + i * 0.07, duration: 0.4, ease: 'easeOut' }} className="shrink-0 text-sm text-ink-900 sm:text-[15px]">{money(l.unit * l.qty)}</motion.b>
                      </motion.li>
                    )
                  })}
                </ul>
              </div>
            </section>
          </Rise>

          {/* Order information */}
          <Rise delay={0.24}>
            <section className={panel} aria-label="Order information">
              <h2 className={head}>Order Information</h2>
              <dl className="grid grid-cols-2 gap-3 p-5 text-sm sm:p-6">
                <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3, duration: 0.4, ease: 'easeOut' }} className="group rounded-r-2xl border-l-[3px] border-gold/50 py-1 pl-3 pr-2 transition-colors duration-300 hover:bg-saffron-100/70">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-chai-500 sm:text-[13px]"><ClipboardList className="h-4 w-4 text-saffron-600 transition-transform duration-300 group-hover:scale-125" aria-hidden />Order ID</dt>
                  <dd className="mt-1 font-bold text-ink-900">#{o.id}</dd>
                </motion.div>
                <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.37, duration: 0.4, ease: 'easeOut' }} className="group rounded-r-2xl border-l-[3px] border-gold/50 py-1 pl-3 pr-2 transition-colors duration-300 hover:bg-saffron-100/70">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-chai-500 sm:text-[13px]"><MapPin className="h-4 w-4 text-saffron-600 transition-transform duration-300 group-hover:scale-125" aria-hidden />Table Number</dt>
                  <dd className="mt-1 font-bold text-ink-900">{pad2(o.table)}</dd>
                </motion.div>
                <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.44, duration: 0.4, ease: 'easeOut' }} className="group rounded-r-2xl border-l-[3px] border-gold/50 py-1 pl-3 pr-2 transition-colors duration-300 hover:bg-saffron-100/70">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-chai-500 sm:text-[13px]"><User className="h-4 w-4 text-saffron-600 transition-transform duration-300 group-hover:scale-125" aria-hidden />Customer Name</dt>
                  <dd className="mt-1 font-bold text-ink-900">{customerName || '—'}</dd>
                </motion.div>
                <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.51, duration: 0.4, ease: 'easeOut' }} className="group rounded-r-2xl border-l-[3px] border-gold/50 py-1 pl-3 pr-2 transition-colors duration-300 hover:bg-saffron-100/70">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-chai-500 sm:text-[13px]"><CalendarDays className="h-4 w-4 text-saffron-600 transition-transform duration-300 group-hover:scale-125" aria-hidden />Order Date</dt>
                  <dd className="mt-1 font-bold text-ink-900">{dateOf(o.createdAt)}</dd>
                </motion.div>
                <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.58, duration: 0.4, ease: 'easeOut' }} className="group rounded-r-2xl border-l-[3px] border-gold/50 py-1 pl-3 pr-2 transition-colors duration-300 hover:bg-saffron-100/70">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold text-chai-500 sm:text-[13px]"><Clock3 className="h-4 w-4 text-saffron-600 transition-transform duration-300 group-hover:scale-125" aria-hidden />Order Time</dt>
                  <dd className="mt-1 font-bold text-ink-900">{timeOf(o.createdAt)}</dd>
                </motion.div>
                {notes.length > 0 && (
                  <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.65, duration: 0.4, ease: 'easeOut' }} className="group col-span-2 rounded-r-2xl border-l-[3px] border-gold/50 py-1 pl-3 pr-2 transition-colors duration-300 hover:bg-saffron-100/70 sm:col-span-1">
                    <dt className="flex items-center gap-1.5 text-xs font-semibold text-chai-500 sm:text-[13px]"><NotebookPen className="h-4 w-4 text-saffron-600 transition-transform duration-300 group-hover:scale-125" aria-hidden />Special Instructions</dt>
                    <dd className="mt-1 whitespace-pre-wrap font-bold text-ink-900">{notes.join(' · ')}</dd>
                  </motion.div>
                )}
              </dl>
            </section>
          </Rise>

          {/* Review — served orders only */}
          {!o.cancelledAt && (
            <Rise delay={0.28}>
              {served && reviewed ? (
                <section className="max-w-[720px] rounded-3xl border border-gold/60 bg-cream-50 p-6 shadow-soft sm:p-7" aria-label="Your review">
                  <div className="flex flex-col items-center text-center">
                    <motion.span initial={reduced ? false : { scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 280, damping: 18 }} className="grid h-14 w-14 place-items-center rounded-full bg-leaf-600 text-white shadow-[0_0_0_10px_rgba(27,127,59,.15)]" aria-hidden>
                      <Check className="h-8 w-8" strokeWidth={3} />
                    </motion.span>
                    <h2 className="mt-3 font-display text-[22px] font-bold text-ink-900 sm:text-2xl">Thank You for Your Feedback!</h2>
                    <div className="mt-2"><Stars value={reviewed.stars} size="h-7 w-7" /></div>
                    <p className="mt-3 max-w-md whitespace-pre-wrap text-sm leading-relaxed text-ink-700 sm:text-[15px]">“{reviewed.text}”</p>
                    <p className="mt-2 text-xs text-chai-500">{dateTimeOf(new Date(reviewed.at).toISOString())}</p>
                  </div>
                </section>
              ) : served ? (
                <motion.section
                  initial={reduced ? false : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                  className="max-w-[720px] rounded-3xl border border-saffron-200 bg-cream-50 p-6 shadow-soft sm:p-7"
                  aria-label="How was your experience?"
                >
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold text-ink-900" aria-hidden><Star className="h-6 w-6 fill-current" /></span>
                    <div>
                      <h2 className="font-display text-[22px] font-bold text-ink-900 sm:text-2xl">How Was Your Experience?</h2>
                      <p className="mt-0.5 text-sm text-chai-500 sm:text-[15px]">We hope you enjoyed your meal. Share your experience with us!</p>
                    </div>
                  </div>
                  <form onSubmit={submitReview} noValidate className="mt-5">
                    <span className="mb-1 block text-sm font-semibold" id="order-review-rating">Your rating</span>
                    <motion.div whileTap={reduced ? undefined : { scale: 0.98 }} className="flex">
                      <Stars value={stars} onChange={(v) => { setStars(v); setErr('') }} size="h-9 w-9" />
                    </motion.div>
                    <Field
                      as="textarea"
                      rows={4}
                      className="mt-3 [&>textarea]:h-[120px] [&>textarea]:resize-none"
                      label="Your review"
                      value={text}
                      onChange={(e) => { setText(e.target.value); setErr('') }}
                      maxLength={600}
                      placeholder="Tell us about your meal…"
                      hint={`${text.length} / 600 characters`}
                    />
                    {err && <p role="alert" className="mt-2 rounded-2xl border border-chili-600/40 bg-chili-50 p-3 text-sm font-semibold text-chili-600">{err}</p>}
                    <Button type="submit" variant="navy" loading={busy} disabled={stars === 0} className="mt-4 min-h-12 w-full px-6 sm:w-auto sm:min-w-[170px]">
                      Submit Review
                    </Button>
                  </form>
                </motion.section>
              ) : (
                <section className="flex max-w-[720px] items-center gap-3 rounded-3xl border border-dashed border-saffron-300 bg-cream-50 px-5 py-4 text-sm text-chai-500" aria-label="Review after serving">
                  <Lock className="h-5 w-5 shrink-0 text-saffron-600" aria-hidden />
                  <p>You can review your experience after your order is served.</p>
                </section>
              )}
            </Rise>
          )}
        </div>

        {/* Right column — bill summary + payment */}
        <div className="min-w-0 space-y-5 lg:sticky lg:top-24">
          <Rise delay={0.14}>
            <section className={panel} aria-label="Bill Summary">
              <h2 className={cn(head, 'flex items-center justify-between gap-2')}>
                <span>Bill Summary</span>
                {bill && <Badge tone={paid ? 'green' : 'yellow'}>{STATUS_TEXT[bill.status]}</Badge>}
              </h2>
              <div className="p-5 sm:p-6">
                <motion.div initial={reduced ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.28, duration: 0.5, ease: 'easeOut' }} className="rounded-2xl bg-gradient-to-b from-gold/15 to-gold/5 p-3 ring-1 ring-gold/40">
                  <Summary data={bill ?? o} />
                </motion.div>
                <dl className="mt-4 space-y-2.5 border-t border-dashed border-saffron-300 pt-4 text-sm">
                  <div className="flex items-center justify-between gap-3"><dt className="text-chai-500">Payment Method</dt><dd className="flex items-center gap-1.5 font-bold text-ink-900">{paymentMethodLabel(bill) !== 'Not chosen yet' && (bill?.status === 'upi_pending' || bill?.payPref === 'upi' || (paid && bill?.payMethod === 'UPI') ? <Smartphone className="h-4 w-4 text-saffron-600" aria-hidden /> : <Banknote className="h-4 w-4 text-saffron-600" aria-hidden />)}{paymentMethodLabel(bill)}</dd></div>
                  <div className="flex items-center justify-between gap-3"><dt className="text-chai-500">Payment Status</dt><motion.dd key={paymentLabel(bill)} initial={reduced ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: 'easeOut' }} className={cn('flex items-center gap-1.5 font-bold', paid ? 'text-leaf-700' : 'text-saffron-600')}>{paid ? <BadgeCheck className="h-4 w-4" aria-hidden /> : <Hourglass className="h-4 w-4" aria-hidden />}{paymentLabel(bill)}<span aria-hidden className={cn('h-2 w-2 rounded-full', paid ? 'bg-leaf-600' : 'animate-pulse bg-saffron-500 motion-reduce:animate-none')} /></motion.dd></div>
                  {bill && paid && bill.paidAt && (
                    <div className="flex items-center justify-between gap-3"><dt className="text-chai-500">Paid On</dt><dd className="font-bold text-ink-900">{dateTimeOf(bill.paidAt)}</dd></div>
                  )}
                </dl>
                {bill && bill.orders.length > 1 && (
                  <p className="mt-3 rounded-xl border border-dashed border-saffron-500 bg-saffron-100 p-3 text-xs">
                    This bill covers all {bill.orders.length} orders at your table so far — {money(bill.total)} is the full amount to pay, once.
                  </p>
                )}
                {bill && !paid && !canSeeBill(bill) && (
                  <p className="mt-3 flex items-start gap-2 text-xs leading-snug text-chai-500">
                    <MessageSquareHeart className="mt-0.5 h-4 w-4 shrink-0 text-saffron-600" aria-hidden />
                    Your official bill appears here once the cashier confirms your payment.
                  </p>
                )}
              </div>
            </section>
          </Rise>

          {bill && (
            <Rise delay={0.2}>
              <section className={panel} aria-label="Payment">
                <h2 className={head}>Payment</h2>
                <div className="p-5 sm:p-6">
                  <PayPanel bill={bill} onReceipt={() => setReceipt(true)} />
                </div>
              </section>
            </Rise>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <Rise delay={0.3} className="mt-8">
        <nav className="flex flex-col gap-3 sm:flex-row" aria-label="Order actions">
          <Link to="/menu" className={cn(buttonClass('outline'), 'min-h-12 w-full px-6 sm:w-auto')}>Back to Menu</Link>
          <Link to="/bill" className={cn(buttonClass('primary'), 'min-h-12 w-full px-6 sm:w-auto')}>View My Orders</Link>
        </nav>
      </Rise>

      {bill && canSeeBill(bill) && (
        <Sheet open={receipt} onClose={() => setReceipt(false)} title={paid ? 'Official Bill' : 'Temporary Payment Proof'}>
          <BillView bill={bill} />
        </Sheet>
      )}
    </div>
  )
}
