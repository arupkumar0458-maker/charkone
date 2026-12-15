import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight, Banknote, ClipboardList, Clock, Heart, Leaf, Mail, MapPin,
  MessageSquareHeart, Navigation, PackageCheck, Phone, QrCode, Send, ShoppingBag, Smartphone, UtensilsCrossed,
} from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import Reveal from '@/components/ui/Reveal'
import Stars from '@/components/ui/Stars'
import FoodCard from '@/components/menu/FoodCard'
import DishDetailModal from '@/components/menu/DishDetailModal'
import { displayName } from '@/pages/customer/Reviews'
import { SITE } from '@/constants/site'
import { useStore } from '@/context/StoreProvider'
import { cn } from '@/utils/cn'
import { dateTimeOf } from '@/utils/format'
import { useT } from '@/hooks/useT'
import { HIGH_PRIORITY } from '@/constants/motion'
import type { MenuItem } from '@/types/domain'

const MAPS_LINK = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${SITE.fullName} ${SITE.city}`)}`

/** Hero animations (original): copy staggers up; logo card scales/rotates in. */
const heroStagger = { hidden: {}, show: { transition: { staggerChildren: 0.09 } } }
const heroItem = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' as const } } }

function Eyebrow({ children, light = false }: { children: ReactNode; light?: boolean }) {
  return (
    <p className={cn('flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em]', light ? 'text-saffron-300' : 'text-saffron-600')}>
      <span className="inline-block h-2 w-2 rotate-45 bg-gold" aria-hidden />
      {children}
    </p>
  )
}

function SectionHead({ eyebrow, title, sub, center = true }: { eyebrow: string; title: string; sub?: string; center?: boolean }) {
  return (
    <Reveal className={cn(center && 'text-center')}>
      <div className={cn(center && 'flex justify-center')}><Eyebrow>{eyebrow}</Eyebrow></div>
      <h2 className="mt-2 font-display text-3xl font-bold leading-tight md:text-4xl">{title}</h2>
      {sub && <p className={cn('mt-2 leading-relaxed text-chai-500', center && 'mx-auto max-w-xl')}>{sub}</p>}
    </Reveal>
  )
}

const values = [
  [Leaf, 'Freshness & Quality', 'Thoughtfully prepared food with attention to ingredients and flavour.'],
  [UtensilsCrossed, 'Crafted with Care', 'Every dish deserves the right balance of taste and presentation.'],
  [Heart, 'Warm Hospitality', 'Making every guest feel welcome and comfortable.'],
  [Smartphone, 'A Better Dining Experience', 'Simple, convenient ways to discover dishes and enjoy your visit.'],
] as const

const journey = [
  [QrCode, 'Scan the QR', 'Scan the QR code on your table to open our menu.'],
  [ClipboardList, 'Explore the Menu', 'Browse dishes, prices and photos on your phone.'],
  [ShoppingBag, 'Add Your Favourites', 'Pick your dishes and add them to your cart.'],
  [Send, 'Place Your Order', 'Your order goes straight to our kitchen.'],
  [PackageCheck, 'Track Your Order', 'Follow your food live until it reaches your table.'],
  [Banknote, 'Pay at the Counter', 'Settle one bill for the whole visit — cash or UPI, at the counter.'],
] as const

