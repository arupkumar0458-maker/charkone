export const money = (n: number): string => {
  const v = Math.round(n * 100) / 100
  return '₹' + (Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
}
export const timeOf = (iso?: string | null): string =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase() : '--'
export const dateOf = (iso: string): string => new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
export const dayKey = (d: Date = new Date()): string => d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0')
export const pad2 = (n: number | string): string => String(n).padStart(2, '0')
export const isMobile = (s: string): boolean => /^[6-9]\d{9}$/.test(s)
export const prettyMobile = (s?: string | null): string => (s && s.length === 10 ? `+91 ${s.slice(0, 5)} ${s.slice(5)}` : s || '')
export const dateTimeOf = (iso?: string | null): string => (iso ? `${dateOf(iso)} · ${timeOf(iso)}` : '--')
/** Minutes since an ISO time (never negative). */
export const minutesSince = (iso: string, now: number = Date.now()): number => Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000))
