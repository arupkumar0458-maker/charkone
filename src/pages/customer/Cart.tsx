import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ChevronRight, Plus, ShoppingBag, Undo2, Volume2, VolumeX } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import CartItem from '@/components/menu/CartItem'
import ClickSpark from '@/components/ClickSpark'
import FadeContent from '@/components/FadeContent'
import Summary from '@/components/order/Summary'
import { PayMethodPicker, type PayChoice } from '@/components/order/PaymentOptions'
import { isUnpaid } from '@/features/billing/billing'
import { money, pad2 } from '@/utils/format'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'
import { useUiSound } from '@/hooks/useUiSound'
import { spring } from '@/constants/motion'
import { cn } from '@/utils/cn'
import type { CartLine } from '@/types/domain'

export default function Cart() {
  const t = useT()
  const { cart, totals, cartCount, table, myBill, menu, removeLine, addToCart } = useStore()
  const { enabled: soundOn, toggle: toggleSound, play: uiSound } = useUiSound()
  const [method, setMethod] = useState<PayChoice>('counter')
  const [undo, setUndo] = useState<{ line: CartLine; index: number } | null>(null)
  const undoTimer = useRef<number | null>(null)

  const totalQty = cart.reduce((sum, l) => sum + l.qty, 0)
  const soldOutLines = cart.filter((l) => menu.find((m) => m.id === l.id)?.off)
  const hasSoldOut = soldOutLines.length > 0

  useEffect(() => () => { if (undoTimer.current) window.clearTimeout(undoTimer.current) }, [])

  const handleRemove = (line: CartLine, index: number) => {
    removeLine(index)
    setUndo({ line, index })
    if (undoTimer.current) window.clearTimeout(undoTimer.current)
    undoTimer.current = window.setTimeout(() => setUndo(null), 6000)
  }

  const handleUndo = () => {
    if (!undo) return
    addToCart(undo.line)
    uiSound('click')
    setUndo(null)
    if (undoTimer.current) window.clearTimeout(undoTimer.current)
  }

  if (cart.length === 0) {
    return (
      <>
        <nav aria-label="Breadcrumb" className="mb-4">
          <ol className="flex flex-wrap items-center gap-1 text-sm font-semibold text-chai-500">
            <li><Link to="/menu" className="hover:text-ink-900">{t('menu')}</Link></li>
            <li className="flex items-center gap-1"><ChevronRight className="h-4 w-4" aria-hidden /><span aria-current="page" className="text-ink-900">{t('yourCart')}</span></li>
          </ol>
        </nav>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={spring} className="relative mx-auto max-w-md overflow-hidden rounded-3xl border border-saffron-200 bg-[#FFFBF0] p-10 text-center shadow-soft">
          <div className="alpona" aria-hidden />
          <span className="mx-auto mb-4 grid h-20 w-20 place-items-center rounded-full border-2 border-[#FFC629] bg-[#FFF3CC] shadow-sm">
            <ShoppingBag className="h-9 w-9 text-[#B8860B]" aria-hidden />
          </span>
          <h1 className="font-display text-3xl font-bold text-ink-900">{t('cartWaiting')}</h1>
          <p className="mb-6 mt-1 text-chai-500">{t('cartWaitingSub')}</p>
          <Link to="/menu" className={buttonClass('primary')}>{t('exploreMenu')}</Link>
        </motion.div>
      </>
    )
  }

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3">
        <ol className="flex flex-wrap items-center gap-1 text-sm font-semibold text-chai-500">
          <li><Link to="/menu" className="hover:text-ink-900">{t('menu')}</Link></li>
          <li className="flex items-center gap-1"><ChevronRight className="h-4 w-4" aria-hidden /><span aria-current="page" className="text-ink-900">{t('yourCart')}</span></li>
        </ol>
      </nav>

      <FadeContent immediate>
        <h1 className="font-display text-3xl font-bold text-ink-900 sm:text-4xl">{t('yourCart')}</h1>
        <p className="mt-1 text-sm text-chai-500 sm:text-base">Review your favourites before placing your order.</p>
        <p className="mt-1 text-sm font-bold text-ink-900" aria-live="polite">
          {cartCount} {t('items')} · {totalQty} {t('qty')}
        </p>
      </FadeContent>

      <div className="mt-5 grid min-w-0 grid-cols-1 items-start gap-5 sm:gap-6 lg:grid-cols-[minmax(0,1fr)_22.5rem]">
        <div className="min-w-0 space-y-4">
          {/* Cart summary card */}
          <section aria-label="Cart summary" className="relative overflow-hidden rounded-3xl border border-[#FFC629]/50 bg-[#FFFBF0] p-4 shadow-soft sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-[#FFC629] text-[#101D40] shadow-sm">
                <ShoppingBag className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-bold text-ink-900">Your Selection</h2>
                <p className="text-sm text-chai-600">
                  {cartCount} Different Dishes · {totalQty} Total Plates
                </p>
              </div>
              <span className="rounded-full bg-[#101D40] px-3.5 py-1.5 text-xs font-bold text-white">
                {t('table')} {pad2(table)}
              </span>
              <button
                type="button"
                onClick={() => { toggleSound(); if (!soundOn) uiSound('click') }}
                aria-pressed={soundOn}
                aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
                title={soundOn ? 'Sound on' : 'Sound off'}
                className={cn(
                  'grid h-10 w-10 shrink-0 place-items-center rounded-full border transition active:scale-95',
                  soundOn ? 'border-[#101D40] bg-[#101D40] text-[#FFC629]' : 'border-saffron-300 bg-white text-chai-600 hover:border-[#FFC629]',
                )}
              >
                {soundOn ? <Volume2 className="h-4 w-4" aria-hidden /> : <VolumeX className="h-4 w-4" aria-hidden />}
              </button>
            </div>
          </section>

          {hasSoldOut && (
            <p role="alert" className="flex items-start gap-2 rounded-2xl border-2 border-[#B42318]/30 bg-[#FDECEC] px-4 py-3 text-sm font-semibold text-[#B42318]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                {soldOutLines.length === 1 ? '1 dish has' : `${soldOutLines.length} dishes have`} sold out since you added {soldOutLines.length === 1 ? 'it' : 'them'}. Please remove {soldOutLines.length === 1 ? 'it' : 'them'} to place your order.
              </span>
            </p>
          )}

          {/* Selected dishes */}
          <section aria-label="Cart items">
            <ul className="scrollable-content max-h-[55vh] overflow-y-auto rounded-3xl border border-saffron-200 bg-cream-50 shadow-soft lg:max-h-[560px]">
              <AnimatePresence initial={false} mode="popLayout">
                {cart.map((l, i) => (
                  <CartItem key={`${l.id}|${l.desc}|${l.note}`} line={l} index={i} onRemove={handleRemove} />
                ))}
              </AnimatePresence>
            </ul>
            <p className="mt-2 px-1 text-xs text-chai-500">
              Add a note on any dish above — instructions travel with your order to the kitchen.
            </p>
          </section>

          {/* Undo removal */}
          <AnimatePresence>
            {undo && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={spring}
                className="flex flex-wrap items-center gap-3 rounded-2xl bg-ink-900 px-4 py-3 text-sm font-semibold text-white shadow-lift"
                role="status"
              >
                <span className="min-w-0 flex-1 truncate">{undo.line.name} removed</span>
                <button type="button" onClick={handleUndo} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#FFC629] px-4 text-xs font-extrabold text-ink-900 transition hover:bg-[#FFD65C] active:scale-95">
                  <Undo2 className="h-4 w-4" aria-hidden /> Undo
                </button>
                <button type="button" onClick={() => setUndo(null)} className="min-h-10 rounded-full px-3 text-xs font-bold text-white/80 hover:text-white" aria-label="Dismiss undo">
                  Dismiss
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          <Link to="/menu" className={cn(buttonClass('outline'), 'w-full sm:w-auto')}>
            <Plus className="h-4 w-4" aria-hidden /> Add More Items
          </Link>
        </div>

        {/* Bill + payment + place order */}
        <aside className="min-w-0 overflow-hidden rounded-3xl bg-ink-900 shadow-lift lg:sticky lg:top-24" aria-label="Bill summary and payment">
          <h2 className="px-5 py-4 text-xl font-bold text-white">Bill Details</h2>
          <div className="space-y-4 bg-cream-50 p-5">
            <Summary data={totals} />
            <p className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
              <span>🪑 {t('table')} {pad2(table)}</span>
              <span className="whitespace-nowrap font-semibold text-leaf-600">● Active</span>
            </p>
            {myBill && isUnpaid(myBill) && (
              <p className="rounded-xl border border-dashed border-saffron-500 bg-saffron-100 px-3 py-2 text-xs">
                This joins your running bill (so far {money(myBill.total)}). One combined bill for the table.
              </p>
            )}
            <p className="text-[11px] leading-snug text-chai-500">
              Prices and GST are rechecked by the café when your order is placed.
            </p>

            <section aria-label="Payment method information" className="border-t border-dashed border-saffron-300 pt-4">
              <h3 className="mb-2 text-sm font-bold text-ink-900">{t('payMethod')}</h3>
              <PayMethodPicker value={method} onChange={setMethod} />
              <p className="mt-2 text-xs leading-snug text-chai-500">
                Pay at the counter, or UPI to the cashier. Your order stays on the table bill and is unpaid until the cashier confirms payment.
              </p>
            </section>

            <ClickSpark className="w-full" sparkColor="#FFC629" sparkRadius={20} sparkSize={8} disabled={hasSoldOut}>
              {hasSoldOut ? (
                <button type="button" disabled aria-disabled="true" className="flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-full bg-ink-900/25 px-4 text-sm font-bold text-ink-900/50">
                  Remove sold-out items first
                </button>
              ) : (
                <Link
                  to="/checkout"
                  state={{ method }}
                  className="flex min-h-12 w-full items-center justify-center rounded-full bg-ink-900 px-4 text-center text-sm font-bold text-white shadow-soft transition hover:bg-ink-700 active:scale-[0.99]"
                >
                  PLACE ORDER
                </Link>
              )}
            </ClickSpark>
            <p className="-mt-2 text-center text-xs text-chai-500">
              Confirm your items and send your order to our kitchen.
            </p>
          </div>
        </aside>
      </div>
    </>
  )
}
