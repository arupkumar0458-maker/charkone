import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { ChevronLeft, ShoppingBag } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Qty from '@/components/ui/Qty'
import { cn } from '@/utils/cn'
import { money } from '@/utils/format'
import { optionText, unitPrice } from '@/utils/pricing'
import { useT } from '@/hooks/useT'
import { useStore } from '@/context/StoreProvider'
import { VegDot } from '@/components/menu/MenuCard'
import NotFound from '@/pages/customer/NotFound'
import { HIGH_PRIORITY } from '@/constants/motion'
import { MAX_ORDER_QTY } from '@/constants/order'

export default function Item() {
  const { id } = useParams()
  const t = useT()
  const nav = useNavigate()
  const location = useLocation()
  const { menu, addToCart, toast } = useStore()
  const item = menu.find((m) => m.id === id)
  const [size, setSize] = useState(0)
  const [adds, setAdds] = useState<number[]>([])
  const [note, setNote] = useState('')
  const [qty, setQty] = useState(1)
  const unit = useMemo(() => (item ? unitPrice(item, size, adds) : 0), [item, size, adds])
  if (!item) return <NotFound />

  const toggleAdd = (i: number) => setAdds((a) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]))
  const submit = () => {
    const addons = [...adds].sort((a, b) => a - b)
    addToCart({ id: item.id, name: item.name, desc: optionText(item, size, addons), note: note.trim(), unit, qty, size: item.sizes ? size : null, addons })
    toast(`${item.name} added to cart`)
    const menuReturn = (location.state as { menuReturn?: { category: string; scrollY: number } } | null)?.menuReturn
    nav('/menu', { state: menuReturn ? { menuReturn } : undefined })
  }

  return (
    <>
      <Link to="/menu" className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-chai-500 hover:text-ink-900"><ChevronLeft className="h-4 w-4" aria-hidden />{t('menu')}</Link>
      <div className="grid gap-8 md:grid-cols-2">
        <div className="aspect-[4/3] overflow-hidden rounded-3xl bg-gradient-to-br from-saffron-200 to-saffron-400 shadow-lift">
          {item.img ? <img src={item.img} alt={item.name} {...HIGH_PRIORITY} className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-9xl" aria-hidden>{item.emoji}</div>}
        </div>
        <div>
          <div className="mb-2 flex gap-2">{item.popular && <Badge tone="navy">Popular choice</Badge>}{item.isNew && <Badge tone="green">New</Badge>}{item.off && <Badge tone="red">Sold out</Badge>}</div>
          <h1 className="flex items-center gap-3 text-4xl font-bold"><VegDot veg={item.veg} />{item.name}</h1>
          <p className="mt-1 italic text-chai-500">{item.desc}</p>
          <p className="my-3 font-display text-4xl font-bold text-leaf-600" aria-live="polite">{money(unit)}</p>

          {item.sizes && (
            <fieldset className="mb-4">
              <legend className="mb-2 font-bold">{item.sizeLabel || t('size')}</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {item.sizes.map((s, i) => (
                  <button key={s.n} type="button" role="radio" aria-checked={size === i} onClick={() => setSize(i)} className={cn('min-h-11 rounded-2xl border px-5 py-2 text-sm font-semibold transition', size === i ? 'border-saffron-400 bg-saffron-400' : 'border-saffron-200 bg-white hover:bg-saffron-100')}>
                    {s.n}{!item.sizeLabel && <span className="block text-xs font-normal">{money(item.price + s.d)}</span>}
                  </button>
                ))}
              </div>
            </fieldset>
          )}

          {item.addons.length > 0 && (
            <fieldset className="mb-4">
              <legend className="mb-1 font-bold">{t('addons')}</legend>
              {item.addons.map(([name, price], i) => (
                <label key={name} className="flex min-h-11 cursor-pointer items-center justify-between gap-3 border-b border-saffron-100 py-1">
                  <span className="flex items-center gap-3"><input type="checkbox" checked={adds.includes(i)} onChange={() => toggleAdd(i)} className="h-5 w-5 accent-ink-900" />{name}</span>
                  <span className="text-sm text-chai-500">{price ? `+ ${money(price)}` : 'Free'}</span>
                </label>
              ))}
            </fieldset>
          )}

          <label className="mb-4 block">
            <span className="mb-1 block font-bold">{t('instr')} <span className="font-normal text-chai-500">(optional)</span></span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder={`e.g. ${item.hint || 'Less spicy…'}`} className="field" />
          </label>

          <div className="flex flex-wrap items-center gap-4">
            <Qty value={qty} onChange={(d) => setQty((q) => Math.max(1, Math.min(MAX_ORDER_QTY, q + d)))} label={item.name} />
            <Button variant="navy" onClick={submit} disabled={item.off} className="min-w-52 flex-1"><ShoppingBag className="h-4 w-4" aria-hidden />{t('addToCart')} · {money(unit * qty)}</Button>
          </div>

          {item.love && (
            <div className="mt-6 rounded-2xl border border-saffron-200 bg-white/70 p-4">
              <h2 className="mb-1 text-lg font-bold">Why you'll love it</h2>
              <ul className="space-y-1 text-sm">{item.love.map((l) => <li key={l}>✔ {l}</li>)}</ul>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
