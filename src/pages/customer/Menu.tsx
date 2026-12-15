import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ChevronDown, Grid2X2, Heart, History, List, Search, Sparkles, UtensilsCrossed, Volume2, VolumeX, X } from 'lucide-react'
import CartDock from '@/components/menu/CartDock'
import MenuCard from '@/components/menu/MenuCard'
import DishDetailModal from '@/components/menu/DishDetailModal'
import AnimatedList, { type AnimatedListItem } from '@/components/AnimatedList'
import FadeContent from '@/components/FadeContent'
import SplitText from '@/components/SplitText'
import Skeleton from '@/components/ui/Skeleton'
import { CAT, CATEGORIES, CAT_LABELS } from '@/constants/menu'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'
import { useUiSound } from '@/hooks/useUiSound'
import { money } from '@/utils/format'
import { cn } from '@/utils/cn'
import type { Category, MenuItem } from '@/types/domain'
import menuHeroImage from '@/assets/dishes/menu-hero.jpeg'

/** Hero animations — same language as the Home hero: line-mask heading reveal, staggered fade-ups, soft CTA scale-in. */
const heroLineUp = { hidden: {}, show: { transition: { staggerChildren: 0.16, delayChildren: 0.3 } } }
const heroLineReveal = {
  hidden: { y: '112%' },
  show: { y: '0%', transition: { duration: 0.85, ease: 'easeOut' as const } },
}
const heroDivider = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, delay: 0.9, ease: 'easeOut' as const } },
}
const heroDesc = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.65, delay: 1.05, ease: 'easeOut' as const } },
}
const heroCta = {
  hidden: { opacity: 0, y: 16, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.55, delay: 1.3, ease: 'easeOut' as const } },
}

type SortKey = 'popular' | 'price-asc' | 'price-desc' | 'name'
type Diet = 'all' | 'veg' | 'nonveg'

const RECENT_KEY = 'rc2.recentViews'
const MAX_RECENT = 8

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX_RECENT) : []
  } catch {
    return []
  }
}

const SORTERS: Record<SortKey, (a: MenuItem, b: MenuItem) => number> = {
  popular: (a, b) =>
    Number(b.popular ?? false) - Number(a.popular ?? false) ||
    Number(b.isNew ?? false) - Number(a.isNew ?? false) ||
    (b.rating ?? 0) - (a.rating ?? 0) ||
    a.name.localeCompare(b.name),
  'price-asc': (a, b) => a.price - b.price || a.name.localeCompare(b.name),
  'price-desc': (a, b) => b.price - a.price || a.name.localeCompare(b.name),
  name: (a, b) => a.name.localeCompare(b.name),
}

