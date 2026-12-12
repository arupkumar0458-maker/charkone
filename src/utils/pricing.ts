import { SITE } from '@/constants/site'
import type { CartLine, MenuItem, Totals } from '@/types/domain'

const r2 = (n: number): number => Math.round(n * 100) / 100
export const lineTotal = (l: Pick<CartLine, 'unit' | 'qty'>): number => l.unit * l.qty

/** Subtotal + GST (split into CGST/SGST) + grand total. No discounts or promo codes. Mirrors rc_totals() in the database. */
export function calcTotals(lines: Pick<CartLine, 'unit' | 'qty'>[]): Totals {
  const sub = lines.reduce((a, l) => a + lineTotal(l), 0)
  const gst = r2(sub * SITE.gstRate)
  const cgst = r2(gst / 2)
  return { sub, gst, cgst, sgst: r2(gst - cgst), total: r2(sub + gst) }
}

export function unitPrice(item: MenuItem, sizeIdx: number, addonIdx: number[]): number {
  const base = item.sizes ? item.price + (item.sizes[sizeIdx]?.d ?? 0) : item.price
  return base + addonIdx.reduce((a, i) => a + (item.addons[i]?.[1] ?? 0), 0)
}

/** Option text shown on a cart line: "Half · Extra Ice Cream". Same text the database builds. */
export function optionText(item: MenuItem, sizeIdx: number, addonIdx: number[]): string {
  return [item.sizes?.[sizeIdx]?.n, ...[...addonIdx].sort((a, b) => a - b).map((i) => item.addons[i]?.[0])].filter(Boolean).join(' · ')
}
