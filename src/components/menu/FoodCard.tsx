import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { Eye, Flame, Heart, Minus, Plus, ShoppingBag, Sparkles, Star } from 'lucide-react'
import ClickSpark from '@/components/ClickSpark'
import TiltedCard from '@/components/TiltedCard'
import { CAT_LABELS } from '@/constants/menu'
import { MAX_ORDER_QTY } from '@/constants/order'
import { useStore } from '@/context/StoreProvider'
import { useUiSound } from '@/hooks/useUiSound'
import type { MenuItem } from '@/types/domain'
import { cn } from '@/utils/cn'
import { money } from '@/utils/format'
import { optionText, unitPrice } from '@/utils/pricing'

export function VegDot({ veg }: { veg: boolean }) {
  const border = veg ? 'border-leaf-600' : 'border-chili-600'
  const fill = veg ? 'bg-leaf-600' : 'bg-chili-600'
  return (
    <span
      className={cn('inline-grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[3px] border-[1.5px] bg-white p-[2px]', border)}
      role="img"
      aria-label={veg ? 'Vegetarian' : 'Non-vegetarian'}
    >
      <span className={cn('h-full w-full rounded-full', fill)} />
    </span>
  )
}

function useCanHover(): boolean {
  const [canHover, setCanHover] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches
  )
  useEffect(() => {
    const mq = window.matchMedia?.('(hover: hover) and (pointer: fine)')
    if (!mq) return undefined
    const update = () => setCanHover(mq.matches)
    update()
    mq.addEventListener?.('change', update)
    return () => mq.removeEventListener?.('change', update)
  }, [])
  return canHover
}

export interface FoodCardProps {
  item: MenuItem
  onViewDetails: (item: MenuItem) => void
  index?: number
  isSpecial?: boolean
  showCategory?: boolean
  enableTilt?: boolean
  className?: string
}

