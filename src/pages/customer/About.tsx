import { Armchair, Heart, Leaf, ShieldCheck, Target, Telescope, UtensilsCrossed, Users } from 'lucide-react'
import PageBanner from '@/components/layout/PageBanner'
import Reveal from '@/components/ui/Reveal'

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
const why = [[Leaf, 'Fresh ingredients'], [UtensilsCrossed, 'Delicious food'], [Users, 'Friendly staff'], [Armchair, 'Cosy atmosphere'], [ShieldCheck, 'Clean & hygienic']] as const
const values = [[ShieldCheck, 'Quality'], [Heart, 'Love'], [Leaf, 'Hygiene'], [Users, 'Hospitality']] as const

export default function About() {
  return (
    <>
      <PageBanner image="/images/dining.jpg" alt="Guests in the RestoCafe dining hall" position="center 55%" title="Our Story, Our Passion" subtitle="Where Bengali tradition meets modern café culture." />
      <div className="grid items-center gap-8 md:grid-cols-2">
        <Reveal>
          <h2 className="text-3xl font-bold">How it all started</h2>
          <p className="mt-3 leading-relaxed text-ink-700">RestoCafe began with a simple dream: bring people together over good food and warm hospitality. Inspired by Bengali culture and today’s café life, we built a garden where every meal feels like an occasion.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {([[Target, 'Mission', 'Fresh food, made with love, served with care.'], [Telescope, 'Vision', 'A favourite place for friends and families.']] as const).map(([Icon, h, p]) => (
              <div key={h} className="rounded-2xl border border-saffron-200 bg-white/70 p-4"><Icon className="mb-1 h-6 w-6 text-saffron-600" aria-hidden /><h3 className="font-sans text-base font-bold">{h}</h3><p className="text-sm text-chai-500">{p}</p></div>
            ))}
          </div>
        </Reveal>
        <Reveal delay={0.1}><img src="/images/lawn.jpg" alt="Lawn seating at RestoCafe" loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-lift" /></Reveal>
      </div>

      <h2 className="mb-4 mt-12 text-3xl font-bold">Our space</h2>
      <Gallery items={space} />

      <h2 className="mb-4 mt-12 text-3xl font-bold">From our kitchen</h2>
      <Gallery items={kitchen} />

      <h2 className="mb-4 mt-12 text-3xl font-bold">Why choose us</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {why.map(([Icon, l], i) => (
          <Reveal key={l} delay={i * 0.05} className="rounded-2xl border border-saffron-200 bg-white/70 p-4 text-center">
            <Icon className="mx-auto mb-2 h-7 w-7 text-saffron-600" aria-hidden /><p className="text-sm font-semibold">{l}</p>
          </Reveal>
        ))}
      </div>

      <section className="mt-12 rounded-3xl bg-ink-900 p-6 text-center text-white md:p-10">
        <h2 className="mb-5 text-2xl font-bold text-saffron-300">Our values</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {values.map(([Icon, l]) => <div key={l}><Icon className="mx-auto mb-1 h-7 w-7 text-saffron-400" aria-hidden /><p className="font-semibold">{l}</p></div>)}
        </div>
        <p className="mt-6 font-script text-2xl text-saffron-200">More than just food, it’s an experience.</p>
      </section>
    </>
  )
}
