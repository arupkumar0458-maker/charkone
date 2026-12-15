import type { Bill, Order, ServiceRequest } from "@/types/domain";
import { kitchenStage } from "@/features/orders/kitchen";
import { isOpenRequest, SERVICE_LABEL } from "@/features/service/requests";

export type NotificationCategory =
  | "new_order"
  | "order_update"
  | "food_ready"
  | "waiter_request"
  | "payment_update"
  | "system_alert";

export interface StaffNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  at: string;
  orderId?: string;
  table?: number;
}

export const CATEGORY_LABEL: Record<NotificationCategory, string> = {
  new_order: "New Order",
  order_update: "Order Update",
  food_ready: "Food Ready",
  waiter_request: "Waiter Request",
  payment_update: "Payment Update",
  system_alert: "System Alert",
};

export const CATEGORY_ACCENT: Record<
  NotificationCategory,
  { dot: string; bg: string; text: string }
> = {
  new_order: { dot: "bg-sky-600", bg: "bg-sky-50", text: "text-sky-600" },
  order_update: {
    dot: "bg-amber-500",
    bg: "bg-amber-50",
    text: "text-amber-700",
  },
  food_ready: { dot: "bg-leaf-600", bg: "bg-leaf-50", text: "text-leaf-700" },
  waiter_request: {
    dot: "bg-violet-500",
    bg: "bg-violet-50",
    text: "text-violet-700",
  },
  payment_update: {
    dot: "bg-leaf-600",
    bg: "bg-leaf-50",
    text: "text-leaf-700",
  },
  system_alert: {
    dot: "bg-chili-600",
    bg: "bg-chili-50",
    text: "text-chili-600",
  },
};

/** Derive notifications from live operational data — no fake notifications. */
export function buildNotifications(
  orders: Order[],
  requests: ServiceRequest[],
  bills: Bill[],
): StaffNotification[] {
  const out: StaffNotification[] = [];
  const recent = (iso: string) =>
    Date.now() - new Date(iso).getTime() < 24 * 3600 * 1000;

  for (const o of orders) {
    if (o.cancelledAt) continue;
    const stage = kitchenStage(o);
    if (stage === "new" && recent(o.createdAt)) {
      out.push({
        id: `n:${o.id}:new`,
        category: "new_order",
        title: "New order",
        body: `#${o.id} · Table ${o.table} · ${o.items.reduce((n, l) => n + l.qty, 0)} items`,
        at: o.createdAt,
        orderId: o.id,
        table: o.table,
      });
    }
    if (stage === "preparing" && o.prepAt && recent(o.prepAt)) {
      out.push({
        id: `n:${o.id}:prep`,
        category: "order_update",
        title: "Preparation started",
        body: `#${o.id} · Table ${o.table}`,
        at: o.prepAt,
        orderId: o.id,
        table: o.table,
      });
    }
    if (stage === "ready" && o.times[3] && recent(o.times[3])) {
      out.push({
        id: `n:${o.id}:ready`,
        category: "food_ready",
        title: "Food ready to serve",
        body: `#${o.id} · Table ${o.table}`,
        at: o.times[3],
        orderId: o.id,
        table: o.table,
      });
    }
  }

  for (const r of requests) {
    if (isOpenRequest(r) && recent(r.createdAt)) {
      out.push({
        id: `n:${r.id}`,
        category: "waiter_request",
        title: SERVICE_LABEL[r.type],
        body: `Table ${r.table}${r.note ? ` · ${r.note}` : ""}`,
        at: r.createdAt,
        table: r.table,
      });
    }
  }

  for (const b of bills) {
    if (b.status === "paid" && b.paidAt && recent(b.paidAt)) {
      out.push({
        id: `n:${b.id}:paid`,
        category: "payment_update",
        title: "Payment confirmed",
        body: `Table ${b.table} · ₹${Math.round(b.paidTotal ?? 0)} · ${b.payMethod ?? ""}`,
        at: b.paidAt,
        table: b.table,
      });
    } else if (
      (b.status === "upi_pending" || b.status === "counter") &&
      recent(b.createdAt)
    ) {
      out.push({
        id: `n:${b.id}:${b.status}`,
        category: "payment_update",
        title:
          b.status === "upi_pending"
            ? "UPI payment to confirm"
            : "Pay at counter",
        body: `Table ${b.table}`,
        at: b.upiAt || b.counterAt || b.createdAt,
        table: b.table,
      });
    }
  }

  return out.sort((a, b) => b.at.localeCompare(a.at));
}
