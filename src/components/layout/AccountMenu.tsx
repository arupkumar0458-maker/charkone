import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ChevronDown, LogOut, Receipt, User } from 'lucide-react'
import { STATUS_TEXT } from '@/features/billing/billing'
import { dateOf, money, pad2, prettyMobile } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import Badge from '@/components/ui/Badge'
import type { Order } from '@/types/domain'

const orderState = (o: Order): string => (o.status < 4 ? 'Preparing' : o.status < 5 ? 'Food ready' : 'Served')

/** Header account button: shows the customer's name, live order status and recent history. */
export default function AccountMenu() {
  const nav = useNavigate()
  const { user, myAccount, orders, bills, logout } = useStore()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return undefined
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  if (!user) {
    return (
      <Link to="/account" className="flex min-h-11 items-center gap-1.5 rounded-full border border-saffron-200 bg-white px-3 text-sm font-semibold hover:bg-saffron-100" aria-label="Log in or sign up">
        <User className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Login</span>
      </Link>
    )
  }

  const acc = myAccount || { name: 'Guest', mobile: user }
  const first = acc.name.split(' ')[0]
  const live = orders.filter((o) => o.mobile === user && o.status < 5).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const history = bills.filter((b) => b.mobile === user).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 3)
  const go = (to: string) => { setOpen(false); nav(to) }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Account: ${acc.name}`}
        className="relative flex min-h-11 items-center gap-2 rounded-full border border-saffron-200 bg-white py-1 pl-1 pr-2 text-sm font-semibold hover:bg-saffron-100 sm:pr-3"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-ink-900 font-bold text-saffron-400" aria-hidden>{acc.name[0]?.toUpperCase()}</span>
        <span className="hidden max-w-24 truncate sm:inline">{first}</span>
        <ChevronDown className="hidden h-4 w-4 sm:block" aria-hidden />
        {live.length > 0 && <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full border-2 border-white bg-leaf-600" aria-label={`${live.length} live orders`} />}
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-[min(90vw,22rem)] overflow-hidden rounded-3xl border border-saffron-200 bg-cream-50 shadow-lift">
          <div className="bg-ink-900 p-4 text-white">
            <p className="font-display text-xl font-bold">{acc.name}</p>
            <p className="text-xs text-white/70">{prettyMobile(user)}</p>
          </div>

          <div className="space-y-3 p-4">
            <section aria-label="Live orders">
              <h3 className="mb-1.5 flex items-center gap-2 font-sans text-xs font-bold uppercase tracking-wide text-chai-500">
                <span className={`h-2 w-2 rounded-full ${live.length ? 'animate-pulse bg-leaf-600' : 'bg-ink-300'}`} aria-hidden />Live orders
              </h3>
              {live.length === 0 ? (
                <p className="text-sm text-chai-500">No active orders right now.</p>
              ) : (
                <ul className="space-y-1.5">
                  {live.slice(0, 3).map((o) => (
                    <li key={o.id} className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 text-sm">
                      <span className="min-w-0"><b className="block truncate">#{o.id.slice(-7)} · Table {pad2(o.table)}</b><small className="block truncate text-chai-500">{o.items.map((l) => `${l.qty}× ${l.name}`).join(', ')}</small></span>
                      <Badge tone={o.status < 4 ? 'yellow' : 'green'}>{orderState(o)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section aria-label="History">
              <h3 className="mb-1.5 font-sans text-xs font-bold uppercase tracking-wide text-chai-500">Recent bills</h3>
              {history.length === 0 ? (
                <p className="text-sm text-chai-500">No bills yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {history.map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-white p-2.5 text-sm">
                      <span><b>{dateOf(b.createdAt)}</b><small className="block text-chai-500">{b.status === 'paid' ? `Paid · ${b.payMethod}` : STATUS_TEXT[b.status]}</small></span>
                      <b className="font-display text-leaf-600">{money(b.total)}</b>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="grid grid-cols-2 gap-2">
              <button role="menuitem" onClick={() => go('/account')} className="min-h-11 rounded-full bg-saffron-400 px-3 text-sm font-bold hover:bg-saffron-500">Full history</button>
              <button role="menuitem" onClick={() => go('/bill')} className="flex min-h-11 items-center justify-center gap-1.5 rounded-full border-2 border-saffron-400 px-3 text-sm font-bold hover:bg-saffron-100"><Receipt className="h-4 w-4" aria-hidden />My bill</button>
            </div>
            <button role="menuitem" onClick={() => { logout(); setOpen(false); nav('/') }} className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-chai-500 hover:bg-saffron-100"><LogOut className="h-4 w-4" aria-hidden />Log out</button>
          </div>
        </div>
      )}
    </div>
  )
}
