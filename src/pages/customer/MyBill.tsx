import { Link } from 'react-router'
import { Receipt } from 'lucide-react'
import BillCard from '@/components/order/BillCard'
import { buttonClass } from '@/components/ui/Button'
import { useStore } from '@/context/StoreProvider'

export default function MyBill() {
  const { myBill } = useStore()
  if (!myBill) {
    return (
      <div className="mx-auto max-w-md rounded-3xl bg-white/70 p-10 text-center">
        <Receipt className="mx-auto mb-3 h-12 w-12 text-saffron-600" aria-hidden />
        <h1 className="text-3xl font-bold">No bill yet</h1>
        <p className="mb-5 mt-1 text-chai-500">Your bill opens when you place your first order. All your orders for this visit stay on one bill.</p>
        <Link to="/menu" className={buttonClass('primary')}>View menu</Link>
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="mb-1 text-4xl font-bold">My bill</h1>
      <p className="mb-5 text-chai-500">One bill for everything you order. Pay once, when you are done.</p>
      <BillCard bill={myBill} />
    </div>
  )
}
