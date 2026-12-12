import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import Layout from '@/components/layout/Layout'
import Skeleton from '@/components/ui/Skeleton'
import Home from '@/pages/customer/Home'
import Menu from '@/pages/customer/Menu'
import Item from '@/pages/customer/Item'
import Cart from '@/pages/customer/Cart'
import Checkout from '@/pages/customer/Checkout'
import Confirmed from '@/pages/customer/Confirmed'
import MyBill from '@/pages/customer/MyBill'
import About from '@/pages/customer/About'
import Reviews from '@/pages/customer/Reviews'
import Contact from '@/pages/customer/Contact'
import Account from '@/pages/customer/Account'
import TableRedirect from '@/pages/customer/TableRedirect'
import NotFound from '@/pages/customer/NotFound'

const Staff = lazy(() => import('@/pages/staff/StaffPage'))
const Admin = lazy(() => import('@/pages/admin/AdminPage'))
const fallback = <div className="space-y-3 p-6"><Skeleton className="h-10 w-48" /><Skeleton className="h-64 w-full" /></div>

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
