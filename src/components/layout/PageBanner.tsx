import { motion } from 'motion/react'
import { HIGH_PRIORITY } from '@/constants/motion'

interface Props { image: string; alt?: string; title: string; subtitle?: string; position?: string }

export default function PageBanner({ image, alt = '', title, subtitle, position = 'center' }: Props) {
  return (
    <section className="relative mb-8 h-48 overflow-hidden rounded-3xl shadow-soft sm:h-60 md:h-72">
      <motion.img src={image} alt={alt} initial={{ scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 1.2, ease: 'easeOut' }} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} {...HIGH_PRIORITY} />
      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/35 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 md:p-8">
        <h1 className="text-3xl font-bold text-white md:text-5xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-xl text-sm text-white/85 md:text-base">{subtitle}</p>}
      </div>
    </section>
  )
}
