import { useEffect } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Armchair, ArrowRight, ClipboardList, Heart, Leaf, PackageCheck, QrCode, ShieldCheck, Target, Telescope, Users, UtensilsCrossed } from 'lucide-react'
import Reveal from '@/components/ui/Reveal'
import FadeContent from '@/components/FadeContent'
import { buttonClass } from '@/components/ui/Button'
import { SITE } from '@/constants/site'
import { HIGH_PRIORITY } from '@/constants/motion'
import { cn } from '@/utils/cn'

export interface GalleryItem { src: string; alt: string; cap: string; big?: boolean }

export function Gallery({ items, className = '' }: { items: GalleryItem[]; className?: string }) {
  return (
    <div className={`grid grid-cols-2 gap-3 md:grid-cols-4 ${className}`}>
      {items.map((g, i) => (
        <Reveal key={g.src} delay={i * 0.05} className={`group relative overflow-hidden rounded-2xl shadow-soft ${g.big ? 'col-span-2 row-span-2' : ''}`}>
          <img src={g.src} alt={g.alt} loading="lazy" className={`h-full w-full object-cover transition duration-700 group-hover:scale-105 ${g.big ? 'min-h-64' : 'aspect-square'}`} />
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/80 to-transparent p-3 text-sm font-semibold text-white">{g.cap}</span>
        </Reveal>
      ))}
    </div>
  )
}

const space: GalleryItem[] = [
  { src: '/images/lawn.jpg', alt: 'Lawn seating with white picket fence and bunting', cap: 'Lawn seating', big: true },
  { src: '/images/dining.jpg', alt: 'Indoor dining area with colourful walls', cap: 'Dining hall' },
  { src: '/images/logowall.jpg', alt: 'RestoCafe logo wall', cap: 'Our logo wall' },
  { src: '/images/night.jpg', alt: 'String lights over the seating area', cap: 'Evenings under the lights' },
  { src: '/images/crowd.jpg', alt: 'Guests dining under string lights', cap: 'Good company' },
  { src: '/images/mural.jpg', alt: 'Hand-drawn food mural with the CharKone diamond sign', cap: 'Our mural wall' },
]
const kitchen: GalleryItem[] = [
  { src: '/images/fries.jpg', alt: 'Peri-peri fries with coffee', cap: 'Fresh snacks' },
  { src: '/images/pizza.jpg', alt: 'Freshly baked pizza', cap: 'Pizza' },
  { src: '/images/mojito.jpg', alt: 'Blue mojito with lime and mint', cap: 'Blue mojito' },
  { src: '/images/tea.jpg', alt: 'Chai in steel cups', cap: 'Chai & coffee' },
  { src: '/images/platter.jpg', alt: 'Pizza and glazed chicken wings on a platter', cap: 'Pizza & wings' },
  { src: '/images/polao.jpg', alt: 'Yellow polao with salad and onion rings', cap: 'Polao' },
]

const philosophy = [
  [ShieldCheck, 'Quality First', 'We focus on quality ingredients and careful preparation.'],
  [Heart, 'Made with Care', 'Every dish is prepared with attention, care, and flavour.'],
  [Users, 'Hospitality Matters', 'We want every guest to feel welcomed and comfortable.'],
] as const

/** Every point below is a feature that already works in this project. */
const why = [
  [UtensilsCrossed, 'Carefully prepared food', 'Fresh dishes from our own kitchen, made to order.'],
  [ClipboardList, 'Digital menu convenience', 'Browse the full menu with photos and prices on your phone.'],
  [QrCode, 'Easy QR-based ordering', 'Scan the QR on your table and order without waiting.'],
  [Armchair, 'Comfortable dining', 'A garden setting with cosy indoor and lawn seating.'],
  [Users, 'Friendly hospitality', 'A warm welcome, whether it is your first visit or your fiftieth.'],
  [PackageCheck, 'Convenient order tracking', 'Follow your food from the kitchen to your table, live.'],
] as const

const values = [[ShieldCheck, 'Quality'], [Heart, 'Love'], [Leaf, 'Hygiene'], [Users, 'Hospitality']] as const

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { delay: 0.12 * i, duration: 0.55, ease: 'easeOut' as const } }),
}

