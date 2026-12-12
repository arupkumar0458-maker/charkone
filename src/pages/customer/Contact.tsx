import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import PageBanner from '@/components/layout/PageBanner'
import Button, { buttonClass } from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import Reveal from '@/components/ui/Reveal'
import { SITE } from '@/constants/site'
import { isMobile } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import { CAFE_WA, waChat } from '@/utils/whatsapp'

const today = () => new Date().toISOString().slice(0, 10)
const panel = 'space-y-3 rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft'

function MessageForm() {
  const { addMessage, toast } = useStore()
  const [f, setF] = useState({ name: '', email: '', mobile: '', subject: 'Feedback', message: '' })
  const [errs, setErrs] = useState<Record<string, string>>({})
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (!f.name.trim()) er.name = 'Required'
    if (!f.message.trim()) er.message = 'Required'
    if (!f.email.trim() && !f.mobile) er.mobile = 'Add an email or mobile number'
    else if (f.mobile && !isMobile(f.mobile)) er.mobile = 'Enter a valid 10-digit number'
    setErrs(er)
    if (Object.keys(er).length) return
    const r = await addMessage(f)
    if (!r.ok) { toast(r.error); return }
    setF({ name: '', email: '', mobile: '', subject: 'Feedback', message: '' })
    toast('Message saved. We will get back to you!')
  }
  return (
    <form onSubmit={submit} noValidate className={panel}>
      <h2 className="text-xl font-bold">Send us a message</h2>
      <Field label="Full name" value={f.name} onChange={set('name')} error={errs.name} autoComplete="name" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Email" type="email" value={f.email} onChange={set('email')} autoComplete="email" />
        <Field label="Mobile" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF((x) => ({ ...x, mobile: e.target.value.replace(/\D/g, '') }))} error={errs.mobile} />
      </div>
      <Field as="select" label="Topic" value={f.subject} onChange={set('subject')}>{['Feedback', 'Enquiry', 'Party / Event', 'Other'].map((o) => <option key={o}>{o}</option>)}</Field>
      <Field as="textarea" rows={4} label="Message" value={f.message} onChange={set('message')} error={errs.message} />
      <Button type="submit" variant="navy" className="w-full">Send message</Button>
    </form>
  )
}

function BookingForm() {
  const { addBooking, toast } = useStore()
  const empty = { name: '', mobile: '', date: '', time: '', guests: '2' }
  const [f, setF] = useState(empty)
  const [errs, setErrs] = useState<Record<string, string>>({})
  const [sent, setSent] = useState<typeof empty | null>(null)
  const set = (k: keyof typeof f) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (!f.name.trim()) er.name = 'Required'
    if (!isMobile(f.mobile)) er.mobile = 'Enter a valid 10-digit number'
    if (!f.date || f.date < today()) er.date = 'Pick today or a later date'
    if (!f.time || f.time < '11:00' || f.time > '22:30') er.time = 'We are open 11:00 AM to 11:00 PM'
    setErrs(er)
    if (Object.keys(er).length) return
    const r = await addBooking(f)
    if (!r.ok) { toast(r.error); return }
    setSent(f)
    setF(empty)
    toast(`Table request saved for ${f.date} at ${f.time}`)
  }
  return (
    <form onSubmit={submit} noValidate className={panel}>
      <h2 className="text-xl font-bold">Planning a visit?</h2>
      <p className="text-sm text-chai-500">Reserve your favourite table. We confirm by phone.</p>
      <Field label="Name" value={f.name} onChange={set('name')} error={errs.name} autoComplete="name" />
      <Field label="Mobile" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF((x) => ({ ...x, mobile: e.target.value.replace(/\D/g, '') }))} error={errs.mobile} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date" type="date" min={today()} value={f.date} onChange={set('date')} error={errs.date} />
        <Field label="Time" type="time" min="11:00" max="22:30" value={f.time} onChange={set('time')} error={errs.time} />
      </div>
      <Field as="select" label="Guests" value={f.guests} onChange={set('guests')}>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n} guest{n > 1 ? 's' : ''}</option>)}</Field>
      <Button type="submit" variant="navy" className="w-full">Request a table</Button>
      {sent && (
        <a href={waChat(CAFE_WA, `Hello ${SITE.name}! Table request: ${sent.name}, ${sent.guests} guest${Number(sent.guests) > 1 ? 's' : ''}, ${sent.date} at ${sent.time}. Mobile ${sent.mobile}.`)} target="_blank" rel="noopener noreferrer" className={buttonClass('success', 'w-full')}>
          Also send on WhatsApp for faster confirmation
        </a>
      )}
    </form>
  )
}

export default function Contact() {
  const cards = [[MapPin, 'Location', SITE.city], [Phone, 'Phone', SITE.phone], [Mail, 'Email', SITE.email], [Clock, 'Hours', SITE.hours]] as const
  return (
    <>
      <PageBanner image="/images/lawn.jpg" alt="RestoCafe lawn seating" title="Get in touch" subtitle="Visit us, call us or drop a message." position="center 60%" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([Icon, h, v], i) => (
          <Reveal key={h} delay={i * 0.05} className="rounded-2xl border border-saffron-200 bg-cream-50 p-4 text-center">
            <Icon className="mx-auto mb-1 h-6 w-6 text-saffron-600" aria-hidden /><h2 className="font-sans text-xs font-bold uppercase tracking-wide">{h}</h2><p className="mt-1 text-sm text-ink-700">{v}</p>
          </Reveal>
        ))}
      </div>
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <MessageForm />
        <section className={panel} aria-label="Find us">
          <h2 className="text-xl font-bold">Find our café</h2>
          <img src="/images/sign.jpg" alt="RestoCafe signboard on the street" loading="lazy" className="h-56 w-full rounded-2xl object-cover" style={{ objectPosition: 'center 30%' }} />
          <p className="text-center text-sm">{SITE.city}</p>
          <a className={buttonClass('navy', 'w-full')} target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=CharKone%20RestoCafe%20Barasat%20West%20Bengal">Get directions</a>
        </section>
        <BookingForm />
      </div>
    </>
  )
}
