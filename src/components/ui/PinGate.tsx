import { useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import { Eye, EyeOff } from 'lucide-react'
import Button from '@/components/ui/Button'
import Field from '@/components/ui/Field'

interface Props { title: string; hint: string; label: string; onSubmit: (value: string) => Promise<boolean> | boolean }

export default function PinGate({ title, hint, label, onSubmit }: Props) {
  const [v, setV] = useState('')
  const [bad, setBad] = useState(false)
  const [show, setShow] = useState(true)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    let ok = false
    try { ok = await onSubmit(v) } finally { setBusy(false) }
    if (!ok) { setBad(true); setV('') }
  }
  return (
    <motion.form onSubmit={submit} animate={bad ? { x: [0, -8, 8, -6, 6, 0] } : {}} transition={{ duration: 0.35 }} onAnimationComplete={() => setBad(false)}
      className="mx-auto mt-10 max-w-sm rounded-3xl border border-saffron-200 bg-cream-50 p-6 text-center shadow-soft">
      <img src="/images/logo.png" alt="RestoCafe" className="mx-auto mb-3 h-14 w-auto" />
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mb-4 mt-1 text-sm text-chai-500">{hint}</p>
      <Field label={label} type={show ? 'text' : 'password'} autoComplete="current-password" value={v} onChange={(e) => setV(e.target.value)} error={bad ? 'Wrong code. Try again.' : ''} className="text-left" autoFocus />
      <button type="button" onClick={() => setShow((x) => !x)} aria-pressed={show} className="ml-auto mt-2 flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-700 hover:bg-saffron-100">
        {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}{show ? 'Hide' : 'Show'}
      </button>
      <Button type="submit" variant="navy" loading={busy} className="mt-2 w-full">Unlock</Button>
    </motion.form>
  )
}
