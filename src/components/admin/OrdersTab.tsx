import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Eye, ReceiptText, XCircle } from "lucide-react";
import type { HydratedBill, KitchenStage, Order } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { kitchenStage, STAGE_TEXT } from "@/features/orders/kitchen";
import { STATUS_TEXT } from "@/features/billing/billing";
import { canCancelOrders } from "@/features/staff/permissions";
import { dateOf, money, pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import Button from "@/components/ui/Button";
import Dialog from "@/components/staff/ui/Dialog";
import Field from "@/components/ui/Field";
import OrderDetail from "@/components/staff/orders/OrderDetail";
import CounterBillModal from "@/components/staff/counter/CounterBillModal";
import { EmptyState, FilterChips, Panel } from "./ui";

type StageFilter = KitchenStage | "cancelled" | "all";
type DateFilter = "today" | "7" | "all";

const STAGE_CLS: Record<KitchenStage, string> = {
  new: "bg-sky-50 text-sky-600",
  preparing: "bg-amber-50 text-amber-700",
  ready: "bg-gold/25 text-navy",
  served: "bg-leaf-50 text-leaf-700",
};

const itemCount = (o: Order): number => o.items.reduce((n, l) => n + l.qty, 0);

export default function OrdersTab() {
  const { orders, bills, cancelOrder, settleBill, toast } = useStore();
  const [stage, setStage] = useState<StageFilter>("all");
  const [dateF, setDateF] = useState<DateFilter>("all");
  const [tableF, setTableF] = useState<string>("all");
  const [details, setDetails] = useState<Order | null>(null);
  const [billId, setBillId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const billsById = useMemo(() => new Map(bills.map((b) => [b.id, b])), [bills]);
  const canCancel = canCancelOrders("admin");

  const counts = useMemo(() => {
    const c: Record<StageFilter, number> = {
      all: 0,
      new: 0,
      preparing: 0,
      ready: 0,
      served: 0,
      cancelled: 0,
    };
    for (const o of orders) {
      if (o.cancelledAt) c.cancelled += 1;
      else c[kitchenStage(o)] += 1;
      c.all += 1;
    }
    return c;
  }, [orders]);

  const tableOptions = useMemo(
    () => [...new Set(orders.map((o) => o.table))].sort((a, b) => a - b),
    [orders],
  );

  const list = useMemo(() => {
    const now = Date.now();
    return orders
      .filter((o) => {
        if (stage === "cancelled") return !!o.cancelledAt;
        if (o.cancelledAt) return false;
        return stage === "all" || kitchenStage(o) === stage;
      })
      .filter((o) => {
        if (dateF === "all") return true;
        const days = dateF === "today" ? 1 : 7;
        return now - new Date(o.createdAt).getTime() < days * 86400000;
      })
      .filter((o) => tableF === "all" || o.table === Number(tableF))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [orders, stage, dateF, tableF]);

  const runCancel = async () => {
    if (!cancelTarget || busy) return;
    setBusy(true);
    const r = await cancelOrder(cancelTarget.id, reason.trim() || "Cancelled by admin");
    setBusy(false);
    if (r.ok) {
      toast(`Order #${cancelTarget.id} cancelled`);
      setCancelTarget(null);
      setReason("");
      setDetails(null);
    } else {
      toast(r.error);
    }
  };

  const openBill = (o: Order) => {
    if (billsById.has(o.billId)) setBillId(o.billId);
  };
  const selectedBill: HydratedBill | null = billId ? (billsById.get(billId) ?? null) : null;

  const stageBadge = (o: Order) =>
    o.cancelledAt ? (
      <span className="inline-flex rounded-full bg-chili-50 px-2.5 py-1 text-[11px] font-extrabold text-chili-600">
        Cancelled
      </span>
    ) : (
      <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold", STAGE_CLS[kitchenStage(o)])}>
        {STAGE_TEXT[kitchenStage(o)]}
      </span>
    );

  return (
    <div className="space-y-4">
      <FilterChips<StageFilter>
        label="Kitchen status"
        value={stage}
        onChange={setStage}
        options={[
          { value: "all", label: "All Orders", count: counts.all },
          { value: "new", label: "New", count: counts.new },
          { value: "preparing", label: "Preparing", count: counts.preparing },
          { value: "ready", label: "Ready", count: counts.ready },
          { value: "served", label: "Served", count: counts.served },
          { value: "cancelled", label: "Cancelled", count: counts.cancelled },
        ]}
      />

      <Panel
        title="All orders"
        sub="Kitchen status and payment status are shown separately — an order can be served while its bill is still unpaid."
        right={
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Date filter"
              value={dateF}
              onChange={(e) => setDateF(e.target.value as DateFilter)}
              className="field min-h-10 !w-auto text-xs font-semibold text-navy"
            >
              <option value="all">All dates</option>
              <option value="today">Today</option>
              <option value="7">Last 7 days</option>
            </select>
            <select
              aria-label="Table filter"
              value={tableF}
              onChange={(e) => setTableF(e.target.value)}
              className="field min-h-10 !w-auto text-xs font-semibold text-navy"
            >
              <option value="all">All tables</option>
              {tableOptions.map((n) => (
                <option key={n} value={String(n)}>
                  Table {pad2(n)}
                </option>
              ))}
            </select>
          </div>
        }
      >
        {list.length === 0 ? (
          <EmptyState text="No orders match." sub="Try a different status, date or table." />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[860px] text-sm">
                <thead>
                  <tr className="border-b-2 border-saffron-200 text-left text-[11px] uppercase tracking-wide text-brown">
                    <th className="py-2 pr-3 font-extrabold">Order</th>
                    <th className="px-3 py-2 font-extrabold">Table</th>
                    <th className="px-3 py-2 font-extrabold">Customer</th>
                    <th className="px-3 py-2 font-extrabold">Items</th>
                    <th className="px-3 py-2 font-extrabold">Time</th>
                    <th className="px-3 py-2 text-right font-extrabold">Amount</th>
                    <th className="px-3 py-2 font-extrabold">Kitchen</th>
                    <th className="px-3 py-2 font-extrabold">Payment</th>
                    <th className="py-2 pl-3 text-right font-extrabold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((o) => {
                    const bill = billsById.get(o.billId);
                    return (
                      <tr key={o.id} className="border-b border-saffron-100 last:border-0 hover:bg-ivory/60">
                        <td className="py-2.5 pr-3 font-bold text-navy">#{o.id}</td>
                        <td className="px-3 py-2.5 font-bold text-navy">{pad2(o.table)}</td>
                        <td className="max-w-36 truncate px-3 py-2.5 text-navy">
                          {o.name || "Walk-in"}
                          {o.mobile && <span className="block text-xs text-brown">{o.mobile}</span>}
                        </td>
                        <td className="max-w-44 truncate px-3 py-2.5 text-navy" title={o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}>
                          {itemCount(o)} items
                          <span className="block max-w-44 truncate text-xs text-brown">
                            {o.items.map((l) => l.name).join(", ")}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-brown">
                          {dateOf(o.createdAt)} {timeOf(o.createdAt)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-right font-bold tabular-nums text-navy">{money(o.total)}</td>
                        <td className="px-3 py-2.5">{stageBadge(o)}</td>
                        <td className="px-3 py-2.5">
                          {bill ? (
                            <span
                              className={cn(
                                "inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                                bill.status === "paid"
                                  ? "bg-leaf-50 text-leaf-700"
                                  : bill.status === "open"
                                    ? "bg-saffron-100 text-saffron-600"
                                    : "bg-[#FFF0D9] text-[#C66A00]",
                              )}
                            >
                              {STATUS_TEXT[bill.status]}
                            </span>
                          ) : (
                            <span className="text-brown">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap py-2.5 pl-3 text-right">
                          <span className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => setDetails(o)}
                              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#E5F1FF] px-3 text-xs font-bold text-[#2563EB] hover:brightness-95"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden /> Details
                            </button>
                            {bill && (
                              <button
                                type="button"
                                onClick={() => openBill(o)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-navy px-3 text-xs font-bold text-white hover:brightness-125"
                              >
                                <ReceiptText className="h-3.5 w-3.5" aria-hidden /> Bill
                              </button>
                            )}
                            {canCancel && !o.cancelledAt && o.status < 5 && (
                              <button
                                type="button"
                                onClick={() => setCancelTarget(o)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-chili-50 px-3 text-xs font-bold text-chili-600 hover:bg-chili-100"
                              >
                                <XCircle className="h-3.5 w-3.5" aria-hidden /> Cancel
                              </button>
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="grid gap-3 sm:grid-cols-2 md:hidden">
              {list.map((o) => {
                const bill = billsById.get(o.billId);
                return (
                  <motion.li
                    key={o.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="rounded-2xl border-2 border-saffron-100 bg-ivory/40 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 font-bold text-navy">
                        #{o.id} · Table {pad2(o.table)}
                        <span className="block text-xs font-semibold text-brown">
                          {dateOf(o.createdAt)} {timeOf(o.createdAt)}
                          {o.name ? ` · ${o.name}` : ""}
                        </span>
                      </p>
                      {stageBadge(o)}
                    </div>
                    <p className="mt-2 truncate text-sm text-navy">
                      {o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}
                    </p>
                    <p className="mt-1.5 flex items-center justify-between text-sm">
                      <span className="text-brown">
                        Payment: <b className="text-navy">{bill ? STATUS_TEXT[bill.status] : "—"}</b>
                      </span>
                      <b className="tabular-nums text-navy">{money(o.total)}</b>
                    </p>
                    <div className="mt-2.5 flex gap-2">
                      <Button variant="outline" className="min-h-10 flex-1 !px-2 text-xs" onClick={() => setDetails(o)}>
                        <Eye className="h-3.5 w-3.5" aria-hidden /> Details
                      </Button>
                      {bill && (
                        <Button variant="navy" className="min-h-10 flex-1 !px-2 text-xs" onClick={() => openBill(o)}>
                          <ReceiptText className="h-3.5 w-3.5" aria-hidden /> Bill
                        </Button>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>

      <OrderDetail order={details} showContact onClose={() => setDetails(null)} />

      <CounterBillModal
        bill={selectedBill}
        canTake
        busy={false}
        onClose={() => setBillId(null)}
        onConfirm={async (bill, method) => {
          const r = await settleBill(bill.id, method);
          toast(r.ok ? `Bill ${bill.id.slice(3)} paid · ${method}` : r.error);
        }}
      />

      <Dialog
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title={cancelTarget ? `Cancel order #${cancelTarget.id}?` : "Cancel order"}
        accent="red"
        footer={
          <div className="flex gap-2">
            <Button variant="danger" className="min-h-12 flex-1" loading={busy} disabled={busy} onClick={() => void runCancel()}>
              Cancel order
            </Button>
            <Button variant="outline" className="min-h-12 flex-1" disabled={busy} onClick={() => setCancelTarget(null)}>
              Keep order
            </Button>
          </div>
        }
      >
        <p className="text-sm text-brown">
          The kitchen and customer will see this order as cancelled. Its items stay out of the bill
          and reports. This cannot be undone from here.
        </p>
        <div className="mt-3">
          <Field label="Reason (shown to the kitchen)" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer left, item unavailable…" />
        </div>
      </Dialog>
    </div>
  );
}
