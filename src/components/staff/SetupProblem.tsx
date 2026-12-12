import { useEffect, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { CLOUD, useCloudStatus } from '@/services/supabase/client'
import { diagnoseCloud, type CheckLine } from '@/services/supabase/diagnose'

/** Red box that tells staff exactly what is wrong when orders from other phones cannot arrive. */
export default function SetupProblem() {
  const { mode, error } = useCloudStatus()
  const [lines, setLines] = useState<CheckLine[] | null>(null)
  const bad = !CLOUD || mode === 'error'
  useEffect(() => {
    if (!bad) { setLines(null); return undefined }
    let alive = true
    void diagnoseCloud().then((l) => { if (alive) setLines(l) })
    return () => { alive = false }
  }, [bad, mode])
  if (!bad) return null
  return (
    <div role="alert" className="mb-4 rounded-2xl border-2 border-chili-600 bg-chili-50 p-4 text-sm text-chili-600">
      <p className="flex items-center gap-2 text-base font-bold"><AlertTriangle className="h-5 w-5" aria-hidden />Orders from customers' phones may NOT reach this screen</p>
      {error && <p className="mt-1 font-semibold">Last error: {error}</p>}
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {(lines || [{ ok: false, text: 'Checking…' }]).map((l, i) => <li key={i} className={l.ok ? 'text-leaf-600' : 'font-semibold'}>{l.ok ? '✓ ' : '✗ '}{l.text}</li>)}
      </ul>
    </div>
  )
}
