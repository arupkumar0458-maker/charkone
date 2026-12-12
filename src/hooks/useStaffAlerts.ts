import { useEffect, useRef, useState } from 'react'
import type { Bill, Order } from '@/types/domain'
import { pad2 } from '@/utils/format'

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext }
let ctx: AudioContext | undefined
/** Browsers only allow sound after a click or tap on the page. Called when staff switch sound on, and on the first click of every visit. */
export function primeAudio(): boolean {
  try {
    const AC = window.AudioContext || (window as WebkitWindow).webkitAudioContext
    if (!AC) return false
    ctx = ctx || new AC()
    if (ctx.state === 'suspended') ctx.resume()
  } catch { /* no audio support */ }
  return audioRunning()
}
export const audioRunning = (): boolean => !!ctx && ctx.state === 'running'

/** Plays a bell-like pattern. kind 'order' = three rising double-tones, 'pay' = two short beeps. */
export function beep(times = 1): void {
  try {
    primeAudio()
    if (!ctx) return
    for (let i = 0; i < times; i++) {
      const t = ctx.currentTime + i * 0.34
      for (const [mult, vol] of [[1, 0.6], [2, 0.25]]) {
        const o = ctx.createOscillator()
        const g = ctx.createGain()
        o.type = 'sine'
        o.frequency.value = (i % 2 ? 1046 : 784) * mult
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(vol, t + 0.02)
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
        o.connect(g).connect(ctx.destination)
        o.start(t)
        o.stop(t + 0.32)
      }
    }
  } catch { /* ignore */ }
}

/**
 * Keeps sound working on the laptop: unlocks audio on the first click / key press anywhere on the page
 * (needed again after every reload), keeps the screen awake, and reports whether sound is really ready.
 */
export function useAudioReady(enabled: boolean): boolean {
  const [ready, setReady] = useState(audioRunning())
  useEffect(() => {
    if (!enabled) return undefined
    const check = () => setReady(audioRunning())
    const unlock = () => { primeAudio(); check() }
    const evs = ['pointerdown', 'keydown', 'touchstart', 'click']
    evs.forEach((e) => window.addEventListener(e, unlock, { passive: true }))
    const iv = setInterval(() => { if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); check() }, 1500)

    let lock: WakeLockSentinel | undefined
    const keepAwake = async () => {
      try { if ('wakeLock' in navigator && !document.hidden) lock = await navigator.wakeLock.request('screen') } catch { /* not allowed */ }
    }
    keepAwake()
    const onVis = () => { if (!document.hidden) { keepAwake(); check() } }
    document.addEventListener('visibilitychange', onVis)
    check()
    return () => {
      evs.forEach((e) => window.removeEventListener(e, unlock))
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onVis)
      try { lock?.release() } catch { /* ignore */ }
    }
  }, [enabled])
  return ready
}

const GRACE_MS = 5000 // data that loads right after the screen opens is old news: stay quiet for the first few seconds
const MAX_AGE_MS = 6 * 3600 * 1000 // ignore anything older than this even if it shows up late

/** Flashes the browser tab title so a new order is noticed even when the tab is in the background. */
function flashTitle(text: string): void {
  const base = document.title.replace(/^\(\d+\)\s*|^🔔 .*? · /, '')
  let on = true
  let n = 0
  const iv = setInterval(() => {
    document.title = on ? `🔔 ${text} · ${base}` : base
    on = !on
    if (++n > 20 || !document.hidden && n > 6) { clearInterval(iv); document.title = base }
  }, 800)
}

/**
 * Staff screens: sound + toast for every NEW order (1 pattern) and every new "I will pay / I paid" request (2 beeps).
 * "New" means: not seen on this screen before. It does not depend on any phone's clock.
 */
interface AlertArgs { orders: Order[]; bills: Bill[]; enabled: boolean; toast: (msg: string) => void }
export function useStaffAlerts({ orders, bills, enabled, toast }: AlertArgs): void {
  const seen = useRef(new Set<string>())
  const startedAt = useRef(Date.now())
  useEffect(() => {
    const now = Date.now()
    const warm = now - startedAt.current < GRACE_MS
    const recent = (iso?: string | null) => !iso || now - new Date(iso).getTime() < MAX_AGE_MS
    const newOrders: Order[] = []
    const newPay: Bill[] = []
    orders.forEach((o) => {
      const k = 'o:' + o.id
      if (!seen.current.has(k)) { seen.current.add(k); if (!warm && recent(o.createdAt) && o.status < 4) newOrders.push(o) }
    })
    bills.forEach((b) => {
      if (b.status !== 'counter' && b.status !== 'upi_pending') return
      const k = `b:${b.id}:${b.status}`
      if (!seen.current.has(k)) { seen.current.add(k); if (!warm && recent(b.status === 'counter' ? b.counterAt : b.upiAt)) newPay.push(b) }
    })
    if (!enabled) return
    if (newOrders.length) {
      beep(3)
      const msg = `New order · Table ${pad2(newOrders[0].table)}${newOrders.length > 1 ? ` (+${newOrders.length - 1} more)` : ''}`
      toast(msg); flashTitle(msg)
    } else if (newPay.length) {
      beep(2)
      const msg = newPay[0].status === 'upi_pending' ? `UPI paid · Table ${pad2(newPay[0].table)}` : `Pay at counter · Table ${pad2(newPay[0].table)}`
      toast(msg); flashTitle(msg)
    }
  }, [orders, bills, enabled, toast])
}
