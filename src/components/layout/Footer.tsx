import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { Check, Clock, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react'
import { SITE } from '@/constants/site'
import { useT } from '@/hooks/useT'
import { Logo } from '@/components/layout/Header'
import FadeContent from '@/components/FadeContent'
import { useStore } from '@/context/StoreProvider'
import { CAFE_WA, waChat } from '@/utils/whatsapp'

export default function Footer() {
  const t = useT()
  const { addMessage, myBill } = useStore()
  const reduced = useReducedMotion()
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [done, setDone] = useState(false)
  const busyRef = useRef(false)

  const h = new Date().getHours()
  const open = h >= SITE.openHour && h < SITE.closeHour
  const lastOrder = myBill?.orders?.[myBill.orders.length - 1]
  const trackingTo = lastOrder ? `/order/${lastOrder.id}` : '/bill'

  const head = 'text-sm font-bold uppercase tracking-[0.18em] text-saffron-300'
  const rule = 'mt-2 block h-px w-9 bg-gold/70'
  const a = 'block py-1.5 text-sm text-white/75 transition duration-300 hover:translate-x-0.5 hover:text-saffron-300'

  const quick: [string, string][] = [
    ['/', t('home')],
    ['/menu', 'Digital Menu'],
    ['/about', t('about')],
    ['/about', t('gallery')],
    ['/reviews', t('reviews')],
    ['/contact', 'Contact Us'],
  ]
  const explore: [string, string][] = [
    ['/menu', "Today's Specials"],
    ['/menu', 'Popular Dishes'],
    ['/menu', 'Food Categories'],
    ['/reviews', 'Customer Reviews'],
    ['/contact', 'Book a Table'],
    [trackingTo, 'Order Tracking'],
  ]

  const subscribe = async (e: FormEvent) => {
    e.preventDefault()
    if (busyRef.current) return
    const v = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      setErr('Please enter a valid email address.')
      return
    }
    busyRef.current = true
    setBusy(true)
    setErr('')
    const r = await addMessage({
      name: 'Newsletter Subscriber',
      email: v,
      mobile: '',
      subject: 'Newsletter subscription',
      message: 'Please subscribe this email address to RestoCafe updates, special dishes and offers.',
    })
    busyRef.current = false
    setBusy(false)
    if (r.ok) {
      setDone(true)
      setEmail('')
    } else {
      setErr('Could not subscribe right now. Please try again, or contact us directly.')
    }
  }

  return (
    <footer className="relative mt-8 overflow-hidden bg-[#101D40] pb-20 text-[#FFF8E8] md:pb-0">
      <div className="alpona" aria-hidden />
      <span aria-hidden className="absolute -left-32 top-40 h-72 w-72 rounded-full bg-gold/10 blur-3xl" />
      {!reduced && (
        <motion.span
          aria-hidden
          className="absolute -right-24 top-10 h-64 w-64 rounded-full bg-gold/10 blur-3xl"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        />
      )}
      <div className="relative mx-auto max-w-6xl px-4">
        {/* Newsletter */}
        <FadeContent className="pt-12">
          <div className="flex flex-col items-start justify-between gap-6 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur md:p-8 lg:flex-row lg:items-center">
            <div className="max-w-md">
              <h2 className="font-display text-2xl font-bold md:text-3xl">Stay Connected With <span className="italic text-gold">RestoCafe</span></h2>
              <p className="mt-2 text-sm leading-relaxed text-white/70">Get updates about special dishes, restaurant news and exclusive offers.</p>
            </div>
            <div className="w-full max-w-md">
              {done ? (
                <p role="status" className="flex items-center gap-2 rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold text-saffron-200">
                  <Check className="h-5 w-5 shrink-0 text-gold" aria-hidden /> Thank you — you’re on the list. We’ll keep you posted.
                </p>
              ) : (
                <form onSubmit={subscribe} noValidate>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <label htmlFor="footer-newsletter-email" className="sr-only">Email address</label>
                    <input
                      id="footer-newsletter-email"
                      type="email"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setErr('') }}
                      placeholder="Your email address"
                      className="min-h-12 flex-1 rounded-full border border-white/20 bg-white/10 px-5 text-sm text-white placeholder:text-white/40 transition focus:border-gold focus:bg-white/15 focus:outline-none focus:ring-2 focus:ring-gold/40"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="inline-flex min-h-12 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-gold px-6 text-sm font-bold text-navy shadow-press transition duration-300 hover:-translate-y-0.5 hover:bg-saffron-300 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" aria-hidden /> {busy ? 'Sending…' : 'Subscribe'}
                    </button>
                  </div>
                  {err && <p role="alert" className="mt-2 text-sm text-red-300">{err}</p>}
                </form>
              )}
            </div>
          </div>
        </FadeContent>

        {/* Main columns */}
        <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <FadeContent delay={0}>
            <div>
              <Logo light className="h-12" />
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/75">
                Good food, memorable moments. Discover delicious flavours, freshly prepared and served with love.
              </p>
              <span className="mt-4 block h-px w-12 bg-gold/70" aria-hidden />
              <div className="mt-5 flex items-center gap-3">
                <a
                  href={waChat(CAFE_WA, 'Hello RestoCafe!')}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Chat with RestoCafe on WhatsApp"
                  className="grid h-11 w-11 place-items-center rounded-full border border-white/20 text-white/85 transition duration-300 hover:-translate-y-1 hover:border-gold hover:bg-gold hover:text-navy"
                >
                  <MessageCircle className="h-5 w-5" aria-hidden />
                </a>
                <p className="font-script text-lg text-saffron-300">Good Food • Good Mood</p>
              </div>
            </div>
          </FadeContent>

          <FadeContent delay={0.08}>
            <nav aria-label="Quick links">
              <h2 className={head}>Quick Links<span className={rule} aria-hidden /></h2>
              <div className="mt-3">
                {quick.map(([to, label], i) => (
                  <Link key={`${to}-${label}-${i}`} className={a} to={to}>{label}</Link>
                ))}
              </div>
            </nav>
          </FadeContent>

          <FadeContent delay={0.16}>
            <nav aria-label="Explore">
              <h2 className={head}>Explore<span className={rule} aria-hidden /></h2>
              <div className="mt-3">
                {explore.map(([to, label]) => (
                  <Link key={label} className={a} to={to}>{label}</Link>
                ))}
              </div>
            </nav>
          </FadeContent>

          <FadeContent delay={0.24}>
            <div>
              <h2 className={head}>Contact<span className={rule} aria-hidden /></h2>
              <ul className="mt-3 space-y-2.5 text-sm text-white/80">
                <li className="flex gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                  <span>{SITE.city}</span>
                </li>
                <li className="flex gap-2.5">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                  <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className="transition hover:text-saffron-300">{SITE.phone}</a>
                </li>
                <li className="flex gap-2.5">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                  <a href={`mailto:${SITE.email}`} className="break-all transition hover:text-saffron-300">{SITE.email}</a>
                </li>
                <li className="flex gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
                  <span>
                    {SITE.hours}
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold">
                      <span aria-hidden className={`h-2 w-2 rounded-full ${open ? 'bg-green-400' : 'bg-white/40'}`} />
                      <span className={open ? 'text-green-300' : 'text-white/50'}>{open ? 'Open now' : 'Currently closed'}</span>
                    </span>
                  </span>
                </li>
              </ul>
            </div>
          </FadeContent>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="relative border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4 text-xs text-white/60">
          <p>© {new Date().getFullYear()} {SITE.name}. All Rights Reserved.</p>
          <p className="flex items-center gap-4">
            <Link to="/staff" className="transition hover:text-saffron-300">Staff login</Link>
            <Link to="/admin" className="transition hover:text-saffron-300">Admin login</Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
