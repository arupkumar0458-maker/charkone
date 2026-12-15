import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Clock, Flame, Heart, Minus, Plus, ShoppingBag, Sparkles, Star, X } from 'lucide-react'
import ClickSpark from '@/components/ClickSpark'
import { VegDot } from '@/components/menu/FoodCard'
import { CAT_LABELS } from '@/constants/menu'
import { MAX_ORDER_QTY } from '@/constants/order'
import { spring } from '@/constants/motion'
import { useStore } from '@/context/StoreProvider'
import { useUiSound } from '@/hooks/useUiSound'
import { useT } from '@/hooks/useT'
import { cn } from '@/utils/cn'
import { money } from '@/utils/format'
import { optionText, unitPrice } from '@/utils/pricing'

export interface DishDetailModalProps {
  dishId: string | null
  onClose: () => void
}

export default function DishDetailModal({ dishId, onClose }: DishDetailModalProps) {
  const t = useT()
  const reduced = useReducedMotion()
  const { play: uiSound } = useUiSound()
  const { menu, cart, favs, lang, toggleFav, addToCart, toast } = useStore()

  // Live lookup ensures Admin/Kitchen updates (price / Sold Out) appear immediately
  const item = useMemo(() => (dishId ? menu.find((m) => m.id === dishId) ?? null : null), [dishId, menu])

  const [size, setSize] = useState(0)
  const [adds, setAdds] = useState<number[]>([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)
  const [qtyText, setQtyText] = useState('1')
  const [imgError, setImgError] = useState(false)

  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setSize(0)
    setAdds([])
    setNote('')
    setQty(1)
    setQtyText('1')
    setImgError(false)
  }, [dishId])

  useEffect(() => {
    if (!item) return undefined
    const prevFocus = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', onKey)
    dialogRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      prevFocus?.focus?.({ preventScroll: true })
    }
  }, [item, onClose])

  const unit = useMemo(() => (item ? unitPrice(item, size, adds) : 0), [item, size, adds])
  const inCartQty = useMemo(
    () => (item ? cart.filter((l) => l.id === item.id).reduce((s, l) => s + l.qty, 0) : 0),
    [cart, item]
  )

  if (typeof document === 'undefined') return null

  const toggleAdd = (idx: number) =>
    setAdds((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]))

  const stepQty = (delta: number) => {
    uiSound(delta > 0 ? 'click' : 'remove')
    setQty((prev) => {
      const next = Math.max(1, Math.min(MAX_ORDER_QTY, prev + delta))
      setQtyText(String(next))
      return next
    })
  }

  const handleQtyInput = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '')
    setQtyText(cleaned)
    if (!cleaned) return
    const parsed = parseInt(cleaned, 10)
    if (Number.isNaN(parsed) || parsed < 1) return
    if (parsed > MAX_ORDER_QTY) {
      setQty(MAX_ORDER_QTY)
      setQtyText(String(MAX_ORDER_QTY))
      return
    }
    setQty(parsed)
  }

  const handleQtyBlur = () => {
    const parsed = parseInt(qtyText, 10)
    if (!qtyText || Number.isNaN(parsed) || parsed < 1) {
      setQty(1)
      setQtyText('1')
      return
    }
    const clamped = Math.min(MAX_ORDER_QTY, parsed)
    setQty(clamped)
    setQtyText(String(clamped))
  }

  const handleAdd = () => {
    if (!item || item.off) return
    const parsed = parseInt(qtyText, 10)
    const validQty = Math.max(1, Math.min(MAX_ORDER_QTY, !Number.isNaN(parsed) && parsed >= 1 ? parsed : qty))
    const sortedAddons = [...adds].sort((a, b) => a - b)

    addToCart({
      id: item.id,
      name: item.name,
      desc: optionText(item, size, sortedAddons),
      note: note.trim(),
      unit,
      qty: validQty,
      size: item.sizes ? size : null,
      addons: sortedAddons,
    })
    uiSound('add')
    toast(`${validQty}× ${item.name} added to cart`)
    onClose()
  }

  const fav = item ? favs.includes(item.id) : false

  return createPortal(
    <AnimatePresence>
      {item && (
        <motion.div
          className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.2 }}
        >
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-[#101D40]/65 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />

          {/* Dialog */}
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-modal-title"
            initial={reduced ? { opacity: 1 } : { opacity: 0, y: 36, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.97 }}
            transition={reduced ? { duration: 0 } : spring}
            className="relative z-10 flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-[1.75rem] border border-[#FFC629]/40 bg-[#FFF8E8] shadow-[0_28px_60px_-15px_rgba(16,29,64,0.45)] outline-none sm:rounded-[1.75rem] md:grid md:grid-cols-[1.05fr_1fr]"
          >
            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dish details"
              className="absolute right-3 top-3 z-20 grid h-11 w-11 place-items-center rounded-full border border-[#101D40]/15 bg-[#FFF8E8]/95 text-[#101D40] shadow-md backdrop-blur transition hover:bg-[#FFC629]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Left / Top: Food Photography */}
            <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-gradient-to-br from-[#FFF3CC] via-[#FFE596]/80 to-[#FFC629]/40 md:aspect-auto md:h-full md:min-h-[400px]">
              {item.img && !imgError ? (
                <img
                  src={item.img}
                  alt={item.name}
                  onError={() => setImgError(true)}
                  className={cn('h-full w-full object-cover object-center', item.off && 'grayscale-[45%]')}
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-8 text-center">
                  <span className="grid h-24 w-24 place-items-center rounded-full border border-[#FFC629]/60 bg-[#FFF8E8]/90 text-6xl shadow-sm">
                    {item.emoji}
                  </span>
                  <span className="mt-3 text-xs font-semibold uppercase tracking-widest text-[#7A6F55]">
                    {CAT_LABELS[item.cat][lang === 'bn' ? 1 : 0]}
                  </span>
                </div>
              )}

              {/* Badges */}
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                {item.popular && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#101D40]/90 px-3 py-1 text-xs font-bold text-[#FFC629] shadow">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Bestseller
                  </span>
                )}
                {item.isNew && (
                  <span className="rounded-full bg-[#1B7F3B] px-3 py-1 text-xs font-bold text-white shadow">
                    New
                  </span>
                )}
                {item.spicy && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#D93025] px-3 py-1 text-xs font-bold text-white shadow">
                    <Flame className="h-3 w-3" aria-hidden="true" />
                    Spicy
                  </span>
                )}
              </div>

              {/* Favourite toggle on image */}
              <button
                type="button"
                onClick={() => toggleFav(item.id)}
                aria-pressed={fav}
                aria-label={fav ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`}
                className="absolute bottom-3 left-3 inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#101D40]/15 bg-[#FFF8E8]/95 px-3.5 text-xs font-semibold text-[#101D40] shadow backdrop-blur transition hover:bg-white"
              >
                <Heart className={cn('h-4 w-4', fav ? 'fill-[#D93025] text-[#D93025]' : 'text-[#101D40]')} />
                {fav ? 'Saved' : 'Save'}
              </button>

              {item.off && (
                <div className="absolute inset-0 grid place-items-center bg-[#101D40]/55 backdrop-blur-[1.5px]">
                  <span className="rounded-full border border-white/30 bg-[#FFF8E8] px-5 py-1.5 text-sm font-extrabold uppercase tracking-wider text-[#101D40] shadow-lg">
                    Sold Out
                  </span>
                </div>
              )}
            </div>

            {/* Right / Bottom: Details & Ordering Controls */}
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5 sm:p-6 md:max-h-[90vh]">
              <div className="pr-10">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#7A6F55]">
                  <span className="inline-flex items-center gap-1.5">
                    <VegDot veg={item.veg} />
                    {item.veg ? 'Veg' : 'Non-Veg'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{CAT_LABELS[item.cat][lang === 'bn' ? 1 : 0]}</span>
                  {item.prepTime && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {item.prepTime}
                      </span>
                    </>
                  )}
                </div>

                <h2 id="dish-modal-title" className="mt-1.5 font-display text-2xl font-bold leading-tight text-[#101D40] sm:text-3xl">
                  {item.name}
                </h2>

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span className="font-display text-2xl font-bold text-[#101D40] sm:text-3xl" aria-live="polite">
                    {money(unit)}
                  </span>
                  <span
                    className={cn(
                      'rounded-full px-2.5 py-0.5 text-xs font-bold',
                      item.off ? 'bg-[#FDE8E6] text-[#D93025]' : 'bg-[#E6F7EC] text-[#1B7F3B]'
                    )}
                  >
                    {item.off ? 'Currently Sold Out' : 'Available'}
                  </span>
                  {typeof item.rating === 'number' && item.rating > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFC629]/25 px-2.5 py-0.5 text-xs font-bold text-[#101D40]">
                      <Star className="h-3.5 w-3.5 fill-[#FFC629] text-[#FFC629]" aria-hidden="true" />
                      {item.rating.toFixed(1)}
                      {item.ratingCount ? ` (${item.ratingCount})` : ''}
                    </span>
                  )}
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#4A4130]">{item.desc}</p>

              {/* Optional genuine metadata fields */}
              {item.ingredients && item.ingredients.length > 0 && (
                <div className="mt-4 rounded-xl border border-[#101D40]/10 bg-white/75 p-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#101D40]">Ingredients</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#7A6F55]">{item.ingredients.join(', ')}</p>
                </div>
              )}

              {item.allergens && item.allergens.length > 0 && (
                <p className="mt-2 text-xs text-[#7A6F55]">
                  <strong className="text-[#101D40]">Allergens:</strong> {item.allergens.join(', ')}
                </p>
              )}

              {item.love && item.love.length > 0 && (
                <ul className="mt-3 space-y-1 rounded-xl border border-[#FFC629]/40 bg-white/75 p-3 text-xs text-[#101D40]">
                  {item.love.map((line) => (
                    <li key={line} className="flex items-start gap-1.5">
                      <span className="text-[#1B7F3B]" aria-hidden="true">✔</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}

              {/* Sizes */}
              {item.sizes && item.sizes.length > 0 && (
                <fieldset className="mt-4">
                  <legend className="mb-2 text-sm font-bold text-[#101D40]">
                    {item.sizeLabel || t('size')}
                  </legend>
                  <div className="flex flex-wrap gap-2" role="radiogroup">
                    {item.sizes.map((s, idx) => (
                      <button
                        key={s.n}
                        type="button"
                        role="radio"
                        aria-checked={size === idx}
                        onClick={() => setSize(idx)}
                        className={cn(
                          'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm',
                          size === idx
                            ? 'border-[#101D40] bg-[#FFC629] text-[#101D40] shadow-sm'
                            : 'border-[#101D40]/15 bg-white text-[#101D40] hover:bg-[#FFF1BF]/50'
                        )}
                      >
                        {s.n}
                        {!item.sizeLabel && (
                          <span className="ml-1.5 text-xs font-normal opacity-80">
                            {money(item.price + s.d)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}

              {/* Addons */}
              {item.addons.length > 0 && (
                <fieldset className="mt-4">
                  <legend className="mb-1.5 text-sm font-bold text-[#101D40]">{t('addons')}</legend>
                  <div className="divide-y divide-[#101D40]/10 rounded-xl border border-[#101D40]/10 bg-white/80 px-3">
                    {item.addons.map(([name, price], idx) => (
                      <label
                        key={name}
                        className="flex min-h-11 cursor-pointer items-center justify-between gap-3 py-1.5 text-sm text-[#101D40]"
                      >
                        <span className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={adds.includes(idx)}
                            onChange={() => toggleAdd(idx)}
                            className="h-4 w-4 rounded accent-[#101D40]"
                          />
                          {name}
                        </span>
                        <span className="text-xs font-semibold text-[#7A6F55]">
                          {price ? `+ ${money(price)}` : 'Free'}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              {/* Kitchen Note */}
              <label className="mt-4 block">
                <span className="mb-1 block text-sm font-bold text-[#101D40]">
                  {t('instr')} <span className="text-xs font-normal text-[#7A6F55]">(optional)</span>
                </span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={120}
                  placeholder={`e.g. ${item.hint || 'Less spicy…'}`}
                  className="w-full rounded-xl border border-[#101D40]/15 bg-white px-3.5 py-2.5 text-sm text-[#101D40] placeholder:text-[#7A6F55]/70 focus:border-[#101D40] focus:outline-none"
                />
              </label>

              {inCartQty > 0 && (
                <p className="mt-3 text-xs font-semibold text-[#1B7F3B]">
                  Already in cart: {inCartQty} {inCartQty === 1 ? 'portion' : 'portions'}
                </p>
              )}

              {/* Quantity & Add to Cart Footer */}
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#101D40]/10 pt-4">
                <div
                  className="inline-flex items-center rounded-xl border border-[#101D40]/15 bg-white p-1"
                  aria-label="Quantity selector"
                >
                  <button
                    type="button"
                    onClick={() => stepQty(-1)}
                    disabled={item.off || qty <= 1}
                    aria-label={`Decrease ${item.name} quantity`}
                    className="grid h-10 w-10 place-items-center rounded-lg text-[#101D40] transition hover:bg-[#FFF1BF]/60 disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={qtyText}
                    disabled={item.off}
                    onChange={(e) => handleQtyInput(e.target.value)}
                    onBlur={handleQtyBlur}
                    aria-label={`${item.name} quantity`}
                    className="min-h-10 w-12 bg-transparent text-center text-base font-bold tabular-nums text-[#101D40] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => stepQty(1)}
                    disabled={item.off || qty >= MAX_ORDER_QTY}
                    aria-label={`Increase ${item.name} quantity`}
                    className="grid h-10 w-10 place-items-center rounded-lg text-[#101D40] transition hover:bg-[#FFF1BF]/60 disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <ClickSpark className="min-w-[180px] flex-1" sparkColor="#FFC629" sparkRadius={24} sparkSize={9} disabled={item.off}>
                  <motion.button
                    type="button"
                    whileTap={item.off ? undefined : { scale: 0.97 }}
                    disabled={item.off}
                    onClick={handleAdd}
                    className={cn(
                      'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition',
                      item.off
                        ? 'cursor-not-allowed bg-[#101D40]/15 text-[#101D40]/50'
                        : 'bg-[#FFC629] text-[#101D40] shadow-sm hover:bg-[#FFD65C] active:bg-[#EBAA0C]'
                    )}
                  >
                    <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {item.off ? 'Sold Out' : `${t('addToCart')} · ${money(unit * qty)}`}
                  </motion.button>
                </ClickSpark>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
