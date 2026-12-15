import type { Category, HydratedBill, MenuItem, Order } from "@/types/domain";
import { kitchenStage } from "@/features/orders/kitchen";
import { localDayKey } from "@/features/kitchen/kitchenNotes";
import { paidAmount } from "@/features/staff/counter";

export interface DateRange {
  from: string; // ISO start (inclusive)
  to: string; // ISO end (exclusive)
}

export const inRange = (iso: string | undefined, r: DateRange): boolean => {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  return t >= new Date(r.from).getTime() && t < new Date(r.to).getTime();
};

/** Last N local days including today, as an inclusive range. */
export function lastDaysRange(days: number, now: Date = new Date()): DateRange {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function customRange(fromDate: string, toDate: string): DateRange {
  const from = new Date(`${fromDate}T00:00:00`);
  const to = new Date(`${toDate}T00:00:00`);
  to.setDate(to.getDate() + 1);
  return { from: from.toISOString(), to: to.toISOString() };
}

export interface DayPoint {
  day: string; // yyyy-mm-dd local
  label: string;
  revenue: number;
  paidBills: number;
  orders: number;
}

/** One point per local day in the range, oldest first. Revenue = settled bills by paidAt. */
export function dailySeries(bills: HydratedBill[], orders: Order[], r: DateRange): DayPoint[] {
  const days: DayPoint[] = [];
  const cursor = new Date(r.from);
  const end = new Date(r.to);
  while (cursor < end) {
    const iso = cursor.toISOString();
    days.push({
      day: localDayKey(iso),
      label: cursor.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      revenue: 0,
      paidBills: 0,
      orders: 0,
    });
    cursor.setDate(cursor.getDate() + 1);
  }
  const byDay = new Map(days.map((d) => [d.day, d]));
  for (const b of bills) {
    if (b.status !== "paid" || !inRange(b.paidAt, r)) continue;
    const p = byDay.get(localDayKey(b.paidAt as string));
    if (p) {
      p.revenue += paidAmount(b);
      p.paidBills += 1;
    }
  }
  for (const o of orders) {
    if (!inRange(o.createdAt, r)) continue;
    const p = byDay.get(localDayKey(o.createdAt));
    if (p) p.orders += 1;
  }
  return days;
}

export interface RangeSummary {
  revenue: number;
  paidBills: number;
  cash: number;
  upi: number;
  ordersTotal: number;
  ordersServed: number;
  ordersCancelled: number;
  ordersPending: number;
  grossOrderValue: number;
}

export function rangeSummary(bills: HydratedBill[], orders: Order[], r: DateRange): RangeSummary {
  const paid = bills.filter((b) => b.status === "paid" && inRange(b.paidAt, r));
  const ords = orders.filter((o) => inRange(o.createdAt, r));
  return {
    revenue: paid.reduce((a, b) => a + paidAmount(b), 0),
    paidBills: paid.length,
    cash: paid.filter((b) => b.payMethod === "Cash").reduce((a, b) => a + paidAmount(b), 0),
    upi: paid.filter((b) => b.payMethod === "UPI").reduce((a, b) => a + paidAmount(b), 0),
    ordersTotal: ords.length,
    ordersServed: ords.filter((o) => !o.cancelledAt && kitchenStage(o) === "served").length,
    ordersCancelled: ords.filter((o) => o.cancelledAt).length,
    ordersPending: ords.filter((o) => !o.cancelledAt && o.status < 5).length,
    grossOrderValue: ords.filter((o) => !o.cancelledAt).reduce((a, o) => a + o.total, 0),
  };
}

export interface DishStat {
  id: string;
  name: string;
  cat: Category;
  qty: number;
  /** Pre-GST sales value from stored line prices (order totals are the official amounts). */
  amount: number;
}

/** Dish sales from real order lines in range (cancelled orders excluded). */
export function dishStats(orders: Order[], menu: MenuItem[], r: DateRange): DishStat[] {
  const catOf = new Map(menu.map((m) => [m.id, m.cat]));
  const nameOf = new Map(menu.map((m) => [m.id, m.name]));
  const map = new Map<string, DishStat>();
  for (const o of orders) {
    if (o.cancelledAt || !inRange(o.createdAt, r)) continue;
    for (const l of o.items) {
      const cur =
        map.get(l.id) ??
        ({
          id: l.id,
          name: nameOf.get(l.id) ?? l.name,
          cat: (catOf.get(l.id) ?? "starters") as Category,
          qty: 0,
          amount: 0,
        } satisfies DishStat);
      cur.qty += l.qty;
      cur.amount += l.unit * l.qty;
      map.set(l.id, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty || b.amount - a.amount);
}

export interface CategoryStat {
  cat: Category;
  qty: number;
  amount: number;
}

export function categoryStats(dishes: DishStat[]): CategoryStat[] {
  const map = new Map<Category, CategoryStat>();
  for (const d of dishes) {
    const cur = map.get(d.cat) ?? { cat: d.cat, qty: 0, amount: 0 };
    cur.qty += d.qty;
    cur.amount += d.amount;
    map.set(d.cat, cur);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount);
}

export interface KitchenTimings {
  /** Average minutes from order placed to kitchen start (prepAt), served orders only. */
  avgToPrep: number | null;
  /** Average minutes from start to ready. */
  avgPrep: number | null;
  /** Average minutes from ready to served. */
  avgReadyToServed: number | null;
  sample: number;
}

const mins = (a: string, b: string): number => (new Date(b).getTime() - new Date(a).getTime()) / 60000;

export function kitchenTimings(orders: Order[]): KitchenTimings {
  const done = orders.filter(
    (o) => !o.cancelledAt && kitchenStage(o) === "served" && o.status >= 5,
  );
  const avg = (fn: (o: Order) => number | null): number | null => {
    const vals = done.map(fn).filter((v): v is number => v !== null && Number.isFinite(v) && v >= 0);
    return vals.length ? vals.reduce((a, v) => a + v, 0) / vals.length : null;
  };
  return {
    avgToPrep: avg((o) => (o.prepAt ? mins(o.createdAt, o.prepAt) : null)),
    avgPrep: avg((o) => (o.prepAt && o.times[3] ? mins(o.prepAt, o.times[3]) : null)),
    avgReadyToServed: avg((o) => (o.times[4] ? mins(o.times[3] ?? o.createdAt, o.times[4]) : null)),
    sample: done.length,
  };
}

/** Store review rows may have an optional timestamp; only stars/hidden matter here. */
export function averageRating(reviews: { stars: number; hidden?: boolean }[]): number {
  const vis = reviews.filter((r) => !r.hidden);
  return vis.length ? vis.reduce((a, r) => a + r.stars, 0) / vis.length : 0;
}

export const fmtMins = (v: number | null): string =>
  v === null ? "—" : v < 1 ? "<1 min" : `${Math.round(v)} min`;
