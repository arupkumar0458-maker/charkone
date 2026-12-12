import { useState } from 'react'
import Field from '@/components/ui/Field'
import Switch from '@/components/ui/Switch'
import { CAT_LABELS, CATEGORIES } from '@/constants/menu'
import type { Category } from '@/types/domain'
import { useStore } from '@/context/StoreProvider'

const card = 'rounded-2xl border border-saffron-200 bg-cream-50 p-4'

export default function MenuTab() {
  const { menu, setOverride } = useStore()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<Category | 'all'>('all')
  const list = menu.filter((m) => (cat === 'all' || m.cat === cat) && m.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Field label="Search item" value={q} onChange={(e) => setQ(e.target.value)} />
        <Field as="select" label="Category" value={cat} onChange={(e) => setCat(e.target.value as Category | 'all')}>
          <option value="all">All categories</option>{CATEGORIES.map((c) => <option key={c} value={c}>{CAT_LABELS[c][0]}</option>)}
        </Field>
      </div>
      <ul className="grid gap-2 md:grid-cols-2">
        {list.map((m) => (
          <li key={m.id} className={`${card} flex items-center gap-3`}>
            <div className="mr-auto"><b>{m.name}</b><p className="text-xs text-chai-500">{CAT_LABELS[m.cat][0]}</p></div>
            <Field label="Price" type="number" min="0" inputMode="numeric" className="w-28" value={m.price} onChange={(e) => setOverride(m.id, { price: Math.max(0, Number(e.target.value) || 0) })} />
            <Switch checked={!m.off} onChange={(v) => setOverride(m.id, { off: !v })} label={`${m.name} available`} />
          </li>
        ))}
      </ul>
    </>
  )
}
