import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Armchair, CalendarDays, Languages, Menu as MenuIcon, Receipt, ShoppingBag, X } from 'lucide-react'
import { spring } from '@/constants/motion'
import { isUnpaid } from '@/features/billing/billing'
import { money, pad2 } from '@/utils/format'
import { useT } from '@/hooks/useT'
import type { TextKey } from '@/constants/i18n'
import { useStore } from '@/context/StoreProvider'
import AccountMenu from '@/components/layout/AccountMenu'
import TableSheet from '@/components/layout/TableSheet'
import FadeContent from '@/components/FadeContent'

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
  const [scrolled, setScrolled] = useState(false)
  const [navOpen, setNavOpen] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => { setNavOpen(false) }, [pathname])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return (
    <header className={`sticky top-0 z-40 border-b border-saffron-200/70 bg-cream-100/90 backdrop-blur transition-shadow duration-300 ${scrolled ? 'shadow-[0_6px_20px_-10px_rgba(16,29,64,0.25)]' : ''}`}>
      <div className="flex items-center gap-3 px-4 py-2.5 sm:px-6 sm:py-3 lg:px-[5%] lg:py-3.5 max-[380px]:gap-1.5 max-[380px]:px-2.5">
        <FadeContent immediate duration={0.5} yOffset={8} className="shrink-0">
          <div className="flex flex-col">
            <Logo className="h-9 max-[380px]:h-7 sm:h-11 lg:h-12" />
            <span className="mt-0.5 hidden text-[10px] font-semibold tracking-[0.18em] text-chai-500 sm:block">EAT · RELAX · ENJOY</span>
          </div>
        </FadeContent>
        <nav aria-label="Main" className="mx-auto hidden items-center gap-1 md:flex lg:gap-7 xl:gap-9">
          {links.map(([to, k]) => (
            <NavLink key={to} to={to} end={to === '/'} className="relative px-3 py-2 text-sm font-semibold text-navy transition duration-300 hover:-translate-y-px hover:text-saffron-600 md:px-2 md:text-[13px] lg:px-2 lg:text-sm">
              {({ isActive }) => (
                <>
                  <span className={isActive ? 'relative font-bold text-ink-900' : 'relative'}>{t(k)}</span>
                  {isActive && <motion.span layoutId="nav-underline" transition={spring} className="absolute inset-x-3 bottom-0.5 h-[3px] rounded-full bg-gold" />}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 max-[380px]:gap-1 md:ml-0 md:gap-1.5 lg:gap-2">
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            aria-expanded={navOpen}
            aria-controls="mobile-nav"
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            className="grid min-h-11 min-w-11 place-items-center rounded-full border border-saffron-200 bg-white hover:bg-saffron-100 md:hidden"
          >
            {navOpen ? <X className="h-5 w-5" aria-hidden /> : <MenuIcon className="h-5 w-5" aria-hidden />}
          </button>
          <button onClick={() => setLang(lang === 'en' ? 'bn' : 'en')} className="flex min-h-11 items-center gap-1.5 rounded-full border border-saffron-200 bg-white px-3 text-sm font-semibold hover:bg-saffron-100 max-[380px]:px-2 md:hidden" aria-label="Switch language">
            <Languages className="h-4 w-4" aria-hidden /> {lang === 'en' ? 'EN' : 'বাং'}
          </button>
          <button onClick={() => setTableOpen(true)} className="flex min-h-11 items-center gap-1.5 rounded-full bg-ink-900 px-3.5 text-sm max-[380px]:px-2.5 font-semibold text-white hover:bg-ink-700 md:hidden" aria-label={`Table ${table}. Change table`}>
            <Armchair className="h-4 w-4 text-saffron-400" aria-hidden /> {pad2(table)}
            <span className="h-2 w-2 rounded-full bg-green-400" aria-hidden />
          </button>
          {myBill && isUnpaid(myBill) && <Link to="/bill" className="hidden min-h-11 items-center gap-1.5 rounded-full bg-leaf-600 px-3 text-sm font-bold text-white hover:bg-leaf-700 sm:flex md:hidden" aria-label={`My bill, ${money(myBill.total)}`}><Receipt className="h-4 w-4" aria-hidden />{money(myBill.total)}</Link>}
          <span className="md:hidden"><AccountMenu /></span>
          <Link to="/cart" className="relative hidden min-h-11 min-w-11 place-items-center rounded-full border border-saffron-200 bg-white hover:bg-saffron-100" aria-label={`Cart, ${cartCount} dish types`}>
            <ShoppingBag className="h-5 w-5" aria-hidden />
            {cartCount > 0 && (
              <motion.span key={cartCount} initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={spring} className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-chili-600 px-1 text-[11px] font-bold text-white">{cartCount}</motion.span>
            )}
          </Link>
          <Link to="/contact" className="hidden min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-saffron-400 px-4 text-sm font-bold uppercase tracking-wide text-ink-900 shadow-press transition duration-300 hover:-translate-y-0.5 hover:bg-saffron-300 hover:shadow-[0_12px_28px_-10px_rgba(255,198,41,0.9)] active:translate-y-0 lg:inline-flex">
            <CalendarDays className="h-4 w-4" aria-hidden /> Book a Table
          </Link>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {navOpen && (
          <motion.nav
            id="mobile-nav"
            aria-label="Mobile"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="overflow-hidden border-t border-saffron-200/70 md:hidden"
          >
            <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-1.5 px-4 py-3">
              {links.map(([to, k]) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={to === '/'}
                    className={({ isActive }) =>
                      `flex min-h-12 items-center justify-center rounded-2xl px-3 text-sm font-bold transition ${
                        isActive ? 'bg-saffron-400 text-ink-900 shadow-press' : 'border border-saffron-200 bg-white/70 text-ink-800 hover:bg-saffron-100'
                      }`
                    }
                  >
                    {t(k)}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mx-auto max-w-6xl px-4 pb-4">
              <Link to="/contact" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-saffron-400 px-4 text-sm font-bold uppercase tracking-wide text-ink-900 shadow-press transition hover:bg-saffron-300">
                <CalendarDays className="h-4 w-4" aria-hidden /> Book a Table
              </Link>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
                <Link to="/cart" className="relative inline-flex min-h-11 items-center gap-1.5 rounded-full border border-saffron-200 bg-white/70 px-4 text-sm font-bold text-ink-800 transition hover:bg-saffron-100">
                  {t('cart')}
                  {cartCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-chili-600 px-1 text-[11px] font-bold text-white">{cartCount}</span>}
                </Link>
                <Link to="/bill" className="inline-flex min-h-11 items-center rounded-full border border-saffron-200 bg-white/70 px-4 text-sm font-bold text-ink-800 transition hover:bg-saffron-100">{t('bill')}</Link>
                <Link to="/account" className="inline-flex min-h-11 items-center rounded-full border border-saffron-200 bg-white/70 px-4 text-sm font-bold text-ink-800 transition hover:bg-saffron-100">{t('account')}</Link>
              </div>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
      <TableSheet open={tableOpen} onClose={() => setTableOpen(false)} />
    </header>
  )
}
