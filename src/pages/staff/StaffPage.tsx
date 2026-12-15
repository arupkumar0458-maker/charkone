import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Bell, BellOff, ChefHat, ConciergeBell, LayoutGrid, LogOut, Package, ReceiptText, Volume2 } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import CloudPill from '@/components/ui/CloudPill'
import PinGate from '@/components/ui/PinGate'
import Tabs, { type TabItem } from '@/components/ui/Tabs'
import CounterPage from '@/components/staff/counter/CounterPage'
import KitchenPage from '@/components/staff/kitchen/KitchenPage'
import ServePage from '@/components/staff/serve/ServePage'
import SetupProblem from '@/components/staff/SetupProblem'
import StockBoard from '@/components/staff/StockBoard'
import TablesBoard from '@/components/staff/TablesBoard'
import { currentStaffRole } from '@/features/staff/permissions'
import { kitchenStage } from '@/features/orders/kitchen'
import { beep, primeAudio, useAudioReady, useStaffAlerts } from '@/hooks/useStaffAlerts'
import { usePersisted } from '@/services/supabase/sync'
import { SITE } from '@/constants/site'
import { useStore } from '@/context/StoreProvider'

/** Which team screen: /staff (counter staff: everything), /kitchen, /waiter. */
export type StaffMode = 'staff' | 'kitchen' | 'waiter'
type Tab = 'kitchen' | 'waiter' | 'tables' | 'billing' | 'stock'

const SCREEN: Record<StaffMode, { title: string; gate: string; hint: string; tabs: Tab[] }> = {
  staff: { title: 'Staff', gate: 'Staff login', hint: 'Kitchen, waiter, tables and counter access.', tabs: ['kitchen', 'waiter', 'tables', 'billing', 'stock'] },
  kitchen: { title: 'Kitchen', gate: 'Kitchen login', hint: 'Kitchen order board and stock.', tabs: ['kitchen', 'stock'] },
  waiter: { title: 'Waiter', gate: 'Waiter login', hint: 'Food ready to serve and table status.', tabs: ['waiter', 'tables'] },
}

const BOARD: Record<Tab, ReactNode> = {
  kitchen: null, // rendered in the component (needs role + sound state)
  waiter: null, // rendered in the component (needs role + sound state)
  tables: <TablesBoard />,
  billing: null, // rendered below (needs role)
  stock: <StockBoard />,
}

export default function StaffPage({ mode }: { mode: StaffMode }) {
  const { auth, unlock, lock, bills, orders, toast } = useStore()
  const screen = SCREEN[mode]
  const [picked, setTab] = useState<Tab>(screen.tabs[0])
  const tab = screen.tabs.includes(picked) ? picked : screen.tabs[0]
  const [sound, setSound] = usePersisted('rc2.sound', false)
  const allowed = !!auth[mode]
  const soundOn = allowed && sound
  const audioReady = useAudioReady(soundOn)
  useStaffAlerts({ orders, bills, enabled: soundOn, toast })
  const role = currentStaffRole(auth) ?? 'staff'
  const toggleSound = () => { if (!sound) { primeAudio(); toast('Sound alerts on') } setSound(!sound) }

  if (!allowed) {
    return (
      <>
        <PinGate title={screen.gate} hint={SITE.showDemoHints ? `${screen.hint} Demo PIN: ${SITE.staffPin}` : screen.hint} label={mode === 'staff' ? 'Staff PIN' : `${screen.title} PIN`} onSubmit={(v) => unlock(mode, v)} />
        <p className="mt-4 text-center text-xs text-chai-500">
          {(['staff', 'kitchen', 'waiter'] as const).filter((m) => m !== mode).map((m, i) => (
            <span key={m}>{i > 0 && ' · '}<Link to={`/${m}`} className="underline">{SCREEN[m].gate}</Link></span>
          ))}
        </p>
      </>
    )
  }

  const alerts = bills.filter((b) => b.status === 'counter' || b.status === 'upi_pending').length
  const toServe = orders.filter((o) => o.status < 5 && kitchenStage(o) === 'ready').length
  const fresh = orders.filter((o) => o.status < 5 && kitchenStage(o) === 'new').length
  const ALL: Record<Tab, TabItem<Tab>> = {
    kitchen: { value: 'kitchen', label: <>Kitchen{fresh > 0 && <Badge tone="blue">{fresh}</Badge>}</>, icon: <ChefHat className="h-4 w-4" aria-hidden /> },
    waiter: { value: 'waiter', label: <>Serve{toServe > 0 && <Badge tone="green">{toServe}</Badge>}</>, icon: <ConciergeBell className="h-4 w-4" aria-hidden /> },
    tables: { value: 'tables', label: 'Tables', icon: <LayoutGrid className="h-4 w-4" aria-hidden /> },
    billing: { value: 'billing', label: <>Counter{alerts > 0 && <Badge tone="red">{alerts}</Badge>}</>, icon: <ReceiptText className="h-4 w-4" aria-hidden /> },
    stock: { value: 'stock', label: 'Stock', icon: <Package className="h-4 w-4" aria-hidden /> },
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto flex items-center gap-2.5 text-3xl font-bold"><img src="/images/logo.png" alt="RestoCafe" className="h-9 w-auto shrink-0" />{screen.title} <CloudPill className="ml-2 align-middle font-sans" /></h1>
        <Button variant={sound ? 'success' : 'outline'} aria-pressed={sound} onClick={() => { if (!sound) { primeAudio(); toast('Sound alerts on') } setSound(!sound) }}>
          {sound ? <Bell className="h-4 w-4" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />}{sound ? 'Sound on' : 'Sound off'}
        </Button>
        {sound && <Button variant="outline" onClick={() => { primeAudio(); beep(3) }}><Volume2 className="h-4 w-4" aria-hidden />Test sound</Button>}
        <Tabs id="staff-tabs" tabs={screen.tabs.map((t) => ALL[t])} value={tab} onChange={setTab} />
        <Button variant="outline" onClick={lock}><LogOut className="h-4 w-4" aria-hidden />Lock</Button>
      </div>
      <SetupProblem />
      {sound && !audioReady && (
        <button type="button" onClick={() => { primeAudio(); beep(1) }} className="mb-4 w-full rounded-2xl border-2 border-saffron-400 bg-saffron-100 p-3 text-center text-sm font-bold text-chai-700">
          🔔 Sound is waiting for permission. Click here once (the browser blocks sound until you click the page).
        </button>
      )}
      {tab === 'kitchen' ? <KitchenPage role={role} sound={sound} onToggleSound={toggleSound} /> : tab === 'waiter' ? <ServePage role={role} sound={sound} onToggleSound={toggleSound} /> : tab === 'billing' ? <CounterPage role={role} /> : BOARD[tab]}
    </>
  )
}
