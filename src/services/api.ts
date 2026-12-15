/**
 * Customer + staff actions in cloud mode. Each one is a checked database function (see supabase/migrations):
 * prices, totals, order numbers and permissions are decided by the database, never by the browser.
 */
import type {
  Account,
  Bill,
  Booking,
  CartLine,
  Message,
  Order,
  Review,
  ServiceRequest,
  ServiceStatus,
} from "@/types/domain";
import { ensureSession } from "./supabase/auth";
import { sb } from "./supabase/client";
import { withRetry } from "./supabase/sync";

export class ApiError extends Error {}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  await ensureSession();
  return withRetry(async () => {
    const { data, error } = await sb().rpc(fn, args);
    if (error) {
      // Business-rule errors (sold out, invalid quantity …) come back with a readable message: show it, do not retry.
      if (error.code && /^(22|23|28|42|P0)/.test(error.code))
        throw new ApiError(error.message);
      throw error;
    }
    return data as T;
  });
}

export interface PlaceOrderArgs {
  table: number;
  lines: CartLine[];
  name: string;
  mobile: string | null;
  method: "counter" | "upi";
  upiRef: string;
  /** Same value for retries of the same tap: the database never creates the order twice. */
  clientKey: string;
}

export const api = {
  placeOrder: (a: PlaceOrderArgs) =>
    rpc<{ order: Order; bill: Bill; duplicate?: boolean }>("rc_place_order", {
      p_table: a.table,
      p_items: a.lines.map((l) => ({
        id: l.id,
        size: l.size ?? null,
        addons: l.addons ?? [],
        note: l.note,
        qty: l.qty,
      })),
      p_name: a.name,
      p_mobile: a.mobile,
      p_method: a.method,
      p_upi_ref: a.upiRef,
      p_client_key: a.clientKey,
    }),
  requestCounter: (billId: string) =>
    rpc<Bill>("rc_request_counter", { p_bill: billId }),
  cancelPayRequest: (billId: string) =>
    rpc<Bill>("rc_cancel_pay_request", { p_bill: billId }),
  submitUpi: (billId: string, ref: string) =>
    rpc<Bill>("rc_submit_upi", { p_bill: billId, p_ref: ref }),
  /** Customer: record how they intend to pay (at the counter). Never marks the bill paid. */
  setPayPreference: (billId: string, pref: "counter" | "upi") =>
    rpc<Bill>("rc_set_pay_preference", { p_bill: billId, p_pref: pref }),
  settleBill: (billId: string, method: "Cash" | "UPI") =>
    rpc<Bill>("rc_settle_bill", { p_bill: billId, p_method: method }),
  /** Staff: validated forward-only stage change, authoritative response. */
  orderStage: (orderId: string, stage: "preparing" | "ready" | "served") =>
    rpc<Order>("rc_order_stage", { p_order: orderId, p_stage: stage }),
  /** Kitchen/staff/admin: cancel with a reason. */
  cancelOrder: (orderId: string, reason: string, by: string) =>
    rpc<Order>("rc_cancel_order", {
      p_order: orderId,
      p_reason: reason,
      p_by: by,
    }),
  /** Waiter/staff/admin: validated service request transition. */
  setServiceRequest: (
    id: string,
    status: ServiceStatus,
    staff: string,
    expectedStatus?: ServiceStatus,
  ) =>
    rpc<ServiceRequest>("rc_set_service_request", {
      p_id: id,
      p_status: status,
      p_staff: staff,
      p_expected: expectedStatus ?? null,
    }),
  /** Customer: call a waiter. */
  createServiceRequest: (args: {
    table: number;
    type: string;
    note: string;
    clientKey: string;
  }) =>
    rpc<ServiceRequest>("rc_create_service_request", {
      p_table: args.table,
      p_type: args.type,
      p_note: args.note,
      p_client_key: args.clientKey,
    }),
  addReview: (r: Omit<Review, "at">) =>
    rpc<Review>("rc_add_review", {
      p_name: r.name,
      p_stars: r.stars,
      p_text: r.text,
    }),
  addBooking: (b: Omit<Booking, "at">) =>
    rpc<Booking>("rc_add_booking", {
      p_name: b.name,
      p_mobile: b.mobile,
      p_date: b.date,
      p_time: b.time,
      p_guests: b.guests,
    }),
  addMessage: (m: Omit<Message, "at">) =>
    rpc<Message>("rc_add_message", {
      p_name: m.name,
      p_email: m.email,
      p_mobile: m.mobile,
      p_subject: m.subject,
      p_message: m.message,
    }),
  myAccount: (mobile: string) =>
    rpc<Account | null>("rc_my_account", { p_mobile: mobile }),
  renameAccount: (mobile: string, name: string) =>
    rpc<Account>("rc_rename_account", { p_mobile: mobile, p_name: name }),
  clearAll: () => rpc<null>("rc_admin_clear_all", {}),
};
