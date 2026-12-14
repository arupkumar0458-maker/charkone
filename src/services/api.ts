/**
 * Customer actions in cloud mode. Each one is a checked database function (see supabase/migrations/0002_…sql):
 * prices, totals, order numbers and permissions are decided by the database, never by the phone.
 */
import type { Account, Bill, Booking, CartLine, Message, Order, Review } from '@/types/domain'
import { ensureSession } from './supabase/auth'
import { sb } from './supabase/client'
import { withRetry } from './supabase/sync'

export class ApiError extends Error {}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  await ensureSession()
  return withRetry(async () => {
    const { data, error } = await sb().rpc(fn, args)
    if (error) {
      // Business-rule errors (sold out, invalid quantity …) come back with a readable message: show it, do not retry.
      if (error.code && /^(22|23|28|42|P0)/.test(error.code)) throw new ApiError(error.message)
      throw error
    }
    return data as T
  })
}

export interface PlaceOrderArgs {
  table: number
  lines: CartLine[]
  name: string
  mobile: string | null
  method: 'counter' | 'upi'
  upiRef: string
  /** Same value for retries of the same tap: the database never creates the order twice. */
  clientKey: string
}

export const api = {
  placeOrder: (a: PlaceOrderArgs) => rpc<{ order: Order; bill: Bill; duplicate?: boolean }>('rc_place_order', {
    p_table: a.table,
    p_items: a.lines.map((l) => ({ id: l.id, size: l.size ?? null, addons: l.addons ?? [], note: l.note, qty: l.qty })),
    p_name: a.name, p_mobile: a.mobile, p_method: a.method, p_upi_ref: a.upiRef, p_client_key: a.clientKey,
  }),
  requestCounter: (billId: string) => rpc<Bill>('rc_request_counter', { p_bill: billId }),
  cancelPayRequest: (billId: string) => rpc<Bill>('rc_cancel_pay_request', { p_bill: billId }),
  submitUpi: (billId: string, ref: string) => rpc<Bill>('rc_submit_upi', { p_bill: billId, p_ref: ref }),
  settleBill: (billId: string, method: 'Cash' | 'UPI') => rpc<Bill>('rc_settle_bill', { p_bill: billId, p_method: method }),
  addReview: (r: Omit<Review, 'at'>) => rpc<Review>('rc_add_review', { p_name: r.name, p_stars: r.stars, p_text: r.text }),
  addBooking: (b: Omit<Booking, 'at'>) => rpc<Booking>('rc_add_booking', { p_name: b.name, p_mobile: b.mobile, p_date: b.date, p_time: b.time, p_guests: b.guests }),
  addMessage: (m: Omit<Message, 'at'>) => rpc<Message>('rc_add_message', { p_name: m.name, p_email: m.email, p_mobile: m.mobile, p_subject: m.subject, p_message: m.message }),
  myAccount: (mobile: string) => rpc<Account | null>('rc_my_account', { p_mobile: mobile }),
  renameAccount: (mobile: string, name: string) => rpc<Account>('rc_rename_account', { p_mobile: mobile, p_name: name }),
  clearAll: () => rpc<null>('rc_admin_clear_all', {}),
}