export default function Home() {
  const { menu, reviews } = useStore()
  const t = useT()
  const [dishId, setDishId] = useState<string | null>(null)
  const reduced = useReducedMotion()

  const h = new Date().getHours()
  const open = h >= SITE.openHour && h < SITE.closeHour

  // Deterministic showcase rule: featured first, then bestseller, then new, then rated; available dishes only.
  const signature = useMemo<MenuItem[]>(
    () => [...menu].filter((i) => !i.off).sort((a, b) =>
      Number(b.featured ?? false) - Number(a.featured ?? false) ||
      Number(b.popular ?? false) - Number(a.popular ?? false) ||
      Number(b.isNew ?? false) - Number(a.isNew ?? false) ||
      (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name)).slice(0, 6),
    [menu],
  )

  const categoryCount = useMemo(() => new Set(menu.map((m) => m.cat)).size, [menu])
  const visibleReviews = useMemo(() => reviews.filter((r) => !r.hidden), [reviews])
  const topReviews = useMemo(() => [...visibleReviews].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, 3), [visibleReviews])
  const avgRating = visibleReviews.length ? visibleReviews.reduce((s, r) => s + r.stars, 0) / visibleReviews.length : 0

  useEffect(() => {
    const prevTitle = document.title
    document.title = 'RestoCafe · Good Food • Good Mood — CharKone RestoCafe, Barasat'
    const meta = document.querySelector<HTMLMetaElement>('meta[name="description"]')
    const prevDesc = meta?.content
    if (meta) meta.content = `CharKone RestoCafe near Barasat, West Bengal: where every bite feels like home. Browse the digital menu, order from your table QR, track your food and pay one bill at the counter. Open ${SITE.hours}.`
    return () => {
      document.title = prevTitle
      if (meta && prevDesc !== undefined) meta.content = prevDesc
    }
  }, [])

  return (
    <>
      {/* Hero (original first version): fixed night photo, darkened with blend layers; logo on one side, details on the other */}
      <section
        className="relative isolate overflow-hidden bg-ink-950 bg-cover bg-center md:bg-fixed"
        style={{ backgroundImage: "url('/images/night.jpg')" }}
        aria-label="Welcome"
      >
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-ink-950 via-ink-900/90 to-ink-900/55 mix-blend-multiply" aria-hidden />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_20%_45%,rgba(255,199,44,0.28),transparent_70%)] mix-blend-screen" aria-hidden />
        <div className="alpona absolute inset-x-0 bottom-0 -z-10 opacity-80" aria-hidden />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1fr_1.1fr] md:gap-14 md:py-24">
          <motion.div initial={reduced ? false : { opacity: 0, scale: 0.94, rotate: -2 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.8, ease: 'easeOut' }} className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-saffron-400/30 blur-2xl" aria-hidden />
            <div className="relative rounded-[2rem] border border-white/30 bg-cream-100/95 p-7 shadow-lift ring-1 ring-saffron-400/60">
              <img src="/images/logo.png" alt="RestoCafe: Eat, Relax, Enjoy" {...HIGH_PRIORITY} className="h-auto w-full" />
            </div>
          </motion.div>

          <motion.div variants={heroStagger} initial={reduced ? 'show' : 'hidden'} animate="show" className="text-white">
            <motion.p variants={heroItem} className="font-script text-3xl text-saffron-300 [mix-blend-mode:screen]">{t('welcome')}</motion.p>
            <motion.h1 variants={heroItem} className="font-hero text-6xl font-extrabold italic leading-[1.02] tracking-tight [mix-blend-mode:screen] sm:text-7xl lg:text-8xl">
              <span className="bg-gradient-to-r from-saffron-200 via-saffron-400 to-cream-50 bg-clip-text text-transparent">RestoCafe</span>
            </motion.h1>
            <motion.p variants={heroItem} className="mt-3 flex items-center gap-3 font-hero text-xl italic text-saffron-200">
              <span className="h-px w-10 bg-saffron-300" aria-hidden />{SITE.tagline}
            </motion.p>
            <motion.p variants={heroItem} className="mt-4 max-w-md text-lg leading-relaxed text-white/80">{t('blurb')}</motion.p>
            <motion.div variants={heroItem} className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/menu" className={buttonClass('primary', 'px-7 text-base')}>{t('viewMenu')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur">
                <span className={`h-2.5 w-2.5 rounded-full ${open ? 'bg-leaf-600' : 'bg-chili-600'}`} aria-hidden />
                {open ? 'Open now · till 11 PM' : 'Closed · opens 11 AM'}
              </span>
            </motion.div>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4">
        {/* ── Introduction ─────────────────────────────────────────────────── */}
        <section id="intro" aria-label="Introduction" className="grid scroll-mt-28 items-center gap-8 py-14 md:grid-cols-2 md:gap-12 md:py-20">
          <Reveal className="relative order-2 md:order-1">
            <img src="/images/dining.jpg" alt="Guests dining inside the CharKone RestoCafe dining hall" loading="lazy" className="aspect-[4/3] w-full rounded-t-[7rem] rounded-b-3xl object-cover shadow-lift" />
            <span aria-hidden className="absolute -bottom-3 -left-3 -z-10 hidden h-full w-full rounded-t-[7rem] rounded-b-3xl border-2 border-gold/60 sm:block" />
            <p className="mt-4 text-center font-script text-2xl text-saffron-600">{SITE.tagline}</p>
          </Reveal>
          <div className="order-1 md:order-2">
            <Reveal>
              <Eyebrow>Welcome to RestoCafe</Eyebrow>
              <h2 className="mt-2 font-display text-3xl font-bold leading-tight md:text-4xl">A Little More Than<br />Just Food.</h2>
              <p className="mt-4 leading-relaxed text-ink-700">
                At RestoCafe, every dish is an invitation to enjoy good food, meaningful moments, and the warmth of togetherness.
              </p>
              <p className="mt-3 leading-relaxed text-chai-500">
                Inspired by Bengali culture and today’s café life, we built a place where friends and families gather — over fresh food,
                warm hospitality and moments that linger long after the last bite.
              </p>
            </Reveal>
            <Reveal delay={0.1}>
              <dl className="mt-6 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-2xl border border-saffron-200 bg-white/70 px-2 py-3">
                  <dd className="font-display text-2xl font-bold">{menu.length}</dd>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-chai-500">Dishes</dt>
                </div>
                <div className="rounded-2xl border border-saffron-200 bg-white/70 px-2 py-3">
                  <dd className="font-display text-2xl font-bold">{categoryCount}</dd>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-chai-500">Categories</dt>
                </div>
                <div className="rounded-2xl border border-saffron-200 bg-white/70 px-2 py-3">
                  <dd className="font-display text-2xl font-bold">{SITE.tables}</dd>
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-chai-500">Tables</dt>
                </div>
              </dl>
              <Link to="/about" className={cn(buttonClass('navy'), 'mt-6 w-full sm:w-auto')}>
                Discover Our Story <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Reveal>
          </div>
        </section>

        {/* ── Signature dishes ─────────────────────────────────────────────── */}
        <section aria-label="Signature dishes" className="py-6 md:py-10">
          <SectionHead eyebrow="From Our Kitchen" title="Made to Make You Crave." sub="Explore a selection of favourites from our kitchen." />
          {signature.length > 0 ? (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {signature.map((item, i) => (
                <FoodCard key={item.id} item={item} index={i} showCategory onViewDetails={(it) => setDishId(it.id)} />
              ))}
            </div>
          ) : (
            <Reveal className="mx-auto mt-8 max-w-md rounded-3xl border border-dashed border-saffron-400 bg-cream-50 p-8 text-center shadow-soft">
              <UtensilsCrossed className="mx-auto h-10 w-10 text-saffron-500" aria-hidden />
              <p className="mt-3 font-semibold">Our kitchen is preparing today’s menu.</p>
              <p className="mt-1 text-sm text-chai-500">Please check the digital menu in a little while.</p>
            </Reveal>
          )}
          <Reveal className="mt-8 text-center">
            <Link to="/menu" className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
              Explore Full Menu <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Reveal>
        </section>

        {/* ── Why RestoCafe ────────────────────────────────────────────────── */}
        <section aria-label="Why RestoCafe" className="py-12 md:py-16">
          <SectionHead eyebrow="Why RestoCafe" title="Crafted With Care, Served With a Smile." />
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {values.map(([Icon, h, p], i) => (
              <Reveal key={h} delay={i * 0.07} className="group relative overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 p-6 shadow-soft transition duration-300 hover:-translate-y-1.5 hover:border-gold hover:shadow-lift">
                <span aria-hidden className="absolute -right-4 -top-4 h-16 w-16 rotate-45 rounded-2xl bg-saffron-100 transition group-hover:bg-gold/40" />
                <span className="relative grid h-12 w-12 place-items-center rounded-full bg-gold text-ink-900 shadow-press transition group-hover:scale-110" aria-hidden>
                  <Icon className="h-6 w-6" />
                </span>
                <h3 className="relative mt-4 font-display text-xl font-bold">{h}</h3>
                <p className="relative mt-2 text-sm leading-relaxed text-chai-500">{p}</p>
              </Reveal>
            ))}
          </div>
        </section>
      </div>

      {/* ── Experience gallery (full-bleed band) ───────────────────────────── */}
      <section aria-label="The RestoCafe experience" className="bg-ink-950 py-14 text-white md:py-20">
        <div className="mx-auto w-full max-w-6xl px-4">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Eyebrow light>The Experience</Eyebrow>
              <h2 className="mt-2 font-display text-3xl font-bold md:text-4xl">Good Food. Beautiful Moments.</h2>
            </div>
            <Link to="/about" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 text-sm font-bold backdrop-blur transition hover:border-gold hover:text-saffron-300">
              More about us <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Reveal>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Reveal className="group relative overflow-hidden rounded-3xl shadow-lift md:col-span-2 md:row-span-2">
              <img src="/images/lawn.jpg" alt="Lawn seating with a white picket fence and bunting at RestoCafe" loading="lazy" className="h-72 w-full object-cover transition duration-700 group-hover:scale-105 md:h-full md:min-h-[30rem]" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 to-transparent p-5 pt-10 font-display text-xl font-bold">Evenings in the garden</span>
            </Reveal>
            <Reveal delay={0.08} className="group relative overflow-hidden rounded-3xl shadow-lift">
              <img src="/images/polao.jpg" alt="Yellow polao served with salad and onion rings" loading="lazy" className="h-56 w-full object-cover transition duration-700 group-hover:scale-105 md:h-52" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 to-transparent p-4 pt-8 text-sm font-semibold">From the kitchen</span>
            </Reveal>
            <Reveal delay={0.16} className="group relative overflow-hidden rounded-3xl shadow-lift">
              <img src="/images/night.jpg" alt="String lights glowing over the RestoCafe seating area at night" loading="lazy" className="h-56 w-full object-cover transition duration-700 group-hover:scale-105 md:h-52" />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 to-transparent p-4 pt-8 text-sm font-semibold">Under the string lights</span>
            </Reveal>
          </div>
          <Reveal delay={0.1} className="mt-4 flex flex-col items-start justify-between gap-3 rounded-3xl border border-white/10 bg-white/5 p-5 backdrop-blur sm:flex-row sm:items-center md:p-6">
            <p className="font-hero text-lg italic text-saffron-200">“Good food brings people together.”</p>
            <p className="text-sm text-white/70">A garden setting, honest food, and hospitality that feels like family.</p>
          </Reveal>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4">
        {/* ── Reviews preview ──────────────────────────────────────────────── */}
        <section aria-label="Customer reviews preview" className="py-14 md:py-20">
          <SectionHead
            eyebrow="Customer Reviews"
            title="Words From Our Guests."
            sub={visibleReviews.length > 0 ? `${avgRating.toFixed(1)} average from ${visibleReviews.length} guest ${visibleReviews.length === 1 ? 'review' : 'reviews'}.` : undefined}
          />
          {topReviews.length > 0 ? (
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {topReviews.map((r, i) => (
                <Reveal as="article" key={`${r.at}-${i}`} delay={i * 0.07} className="flex flex-col rounded-3xl border border-saffron-200 bg-cream-50 p-5 shadow-soft transition duration-300 hover:-translate-y-1 hover:border-gold hover:shadow-lift">
                  <header className="flex items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-ink-900 font-display font-bold text-saffron-400" aria-hidden>
                      {(r.name.trim()[0] ?? '?').toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{displayName(r.name)}</p>
                      <Stars value={r.stars} />
                    </div>
                    <time className="ml-auto shrink-0 text-xs text-chai-500" dateTime={r.at ? new Date(r.at).toISOString() : undefined}>
                      {r.at ? dateTimeOf(new Date(r.at).toISOString()) : ''}
                    </time>
                  </header>
                  <p className="mt-3 line-clamp-4 flex-1 whitespace-pre-wrap leading-relaxed text-ink-700">{r.text}</p>
                </Reveal>
              ))}
            </div>
          ) : (
            <Reveal className="mx-auto mt-8 max-w-lg rounded-3xl border border-dashed border-saffron-400 bg-cream-50 p-8 text-center shadow-soft sm:p-10">
              <MessageSquareHeart className="mx-auto h-12 w-12 text-saffron-500" aria-hidden />
              <h3 className="mt-3 font-display text-2xl font-bold">Be the first to share your experience</h3>
              <p className="mt-2 text-chai-500">Visited us recently? Your words help the next guest — and help us serve you better.</p>
              <Link to="/reviews" className={cn(buttonClass('primary'), 'mt-5')}>
                Write a Review <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Reveal>
          )}
          {topReviews.length > 0 && (
            <Reveal className="mt-8 text-center">
              <Link to="/reviews" className={cn(buttonClass('outline'), 'w-full sm:w-auto')}>
                Read All Reviews <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Reveal>
          )}
        </section>

        {/* ── Digital dining experience ────────────────────────────────────── */}
        <section aria-label="How digital ordering works" className="pb-14 md:pb-20">
          <SectionHead eyebrow="Digital Dining" title="Your Table. Your Menu. Your Experience." sub="Ordering at RestoCafe takes less than a minute — and works entirely from your phone." />
          <div className="relative mt-10">
            <div aria-hidden className="absolute left-[8%] right-[8%] top-7 hidden border-t-2 border-dashed border-saffron-300 lg:block" />
            <motion.div
              aria-hidden
              className="absolute left-[8%] right-[8%] top-7 hidden h-0.5 origin-left bg-gold lg:block"
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 1.4, ease: 'easeOut' }}
            />
            <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-6 lg:gap-4">
              {journey.map(([Icon, h, p], i) => (
                <Reveal as="li" key={h} delay={i * 0.08} className="text-center">
                  <span className="relative mx-auto grid h-14 w-14 place-items-center rounded-full border-2 border-gold bg-cream-50 text-ink-900 shadow-soft">
                    <Icon className="h-6 w-6" aria-hidden />
                    <span className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-ink-900 font-display text-xs font-bold text-saffron-300" aria-hidden>{i + 1}</span>
                  </span>
                  <h3 className="mt-3 font-bold">{h}</h3>
                  <p className="mx-auto mt-1 max-w-[16rem] text-sm leading-relaxed text-chai-500">{p}</p>
                </Reveal>
              ))}
            </ol>
          </div>
          <Reveal className="mt-8 text-center">
            <Link to="/menu" className={cn(buttonClass('navy'), 'w-full sm:w-auto')}>
              Explore Digital Menu <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Reveal>
        </section>

        {/* ── Visit us ─────────────────────────────────────────────────────── */}
        <section aria-label="Visit us" className="pb-14 md:pb-20">
          <div className="grid items-stretch gap-5 lg:grid-cols-[1fr_1.2fr]">
            <Reveal className="relative overflow-hidden rounded-3xl shadow-lift">
              <img src="/images/sign.jpg" alt="RestoCafe signboard on the street" loading="lazy" className="h-64 w-full object-cover lg:h-full lg:min-h-80" style={{ objectPosition: 'center 30%' }} />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink-950/85 to-transparent p-5 pt-10 font-display text-xl font-bold text-white">Find your way to us</span>
            </Reveal>
            <Reveal delay={0.08} className="rounded-3xl border border-saffron-200 bg-cream-50 p-6 shadow-soft md:p-8">
              <Eyebrow>Visit Us</Eyebrow>
              <h2 className="mt-2 font-display text-3xl font-bold">We’d Love to Welcome You</h2>
              <ul className="mt-5 space-y-3 text-[15px]">
                <li className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-saffron-600" aria-hidden /><span>{SITE.city}</span></li>
                <li className="flex gap-3"><Phone className="mt-0.5 h-5 w-5 shrink-0 text-saffron-600" aria-hidden /><a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className="font-semibold underline decoration-saffron-400 decoration-2 underline-offset-4 hover:text-saffron-600">{SITE.phone}</a></li>
                <li className="flex gap-3"><Mail className="mt-0.5 h-5 w-5 shrink-0 text-saffron-600" aria-hidden /><a href={`mailto:${SITE.email}`} className="break-all font-semibold underline decoration-saffron-400 decoration-2 underline-offset-4 hover:text-saffron-600">{SITE.email}</a></li>
                <li className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-saffron-600" aria-hidden /><span>{SITE.hours}{open ? ' · Open now' : ' · Currently closed'}</span></li>
              </ul>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <a href={MAPS_LINK} target="_blank" rel="noopener noreferrer" className={cn(buttonClass('primary'), 'w-full sm:w-auto')}>
                  <Navigation className="h-4 w-4" aria-hidden /> Get Directions
                </a>
                <Link to="/contact" className={cn(buttonClass('outline'), 'w-full sm:w-auto')}>
                  Contact Us <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </Reveal>
          </div>
        </section>
      </div>

      {/* ── Final CTA ──────────────────────────────────────────────────────── */}
      <section aria-label="Your next favourite meal" className="relative overflow-hidden bg-ink-950 py-16 text-center text-white md:py-24">
        <div className="alpona absolute inset-x-0 top-0 opacity-70" aria-hidden />
        <motion.span aria-hidden className="absolute -left-12 -top-12 h-44 w-44 rotate-45 rounded-[2rem] border-2 border-gold/25" animate={{ rotate: [45, 90] }} transition={{ duration: 28, repeat: Infinity, repeatType: 'mirror', ease: 'linear' }} />
        <motion.span aria-hidden className="absolute -bottom-16 -right-8 h-48 w-48 rounded-full bg-gold/10 blur-3xl" animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
        <div className="relative mx-auto max-w-2xl px-4">
          <Reveal>
            <p className="font-script text-3xl text-saffron-300">{SITE.tagline}</p>
            <h2 className="mt-3 font-display text-4xl font-bold leading-tight md:text-5xl">Your Next Favourite<br />Meal <span className="italic text-gold">Awaits.</span></h2>
            <p className="mx-auto mt-4 max-w-md text-lg text-white/80">Come hungry. Leave happy. Discover the RestoCafe experience.</p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
              <Link to="/menu" className={cn(buttonClass('primary'), 'px-7 text-base')}>
                Explore Our Menu <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link to="/contact" className={cn(buttonClass('outline'), 'border-white/40 bg-white/10 text-white backdrop-blur hover:bg-white/20')}>
                Get in Touch
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      <DishDetailModal dishId={dishId} onClose={() => setDishId(null)} />
    </>
  )
}
