import type { UpiPayee } from '@/types/domain'

/** Standard UPI deep link. Opens GPay / PhonePe / Paytm on a phone and is what the QR code encodes. */
export function upiLink({ vpa, name, amount, note }: UpiPayee & { amount: number; note: string }): string {
  const q = new URLSearchParams({ pa: vpa, pn: name, am: Number(amount).toFixed(2), cu: 'INR', tn: note })
  return `upi://pay?${q.toString()}`
}
