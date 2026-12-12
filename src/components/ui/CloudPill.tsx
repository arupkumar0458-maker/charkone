import { Cloud, CloudOff, HardDrive } from 'lucide-react'
import { useCloudStatus } from '@/services/supabase/client'

/** Tiny status chip: Live (cloud synced), Connecting, Sync problem, or This device only (no cloud configured). */
export default function CloudPill({ className = '' }: { className?: string }) {
  const { mode, error } = useCloudStatus()
  const cfg = {
    live: { Icon: Cloud, text: 'Live', cls: 'bg-leaf-50 text-leaf-600' },
    connecting: { Icon: Cloud, text: 'Connecting…', cls: 'bg-saffron-100 text-chai-700' },
    error: { Icon: CloudOff, text: 'Sync problem', cls: 'bg-red-100 text-red-700' },
    local: { Icon: HardDrive, text: 'This device only', cls: 'bg-saffron-50 text-chai-700' },
  }[mode]
  return (
    <span title={error || undefined} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${cfg.cls} ${className}`}>
      <cfg.Icon className="h-3.5 w-3.5" aria-hidden />{cfg.text}
    </span>
  )
}
