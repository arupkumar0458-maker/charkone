import { useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import PageBanner from '@/components/layout/PageBanner'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import Reveal from '@/components/ui/Reveal'
import Stars from '@/components/ui/Stars'
import { useStore } from '@/context/StoreProvider'
import { Gallery } from '@/pages/customer/About'

const moments = [
  { src: '/images/crowd.jpg', alt: 'Friends dining at RestoCafe', cap: 'Good company' },
  { src: '/images/coffee.jpg', alt: 'Two takeaway coffee cups', cap: 'Coffee time' },
  { src: '/images/icedcoffee.jpg', alt: 'Iced coffee and black tea', cap: 'Cool drinks' },
  { src: '/images/fries.jpg', alt: 'Fries', cap: 'Snack time' },
  { src: '/images/mojito.jpg', alt: 'Blue mojitos', cap: 'Mojito' },
  { src: '/images/pizza.jpg', alt: 'Pizza', cap: 'Pizza night' },
  { src: '/images/tea.jpg', alt: 'Chai', cap: 'Chai time' },
  { src: '/images/dining.jpg', alt: 'Dining hall', cap: 'Lunch crowd' },
  { src: '/images/polao.jpg', alt: 'Polao', cap: 'Polao' },
  { src: '/images/platter.jpg', alt: 'Pizza and wings', cap: 'Pizza & wings' },
]

export default function Reviews() {
  const { reviews, addReview, toast } = useStore()
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [stars, setStars] = useState(5)
  const [errs, setErrs] = useState<Record<string, string>>({})

  const avg = reviews.reduce((a, r) => a + r.stars, 0) / reviews.length
  const dist = [5, 4, 3, 2, 1].map((s) => reviews.filter((r) => r.stars === s).length)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const er: Record<string, string> = {}
    if (!name.trim()) er.name = 'Please add your name'
    if (!text.trim()) er.text = 'Please write a few words'
    setErrs(er)
    if (Object.keys(er).length) return
    const r = await addReview({ name: name.trim(), stars, text: text.trim() })
    if (!r.ok) { toast(r.error); return }
    setName(''); setText(''); setStars(5)
    toast('Thank you for your review ♡')
  }

  return (
    <>
      <PageBanner image="/images/crowd.jpg" alt="Guests enjoying an evening at RestoCafe" title="What our customers say" subtitle="Every smile, every review, every memory." position="center 40%" />
      <div className="grid items-start gap-6 lg:grid-cols-[260px_1fr_320px]">
        <section className="rounded-3xl border border-saffron-200 bg-cream-50 p-5 text-center shadow-soft" aria-label="Rating summary">
          <p className="font-display text-6xl font-bold">{avg.toFixed(1)}<span className="text-2xl text-chai-500"> / 5</span></p>
          <div className="my-1 flex justify-center"><Stars value={Math.round(avg)} size="h-5 w-5" /></div>
          <p className="text-sm text-chai-500">{reviews.length} reviews</p>
          <div className="mt-4 space-y-1.5">
            {dist.map((c, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span className="w-6">{5 - i}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-saffron-100"><motion.div className="h-full origin-left rounded-full bg-saffron-400" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.8, delay: i * 0.08 }} style={{ width: `${(c / reviews.length) * 100}%` }} /></div>
                <span className="w-4 text-right">{c}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2" aria-label="Reviews">
          {reviews.map((r, i) => (
            <Reveal key={`${r.name}-${i}`} delay={(i % 4) * 0.05} className="rounded-2xl border border-saffron-200 bg-cream-50 p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-ink-900 font-bold text-saffron-400" aria-hidden>{r.name[0]?.toUpperCase()}</span>
                <div><p className="font-semibold">{r.name}</p><Stars value={r.stars} /></div>
              </div>
              <p className="mt-2 text-sm text-ink-700">{r.text}</p>
            </Reveal>
          ))}
        </section>

        <form onSubmit={submit} noValidate className="space-y-3 rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft">
          <h2 className="text-xl font-bold">Share your experience ♡</h2>
          <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} error={errs.name} autoComplete="name" />
          <div><span className="mb-1 block text-sm font-semibold">Rating</span><Stars value={stars} onChange={setStars} /></div>
          <Field as="textarea" rows={4} label="Review" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} error={errs.text} />
          <Button type="submit" variant="navy" className="w-full">Submit review</Button>
          <p className="text-xs text-chai-500">Shown on this device in the demo. With a backend, reviews wait for approval before showing publicly.</p>
        </form>
      </div>

      <h2 className="mb-4 mt-12 text-3xl font-bold">Moments at RestoCafe</h2>
      <Gallery items={moments} />
    </>
  )
}
