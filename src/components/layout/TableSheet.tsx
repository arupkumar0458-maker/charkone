import { SITE } from '@/constants/site'
import { cn } from '@/utils/cn'
import { pad2 } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'
import Sheet from '@/components/ui/Sheet'

export default function TableSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { table, setTable, toast } = useStore()
  return (
    <Sheet open={open} onClose={onClose} title="Which table are you at?">
      <p className="mb-3 text-sm text-chai-500">Normally set automatically by the QR code on your table.</p>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: SITE.tables }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            aria-pressed={table === n}
            onClick={() => { setTable(n); toast(`Table ${pad2(n)} selected`); onClose() }}
            className={cn('min-h-11 rounded-xl border border-saffron-200 bg-white font-bold transition hover:bg-saffron-100', table === n && 'border-saffron-400 bg-saffron-400')}
          >
            {n}
          </button>
        ))}
      </div>
    </Sheet>
  )
}
