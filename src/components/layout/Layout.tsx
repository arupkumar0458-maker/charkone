import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { rise } from '@/constants/motion'
import { CLOUD, useCloudStatus } from '@/services/supabase/client'
import Toaster from '@/components/ui/Toaster'
import BottomNav from '@/components/layout/BottomNav'
import Footer from '@/components/layout/Footer'
import Header from '@/components/layout/Header'
import ErrorBoundary from '@/components/common/ErrorBoundary'

/** Customers must never think an order went through when it did not. */
function SyncWarning() {
  const { mode } = useCloudStatus()
  const { pathname } = useLocation()
  if (!CLOUD || mode !== 'error' || /^\/(staff|admin|kitchen|waiter)/.test(pathname)) return null
  return <p role="alert" className="bg-chili-600 px-4 py-2 text-center text-sm font-semibold text-white">Connection problem: your order may not have reached the café yet. We keep retrying. If it stays like this, please tell the staff.</p>
}

export default function Layout() {
  const location = useLocation()
  const reduced = useReducedMotion()
  const { pathname } = location
  /** Staff screens bring their own chrome (StaffPage header); customer header/footer/bottom nav stay customer-only. */
  const isStaffRoute = /^\/(staff|admin|kitchen|waiter)(\/|$)/.test(pathname)
  useEffect(() => {
    if (!(pathname === '/menu' && (location.state as { menuReturn?: unknown } | null)?.menuReturn)) window.scrollTo(0, 0)
  }, [pathname, location.state])
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[90] focus:rounded-full focus:bg-ink-900 focus:px-4 focus:py-2 focus:text-white">Skip to content</a>
      {!isStaffRoute && <Header />}
      <SyncWarning />
      <main id="main" className={`flex-1 ${isStaffRoute ? 'pb-6' : 'pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-6'}`}>
        {/* popLayout (not "wait"): the entering page mounts immediately instead of
            blocking on the exiting page's exit animation — rapid tab switches can
            never leave the presence container empty. The per-route boundary resets
            on every navigation (keyed by pathname), so one crashed page can neither
            take down the chrome nor strand the user until a manual refresh. */}
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={pathname}
            initial={reduced ? false : rise.initial}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: reduced ? 0 : 0.22, ease: 'easeOut' }}
            className={pathname === '/' ? 'w-full' : pathname === '/admin' ? 'mx-auto w-full max-w-[1500px] px-3 py-5 md:px-5 md:py-6' : 'mx-auto w-full max-w-6xl px-4 py-6 md:py-10'}
          >
            <ErrorBoundary key={pathname} fullPage={false}>
              <Outlet />
            </ErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </main>
      {!isStaffRoute && <Footer />}
      {!isStaffRoute && <BottomNav />}
      <Toaster />
    </div>
  )
}
