import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { rise } from '@/constants/motion'
import { CLOUD, useCloudStatus } from '@/services/supabase/client'
import Toaster from '@/components/ui/Toaster'
import BottomNav from '@/components/layout/BottomNav'
import Footer from '@/components/layout/Footer'
import Header from '@/components/layout/Header'

/** Customers must never think an order went through when it did not. */
function SyncWarning() {
  const { mode } = useCloudStatus()
  const { pathname } = useLocation()
  if (!CLOUD || mode !== 'error' || /^\/(staff|admin|kitchen|waiter)/.test(pathname)) return null
  return <p role="alert" className="bg-chili-600 px-4 py-2 text-center text-sm font-semibold text-white">Connection problem: your order may not have reached the café yet. We keep retrying. If it stays like this, please tell the staff.</p>
}

export default function Layout() {
  const location = useLocation()
  const { pathname } = location
  useEffect(() => {
    if (!(pathname === '/menu' && (location.state as { menuReturn?: unknown } | null)?.menuReturn)) window.scrollTo(0, 0)
  }, [pathname, location.state])
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-full focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      <Header />
      <SyncWarning />
      <main id="main" className="flex-1 pb-24 md:pb-6">
        <motion.div key={pathname} {...rise} className={pathname === '/' ? 'w-full' : 'mx-auto w-full max-w-6xl px-4 py-6 md:py-10'}>
          <Outlet />
        </motion.div>
      </main>
      <Footer />
      <BottomNav />
      <Toaster />
    </div>
  )
}
