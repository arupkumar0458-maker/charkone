import { useState } from 'react'
import { BarChart3, ClipboardList, LogOut, QrCode, Settings, Users, UtensilsCrossed } from 'lucide-react'
import Button from '@/components/ui/Button'
import BillsTab from '@/components/admin/BillsTab'
import CustomersTab from '@/components/admin/CustomersTab'
import DashboardTab from '@/components/admin/DashboardTab'
import MenuTab from '@/components/admin/MenuTab'
import QrTab from '@/components/admin/QrTab'
import SettingsTab from '@/components/admin/SettingsTab'
import PinGate from '@/components/ui/PinGate'
import Tabs, { type TabItem } from '@/components/ui/Tabs'
import { SITE } from '@/constants/site'
import type { LucideIcon } from 'lucide-react'
import { useStore } from '@/context/StoreProvider'

type AdminTab = 'dash' | 'orders' | 'cust' | 'menu' | 'tables' | 'set'

export default function Admin() {
  const { auth, unlock, lock } = useStore()
  const [tab, setTab] = useState<AdminTab>('dash')
  if (!auth.admin) return <PinGate title="Admin login" hint={SITE.showDemoHints ? `Owner access only. Demo password: ${SITE.adminPass}` : 'Owner access only.'} label="Admin password" onSubmit={(v) => unlock('admin', v)} />
  const ic = (I: LucideIcon) => <I className="h-4 w-4" aria-hidden />
  const tabs: TabItem<AdminTab>[] = [
    { value: 'dash', label: 'Dashboard', icon: ic(BarChart3) }, { value: 'orders', label: 'Bills', icon: ic(ClipboardList) },
    { value: 'cust', label: 'Customers', icon: ic(Users) }, { value: 'menu', label: 'Menu', icon: ic(UtensilsCrossed) },
    { value: 'tables', label: 'Tables', icon: ic(QrCode) }, { value: 'set', label: 'Settings', icon: ic(Settings) },
  ]
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-bold">Admin</h1>
        <Button variant="outline" onClick={lock}><LogOut className="h-4 w-4" aria-hidden />Lock</Button>
      </div>
      <Tabs id="admin-tabs" tabs={tabs} value={tab} onChange={setTab} className="mb-5" />
      {tab === 'dash' && <DashboardTab />}{tab === 'orders' && <BillsTab />}{tab === 'cust' && <CustomersTab />}
      {tab === 'menu' && <MenuTab />}{tab === 'tables' && <QrTab />}{tab === 'set' && <SettingsTab />}
    </>
  )
}