export default function About() {
  useEffect(() => {
    const prevTitle = document.title
    document.title = 'About Us · CharKone RestoCafe — Good Food • Good Mood'
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    const prevDesc = meta?.content
    if (meta) meta.content = 'The story of CharKone RestoCafe near Barasat: Bengali tradition, café culture, carefully prepared food, QR ordering and warm hospitality.'
    return () => {
      document.title = prevTitle
      if (meta && prevDesc !== undefined) meta.content = prevDesc
    }
  }, [])

  return (
    <>
      {/* Hero — our story */}
      <header className="relative overflow-hidden rounded-3xl shadow-lift">
        <motion.img
          src="/images/dining.jpg"
          alt="Guests dining inside the CharKone RestoCafe dining hall"
          initial={{ scale: 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 1.4, ease: 'easeOut' }}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: 'center 55%' }}
          {...HIGH_PRIORITY}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/45 to-ink-950/10" aria-hidden />
        <span aria-hidden className="absolute right-6 top-6 hidden h-16 w-16 rotate-45 rounded-xl border-2 border-gold/50 sm:block" />
        <span aria-hidden className="absolute right-16 top-20 hidden h-6 w-6 rotate-45 rounded-md bg-gold/70 sm:block" />
        <div className="relative flex min-h-[26rem] flex-col justify-end p-6 text-white sm:min-h-[30rem] md:p-10">
          <motion.p variants={fadeUp} initial="hidden" animate="show" custom={0} className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-saffron-300">
            <span className="inline-block h-2 w-2 rotate-45 bg-gold" aria-hidden /> {SITE.fullName} · {SITE.city}
          </motion.p>
          <motion.h1 variants={fadeUp} initial="hidden" animate="show" custom={1} className="mt-3 max-w-2xl font-display text-4xl font-bold leading-[1.08] sm:text-5xl md:text-6xl">
            A Taste of Tradition,<br />A Touch of Love.
          </motion.h1>
          <motion.p variants={fadeUp} initial="hidden" animate="show" custom={2} className="mt-4 max-w-xl text-base leading-relaxed text-white/85 md:text-lg">
            At RestoCafe, we believe that every meal is more than just food. It is an experience built around flavour, warmth, and togetherness.
          </motion.p>
          <motion.div variants={fadeUp} initial="hidden" animate="show" custom={3} className="mt-6">
            <Link to="/menu" className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
              Explore Our Menu <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </motion.div>
        </div>
      </header>

      {/* Our story */}
      <section aria-label="Our story" className="mt-14 grid items-center gap-8 md:grid-cols-2 md:gap-12">
        <FadeContent>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.22em] text-saffron-600">
            <span className="inline-block h-2 w-2 rotate-45 bg-gold" aria-hidden /> Who we are
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold md:text-4xl">Our Story</h2>
          <div className="mt-4 space-y-3 leading-relaxed text-ink-700">
            <p>
              RestoCafe began with a simple dream: bring people together over good food and warm hospitality. Inspired by Bengali culture and
              today’s café life, we built a garden where every meal feels like an occasion.
            </p>
            <p>
              We created RestoCafe because we are passionate about delicious food — dishes prepared carefully, with quality ingredients and
              flavours people remember long after the last bite.
            </p>
            <p>
              Hospitality is at the heart of everything we do. Our goal has always been simple: that every visit feels welcoming, enjoyable,
              and memorable, whether you come for a quick chai or a leisurely family meal.
            </p>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {([[Target, 'Mission', 'Fresh food, made with love, served with care.'], [Telescope, 'Vision', 'A favourite place for friends and families.']] as const).map(([Icon, h, p]) => (
              <div key={h} className="rounded-2xl border border-saffron-200 bg-white/70 p-4 transition hover:-translate-y-0.5 hover:shadow-soft">
                <Icon className="mb-1 h-6 w-6 text-saffron-600" aria-hidden />
                <h3 className="font-sans text-base font-bold">{h}</h3>
                <p className="text-sm text-chai-500">{p}</p>
              </div>
            ))}
          </div>
        </FadeContent>
        <Reveal delay={0.1} className="relative">
          <span aria-hidden className="absolute -left-3 -top-3 hidden h-full w-full rounded-3xl border-2 border-gold/70 sm:block" />
          <img src="/images/lawn.jpg" alt="Lawn seating with a white picket fence at RestoCafe" loading="lazy" className="relative aspect-[4/3] w-full rounded-3xl object-cover shadow-lift transition duration-700 hover:scale-[1.02]" />
          <p className="mt-3 text-center font-script text-xl text-saffron-600">Where every meal feels like an occasion</p>
        </Reveal>
      </section>

      {/* Our philosophy */}
      <section aria-label="Our philosophy" className="mt-16">
        <FadeContent className="text-center">
          <h2 className="font-display text-3xl font-bold md:text-4xl">Our Philosophy</h2>
          <p className="mx-auto mt-2 max-w-xl text-chai-500">Three simple beliefs guide every dish we serve and every guest we welcome.</p>
        </FadeContent>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {philosophy.map(([Icon, h, p], i) => (
            <Reveal key={h} delay={i * 0.08} className="group rounded-3xl border border-saffron-200 bg-cream-50 p-6 text-center shadow-soft transition duration-300 hover:-translate-y-1.5 hover:border-gold hover:shadow-lift">
              <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold text-ink-900 shadow-press transition group-hover:scale-110" aria-hidden>
                <Icon className="h-7 w-7" />
              </span>
              <h3 className="mt-4 font-display text-xl font-bold">{h}</h3>
              <p className="mt-2 leading-relaxed text-chai-500">{p}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Food experience */}
      <section aria-label="More than just a meal" className="mt-16">
        <FadeContent className="text-center">
          <h2 className="font-display text-3xl font-bold md:text-4xl">More Than Just a Meal</h2>
          <p className="mx-auto mt-2 max-w-2xl leading-relaxed text-chai-500">
            Signature dishes, thoughtful presentation, and a space made for lingering — a look at the food and the moments around it.
          </p>
        </FadeContent>
        <h3 className="mb-4 mt-10 font-display text-2xl font-bold">From our kitchen</h3>
        <Gallery items={kitchen} />
        <h3 className="mb-4 mt-10 font-display text-2xl font-bold">The space</h3>
        <Gallery items={space} />
      </section>

      {/* Why choose RestoCafe */}
      <section aria-label="Why choose RestoCafe" className="mt-16">
        <FadeContent className="text-center">
          <h2 className="font-display text-3xl font-bold md:text-4xl">Why Choose RestoCafe</h2>
          <p className="mx-auto mt-2 max-w-xl text-chai-500">Good food, made easy — from the first scan at your table to the last bite.</p>
        </FadeContent>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {why.map(([Icon, h, p], i) => (
            <Reveal key={h} delay={i * 0.06} className="flex gap-4 rounded-3xl border border-saffron-200 bg-white/70 p-5 transition duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-soft">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-saffron-100 text-saffron-600" aria-hidden>
                <Icon className="h-6 w-6" />
              </span>
              <span>
                <h3 className="font-bold">{h}</h3>
                <p className="mt-1 text-sm leading-relaxed text-chai-500">{p}</p>
              </span>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Our promise */}
      <section aria-label="Our promise to you" className="relative mt-16 overflow-hidden rounded-3xl bg-ink-900 p-6 text-center text-white shadow-lift md:p-12">
        <motion.span
          aria-hidden
          className="absolute -right-10 -top-10 h-44 w-44 rotate-45 rounded-[2rem] border-2 border-gold/25"
          animate={{ rotate: [45, 90] }}
          transition={{ duration: 28, repeat: Infinity, repeatType: 'mirror', ease: 'linear' }}
        />
        <motion.span aria-hidden className="absolute -bottom-14 -left-10 h-40 w-40 rounded-full bg-gold/10 blur-2xl" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
        <FadeContent className="relative">
          <h2 className="font-display text-3xl font-bold text-saffron-300 md:text-4xl">Our Promise to You</h2>
          <blockquote className="mx-auto mt-4 max-w-2xl font-hero text-xl italic leading-relaxed text-white/90 md:text-2xl">
            “Good food brings people together. At RestoCafe, we aim to make every visit welcoming, enjoyable, and memorable.”
          </blockquote>
          <div className="mx-auto mt-8 grid max-w-lg grid-cols-2 gap-4 md:grid-cols-4">
            {values.map(([Icon, l]) => (
              <div key={l} className="text-center">
                <Icon className="mx-auto mb-1 h-7 w-7 text-saffron-400" aria-hidden />
                <p className="text-sm font-semibold">{l}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 font-script text-2xl text-saffron-200">More than just food, it’s an experience.</p>
        </FadeContent>
      </section>

      {/* Final CTA */}
      <section aria-label="Visit us" className="mt-16 text-center">
        <FadeContent>
          <h2 className="font-display text-3xl font-bold md:text-4xl">Ready for Something Delicious?</h2>
          <p className="mx-auto mt-2 max-w-md text-chai-500">Discover your favourites and enjoy the RestoCafe experience.</p>
          <div className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:max-w-none sm:flex-row sm:justify-center">
            <Link to="/menu" className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
              Explore Menu <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link to="/contact" className={cn(buttonClass('outline'), 'w-full sm:w-auto')}>Contact Us</Link>
          </div>
          <p className="mt-4 text-sm text-chai-500">{SITE.hours} · {SITE.city}</p>
        </FadeContent>
      </section>
    </>
  )
}
