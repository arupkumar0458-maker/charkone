import type {
  BillStatus,
  HydratedBill,
  KitchenStage,
  Order,
  TableState,
} from "@/types/domain";
import { isUnpaid } from "@/features/billing/billing";
import { kitchenStage } from "@/features/orders/kitchen";
import { localDayKey } from "@/features/kitchen/kitchenNotes";
import { tableState } from "@/features/tables/tables";

export type CounterTab = "all" | "ready" | "unpaid" | "requests" | "completed";

/** A customer has asked the counter for something: cash at the counter, or a UPI submission to verify. */
export const isPaymentRequest = (b: HydratedBill): boolean =>
  b.status === "counter" || b.status === "upi_pending";

/** Customer picked UPI earlier but has not submitted anything yet (bill still open/running). */
export const hasUpiPreference = (b: HydratedBill): boolean =>
  b.status === "open" && b.payPref === "upi";

/** Amount actually settled. The server stores paidTotal; older/local bills may only have the hydrated total. */
export const paidAmount = (b: HydratedBill): number => b.paidTotal ?? b.total;

const BILL_RANK: Record<BillStatus, number> = {
  counter: 0,
  upi_pending: 1,
  open: 2,
  paid: 3,
};

export interface CounterStats {
  activeOrders: number;
  readyOrders: number;
  unpaidBills: number;
  unpaidDue: number;
  paymentRequests: number;
  revenueToday: number;
  paidTodayCount: number;
}

/** All Counter numbers are derived from the live store (Supabase-synced orders/bills); nothing is hardcoded. */
export function counterStats(
  orders: Order[],
  bills: HydratedBill[],
  now: number = Date.now(),
): CounterStats {
  const today = localDayKey(new Date(now).toISOString());
  const paidToday = bills.filter(
    (b) =>
      b.status === "paid" &&
      b.paidAt &&
      localDayKey(b.paidAt) === today,
  );
  const unpaid = bills.filter(isUnpaid);
  return {
    activeOrders: orders.filter((o) => !o.cancelledAt && o.status < 5).length,
    readyOrders: orders.filter(
      (o) => !o.cancelledAt && kitchenStage(o) === "ready",
    ).length,
    unpaidBills: unpaid.length,
    unpaidDue: unpaid.reduce((a, b) => a + b.total, 0),
    paymentRequests: bills.filter(isPaymentRequest).length,
    revenueToday: paidToday.reduce((a, b) => a + paidAmount(b), 0),
    paidTodayCount: paidToday.length,
  };
}

/** Unpaid bills in cashier priority order: customers waiting at the counter first, then UPI confirmations, then running bills. */
export function sortUnpaidBills(bills: HydratedBill[]): HydratedBill[] {
  return bills
    .filter(isUnpaid)
    .sort(
      (a, b) =>
        BILL_RANK[a.status] - BILL_RANK[b.status] ||
        a.createdAt.localeCompare(b.createdAt),
    );
}

export function sortPaidBills(bills: HydratedBill[]): HydratedBill[] {
  return bills
    .filter((b) => b.status === "paid")
    .sort((a, b) => (b.paidAt || "").localeCompare(a.paidAt || ""));
}

/** Orders the kitchen has marked ready, oldest ready first. Serving happens on the Serve screen, never here. */
export function readyOrders(orders: Order[]): Order[] {
  return orders
    .filter((o) => !o.cancelledAt && kitchenStage(o) === "ready")
    .sort((a, b) =>
      (a.times[3] ?? a.createdAt).localeCompare(b.times[3] ?? b.createdAt),
    );
}

export type TableOverviewTone =
  | "vacant"
  | "occupied"
  | "preparing"
  | "ready"
  | "served"
  | "unpaid"
  | "paid";

export interface TableOverview {
  n: number;
  tone: TableOverviewTone;
  label: string;
  /** Outstanding amount on this table, when an unpaid bill says so. */
  due: number;
  activeOrders: number;
}

const TONE_LABEL: Record<TableOverviewTone, string> = {
  vacant: "Available",
  occupied: "Occupied",
  preparing: "Preparing",
  ready: "Ready",
  served: "Served",
  unpaid: "Unpaid",
  paid: "Paid",
};

/**
 * Read-only table state for the Counter strip. Occupancy itself is owned by the
 * Tables screen; here it is only derived from table state + live orders/bills.
 * Precedence: unpaid bill (red) > ready (gold) > preparing (orange) > served/paid (green) > occupied (navy) > vacant.
 */
export function tableOverview(
  n: number,
  tables: Record<string, TableState>,
  bills: HydratedBill[],
  orders: Order[],
): TableOverview {
  const t = tableState(n, tables);
  const due = bills
    .filter((b) => b.table === n && isUnpaid(b))
    .reduce((a, b) => a + b.total, 0);
  const active = orders.filter(
    (o) => o.table === n && !o.cancelledAt && o.status < 5,
  );
  const stages = active.map(kitchenStage);
  const hasActiveBill = bills.some((b) => b.table === n && isUnpaid(b));
  const hasServedOrder = orders.some(
    (o) => o.table === n && !o.cancelledAt && kitchenStage(o) === "served",
  );
  const hasPaidBill = bills.some((b) => b.table === n && b.status === "paid");

  let tone: TableOverviewTone;
  if (hasActiveBill) tone = "unpaid";
  else if (stages.includes("ready")) tone = "ready";
  else if (stages.includes("preparing") || stages.includes("new"))
    tone = active.length > 0 && stages.includes("preparing") ? "preparing" : "occupied";
  else if (t.status === "occupied" && hasPaidBill) tone = "paid";
  else if (t.status === "occupied" && hasServedOrder) tone = "served";
  else if (t.status === "occupied" || active.length > 0) tone = "occupied";
  else tone = "vacant";

  return { n, tone, label: TONE_LABEL[tone], due, activeOrders: active.length };
}

export const TABLE_TONE_CLS: Record<TableOverviewTone, string> = {
  vacant: "border-saffron-200 bg-white text-brown",
  occupied: "border-navy/25 bg-navy/[0.06] text-navy",
  preparing: "border-[#F9A23A]/50 bg-[#FFF0D9] text-[#C66A00]",
  ready: "border-gold bg-gold/20 text-navy",
  served: "border-leaf-600/30 bg-leaf-50 text-leaf-700",
  unpaid: "border-chili-600/35 bg-chili-50 text-chili-600",
  paid: "border-leaf-600/30 bg-leaf-50 text-leaf-700",
};

/** Kitchen stage labels for the All Orders filter. */
export const STAGE_FILTERS: { value: KitchenStage | "all"; label: string }[] = [
  { value: "all", label: "All kitchen statuses" },
  { value: "new", label: "New" },
  { value: "preparing", label: "Preparing" },
  { value: "ready", label: "Ready" },
  { value: "served", label: "Served" },
];

/** Bill (payment) status labels for the All Orders filter. */
export const PAY_FILTERS: { value: BillStatus | "all"; label: string }[] = [
  { value: "all", label: "All payment statuses" },
  { value: "open", label: "Running — not requested" },
  { value: "counter", label: "Pay at counter" },
  { value: "upi_pending", label: "UPI submitted" },
  { value: "paid", label: "Paid" },
];