export default function FoodCard({
  item,
  onViewDetails,
  index = 0,
  isSpecial = false,
  showCategory = false,
  enableTilt = true,
  className = '',
}: FoodCardProps) {
  const { cart, favs, lang, toggleFav, addToCart, changeQty, toast } = useStore()
  const { play: uiSound } = useUiSound()
  const canHover = useCanHover()
  const fav = favs.includes(item.id)

  const [imgError, setImgError] = useState(false)
  const [imgLoaded, setImgLoaded] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    setImgError(false)
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setImgLoaded(true)
    } else {
      setImgLoaded(false)
    }
  }, [item.img])

  const defaultSizeIdx = item.sizes?.length ? 0 : null
  const defaultDesc = useMemo(() => optionText(item, 0, []), [item])
  const defaultUnit = useMemo(() => unitPrice(item, 0, []), [item])

  const cartMatches = useMemo(
    () => cart.map((line, idx) => ({ line, idx })).filter(({ line }) => line.id === item.id),
    [cart, item.id]
  )
  const totalInCart = useMemo(
    () => cartMatches.reduce((sum, { line }) => sum + line.qty, 0),
    [cartMatches]
  )
  const defaultMatch = useMemo(
    () => cartMatches.find(({ line }) => line.desc === defaultDesc && line.note === ''),
    [cartMatches, defaultDesc]
  )

  const handleQuickAdd = () => {
    if (item.off) return
    if (totalInCart >= MAX_ORDER_QTY) {
      uiSound('error')
      toast(`Maximum ${MAX_ORDER_QTY} portions per dish reached`)
      return
    }
    addToCart({
      id: item.id,
      name: item.name,
      desc: defaultDesc,
      note: '',
      unit: defaultUnit,
      qty: 1,
      size: defaultSizeIdx,
      addons: [],
    })
    uiSound('add')
    toast(`${item.name} added to cart`)
  }

  const handleStepIncrement = () => {
    if (item.off) return
    if (totalInCart >= MAX_ORDER_QTY) {
      uiSound('error')
      toast(`Maximum ${MAX_ORDER_QTY} portions per dish reached`)
      return
    }
    if (defaultMatch) {
      changeQty(defaultMatch.idx, 1)
    } else if (cartMatches.length === 1) {
      changeQty(cartMatches[0].idx, 1)
    } else {
      addToCart({
        id: item.id,
        name: item.name,
        desc: defaultDesc,
        note: '',
        unit: defaultUnit,
        qty: 1,
        size: defaultSizeIdx,
        addons: [],
      })
    }
    uiSound('click')
    toast(`${item.name} quantity updated`)
  }

  const handleStepDecrement = () => {
    const target = defaultMatch ?? cartMatches[cartMatches.length - 1]
    if (!target) return
    changeQty(target.idx, -1)
    if (target.line.qty <= 1) {
      uiSound('remove')
      toast(`${item.name} removed from cart`)
    } else {
      uiSound('click')
    }
  }

  // Direct quantity entry (type 5, 10, …) against the same line the steppers use.
  const [qtyDraft, setQtyDraft] = useState('')
  const qtyInputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (document.activeElement !== qtyInputRef.current) setQtyDraft(String(totalInCart))
  }, [totalInCart])
  const commitTypedQty = (raw: string) => {
    const parsed = parseInt(raw, 10)
    if (Number.isNaN(parsed)) return
    const next = Math.max(1, Math.min(MAX_ORDER_QTY, parsed))
    const target = defaultMatch ?? cartMatches[cartMatches.length - 1]
    if (!target) return
    if (next !== target.line.qty) {
      changeQty(target.idx, next - target.line.qty)
      uiSound('click')
    }
    setQtyDraft(String(next))
  }

  // Build up to 2 genuine, data-supported image badges
  const badges: { label: string; className: string; icon?: 'spark' | 'flame' }[] = []
  if (isSpecial && !item.off) {
    badges.push({ label: "Today's Special", className: 'bg-[#FFC629] text-[#101D40]', icon: 'spark' })
  }
  if (item.popular && badges.length < 2) {
    badges.push({ label: 'Bestseller', className: 'bg-[#101D40]/90 text-[#FFC629]' })
  }
  if (item.isNew && badges.length < 2) {
    badges.push({ label: 'New', className: 'bg-[#1B7F3B] text-white' })
  }
  if (item.spicy && badges.length < 2) {
    badges.push({ label: 'Spicy', className: 'bg-[#D93025] text-white', icon: 'flame' })
  }

  const hasImage = Boolean(item.img) && !imgError
  const useTilt = canHover && enableTilt && hasImage && !item.off
  const hasOptions = Boolean(item.sizes?.length) || item.addons.length > 0

  const imageElement = hasImage ? (
    <>
      {!imgLoaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-pulse bg-gradient-to-br from-[#FFF3CC] via-[#FFE596]/70 to-[#FFF8E8]"
        />
      )}
      <img
        ref={imgRef}
        src={item.img}
        alt={item.name}
        loading="lazy"
        decoding="async"
        onLoad={() => setImgLoaded(true)}
        onError={() => setImgError(true)}
        className={cn(
          'h-full w-full object-cover object-center transition-all duration-500 ease-out group-hover/food:scale-105',
          imgLoaded ? 'opacity-100' : 'opacity-0',
          item.off && 'grayscale-[45%]'
        )}
      />
    </>
  ) : (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#FFF3CC] via-[#FFE596]/80 to-[#FFC629]/40 p-4 text-center">
      <div
        aria-hidden="true"
        className="grid h-16 w-16 place-items-center rounded-full border border-[#FFC629]/60 bg-[#FFF8E8]/85 text-4xl shadow-sm transition-transform duration-300 group-hover/food:scale-105 sm:h-20 sm:w-20 sm:text-5xl"
      >
        {item.emoji}
      </div>
      <span className="mt-2 line-clamp-1 text-[11px] font-medium tracking-wide text-[#7A6F55]">
        {CAT_LABELS[item.cat][lang === 'bn' ? 1 : 0]}
      </span>
    </div>
  )

  return (
    <motion.article
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, delay: Math.min(index, 6) * 0.025, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'group/food relative flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-[#101D40]/10 bg-[#FFF8E8] shadow-[0_6px_22px_-10px_rgba(16,29,64,0.16)] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FFC629]/70 hover:shadow-[0_14px_30px_-14px_rgba(16,29,64,0.24)]',
        item.off && 'bg-[#FFF8E8]/85',
        className
      )}
    >
      {/* A. FOOD IMAGE AREA */}
      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-t-[1.25rem] bg-[#FFF1BF]/60">
        <button
          type="button"
          onClick={() => onViewDetails(item)}
          aria-label={`View details for ${item.name}`}
          className="relative block h-full w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#101D40]"
        >
          {useTilt ? (
            <TiltedCard
              altText={item.name}
              containerWidth="100%"
              containerHeight="100%"
              imageWidth="100%"
              imageHeight="100%"
              rotateAmplitude={6}
              scaleOnHover={1.03}
              glare={0.16}
              shadow={0}
              parallax={0.5}
              intro={false}
              showTooltip={false}
              flipOnClick={false}
              gyroscope={false}
              radius={0}
              className="h-full w-full"
            >
              {imageElement}
            </TiltedCard>
          ) : (
            imageElement
          )}

          {/* Subtle bottom gradient for clean visual separation */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-[#101D40]/20 to-transparent opacity-60"
          />
        </button>

        {/* Top-left data-backed badges */}
        {badges.length > 0 && (
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex max-w-[calc(100%-3.75rem)] flex-wrap gap-1.5">
            {badges.map((b) => (
              <span
                key={b.label}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide shadow-sm backdrop-blur-sm sm:text-[11px]',
                  b.className
                )}
              >
                {b.icon === 'spark' && <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />}
                {b.icon === 'flame' && <Flame className="h-2.5 w-2.5" aria-hidden="true" />}
                {b.label}
              </span>
            ))}
          </div>
        )}

        {/* Top-right Favourite toggle */}
        <button
          type="button"
          onClick={() => toggleFav(item.id)}
          aria-pressed={fav}
          aria-label={fav ? `Remove ${item.name} from favourites` : `Add ${item.name} to favourites`}
          className="absolute right-1.5 top-1.5 z-10 grid h-11 w-11 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-[#101D40]"
        >
          <span className="grid h-9 w-9 place-items-center rounded-full border border-[#101D40]/10 bg-[#FFF8E8]/92 shadow-sm backdrop-blur-sm transition hover:scale-105 hover:bg-white">
            <motion.span key={String(fav)} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={{ duration: 0.18 }}>
              <Heart
                className={cn(
                  'h-[17px] w-[17px] transition-colors',
                  fav ? 'fill-[#D93025] text-[#D93025]' : 'text-[#101D40]/80'
                )}
                aria-hidden="true"
              />
            </motion.span>
          </span>
        </button>

        {/* Sold Out overlay */}
        {item.off && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-[#101D40]/55 backdrop-blur-[1.5px]">
            <span className="rounded-full border border-white/30 bg-[#FFF8E8] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#101D40] shadow-md">
              Sold Out
            </span>
          </div>
        )}
      </div>

      {/* B. FOOD INFORMATION AREA */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {showCategory && (
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#7A6F55]">
            {CAT_LABELS[item.cat][lang === 'bn' ? 1 : 0]}
          </p>
        )}

        <div className="flex items-start gap-2">
          <span className="mt-1 shrink-0">
            <VegDot veg={item.veg} />
          </span>
          <button
            type="button"
            onClick={() => onViewDetails(item)}
            className="min-w-0 flex-1 text-left focus-visible:rounded"
          >
            <h3 className="line-clamp-1 font-sans text-[15px] font-semibold leading-snug text-[#101D40] transition-colors group-hover/food:text-[#2D3E6E] sm:text-base">
              {item.name}
            </h3>
          </button>
        </div>

        <p className="mt-1 line-clamp-2 min-h-[2.25rem] text-xs leading-relaxed text-[#7A6F55] sm:text-[13px]">
          {item.desc}
        </p>

        {/* Price + Availability + Optional verified rating */}
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-lg font-bold text-[#101D40] sm:text-xl">
              {money(item.price)}
            </span>
            {hasOptions && !item.off && (
              <span className="text-[10px] font-medium text-[#7A6F55]">+ options</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {typeof item.rating === 'number' && item.rating > 0 && (
              <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FFC629]/20 px-1.5 py-0.5 text-[11px] font-bold text-[#101D40]">
                <Star className="h-3 w-3 fill-[#FFC629] text-[#FFC629]" aria-hidden="true" />
                {item.rating.toFixed(1)}
              </span>
            )}
            {item.off ? (
              <span className="text-[11px] font-bold text-[#D93025]">Sold Out</span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B7F3B]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1B7F3B]" aria-hidden="true" />
                Available
              </span>
            )}
          </div>
        </div>

        {/* C. CARD ACTION AREA */}
        <div className="mt-auto flex items-center gap-2 pt-3">
          <button
            type="button"
            onClick={() => onViewDetails(item)}
            aria-label={`View details of ${item.name}`}
            title="View details"
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#101D40]/15 bg-white px-2.5 text-xs font-semibold text-[#101D40] transition hover:border-[#101D40]/35 hover:bg-[#FFF1BF]/50 sm:h-11 sm:px-3"
          >
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Details</span>
          </button>

          {item.off ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="flex h-10 flex-1 cursor-not-allowed items-center justify-center rounded-xl bg-[#101D40]/10 px-3 text-xs font-bold text-[#101D40]/45 sm:h-11 sm:text-sm"
            >
              Sold Out
            </button>
          ) : totalInCart > 0 ? (
            <div
              className="flex h-10 flex-1 items-center justify-between rounded-xl bg-[#101D40] p-1 text-white shadow-sm sm:h-11"
              role="group"
              aria-label={`${item.name} quantity in cart`}
            >
              <button
                type="button"
                onClick={handleStepDecrement}
                aria-label={`Decrease quantity of ${item.name}`}
                className="grid h-8 w-8 place-items-center rounded-lg text-white transition hover:bg-white/15 active:scale-95 sm:h-9 sm:w-9"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                ref={qtyInputRef}
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_ORDER_QTY}
                value={qtyDraft}
                aria-label={`${item.name} quantity — type a number`}
                onChange={(e) => {
                  setQtyDraft(e.target.value)
                  commitTypedQty(e.target.value)
                }}
                onBlur={(e) => setQtyDraft(String(parseInt(e.target.value, 10) >= 1 ? Math.min(MAX_ORDER_QTY, parseInt(e.target.value, 10)) : totalInCart))}
                onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                className="w-10 appearance-none bg-transparent px-0.5 text-center text-xs font-bold tabular-nums text-white outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none sm:text-sm"
              />
              <ClickSpark sparkColor="#FFC629" sparkRadius={18} sparkSize={7}>
                <button
                  type="button"
                  onClick={handleStepIncrement}
                  aria-label={`Add one more ${item.name}`}
                  className="grid h-8 w-8 place-items-center rounded-lg bg-[#FFC629] text-[#101D40] transition hover:bg-[#FFD65C] active:scale-95 sm:h-9 sm:w-9"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </ClickSpark>
            </div>
          ) : (
            <ClickSpark className="flex-1" sparkColor="#FFC629" sparkRadius={22} sparkSize={8}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={handleQuickAdd}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFC629] px-3 text-xs font-bold text-[#101D40] shadow-sm transition-colors hover:bg-[#FFD65C] active:bg-[#EBAA0C] sm:h-11 sm:text-sm"
              >
                <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  Add<span className="hidden min-[440px]:inline"> to Cart</span>
                </span>
              </motion.button>
            </ClickSpark>
          )}
        </div>
      </div>
    </motion.article>
  )
}
