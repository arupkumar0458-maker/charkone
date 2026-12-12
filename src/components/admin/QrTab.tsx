import { useState } from 'react'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'
import QRImage from '@/components/ui/QRImage'
import { SITE } from '@/constants/site'
import { pad2 } from '@/utils/format'

const card = 'rounded-2xl border border-saffron-200 bg-cream-50 p-4'

export default function QrTab() {
  const [base, setBase] = useState(typeof window !== 'undefined' ? window.location.origin : '')
  const clean = base.replace(/\/$/, '')
  return (
    <>
      <div className="mb-4 max-w-md"><Field label="Website address used in the QR codes" value={base} onChange={(e) => setBase(e.target.value)} hint="Use your live domain (https://…) before printing." /></div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: SITE.tables }, (_, i) => i + 1).map((n) => (
          <li key={n} className={`${card} text-center`}>
            <QRImage text={`${clean}/t/${n}`} className="mx-auto w-full max-w-[160px] [&>svg]:h-auto [&>svg]:w-full" label={`QR code for table ${n}`} />
            <p className="mt-1 font-display text-lg font-bold">Table {pad2(n)}</p>
          </li>
        ))}
      </ul>
      <Button variant="navy" className="mt-4" onClick={() => window.print()}>Print QR codes</Button>
    </>
  )
}
