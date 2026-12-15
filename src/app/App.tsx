import { lazy, Suspense, type ComponentType } from 'react'
import { Route, Routes } from 'react-router'
import Layout from '@/components/layout/Layout'
import Skeleton from '@/components/ui/Skeleton'
import Home from '@/pages/customer/Home'
import Menu from '@/pages/customer/Menu'
import Item from '@/pages/customer/Item'
import Cart from '@/pages/customer/Cart'
import Checkout from '@/pages/customer/Checkout'
import Confirmed from '@/pages/customer/Confirmed'
import PaymentPage from '@/pages/customer/PaymentPage'
import MyBill from '@/pages/customer/MyBill'
import About from '@/pages/customer/About'
import Reviews from '@/pages/customer/Reviews'
import Contact from '@/pages/customer/Contact'
import Account from '@/pages/customer/Account'
import TableRedirect from '@/pages/customer/TableRedirect'
import NotFound from '@/pages/customer/NotFound'

/**
 * Route-level lazy import with retries: a transient chunk-fetch failure (flaky
 * network, brief CDN hiccup) must not throw to the error boundary on first attempt.
 * Only after all attempts fail does the error surface — to the per-route boundary,
 * where Try Again can recover without a browser reload.
 */
function lazyRetry<P>(factory: () => Promise<{ default: ComponentType<P> }>) {
  return lazy(async () => {
    let lastError: unknown
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await factory()
      } catch (e) {
        lastError = e
        await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)))
      }
    }
    throw lastError
  })
}

const Staff = lazyRetry(() => import('@/pages/staff/StaffPage'))
const Admin = lazyRetry(() => import('@/pages/admin/AdminPage'))
const fallback = (
  <div className="min-h-[320px] space-y-3 bg-[#FFF8E8] p-6" role="status" aria-label="Loading page">
    <Skeleton className="h-10 w-48" />
    <Skeleton className="h-64 w-full" />
    <p className="sr-only">Loading…</p>
  </div>
)

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="menu" element={<Menu />} />
        <Route path="item/:id" element={<Item />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="order/:id" element={<Confirmed />} />
        <Route path="payment/:id" element={<PaymentPage />} />
        <Route path="bill" element={<MyBill />} />
        <Route path="about" element={<About />} />
        <Route path="reviews" element={<Reviews />} />
        <Route path="contact" element={<Contact />} />
        <Route path="account" element={<Account />} />
        <Route path="t/:n" element={<TableRedirect />} />
        <Route path="staff" element={<Suspense fallback={fallback}><Staff mode="staff" /></Suspense>} />
        <Route path="kitchen" element={<Suspense fallback={fallback}><Staff mode="kitchen" /></Suspense>} />
        <Route path="waiter" element={<Suspense fallback={fallback}><Staff mode="waiter" /></Suspense>} />
        <Route path="admin" element={<Suspense fallback={fallback}><Admin /></Suspense>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
