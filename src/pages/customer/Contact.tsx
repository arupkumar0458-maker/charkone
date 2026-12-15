import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, Check, ChevronDown, Clock, Mail, MapPin, MessageCircle, Navigation, Phone, Send } from 'lucide-react'
import Button, { buttonClass } from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import Reveal from '@/components/ui/Reveal'
import Badge from '@/components/ui/Badge'
import { SITE } from '@/constants/site'
import { HIGH_PRIORITY } from '@/constants/motion'
import { isMobile } from '@/utils/format'
import { cn } from '@/utils/cn'
import { useStore } from '@/context/StoreProvider'
import { CAFE_WA, waChat } from '@/utils/whatsapp'

const today = () => new Date().toISOString().slice(0, 10)
const panel = 'rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft md:p-6'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
/** Place-name search on Google Maps, built from the configured business name and city — no invented coordinates. */
const MAPS_QUERY = encodeURIComponent(`${SITE.fullName} ${SITE.city}`)
const MAPS_LINK = `https://www.google.com/maps/search/?api=1&query=${MAPS_QUERY}`
const MAPS_EMBED = `https://www.google.com/maps?q=${MAPS_QUERY}&output=embed`

function scrollToId(id: string) {
  const el = document.getElementById(id)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
}

function PanelHead({ icon: Icon, title, sub }: { icon: typeof MapPin; title: string; sub?: string }) {
  return (
    <header className="mb-4 flex items-start gap-3">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gold text-ink-900 shadow-press" aria-hidden>
        <Icon className="h-6 w-6" />
      </span>
      <span>
        <h2 className="font-display text-2xl font-bold leading-tight">{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-chai-500">{sub}</p>}
      </span>
    </header>
  )
}

function SuccessNote({ children }: { children: ReactNode }) {
  return (
    <motion.p
      role="status"
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0 }}
      className="mt-4 flex items-center gap-2 rounded-2xl border border-leaf-600/30 bg-leaf-50 p-3 text-sm font-semibold text-leaf-700"
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-leaf-600 text-white" aria-hidden>
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
      {children}
    </motion.p>
  )
}

function MessageForm() {
  const { addMessage, toast, user, accounts, myAccount } = useStore()
  const profileName = (user && accounts[user]?.name) || (myAccount && myAccount.name !== 'Guest' ? myAccount.name : '')
  const [f, setF] = useState({ name: '', email: '', mobile: '', subject: 'Feedback', message: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const lock = useRef(false)

  useEffect(() => {
    if (profileName) setF((x) => (x.name ? x : { ...x, name: profileName }))
    if (user) setF((x) => (x.mobile ? x : { ...x, mobile: user }))
  }, [profileName, user])

  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setF((x) => ({ ...x, [k]: e.target.value }))
    setDone(false)
    setFormError(null)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (lock.current || busy) return
    const er: Record<string, string> = {}
    if (!f.name.trim()) er.name = 'Please enter your full name'
    if (!f.message.trim()) er.message = 'Please write your message'
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) er.email = 'Enter a valid email address'
    if (f.mobile && !isMobile(f.mobile)) er.mobile = 'Enter a valid 10-digit mobile number'
    if (!f.email.trim() && !f.mobile) er.email = 'Add an email or mobile number so we can reply'
    setErrs(er)
    if (Object.keys(er).length) return
    lock.current = true
    setBusy(true)
    setFormError(null)
    const r = await addMessage({ name: f.name.trim(), email: f.email.trim(), mobile: f.mobile, subject: f.subject, message: f.message.trim() })
    lock.current = false
    setBusy(false)
    if (!r.ok) {
      // Entered data stays in the form so nothing is lost; the customer can retry.
      setFormError(r.error || 'Your message could not be sent. Please try again.')
      toast(r.error)
      return
    }
    setF({ name: profileName, email: '', mobile: user || '', subject: 'Feedback', message: '' })
    setDone(true)
    setErrs({})
    toast('Message sent')
  }

  return (
    <form id="contact-form" onSubmit={submit} noValidate className={cn(panel, 'scroll-mt-24')} aria-label="Send us a message">
      <PanelHead icon={Send} title="Send Us a Message" sub="We usually reply within opening hours." />
      <AnimatePresence initial={false}>
        {done && <SuccessNote>Thank you! Your message has been received.</SuccessNote>}
      </AnimatePresence>
      <div className="mt-4 space-y-3">
        <Field label="Full Name" value={f.name} onChange={set('name')} maxLength={60} error={errs.name} autoComplete="name" placeholder="Your name" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Email Address" type="email" value={f.email} onChange={set('email')} maxLength={120} error={errs.email} autoComplete="email" placeholder="you@example.com" />
          <Field label="Phone Number (optional)" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF((x) => ({ ...x, mobile: e.target.value.replace(/\D/g, '') }))} error={errs.mobile} autoComplete="tel" placeholder="10-digit mobile" />
        </div>
        <Field as="select" label="Subject" value={f.subject} onChange={set('subject')}>
          {['Feedback', 'Enquiry', 'Party / Event', 'Other'].map((o) => <option key={o}>{o}</option>)}
        </Field>
        <Field
          as="textarea"
          rows={5}
          className="[&>textarea]:h-36 [&>textarea]:resize-none [&>textarea]:overflow-y-auto [&>textarea]:[scrollbar-width:none]"
          label="Message"
          value={f.message}
          onChange={set('message')}
          maxLength={1000}
          error={errs.message}
          placeholder="How can we help?"
          hint={`${f.message.length} / 1000 characters`}
        />
        {formError && (
          <p role="alert" className="rounded-2xl border border-chili-600/40 bg-chili-50 p-3 text-sm font-semibold text-chili-600">{formError}</p>
        )}
        <Button type="submit" variant="navy" className="w-full" loading={busy}>
          <Send className="h-4 w-4" aria-hidden /> Send Message
        </Button>
      </div>
    </form>
  )
}

