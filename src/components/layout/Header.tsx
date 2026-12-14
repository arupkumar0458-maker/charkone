import { useState } from 'react'
import { Link, NavLink } from 'react-router'
import { motion } from 'motion/react'
import { Armchair, Languages, Receipt, ShoppingBag } from 'lucide-react'
import { spring } from '@/constants/motion'
import { isUnpaid } from '@/features/billing/billing'
import { money, pad2 } from '@/utils/format'
import { useT } from '@/hooks/useT'
import type { TextKey } from '@/constants/i18n'
import { useStore } from '@/context/StoreProvider'
import AccountMenu from '@/components/layout/AccountMenu'
import TableSheet from '@/components/layout/TableSheet'

export function Logo({ light, className = 'h-11' }: { light?: boolean; className?: string }) {
  return (
    <Link to="/" aria-label="RestoCafe home" className={light ? 'inline-block rounded-2xl bg-cream-100 px-3 py-2' : 'inline-block'}>
      <img src="/images/logo.png" alt="RestoCafe: Eat, Relax, Enjoy" className={`${className} w-auto max-w-none shrink-0`} />
    </Link>
  )
}

const links: [string, TextKey][] = [['/', 'home'], ['/menu', 'menu'], ['/about', 'about'], ['/reviews', 'reviews'], ['/contact', 'contact']]

export default function Header() {
  const t = useT()
  const { table, lang, setLang, cartCount, myBill } = useStore()
  const [tableOpen, setTableOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-saffron-200/70 bg-cream-100/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 max-[380px]:gap-1.5 max-[380px]:px-2.5">
        <Logo className="h-9 max-[380px]:h-7 sm:h-11 md:h-9 lg:h-11" />
        <nav aria-label="Main" className="mx-auto hidden gap-0.5 rounded-full bg-white/70 p-1 md:flex lg:gap-1">
          {links.map(([to, k]) => (
            <NavLink key={to} to={to} end={to === '/'} className="relative rounded-full px-4 py-2 text-sm font-semibold md:px-1.5 md:text-[13px] lg:px-4 lg:text-sm transition-colors hover:bg-saffron-100">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" transition={spring} className="absolute inset-0 rounded-full bg-saffron-400" />}
                  <span className="relative">{t(k)}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 max-[380px]:gap-1 md:ml-0 md:gap-1.5 lg:gap-2">
          <button onClick={() => setLang(lang === 'en' ? 'bn' : 'en')} className="flex min-h-11 items-center gap-1.5 rounded-full border border-saffron-200 bg-white px-3 text-sm font-semibold hover:bg-saffron-100 max-[380px]:px-2" aria-label="Switch language">
            <Languages className="h-4 w-4" aria-hidden /> {lang === 'en' ? 'EN' : 'বাং'}
          </button>
          <button onClick={() => setTableOpen(true)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-ink-900 px-3.5 text-sm max-[380px]:px-2.5 font-semibold text-white hover:bg-ink-700" aria-label={`Table ${table}. Change table`}>
            <Armchair className="h-4 w-4 text-saffron-400" aria-hidden /> {pad2(table)}
            <span className="h-2 w-2 rounded-full bg-green-400" aria-hidden />
          </button>
          {myBill && isUnpaid(myBill) && <Link to="/bill" className="hidden min-h-11 sm:flex items-center gap-1.5 rounded-full bg-leaf-600 px-3 text-sm font-bold text-white hover:bg-leaf-700" aria-label={`My bill, ${money(myBill.total)}`}><Receipt className="h-4 w-4" aria-hidden />{money(myBill.total)}</Link>}
          <AccountMenu />
          <Link to="/cart" className="relative hidden min-h-11 min-w-11 place-items-center rounded-full border border-saffron-200 bg-white hover:bg-saffron-100 md:grid" aria-label={`Cart, ${cartCount} dish types`}>
            <ShoppingBag className="h-5 w-5" aria-hidden />
            {cartCount > 0 && (
              <motion.span key={cartCount} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring} className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-chili-600 px-1 text-[11px] font-bold text-white">{cartCount}</motion.span>
            )}
          </Link>
        </div>
      </div>
      <TableSheet open={tableOpen} onClose={() => setTableOpen(false)} />
    </header>
  )
}
