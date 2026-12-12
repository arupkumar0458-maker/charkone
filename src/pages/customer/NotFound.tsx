import { Link } from 'react-router'
import { buttonClass } from '@/components/ui/Button'

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white/70 p-10 text-center">
      <p className="text-6xl" aria-hidden>🫖</p>
      <h1 className="mt-2 text-3xl font-bold">We couldn’t find that</h1>
      <p className="mb-5 mt-1 text-chai-500">The page or dish you opened isn’t on our menu.</p>
      <Link to="/menu" className={buttonClass('primary')}>Back to menu</Link>
    </div>
  )
}