function BookingForm() {
  const { addBooking, toast } = useStore()
  const empty = { name: '', mobile: '', date: '', time: '', guests: '2' }
  const [f, setF] = useState(empty)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [sent, setSent] = useState<typeof empty | null>(null)
  const lock = useRef(false)
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => { setF((x) => ({ ...x, [k]: e.target.value })); setFormError(null); setSent(null) }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (lock.current || busy) return
    const er: Record<string, string> = {}
    if (!f.name.trim()) er.name = 'Please enter your name'
    if (!isMobile(f.mobile)) er.mobile = 'Enter a valid 10-digit number'
    if (!f.date || f.date < today()) er.date = 'Pick today or a later date'
    if (!f.time || f.time < '11:00' || f.time > '22:30') er.time = 'We are open 11:00 AM to 11:00 PM'
    setErrs(er)
    if (Object.keys(er).length) return
    lock.current = true
    setBusy(true)
    const r = await addBooking(f)
    lock.current = false
    setBusy(false)
    if (!r.ok) { setFormError(r.error || 'Your table request could not be saved. Please try again.'); return }
    setSent(f)
    setF(empty)
    toast(`Table request saved for ${f.date} at ${f.time}`)
  }
  return (
    <form onSubmit={submit} noValidate className={panel} aria-label="Request a table">
      <PanelHead icon={Clock} title="Planning a Visit?" sub="Reserve your favourite table. We confirm by phone." />
      <AnimatePresence initial={false}>
        {sent && <SuccessNote>Table request received for {sent.guests} guest{sent.guests === '1' ? '' : 's'} on {sent.date} at {sent.time}.</SuccessNote>}
      </AnimatePresence>
      <div className="mt-4 space-y-3">
        <Field label="Name" value={f.name} onChange={set('name')} maxLength={60} error={errs.name} autoComplete="name" />
        <Field label="Mobile" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF((x) => ({ ...x, mobile: e.target.value.replace(/\D/g, '') }))} error={errs.mobile} autoComplete="tel" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date" type="date" min={today()} value={f.date} onChange={set('date')} error={errs.date} />
          <Field label="Time" type="time" min="11:00" max="22:30" value={f.time} onChange={set('time')} error={errs.time} />
        </div>
        <Field as="select" label="Guests" value={f.guests} onChange={set('guests')}>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} guest{n > 1 ? 's' : ''}</option>)}</Field>
        {formError && (
          <p role="alert" className="rounded-2xl border border-chili-600/40 bg-chili-50 p-3 text-sm font-semibold text-chili-600">{formError}</p>
        )}
        <Button type="submit" variant="navy" className="w-full" loading={busy}>Request a Table</Button>
        {sent && (
          <a href={waChat(CAFE_WA, `Hello ${SITE.name}! Table request: ${sent.name}, ${sent.guests} guest${Number(sent.guests) > 1 ? 's' : ''}, ${sent.date} at ${sent.time}. Mobile ${sent.mobile}.`)} target="_blank" rel="noopener noreferrer" className={buttonClass('success', 'w-full')}>
            <MessageCircle className="h-4 w-4" aria-hidden /> Also send on WhatsApp for faster confirmation
          </a>
        )}
      </div>
    </form>
  )
}

