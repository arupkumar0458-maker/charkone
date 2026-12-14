import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { AnimatePresence } from 'motion/react'
import { Image as ImageIcon, Search } from 'lucide-react'
import CartDock from '@/components/menu/CartDock'
import MenuCard from '@/components/menu/MenuCard'
import Skeleton from '@/components/ui/Skeleton'
import Sheet from '@/components/ui/Sheet'
import Tabs from '@/components/ui/Tabs'
import { CATEGORIES, CAT_LABELS, MENU_CARD_PHOTOS } from '@/constants/menu'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'
import type { Category, MenuItem } from '@/types/domain'

export default function Menu() {
  const t = useT()
  const location = useLocation()
  const { menu, lang } = useStore()
  const [vegOnly, setVegOnly] = useState(false)
  const [card, setCard] = useState(false)
  const returnState = (location.state as { menuReturn?: { category: string; scrollY: number } } | null)?.menuReturn
  const [cat, setCat] = useState(returnState?.category || 'all')
  const [q, setQ] = useState('')
  const [loading, setLoading] = useState(true)
  const categoryBarRef = useRef<HTMLDivElement>(null)
  const listingRef = useRef<HTMLDivElement>(null)
  const categoryChangePending = useRef(false)
  const list = useMemo(() => menu.filter((m) => (cat === 'all' || m.cat === cat) && (!vegOnly || m.veg) && m.name.toLowerCase().includes(q.trim().toLowerCase())), [menu, cat, q, vegOnly])
  const groups = CATEGORIES.map((c): [Category, MenuItem[]] => [c, list.filter((m) => m.cat === c)]).filter(([, l]) => l.length)
  const tabs = [{ value: 'all', label: t('all') }, ...CATEGORIES.map((c) => ({ value: c, label: CAT_LABELS[c][lang === 'bn' ? 1 : 0] }))]
  useEffect(() => { const id = setTimeout(() => setLoading(false), 450); return () => clearTimeout(id) }, [])
  useLayoutEffect(() => {
    if (returnState && !loading) window.scrollTo(0, returnState.scrollY)
  }, [returnState, loading])
  useLayoutEffect(() => {
    if (!categoryChangePending.current || loading) return
    categoryChangePending.current = false
    const firstDish = listingRef.current?.querySelector<HTMLElement>('a[href^="/item/"]')
    const target = firstDish || listingRef.current
    if (!target) return
    const stickyBottom = categoryBarRef.current?.getBoundingClientRect().bottom ?? 0
    const top = window.scrollY + target.getBoundingClientRect().top - stickyBottom - 12
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
  }, [cat, loading, list.length])

  const changeCategory = (next: string) => {
    if (next === cat) return
    categoryChangePending.current = true
    setCat(next)
  }

  return (
    <>
      <header className="mb-5">
        <h1 className="text-4xl font-bold md:text-5xl">{t('ourMenu')}</h1>
        <p className="mt-1 text-chai-500">Good Food • Good Mood</p>
        <button onClick={() => setCard(true)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-saffron-400 bg-white/70 px-4 text-sm font-semibold hover:bg-saffron-100"><ImageIcon className="h-4 w-4" aria-hidden />See the original menu card</button>
      </header>
      <div ref={categoryBarRef} className="sticky top-[60px] z-20 -mx-4 mb-5 space-y-3 bg-cream-100/90 px-4 py-2 backdrop-blur md:top-[64px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-500" aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} className="field pl-12" />
        </div>
        <Tabs id="menu-cats" tabs={tabs} value={cat} onChange={changeCategory} />
        <label className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="h-5 w-5 accent-leaf-600" />Veg only <span className="inline-block h-3 w-3 rounded-sm border-2 border-leaf-600 p-px"><span className="block h-full w-full rounded-full bg-leaf-600" /></span></label>
      </div>

      <div ref={listingRef}>
      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading menu">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-56" />)}
        </div>
      ) : list.length === 0 ? (
        <p className="rounded-2xl bg-white/60 p-8 text-center text-chai-500">Nothing matches “{q}”. Try another word.</p>
      ) : (
        <div className="space-y-8">
          {groups.map(([c, l]) => (
            <section key={c} aria-label={CAT_LABELS[c][0]}>
              <h2 className="mb-3 text-2xl font-bold">{CAT_LABELS[c][lang === 'bn' ? 1 : 0]}</h2>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
                <AnimatePresence mode="popLayout">
                  {l.map((m, i) => <MenuCard key={m.id} item={m} index={i} category={cat} />)}
                </AnimatePresence>
              </div>
            </section>
          ))}
        </div>
      )}
      </div>
      <div className="h-20" />
      <CartDock />
      <Sheet open={card} onClose={() => setCard(false)} title="Our menu card" wide>
        <div className="space-y-3">{MENU_CARD_PHOTOS.map((src, i) => <img key={src} src={src} alt={`Printed menu card, page ${i + 1}`} loading="lazy" className="w-full rounded-xl" />)}</div>
      </Sheet>
    </>
  )
}
