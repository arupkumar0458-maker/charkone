import Switch from '@/components/ui/Switch'
import { useStore } from '@/context/StoreProvider'
import { card } from './styles'

/** Mark dishes sold out / available. */
export default function StockBoard() {
  const { menu, setOverride } = useStore()
  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {menu.map((m) => (
        <li key={m.id} className={`${card} flex items-center justify-between gap-3`}>
          <div><b>{m.name}</b><p className="text-xs text-chai-500">{m.off ? 'Sold out' : 'Available'}</p></div>
          <Switch checked={!m.off} onChange={(v) => setOverride(m.id, { off: !v })} label={`${m.name} available`} />
        </li>
      ))}
    </ul>
  )
}