const FAQS: { q: string; a: ReactNode }[] = [
  {
    q: 'What are your opening hours?',
    a: <>We are open {SITE.hours.toLowerCase()} — every day of the week, including Sundays.</>,
  },
  {
    q: 'How can I place an order?',
    a: <>Open the <Link to="/menu" className="font-semibold text-saffron-600 underline decoration-saffron-300 underline-offset-2">digital menu</Link>, add your dishes to the cart, and place your order. Your food goes straight to our kitchen, and everything you order during the visit stays on one bill.</>,
  },
  {
    q: 'Can I order using the QR menu?',
    a: <>Yes — scan the QR code on your table to open the menu on your phone, add items at your own pace, and order as many times as you like. You can track your food live and pay by UPI or at the counter when you are done.</>,
  },
  {
    q: 'How can I contact the restaurant?',
    a: <>Call us on <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className="font-semibold text-saffron-600 underline decoration-saffron-300 underline-offset-2">{SITE.phone}</a>, email <a href={`mailto:${SITE.email}`} className="font-semibold text-saffron-600 underline decoration-saffron-300 underline-offset-2">{SITE.email}</a>, message us on WhatsApp, or use the form above.</>,
  },
  {
    q: 'How can I share feedback?',
    a: <>We love hearing from you — leave a star rating and a few words on our <Link to="/reviews" className="font-semibold text-saffron-600 underline decoration-saffron-300 underline-offset-2">customer reviews page</Link>, or send a message with the form above and we will get back to you.</>,
  },
]

