import { useState } from 'react'
import Reports from '@/components/admin/Reports'
import Button from '@/components/ui/Button'
import CloudPill from '@/components/ui/CloudPill'
import Field from '@/components/ui/Field'
import { SITE } from '@/constants/site'
import { CLOUD } from '@/services/supabase/client'
import { prettyMobile } from '@/utils/format'
import { useStore } from '@/context/StoreProvider'

const card = 'rounded-2xl border border-saffron-200 bg-cream-50 p-4'

export default function SettingsTab() {
  const { seedDemo, clearAll, toast, bookings, messages, upi, reviewUrl, saveSettings } = useStore()
  const [vpa, setVpa] = useState(upi.vpa)
  const [pn, setPn] = useState(upi.name)
  const [rv, setRv] = useState(reviewUrl)
  return (
    <div className="space-y-4">
      <section className={card}>
        <h2 className="mb-2 text-lg font-bold">UPI payment</h2>
        <p className="mb-3 text-sm text-chai-500">Customers pay the bill to this UPI ID. Use your café's real UPI ID before going live.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="UPI ID" value={vpa} onChange={(e) => setVpa(e.target.value.trim())} placeholder="name@bank" />
          <Field label="Payee name" value={pn} onChange={(e) => setPn(e.target.value)} />
        </div>
        <Button variant="navy" className="mt-3" onClick={() => { if (!/^[\w.-]+@[\w.-]+$/.test(vpa)) { toast('Enter a valid UPI ID like name@bank'); return } saveSettings({ upiId: vpa, upiName: pn.trim() || SITE.upiName }); toast('UPI details saved') }}>Save UPI details</Button>
      </section>
      <section className={card}>
        <h2 className="mb-2 text-lg font-bold">Google review link</h2>
        <p className="mb-3 text-sm text-chai-500">Paste your café's Google review link. Paid customers see a “Rate us on Google” button and the link is added to the WhatsApp bill. Leave empty to hide it.</p>
        <Field label="Review link" value={rv} onChange={(e) => setRv(e.target.value.trim())} placeholder="https://g.page/r/…/review" />
        <Button variant="navy" className="mt-3" onClick={() => { if (rv && !/^https:\/\/\S+$/.test(rv)) { toast('The link must start with https://'); return } saveSettings({ reviewUrl: rv }); toast(rv ? 'Review link saved' : 'Review link removed') }}>Save review link</Button>
      </section>
      <Reports />
      <section className={`${card} flex flex-wrap items-center gap-3`}>
        <h2 className="mr-auto text-lg font-bold">Data</h2>
        <CloudPill />
        {!CLOUD && <Button variant="navy" onClick={() => { seedDemo(); toast('Demo data loaded') }}>Load demo data</Button>}
        <Button variant="outline" onClick={() => { if (window.confirm(CLOUD ? 'Delete ALL orders, customers, reviews and messages for everyone (cloud)? This cannot be undone.' : 'Delete all orders, customers, reviews and messages on this device?')) { void clearAll().then(() => toast('Everything cleared')) } }}>Clear all data</Button>
      </section>
      <section className={card}><h2 className="mb-2 text-lg font-bold">Table requests ({bookings.length})</h2>{bookings.length ? <ul className="space-y-1 text-sm">{bookings.map((b, i) => <li key={i}>{b.name} · {prettyMobile(b.mobile)} · {b.date} {b.time} · {b.guests} guests</li>)}</ul> : <p className="text-sm text-chai-500">None yet.</p>}</section>
      <section className={card}><h2 className="mb-2 text-lg font-bold">Messages ({messages.length})</h2>{messages.length ? <ul className="space-y-2 text-sm">{messages.map((m, i) => <li key={i}><b>{m.name}</b> ({m.subject}): {m.message}</li>)}</ul> : <p className="text-sm text-chai-500">None yet.</p>}</section>
    </div>
  )
}
