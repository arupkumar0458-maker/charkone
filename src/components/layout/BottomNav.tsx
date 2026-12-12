import { NavLink } from 'react-router'
import { motion } from 'motion/react'
import { Home, Receipt, ShoppingBag, User, Utensils, type LucideIcon } from 'lucide-react'
import type { TextKey } from '@/constants/i18n'
import { spring } from '@/constants/motion'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'

export default function BottomNav() {
  const t = useT()
  const { cartCount, user, myAccount } = useStore()
  const first = user && myAccount && myAccount.name !== 'Guest' ? myAccount.name.split(' ')[0] : null
  const items: [string, TextKey, LucideIcon][] = [['/', 'home', Home], ['/menu', 'menu', Utensils], ['/cart', 'cart', ShoppingBag], ['/bill', 'bill', Receipt], ['/account', 'account', User]]
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-saffron-200 bg-cream-50/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {items.map(([to, k, Icon]) => (
          <li key={to}>
            <NavLink to={to} end={to === '/'} className="relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold">
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="tab-dot" transition={spring} className="absolute top-0 h-1 w-10 rounded-b-full bg-saffron-400" />}
                  <span className="relative">
                    <Icon className={isActive ? 'h-5 w-5 text-ink-900' : 'h-5 w-5 text-chai-500'} aria-hidden />
                    {k === 'cart' && cartCount > 0 && <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-chili-600 px-1 text-[10px] font-bold text-white">{cartCount}</span>}
                  </span>
                  <span className={`max-w-full truncate px-1 ${isActive ? 'text-ink-900' : 'text-chai-500'}`}>{k === 'account' && first ? first : t(k)}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