export default function Menu() {
  const t = useT()
  const location = useLocation()
  const { menu, lang } = useStore()
  const reduced = useReducedMotion()
  const { enabled: soundOn, toggle: toggleSound, play: uiSound } = useUiSound()
  const returnState = (location.state as { menuReturn?: { category: string; scrollY: number } } | null)?.menuReturn

  const [qRaw, setQRaw] = useState('')
  const [q, setQ] = useState('')
  const [diet, setDiet] = useState<Diet>('all')
  const [fBest, setFBest] = useState(false)
  const [fNew, setFNew] = useState(false)
  const [fAvail, setFAvail] = useState(false)
  const [fSpicy, setFSpicy] = useState(false)
  const [sortKey, setSortKey] = useState<SortKey>('popular')
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [dishId, setDishId] = useState<string | null>(null)
  const [activeCat, setActiveCat] = useState<string>(returnState?.category || 'all')
  const [recentIds, setRecentIds] = useState<string[]>(loadRecent)
  const [loading, setLoading] = useState(true)
  const suppressSpyUntil = useRef(0)

  useEffect(() => {
    const id = setTimeout(() => setQ(qRaw.trim().toLowerCase()), 150)
    return () => clearTimeout(id)
  }, [qRaw])

  useEffect(() => { const id = setTimeout(() => setLoading(false), 450); return () => clearTimeout(id) }, [])

  useLayoutEffect(() => {
    if (returnState && !loading) window.scrollTo(0, returnState.scrollY)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading])

  const hasSpicy = useMemo(() => menu.some((m) => m.spicy), [menu])

  const filtered = useMemo(() => {
    const list = menu.filter((m) => {
      if (diet === 'veg' && !m.veg) return false
      if (diet === 'nonveg' && m.veg) return false
      if (fBest && !m.popular) return false
      if (fNew && !m.isNew) return false
      if (fAvail && m.off) return false
      if (fSpicy && !m.spicy) return false
      if (!q) return true
      const haystack = [
        m.name,
        m.desc,
        CAT_LABELS[m.cat][0],
        CAT_LABELS[m.cat][1],
        m.veg ? 'veg vegetarian' : 'non-veg nonveg',
        m.popular ? 'popular bestseller' : '',
        m.isNew ? 'new' : '',
        m.spicy ? 'spicy hot' : '',
        m.off ? 'sold out' : 'available',
      ].join(' ').toLowerCase()
      return haystack.includes(q)
    })
    return [...list].sort(SORTERS[sortKey])
  }, [menu, diet, fBest, fNew, fAvail, fSpicy, q, sortKey])

  const groups = CATEGORIES.map((c): [Category, MenuItem[]] => [c, filtered.filter((m) => m.cat === c)]).filter(([, l]) => l.length > 0)
  const specialItems = useMemo(() => menu.filter((item) => item.popular || item.isNew).slice(0, 8), [menu])
  const bestsellerItems = useMemo(() => menu.filter((item) => item.popular).slice(0, 8), [menu])
  const recentItems = useMemo(
    () => recentIds.map((id) => menu.find((m) => m.id === id)).filter((m): m is MenuItem => Boolean(m)),
    [recentIds, menu],
  )
  const animatedItems: AnimatedListItem[] = filtered.map((item) => ({ id: item.id, title: item.name, description: item.desc, meta: money(item.price), image: item.img }))

  const filtersActive = diet !== 'all' || fBest || fNew || fAvail || fSpicy || qRaw.trim() !== '' || sortKey !== 'popular'
  const clearFilters = () => {
    setQRaw(''); setDiet('all'); setFBest(false); setFNew(false); setFAvail(false); setFSpicy(false); setSortKey('popular')
  }

  const openDish = (item: MenuItem) => {
    setDishId(item.id)
    setRecentIds((prev) => {
      const next = [item.id, ...prev.filter((id) => id !== item.id)].slice(0, MAX_RECENT)
      try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* private mode */ }
      return next
    })
  }

  const scrollToCategory = (key: string) => {
    setActiveCat(key)
    suppressSpyUntil.current = Date.now() + 1100
    const target = key === 'all'
      ? document.getElementById('digital-menu')
      : document.getElementById(`menu-cat-${key}`)
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Scrollspy: highlight the category section currently under the sticky bars.
  useEffect(() => {
    if (loading) return undefined
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-menu-cat]'))
    if (!sections.length) return undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (Date.now() < suppressSpyUntil.current) return
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveCat(entry.target.getAttribute('data-menu-cat') ?? 'all')
        }
      },
      { rootMargin: '-170px 0px -65% 0px', threshold: 0 },
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [loading, groups])

  const chip = (active: boolean) =>
    cn(
      'flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition sm:text-[13px]',
      active
        ? 'border-[#101D40] bg-[#101D40] text-[#FFF8E8] shadow-sm'
        : 'border-saffron-200 bg-[#FFFBF0] text-brown hover:border-[#FFC629] hover:text-navy',
    )

  const catCount = (c: Category) => menu.filter((m) => m.cat === c).length
  const catThumb = (c: Category) => menu.find((m) => m.cat === c && m.img) ?? menu.find((m) => m.cat === c)

  const dishRow = (items: MenuItem[], special: boolean) => (
    <div className="scroll-hide -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-4 pb-2 pt-1" aria-label={special ? "Today's special dishes" : 'Bestselling dishes'}>
      {items.map((item, i) => (
        <div key={item.id} className="w-[70vw] max-w-[280px] shrink-0 snap-start sm:w-[260px]">
          <MenuCard item={item} index={i} showCategory isSpecial={special} onViewDetails={openDish} />
        </div>
      ))}
    </div>
  )

  return (
    <>
      {/* Hero: dark text left, photo panel right with sharp original boundaries (no blend/mask/gradient) */}
      <section aria-label="Explore our menu" className="relative mb-6 flex flex-col overflow-hidden bg-[#050505] text-white lg:min-h-[600px] lg:flex-row">
        {/* Left: eyebrow, headline, divider, description, CTA */}
        <div className="relative z-10 flex shrink-0 flex-col justify-center px-6 pb-14 pt-14 sm:px-10 lg:w-[45%] lg:pb-16 lg:pl-[7%] lg:pr-8 lg:pt-16">
          <motion.p
            initial={reduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-[0.3em] text-saffron-300 sm:text-[13px]"
          >
            <span className="inline-block h-2 w-2 rotate-45 bg-gold" aria-hidden /> Explore Our Menu
          </motion.p>
          <motion.h1
            variants={heroLineUp}
            initial={reduced ? 'show' : 'hidden'}
            animate="show"
            className="mt-5 font-condensed text-[clamp(2.25rem,5.4vw,4.5rem)] uppercase leading-[0.95] tracking-[0.02em]"
          >
            <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
              <motion.span variants={heroLineReveal} className="block text-white will-change-transform">Delicious Food</motion.span>
            </span>
            <span className="block overflow-hidden pb-[0.08em] -mb-[0.08em]">
              <motion.span variants={heroLineReveal} className="block text-[#F47700] will-change-transform">Made With Love</motion.span>
            </span>
          </motion.h1>
          <motion.p
            aria-hidden
            variants={heroDivider}
            initial={reduced ? 'show' : 'hidden'}
            animate="show"
            className="mt-6 flex w-fit items-center gap-3"
          >
            <span className="h-px w-16 bg-white/40 sm:w-20" />
            <Heart className="h-4 w-4 fill-[#F47700] text-[#F47700]" aria-hidden />
            <span className="h-px w-16 bg-white/40 sm:w-20" />
          </motion.p>
          <motion.p
            variants={heroDesc}
            initial={reduced ? 'show' : 'hidden'}
            animate="show"
            className="mt-6 max-w-[420px] text-[15px] leading-relaxed text-white/80 sm:text-[17px]"
          >
            Discover our carefully crafted dishes, prepared with fresh ingredients and served with passion.
          </motion.p>
          <motion.span
            variants={heroCta}
            initial={reduced ? 'show' : 'hidden'}
            animate="show"
            className="mt-9 inline-block w-fit"
          >
            <button
              type="button"
              onClick={() => document.getElementById('digital-menu')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="inline-flex h-12 min-w-[170px] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#F47700] px-7 text-sm font-bold uppercase tracking-[0.12em] text-white transition duration-300 hover:-translate-y-0.5 hover:bg-[#ff8a1a] hover:shadow-[0_12px_32px_-8px_rgba(244,119,0,0.75)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F47700] active:scale-[0.98]"
            >
              Explore Dishes <ChevronDown className="h-4 w-4" aria-hidden />
            </button>
          </motion.span>
        </div>

        {/* Right: menu-hero.jpeg, full-height panel with clear sharp edges — pre-Blend presentation */}
        <motion.div
          initial={reduced ? false : { opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.4, ease: 'easeOut' }}
          className="menu-hero__image relative h-[340px] w-full shrink-0 overflow-hidden sm:h-[420px] lg:h-auto lg:w-[55%]"
        >
          <img
            src={menuHeroImage}
            alt="A spread of freshly prepared RestoCafe dishes"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        </motion.div>
      </section>

      {/* Search */}
      <section aria-label="Search the menu" className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-500" aria-hidden />
          <input
            type="search"
            value={qRaw}
            onChange={(e) => setQRaw(e.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className="field !rounded-full !py-3 !pl-12 !pr-11 shadow-soft transition focus:!border-[#FFC629] focus:shadow-[0_0_0_4px_rgba(255,198,41,0.18)]"
          />
          {qRaw && (
            <button type="button" onClick={() => setQRaw('')} aria-label="Clear search" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-saffron-100 text-ink-900 transition hover:bg-saffron-200">
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => { toggleSound(); if (!soundOn) uiSound('click') }}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Turn UI sound off' : 'Turn UI sound on'}
          title={soundOn ? 'Sound on' : 'Sound off'}
          className={cn(
            'grid h-12 w-12 shrink-0 place-items-center rounded-full border shadow-soft transition active:scale-95',
            soundOn ? 'border-[#101D40] bg-[#101D40] text-[#FFC629]' : 'border-saffron-200 bg-white text-chai-600 hover:border-[#FFC629]',
          )}
        >
          {soundOn ? <Volume2 className="h-5 w-5" aria-hidden /> : <VolumeX className="h-5 w-5" aria-hidden />}
        </button>
      </section>

      {/* Quick filters */}
      <section aria-label="Quick filters" className="mb-3">
        <div className="scroll-hide -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1">
          <button type="button" aria-pressed={diet === 'all'} onClick={() => setDiet('all')} className={chip(diet === 'all')}>All</button>
          <button type="button" aria-pressed={diet === 'veg'} onClick={() => setDiet('veg')} className={chip(diet === 'veg')}>
            <span className="inline-block h-3 w-3 rounded-[3px] border-2 border-leaf-600 p-px" aria-hidden><span className="block h-full w-full rounded-full bg-leaf-600" /></span> Veg
          </button>
          <button type="button" aria-pressed={diet === 'nonveg'} onClick={() => setDiet('nonveg')} className={chip(diet === 'nonveg')}>
            <span className="inline-block h-3 w-3 rounded-[3px] border-2 border-chili-600 p-px" aria-hidden><span className="block h-full w-full rounded-full bg-chili-600" /></span> Non-Veg
          </button>
          <button type="button" aria-pressed={fBest} onClick={() => setFBest((v) => !v)} className={chip(fBest)}>Bestseller</button>
          {hasSpicy && <button type="button" aria-pressed={fSpicy} onClick={() => setFSpicy((v) => !v)} className={chip(fSpicy)}>Spicy</button>}
          <button type="button" aria-pressed={fNew} onClick={() => setFNew((v) => !v)} className={chip(fNew)}>New</button>
          <button type="button" aria-pressed={fAvail} onClick={() => setFAvail((v) => !v)} className={chip(fAvail)}>Available</button>
          <label className="ml-auto flex shrink-0 items-center gap-2 text-xs font-semibold text-chai-600">
            <span className="hidden sm:inline">Sort</span>
            <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} aria-label="Sort dishes" className="field !w-auto !rounded-full !py-2 text-xs font-bold">
              <option value="popular">Popularity</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>
        <div className="flex items-center gap-3 px-0.5 text-xs text-chai-500" aria-live="polite">
          <span>{filtered.length} {filtered.length === 1 ? 'dish' : 'dishes'}</span>
          {filtersActive && (
            <button type="button" onClick={clearFilters} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-saffron-100 px-3 font-bold text-ink-900 transition hover:bg-saffron-200">
              <X className="h-3.5 w-3.5" aria-hidden /> Clear all filters
            </button>
          )}
        </div>
      </section>

      {/* Category navigation (sticky, scrollspy) */}
      <nav aria-label="Menu categories" className="sticky top-14 z-20 -mx-4 mb-6 border-y border-saffron-200/70 bg-cream-100/92 px-4 py-2.5 backdrop-blur sm:top-20">
        <div className="scroll-hide flex gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => scrollToCategory('all')}
            aria-current={activeCat === 'all'}
            className={cn(
              'relative flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-bold transition',
              activeCat === 'all' ? 'border-transparent text-white' : 'border-saffron-200 bg-white/85 text-brown hover:border-[#FFC629]',
            )}
          >
            {activeCat === 'all' && <motion.span layoutId="menu-cat-pill" className="absolute inset-0 rounded-full bg-[#101D40]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} aria-hidden />}
            <UtensilsCrossed className="relative z-10 h-4 w-4" aria-hidden />
            <span className="relative z-10">All Menu</span>
            <span className={cn('relative z-10 rounded-full px-1.5 text-[11px]', activeCat === 'all' ? 'bg-white/20' : 'bg-saffron-100 text-ink-900')}>{menu.length}</span>
          </button>
          {CATEGORIES.map((c) => {
            const active = activeCat === c
            const thumb = catThumb(c)
            return (
              <button
                key={c}
                type="button"
                onClick={() => scrollToCategory(c)}
                aria-current={active}
                className={cn(
                  'relative flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 text-[13px] font-bold transition',
                  active ? 'border-transparent text-white' : 'border-saffron-200 bg-white/85 text-brown hover:border-[#FFC629]',
                )}
              >
                {active && <motion.span layoutId="menu-cat-pill" className="absolute inset-0 rounded-full bg-[#101D40]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} aria-hidden />}
                {thumb?.img ? (
                  <img src={thumb.img} alt="" loading="lazy" className="relative z-10 h-6 w-6 rounded-full object-cover" />
                ) : (
                  <span className="relative z-10 text-base" aria-hidden>{thumb?.emoji ?? CAT[c].emoji}</span>
                )}
                <span className="relative z-10">{CAT_LABELS[c][lang === 'bn' ? 1 : 0]}</span>
                <span className={cn('relative z-10 rounded-full px-1.5 text-[11px]', active ? 'bg-white/20' : 'bg-saffron-100 text-ink-900')}>{catCount(c)}</span>
              </button>
            )
          })}
        </div>
      </nav>

      {/* Today's Special */}
      {specialItems.length > 0 && (
        <section id="todays-special" aria-label="Today's special" className="mb-8 scroll-mt-[170px] sm:scroll-mt-[190px]">
          <FadeContent>
            <div className="mb-1 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#C48A00]" aria-hidden />
              <SplitText text="Today's Special" tag="h2" textAlign="left" effect="fade" delay={18} duration={0.6} className="font-display text-2xl font-bold text-ink-900 sm:text-3xl" />
            </div>
            <p className="mb-2 text-sm text-chai-500">Popular favourites and new dishes, picked for today.</p>
            {dishRow(specialItems, true)}
          </FadeContent>
        </section>
      )}

      {/* Bestsellers */}
      {bestsellerItems.length > 0 && (
        <section id="bestsellers" aria-label="Bestsellers" className="mb-8 scroll-mt-[170px] sm:scroll-mt-[190px]">
          <FadeContent>
            <h2 className="mb-1 font-display text-2xl font-bold text-ink-900 sm:text-3xl">Bestsellers</h2>
            <p className="mb-2 text-sm text-chai-500">The dishes our guests order again and again.</p>
            {dishRow(bestsellerItems, false)}
          </FadeContent>
        </section>
      )}

      {/* Complete Digital Menu */}
      <div id="digital-menu" className="scroll-mt-[170px] sm:scroll-mt-[190px]">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <SplitText text={t('ourMenu')} tag="h2" textAlign="left" effect="fade" delay={16} duration={0.5} className="font-display text-2xl font-bold text-ink-900 sm:text-3xl" />
            <p className="mt-1 text-sm text-chai-500">{filtered.length} dishes · tap a dish for details and customisation</p>
          </div>
          <div className="inline-flex rounded-full border border-saffron-200 bg-white/80 p-1 shadow-soft" aria-label="Menu layout">
            <button type="button" onClick={() => setView('grid')} aria-pressed={view === 'grid'} aria-label="Grid view" className={cn('grid h-10 w-10 place-items-center rounded-full transition', view === 'grid' ? 'bg-saffron-400 text-ink-900' : 'text-chai-500')}><Grid2X2 className="h-4 w-4" /></button>
            <button type="button" onClick={() => setView('list')} aria-pressed={view === 'list'} aria-label="Animated list view" className={cn('grid h-10 w-10 place-items-center rounded-full transition', view === 'list' ? 'bg-saffron-400 text-ink-900' : 'text-chai-500')}><List className="h-4 w-4" /></button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading menu">
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-56" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-saffron-300 bg-white/60 p-10 text-center">
            <p className="font-bold text-ink-900">Nothing matches{qRaw ? ` “${qRaw}”` : ' these filters'}.</p>
            <p className="mt-1 text-sm text-chai-500">Try another word or clear the filters.</p>
            <button type="button" onClick={clearFilters} className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#101D40] px-5 text-sm font-bold text-white transition hover:bg-[#1B2C58]">
              <X className="h-4 w-4" aria-hidden /> Clear filters
            </button>
          </div>
        ) : view === 'list' ? (
          <AnimatedList items={animatedItems} theme="light" accentColor="#C48A00" animation="slide" animateOnce maxHeight={560} width="100%" radius={16} gap={8} onItemSelect={(item) => {
            if (typeof item !== 'string' && item.id !== undefined) {
              const found = menu.find((dish) => dish.id === item.id)
              if (found) openDish(found)
            }
          }} />
        ) : (
          <div className="space-y-10">
            {groups.map(([c, items]) => (
              <motion.section
                key={c}
                id={`menu-cat-${c}`}
                data-menu-cat={c}
                aria-label={CAT_LABELS[c][0]}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.06 }}
                transition={{ duration: 0.35 }}
                className="scroll-mt-[170px] sm:scroll-mt-[190px]"
              >
                <div className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <SplitText text={CAT_LABELS[c][lang === 'bn' ? 1 : 0]} tag="h3" textAlign="left" effect="fade" delay={14} duration={0.5} className="font-display text-xl font-bold text-ink-900 sm:text-2xl" />
                  <span className="text-xs font-semibold text-chai-500">{CAT[c].desc}</span>
                  <span className="rounded-full bg-saffron-100 px-2 py-0.5 text-[11px] font-bold text-ink-900">{items.length}</span>
                  <span className="hidden h-px min-w-10 flex-1 bg-gradient-to-r from-[#FFC629]/60 to-transparent sm:block" aria-hidden />
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
                  <AnimatePresence mode="popLayout">
                    {items.map((item, i) => <MenuCard key={item.id} item={item} index={i} showCategory onViewDetails={openDish} />)}
                  </AnimatePresence>
                </div>
              </motion.section>
            ))}
          </div>
        )}
      </div>

      {/* Recently viewed */}
      {recentItems.length > 0 && (
        <section aria-label="Recently viewed" className="mt-10">
          <FadeContent>
            <h2 className="mb-1 flex items-center gap-2 font-display text-xl font-bold text-ink-900 sm:text-2xl">
              <History className="h-5 w-5 text-[#C48A00]" aria-hidden /> Recently Viewed
            </h2>
            <p className="mb-2 text-sm text-chai-500">Dishes you looked at on this device.</p>
            {dishRow(recentItems, false)}
          </FadeContent>
        </section>
      )}

      <div className="h-20" />
      <CartDock />
      <DishDetailModal dishId={dishId} onClose={() => setDishId(null)} />
    </>
  )
}
