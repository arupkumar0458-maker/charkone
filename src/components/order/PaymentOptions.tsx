import type { ReactNode } from 'react'
import { Banknote, Copy, ExternalLink, Smartphone, type LucideIcon } from 'lucide-react'
import { useStore } from '@/context/StoreProvider'
import { cn } from '@/utils/cn'
import { money } from '@/utils/format'
import { upiLink } from '@/utils/upi'
import { buttonClass } from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import QRImage from '@/components/ui/QRImage'

export type PayChoice = 'upi' | 'counter'

const OPTIONS: [PayChoice, LucideIcon, string, string][] = [
  ['upi', Smartphone, 'UPI', 'Google Pay, PhonePe, Paytm'],
  ['counter', Banknote, 'Pay at Counter', 'Cash or UPI at the counter'],
]

/** "UPI" / "Pay at Counter" radio cards (Checkout and the running bill). */
export function PayMethodPicker({ value, onChange }: { value: PayChoice; onChange: (v: PayChoice) => void }) {
  return (
    <div className="space-y-2" role="radiogroup" aria-label="Payment method">
      {OPTIONS.map(([k, Icon, label, sub]) => (
        <label key={k} className={cn('flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition', value === k ? 'border-saffron-400 bg-white' : 'border-transparent bg-white/50 hover:bg-white')}>
          <input type="radio" name="pay" value={k} checked={value === k} onChange={() => onChange(k)} className="h-5 w-5 accent-ink-900" />
          <Icon className="h-6 w-6 text-ink-700" aria-hidden />
          <span><b className="block text-sm">{label}</b><small className="text-chai-500">{sub}</small></span>
        </label>
      ))}
    </div>
  )
}

interface UpiProps {
  amount: number
  note: string
  upiRef: string
  onRef: (v: string) => void
  hint: string
  className?: string
  children?: ReactNode
}

/** UPI QR + UPI ID (copy) + "Open UPI app" + optional transaction id. */
export function UpiPayBlock({ amount, note, upiRef, onRef, hint, className, children }: UpiProps) {
  const { upi, toast } = useStore()
  const link = upiLink({ vpa: upi.vpa, name: upi.name, amount, note })
  const copyId = async () => {
    try { await navigator.clipboard.writeText(upi.vpa); toast('UPI ID copied') } catch { toast('Could not copy') }
  }
  return (
    <div className={cn('space-y-3 rounded-2xl border border-saffron-200 bg-white p-4 text-center', className)}>
      <p className="text-sm">Pay <b className="font-display text-xl text-leaf-600">{money(amount)}</b> to</p>
      <QRImage text={link} className="mx-auto w-44 [&>svg]:h-auto [&>svg]:w-full" label={`UPI QR code for ${money(amount)}`} />
      <p className="flex items-center justify-center gap-2 text-sm"><b>{upi.vpa}</b>
        <button type="button" onClick={copyId} aria-label="Copy UPI ID" className="grid h-9 w-9 place-items-center rounded-full hover:bg-saffron-100"><Copy className="h-4 w-4" /></button>
      </p>
      <a href={link} className={buttonClass('primary', 'w-full')}><ExternalLink className="h-4 w-4" aria-hidden />Open UPI app</a>
      <p className="text-xs text-chai-500">{hint}</p>
      <Field label="UPI transaction ID (optional)" value={upiRef} onChange={(e) => onRef(e.target.value)} maxLength={24} placeholder="Helps the cashier confirm faster" className="text-left" />
      {children}
    </div>
  )
}
