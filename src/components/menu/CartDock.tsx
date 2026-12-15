import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ShoppingBag } from 'lucide-react'
import { spring } from '@/constants/motion'
import { money, pad2 } from '@/utils/format'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'

export default function CartDock() {
  const t = useT()
  const { cart, cartCount, totals, table } = useStore()
  const totalQty = cart.reduce((sum, l) => sum + l.qty, 0)
  return (
    <AnimatePresence>
      {cartCount > 0 && (
        <motion.div initial={{ y: 80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 80, opacity: 0 }} transition={spring} className="fixed inset-x-3 bottom-[calc(3.5rem+env(safe-area-inset-bottom)+0.75rem)] z-30 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-saffron-200 bg-cream-50/95 p-2.5 pl-4 shadow-lift backdrop-blur md:bottom-6">
          <p className="text-sm">
            <span className="text-chai-500">
              {t('table')} {pad2(table)} · {cartCount} {t('items')} · {totalQty} {t('qty')}
            </span>
            <span className="block font-bold">{t('total')}: <span className="font-display text-leaf-600">{money(totals.total)}</span> <span className="text-xs font-normal text-chai-500">incl. GST</span></span>
          </p>
          <Link to="/cart" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink-900 px-5 text-sm font-bold text-white hover:bg-ink-700">
            <ShoppingBag className="h-4 w-4" aria-hidden /> {t('viewCart')}
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
