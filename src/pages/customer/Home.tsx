import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRight, Clock, QrCode, Smile, Star, UtensilsCrossed, Utensils, Zap } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import Reveal from '@/components/ui/Reveal'
import { SITE } from '@/constants/site'
import { useT } from '@/hooks/useT'
import { HIGH_PRIORITY } from '@/constants/motion'

const stagger = { hidden: {}, show: { transition: { staggerChildren: 0.09 } } }
const item = { hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } } }

export default function Home() {
  const t = useT()
  const h = new Date().getHours()
  const open = h >= SITE.openHour && h < SITE.closeHour
  const feats = [[UtensilsCrossed, 'f1'], [Star, 'f2'], [Zap, 'f3'], [Smile, 'f4']] as const
  const steps = [[QrCode, 'Scan the QR on your table'], [Utensils, 'Order as many times as you like. Add your name and number to get your profile'], [Clock, 'One bill for the whole visit. Pay by UPI or at the counter']] as const
  return (
    <>
      {/* Hero: fixed night photo, darkened with blend layers; logo on one side, details on the other */}
      <section
        className="relative isolate overflow-hidden bg-ink-950 bg-cover bg-center md:bg-fixed"
        style={{ backgroundImage: "url('/images/night.jpg')" }}
        aria-label="Welcome"
      >
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-ink-950 via-ink-900/90 to-ink-900/55 mix-blend-multiply" aria-hidden />
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(60%_70%_at_20%_45%,rgba(255,199,44,0.28),transparent_70%)] mix-blend-screen" aria-hidden />
        <div className="alpona absolute inset-x-0 bottom-0 -z-10 opacity-80" aria-hidden />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1fr_1.1fr] md:gap-14 md:py-24">
          <motion.div initial={{ opacity: 0, scale: 0.94, rotate: -2 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.8, ease: 'easeOut' }} className="relative mx-auto w-full max-w-sm">
            <div className="absolute -inset-4 rounded-[2.5rem] bg-saffron-400/30 blur-2xl" aria-hidden />
            <div className="relative rounded-[2rem] border border-white/30 bg-cream-100/95 p-7 shadow-lift ring-1 ring-saffron-400/60">
              <img src="/images/logo.png" alt="RestoCafe: Eat, Relax, Enjoy" {...HIGH_PRIORITY} className="h-auto w-full" />
            </div>
          </motion.div>

          <motion.div variants={stagger} initial="hidden" animate="show" className="text-white">
            <motion.p variants={item} className="font-script text-3xl text-saffron-300 [mix-blend-mode:screen]">{t('welcome')}</motion.p>
            <motion.h1 variants={item} className="font-hero text-6xl font-extrabold italic leading-[1.02] tracking-tight [mix-blend-mode:screen] sm:text-7xl lg:text-8xl">
              <span className="bg-gradient-to-r from-saffron-200 via-saffron-400 to-cream-50 bg-clip-text text-transparent">RestoCafe</span>
            </motion.h1>
            <motion.p variants={item} className="mt-3 flex items-center gap-3 font-hero text-xl italic text-saffron-200">
              <span className="h-px w-10 bg-saffron-300" aria-hidden />{SITE.tagline}
            </motion.p>
            <motion.p variants={item} className="mt-4 max-w-md text-lg leading-relaxed text-white/80">{t('blurb')}</motion.p>
            <motion.div variants={item} className="mt-6 flex flex-wrap items-center gap-3">
              <Link to="/menu" className={buttonClass('primary', 'px-7 text-base')}>{t('viewMenu')} <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur">
                <span className={`h-2.5 w-2.5 rounded-full ${open ? 'bg-leaf-600' : 'bg-chili-600'}`} aria-hidden />
                {open ? 'Open now · till 11 PM' : 'Closed · opens 11 AM'}
              </span>
            </motion.div>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-6xl px-4 pb-6 pt-10">
      <section className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Highlights">
        {feats.map(([Icon, k], i) => (
          <Reveal key={k} delay={i * 0.06} className="rounded-2xl border border-saffron-200 bg-white/70 p-4 text-center transition hover:-translate-y-1 hover:shadow-soft">
            <Icon className="mx-auto mb-2 h-7 w-7 text-saffron-600" aria-hidden />
            <p className="text-sm font-semibold">{t(k)}</p>
          </Reveal>
        ))}
      </section>

      <section className="mt-10 rounded-3xl bg-ink-900 p-6 text-white md:p-8" aria-label="How it works">
        <h2 className="mb-4 text-2xl font-bold text-saffron-300">How ordering works</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {steps.map(([Icon, text], i) => (
            <Reveal as="li" key={text} delay={i * 0.08} className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-saffron-400 text-ink-900"><Icon className="h-5 w-5" aria-hidden /></span>
              <span className="text-sm font-medium"><b className="mr-1 text-saffron-300">{i + 1}.</b>{text}</span>
            </Reveal>
          ))}
        </ol>
      </section>
      </div>
    </>
  )
}
