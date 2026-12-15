import type { Order, ServiceRequest } from "@/types/domain";
import { kitchenStage } from "@/features/orders/kitchen";
import { SERVICE_LABEL } from "@/features/service/requests";

export type ActivityKind =
  | "order_received"
  | "preparing"
  | "ready"
  | "served"
  | "cancelled"
  | "service_completed"
  | "payment";

export interface ActivityEvent {
  id: string;
  kind: ActivityKind;
  at: string;
  title: string;
  detail?: string;
  table?: number;
  orderId?: string;
}

/** Build a chronological, read-only timeline from real order/service/bill timestamps. */
export function buildActivity(
  orders: Order[],
  requests: ServiceRequest[],
  bills: {
    id: string;
    table: number;
    status: string;
    paidAt?: string;
    payMethod?: string;
    total: number;
  }[],
  limit = 80,
): ActivityEvent[] {
  const events: ActivityEvent[] = [];

  for (const o of orders) {
    events.push({
      id: `${o.id}:received`,
      kind: "order_received",
      at: o.createdAt,
      title: "Order received",
      detail: `#${o.id}`,
      table: o.table,
      orderId: o.id,
    });
    if (o.prepAt) {
      events.push({
        id: `${o.id}:prep`,
        kind: "preparing",
        at: o.prepAt,
        title: "Preparation started",
        detail: `#${o.id}`,
        table: o.table,
        orderId: o.id,
      });
    }
    if (o.status >= 4 && o.times[3]) {
      events.push({
        id: `${o.id}:ready`,
        kind: "ready",
        at: o.times[3],
        title: "Food marked ready",
        detail: `#${o.id}`,
        table: o.table,
        orderId: o.id,
      });
    }
    if (o.status >= 5 && o.times[4]) {
      events.push({
        id: `${o.id}:served`,
        kind: "served",
        at: o.times[4],
        title: "Food served",
        detail: `#${o.id}`,
        table: o.table,
        orderId: o.id,
      });
    }
    if (o.cancelledAt) {
      events.push({
        id: `${o.id}:cancelled`,
        kind: "cancelled",
        at: o.cancelledAt,
        title: "Order cancelled",
        detail: o.cancelReason ? `${o.cancelReason}` : `#${o.id}`,
        table: o.table,
        orderId: o.id,
      });
    }
  }

  for (const r of requests) {
    if (r.status === "completed" && r.completedAt) {
      events.push({
        id: `${r.id}:done`,
        kind: "service_completed",
        at: r.completedAt,
        title: "Service request completed",
        detail: `${SERVICE_LABEL[r.type]}${r.staff ? ` · ${r.staff}` : ""}`,
        table: r.table,
      });
    }
  }

  for (const b of bills) {
    if (b.status === "paid" && b.paidAt) {
      events.push({
        id: `${b.id}:paid`,
        kind: "payment",
        at: b.paidAt,
        title: "Payment received",
        detail: `${b.payMethod ?? "Paid"} · ₹${Math.round(b.total)}`,
        table: b.table,
      });
    }
  }

  return events.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}

/** Orders that need attention, derived from actual timestamps (no invented thresholds). */
export function urgentOrders(orders: Order[], now = Date.now()): Order[] {
  const WAIT_MS = 15 * 60 * 1000;
  return orders
    .filter((o) => !o.cancelledAt && o.status < 5)
    .filter((o) => {
      const stage = kitchenStage(o);
      if (stage === "ready") return true;
      return now - new Date(o.createdAt).getTime() > WAIT_MS;
    })
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