function FaqItem({ q, a, open, onToggle, id }: { q: string; a: ReactNode; open: boolean; onToggle: () => void; id: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-saffron-200 bg-cream-50 shadow-soft">
      <h3>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          id={`${id}-button`}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-5 py-3 text-left font-bold"
        >
          {q}
          <ChevronDown className={cn('h-5 w-5 shrink-0 text-saffron-600 transition-transform duration-300', open && 'rotate-180')} aria-hidden />
        </button>
      </h3>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`${id}-panel`}
            role="region"
            aria-labelledby={`${id}-button`}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: 'easeInOut' }}
            className="overflow-hidden"
          >
            <p className="px-5 pb-4 leading-relaxed text-ink-700">{a}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default function Contact() {
  const [openFaq, setOpenFaq] = useState(0)
  const [openNow] = useState(() => { const h = new Date().getHours(); return h >= SITE.openHour && h < SITE.closeHour })
  const tel = `tel:${SITE.phone.replace(/\s/g, '')}`

  useEffect(() => {
    const prevTitle = document.title
    document.title = 'Contact Us · CharKone RestoCafe — Visit, Call or Message'
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    const prevDesc = meta?.content
    if (meta) meta.content = `Visit CharKone RestoCafe (${SITE.city}). Opening hours ${SITE.hours}. Call ${SITE.phone}, email ${SITE.email}, or send us a message — we would love to hear from you.`
    return () => {
      document.title = prevTitle
      if (meta && prevDesc !== undefined) meta.content = prevDesc
    }
  }, [])

  const cards = [
    { icon: MapPin, title: 'Restaurant Address', body: <>{SITE.city}<span className="mt-2 block"><a href={MAPS_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-saffron-600 transition hover:bg-saffron-100"><Navigation className="h-4 w-4" aria-hidden />Get Directions</a></span></> },
    { icon: Phone, title: 'Phone', body: <a href={tel} className="font-semibold text-ink-900 underline decoration-saffron-400 decoration-2 underline-offset-4 hover:text-saffron-600">{SITE.phone}</a> },
    { icon: Mail, title: 'Email', body: <a href={`mailto:${SITE.email}`} className="break-all font-semibold text-ink-900 underline decoration-saffron-400 decoration-2 underline-offset-4 hover:text-saffron-600">{SITE.email}</a> },
    { icon: Clock, title: 'Opening Hours', body: <>{SITE.hours}<span className="mt-2 block"><Badge tone={openNow ? 'green' : 'yellow'}>{openNow ? 'Open now' : 'Currently closed'}</Badge></span></> },
  ] as const

  return (
    <>
      {/* Hero */}
      <header className="relative overflow-hidden rounded-3xl shadow-lift">
        <motion.img
          src="/images/lawn.jpg"
          alt="Lawn seating with a white picket fence at RestoCafe"
          initial={{ scale: 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.4, ease: 'easeOut' }}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: 'center 60%' }}
          {...HIGH_PRIORITY}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/45 to-ink-950/10" aria-hidden />
        <span aria-hidden className="absolute right-6 top-6 hidden h-16 w-16 rotate-45 rounded-xl border-2 border-gold/50 sm:block" />
        <span aria-hidden className="absolute right-16 top-20 hidden h-6 w-6 rotate-45 rounded-md bg-gold/70 sm:block" />
        <div className="relative flex min-h-[24rem] flex-col justify-end p-6 text-white sm:min-h-[27rem] md:p-10">
          <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: 'easeOut' }} className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-saffron-300">
            <span className="inline-block h-2 w-2 rotate-45 bg-gold" aria-hidden /> {SITE.fullName} · Contact
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.55, ease: 'easeOut' }} className="mt-3 max-w-2xl font-display text-4xl font-bold leading-[1.08] sm:text-5xl md:text-6xl">
            We’d Love to Hear From You
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.55, ease: 'easeOut' }} className="mt-3 max-w-xl text-base leading-relaxed text-white/85 md:text-lg">
            Have a question, need assistance, or want to share something with us? We’re here to help.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36, duration: 0.55, ease: 'easeOut' }} className="mt-6">
            <button type="button" onClick={() => scrollToId('contact-form')} className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
              Get in Touch <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </motion.div>
        </div>
      </header>

      {/* Contact information */}
      <section aria-label="Contact information" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ icon: Icon, title, body }, i) => (
          <Reveal key={title} delay={i * 0.06} className="group flex h-48 flex-col overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 p-5 text-center shadow-soft transition duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-lift">
            <span className="mx-auto grid h-12 w-12 shrink-0 place-items-center rounded-full bg-gold text-ink-900 shadow-press transition group-hover:scale-110" aria-hidden>
              <Icon className="h-6 w-6" />
            </span>
            <h2 className="mt-3 shrink-0 font-display text-lg font-bold">{title}</h2>
            <div className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-ink-700">{body}</div>
          </Reveal>
        ))}
      </section>

      {/* Forms */}
      <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
        <Reveal><MessageForm /></Reveal>
        <Reveal delay={0.08}><BookingForm /></Reveal>
      </div>

      {/* Find us */}
      <section id="find-us" aria-label="Find us" className="mt-10 scroll-mt-24">
        <Reveal className="text-center">
          <h2 className="font-display text-3xl font-bold md:text-4xl">Find Us</h2>
          <p className="mx-auto mt-2 max-w-xl text-chai-500">{SITE.city} — drop by, or let your maps app bring you straight to our door.</p>
        </Reveal>
        <div className="mt-6 grid items-stretch gap-5 lg:grid-cols-[1.5fr_1fr]">
          <Reveal className="overflow-hidden rounded-3xl border border-saffron-200 shadow-soft">
            <iframe
              title={`Map showing the location of ${SITE.fullName} near ${SITE.city}`}
              src={MAPS_EMBED}
              loading="lazy"
              className="h-72 w-full border-0 sm:h-80 lg:h-full lg:min-h-96"
            />
          </Reveal>
          <Reveal delay={0.08} className={panel}>
            <img src="/images/sign.jpg" alt="RestoCafe signboard on the street" loading="lazy" className="h-44 w-full rounded-2xl object-cover" style={{ objectPosition: 'center 30%' }} />
            <h3 className="mt-4 flex items-center gap-2 font-display text-xl font-bold"><MapPin className="h-5 w-5 text-saffron-600" aria-hidden />{SITE.fullName}</h3>
            <p className="mt-1 text-sm leading-relaxed text-ink-700">{SITE.city}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-700"><Clock className="h-4 w-4 shrink-0 text-saffron-600" aria-hidden />{SITE.hours}</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-700"><Phone className="h-4 w-4 shrink-0 text-saffron-600" aria-hidden /><a href={tel} className="font-semibold underline decoration-saffron-400 decoration-2 underline-offset-4 hover:text-saffron-600">{SITE.phone}</a></p>
            <div className="mt-4 space-y-2">
              <a className={cn(buttonClass('navy'), 'w-full')} target="_blank" rel="noopener noreferrer" href={MAPS_LINK}>
                <Navigation className="h-4 w-4" aria-hidden /> Get Directions
              </a>
              <a className={cn(buttonClass('success'), 'w-full')} target="_blank" rel="noopener noreferrer" href={waChat(CAFE_WA, `Hello ${SITE.name}! I have a question.`)}>
                <MessageCircle className="h-4 w-4" aria-hidden /> Chat on WhatsApp
              </a>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Stay connected — only channels that are actually configured */}
      <section aria-label="Stay connected" className="mt-10">
        <Reveal className="text-center">
          <h2 className="font-display text-3xl font-bold md:text-4xl">Stay Connected</h2>
          <p className="mx-auto mt-2 max-w-xl text-chai-500">The quickest way to reach us is a message — on WhatsApp we usually reply during opening hours.</p>
        </Reveal>
        <Reveal delay={0.08} className="mx-auto mt-6 max-w-md">
          <a
            href={waChat(CAFE_WA, `Hello ${SITE.name}!`)}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-4 rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft transition duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-lift"
          >
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-leaf-600 text-white shadow-press transition group-hover:scale-110" aria-hidden>
              <MessageCircle className="h-7 w-7" />
            </span>
            <span className="min-w-0">
              <b className="block font-display text-lg">WhatsApp</b>
              <small className="block text-chai-500">Chat with us on {SITE.phone}</small>
            </span>
            <ArrowRight className="ml-auto h-5 w-5 shrink-0 text-saffron-600 transition group-hover:translate-x-1" aria-hidden />
          </a>
        </Reveal>
      </section>

      {/* FAQ */}
      <section aria-label="Frequently asked questions" className="mx-auto mt-14 max-w-3xl">
        <Reveal className="text-center">
          <h2 className="font-display text-3xl font-bold md:text-4xl">Questions, Answered</h2>
        </Reveal>
        <div className="mt-6 space-y-3">
          {FAQS.map((f, i) => (
            <Reveal key={f.q} delay={i * 0.04}>
              <FaqItem id={`faq-${i}`} q={f.q} a={f.a} open={openFaq === i} onToggle={() => setOpenFaq(openFaq === i ? -1 : i)} />
            </Reveal>
          ))}
        </div>
      </section>

      {/* Visit CTA */}
      <section aria-label="Visit RestoCafe" className="relative mt-14 overflow-hidden rounded-3xl bg-ink-900 p-6 text-center text-white shadow-lift md:p-10">
        <motion.span aria-hidden className="absolute -right-10 -top-10 h-44 w-44 rotate-45 rounded-[2rem] border-2 border-gold/25" animate={{ rotate: [45, 90] }} transition={{ duration: 28, repeat: Infinity, repeatType: 'mirror', ease: 'linear' }} />
        <motion.span aria-hidden className="absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-gold/10 blur-2xl" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
        <Reveal className="relative">
          <h2 className="font-display text-3xl font-bold text-saffron-300 md:text-4xl">Visit RestoCafe</h2>
          <p className="mx-auto mt-2 max-w-md text-white/85">We look forward to welcoming you.</p>
          <div className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Link to="/menu" className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
              Explore Menu <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <button type="button" onClick={() => scrollToId('find-us')} className={cn(buttonClass('outline'), 'w-full sm:w-auto')}>
              <MapPin className="h-4 w-4" aria-hidden /> View Location
            </button>
          </div>
        </Reveal>
      </section>
    </>
  )
}
