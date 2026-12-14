import { Link, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { Heart } from 'lucide-react'
import { cn } from '@/utils/cn'
import { money } from '@/utils/format'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'
import Badge from '@/components/ui/Badge'
import type { MenuItem } from '@/types/domain'

export function VegDot({ veg }: { veg: boolean }) {
  const c = veg ? 'border-leaf-600' : 'border-chili-600'
  return <span className={`inline-block h-3.5 w-3.5 shrink-0 rounded-sm border-2 p-px ${c}`} role="img" aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'}><span className={`block h-full w-full rounded-full ${veg ? 'bg-leaf-600' : 'bg-chili-600'}`} /></span>
}

export default function MenuCard({ item, index = 0, category }: { item: MenuItem; index?: number; category: string }) {
  const t = useT()
  const location = useLocation()
  const { favs, toggleFav } = useStore()
  const fav = favs.includes(item.id)
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ duration: 0.3, delay: Math.min(index, 8) * 0.03 }}
      className={cn('group relative overflow-hidden rounded-2xl border border-saffron-200 bg-cream-50 shadow-soft transition-shadow hover:shadow-lift', item.off && 'opacity-75')}
    >
      <Link to={`/item/${item.id}`} state={{ menuReturn: { category, scrollY: window.scrollY, from: location.pathname } }} className="block focus-visible:rounded-2xl" aria-label={`${item.name}, ${money(item.price)}${item.off ? ', sold out' : ''}`}>
        <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-saffron-200 to-saffron-400">
          {item.img ? (
            <img src={item.img} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
          ) : (
            <div className="grid h-full place-items-center text-6xl" aria-hidden>{item.emoji}</div>
          )}
          <div className="absolute left-2 top-2 flex gap-1">
            {item.popular && <Badge tone="navy">Popular</Badge>}
            {item.isNew && <Badge tone="green">New</Badge>}
          </div>
          {item.off && <div className="absolute inset-0 grid place-items-center bg-ink-950/55 text-sm font-bold uppercase tracking-wide text-white">Sold out</div>}
        </div>
        <div className="flex items-end justify-between gap-2 p-3">
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 font-sans text-[15px] font-semibold"><VegDot veg={item.veg} /><span className="truncate">{item.name}</span></h3>
            <p className="font-display text-lg font-bold text-leaf-600">{money(item.price)}</p>
          </div>
          <span className={cn('shrink-0 rounded-full px-4 py-2 text-sm font-bold', item.off ? 'bg-ink-300/40 text-ink-500' : 'bg-saffron-400 text-ink-900 group-hover:bg-saffron-300')}>{item.off ? '—' : `${t('add')} +`}</span>
        </div>
      </Link>
      <button onClick={() => toggleFav(item.id)} aria-pressed={fav} aria-label={fav ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`} className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow">
          <motion.span key={String(fav)} initial={{ scale: 0.6 }} animate={{ scale: 1 }}><Heart className={cn('h-[18px] w-[18px]', fav ? 'fill-chili-600 text-chili-600' : 'text-ink-700')} /></motion.span>
        </span>
      </button>
    </motion.article>
  )
}
