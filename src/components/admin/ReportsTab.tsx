import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useStore } from "@/context/StoreProvider";
import { isUnpaid, STATUS_TEXT } from "@/features/billing/billing";
import { kitchenStage, STAGE_TEXT } from "@/features/orders/kitchen";
import { paidAmount } from "@/features/staff/counter";
import {
  categoryStats,
  customRange,
  dailySeries,
  dishStats,
  inRange,
  lastDaysRange,
  rangeSummary,
  type DateRange,
} from "@/features/admin/analytics";
import { CAT_LABELS } from "@/constants/menu";
import { downloadCsv } from "@/utils/csv";
import { dateOf, dayKey, money, pad2, timeOf } from "@/utils/format";
import Button from "@/components/ui/Button";
import StatCard from "@/components/staff/overview/StatCard";
import { Wallet, ReceiptText, ClipboardList, Banknote, Smartphone, Bell } from "lucide-react";
import { BarSeries, EmptyState, Panel } from "./ui";

type Preset = "today" | "7" | "30" | "custom";

const TONES = {
  green: { icon: "bg-[#E4F7E9] text-[#168447]", ring: "border-[#168447]/25", number: "text-[#168447]" },
  red: { icon: "bg-[#FCE8E8] text-[#B42318]", ring: "border-[#B42318]/25", number: "text-[#B42318]" },
  navy: { icon: "bg-[#E9ECF5] text-[#101D40]", ring: "border-navy/20", number: "text-navy" },
} as const;

export default function ReportsTab() {
  const { bills, orders, menu, toast } = useStore();
  const [preset, setPreset] = useState<Preset>("30");
  const [fromDate, setFromDate] = useState(() => dayKey(new Date(Date.now() - 29 * 86400000)));
  const [toDate, setToDate] = useState(() => dayKey());

  const range: DateRange = useMemo(
    () =>
      preset === "today"
        ? lastDaysRange(1)
        : preset === "custom"
          ? customRange(fromDate || dayKey(), toDate || dayKey())
          : lastDaysRange(Number(preset)),
    [preset, fromDate, toDate],
  );

  const s = useMemo(() => {
    const summary = rangeSummary(bills, orders, range);
    const series = dailySeries(bills, orders, range);
    const dishes = dishStats(orders, menu, range);
    const cats = categoryStats(dishes);
    const unpaidNow = bills.filter(isUnpaid);
    const byStage = (["new", "preparing", "ready", "served"] as const).map((st) => ({
      stage: st,
      count: orders.filter((o) => inRange(o.createdAt, range) && !o.cancelledAt && kitchenStage(o) === st).length,
    }));
    return {
      summary,
      series,
      dishes,
      cats,
      unpaidCount: unpaidNow.length,
      unpaidDue: unpaidNow.reduce((a, b) => a + b.total, 0),
      requestsNow: bills.filter((b) => b.status === "counter" || b.status === "upi_pending").length,
      byStage,
    };
  }, [bills, orders, menu, range]);

  const stamp = `${fromDate}_to_${toDate}`;
  const billsCsv = () => {
    const rows = bills
      .filter((b) => inRange(b.createdAt, range))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (!rows.length) return toast("No bills in this period");
    downloadCsv(`restocafe-bills-${stamp}.csv`, [
      ["Bill no", "Date", "Time", "Table", "Customer", "Mobile", "Items", "Subtotal", "CGST", "SGST", "Total", "Status", "Paid by", "Paid at", "Paid amount"],
      ...rows.map((b) => [
        b.id, dateOf(b.createdAt), timeOf(b.createdAt), b.table, b.name || "", b.mobile || "",
        b.items.map((l) => `${l.qty}x ${l.name}`).join("; "),
        b.sub, b.cgst, b.sgst, b.total, STATUS_TEXT[b.status], b.payMethod || "",
        b.paidAt ? `${dateOf(b.paidAt)} ${timeOf(b.paidAt)}` : "",
        b.status === "paid" ? paidAmount(b) : "",
      ]),
    ]);
    toast("Bills report downloaded");
  };

  const paymentsCsv = () => {
    const rows = bills
      .filter((b) => b.status === "paid" && inRange(b.paidAt, range))
      .sort((a, b) => (a.paidAt as string).localeCompare(b.paidAt as string));
    if (!rows.length) return toast("No confirmed payments in this period");
    downloadCsv(`restocafe-payments-${stamp}.csv`, [
      ["Bill no", "Table", "Customer", "Method", "Amount collected", "Paid date", "Paid time"],
      ...rows.map((b) => [b.id, b.table, b.name || "Walk-in", b.payMethod || "", paidAmount(b), dateOf(b.paidAt as string), timeOf(b.paidAt)]),
    ]);
    toast("Payments report downloaded");
  };

  const itemSalesCsv = () => {
    if (!s.dishes.length) return toast("No item sales in this period");
    downloadCsv(`restocafe-item-sales-${stamp}.csv`, [
      ["Item", "Category", "Quantity sold", "Sales before GST"],
      ...s.dishes.map((d) => [d.name, CAT_LABELS[d.cat][0], d.qty, d.amount]),
    ]);
    toast("Item sales downloaded");
  };

  const ordersCsv = () => {
    const rows = orders
      .filter((o) => inRange(o.createdAt, range))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (!rows.length) return toast("No orders in this period");
    downloadCsv(`restocafe-orders-${stamp}.csv`, [
      ["Order", "Date", "Time", "Table", "Customer", "Mobile", "Items", "Total", "Kitchen status", "Cancelled"],
      ...rows.map((o) => [
        o.id, dateOf(o.createdAt), timeOf(o.createdAt), pad2(o.table), o.name || "", o.mobile || "",
        o.items.map((l) => `${l.qty}x ${l.name}`).join("; "),
        o.total, o.cancelledAt ? "Cancelled" : STAGE_TEXT[kitchenStage(o)], o.cancelledAt || "",
      ]),
    ]);
    toast("Orders report downloaded");
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Period"
        sub="Collected revenue, unpaid amounts and order reports for the selected period. Collected and unpaid are always shown separately — unpaid bills never count as revenue."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Report period"
              value={preset}
              onChange={(e) => setPreset(e.target.value as Preset)}
              className="field min-h-10 !w-auto text-xs font-semibold text-navy"
            >
              <option value="today">Today</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="custom">Custom range</option>
            </select>
            {preset === "custom" && (
              <>
                <input type="date" aria-label="From date" value={fromDate} max={toDate} onChange={(e) => setFromDate(e.target.value)} className="field min-h-10 !w-auto text-xs font-semibold text-navy" />
                <input type="date" aria-label="To date" value={toDate} min={fromDate} onChange={(e) => setToDate(e.target.value)} className="field min-h-10 !w-auto text-xs font-semibold text-navy" />
              </>
            )}
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          <StatCard index={0} icon={Wallet} label="Collected Revenue" value={s.summary.revenue} format={(n) => money(n)} description={`${s.summary.paidBills} confirmed payments`} tone={TONES.green} />
          <StatCard index={1} icon={ReceiptText} label="Unpaid Amount (now)" value={s.unpaidDue} format={(n) => money(n)} description={`${s.unpaidCount} unpaid bills outstanding`} tone={TONES.red} />
          <StatCard index={2} icon={ClipboardList} label="Orders in Period" value={s.summary.ordersTotal} description={`${s.summary.ordersServed} served · ${s.summary.ordersCancelled} cancelled`} tone={TONES.navy} />
          <StatCard index={3} icon={Banknote} label="Cash Collected" value={s.summary.cash} format={(n) => money(n)} description="Confirmed cash payments" tone={TONES.green} />
          <StatCard index={4} icon={Smartphone} label="UPI Collected" value={s.summary.upi} format={(n) => money(n)} description="Confirmed UPI payments" tone={TONES.navy} />
          <StatCard index={5} icon={Bell} label="Payment Requests (now)" value={s.requestsNow} description="Waiting at the counter right now" tone={TONES.red} />
        </div>
      </Panel>

      <Panel title="Daily collected revenue" sub="By payment confirmation date in the selected period.">
        <BarSeries
          points={s.series.map((p) => ({ label: p.label, value: p.revenue, tip: `${money(p.revenue)} · ${p.paidBills} paid` }))}
          format={money}
          color="bg-gold"
        />
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Orders by kitchen status" sub="Orders created in the selected period.">
          <ul className="space-y-2 text-sm">
            {s.byStage.map((r) => (
              <li key={r.stage} className="flex justify-between rounded-xl bg-ivory/60 px-3 py-2.5">
                <span className="font-semibold text-navy">{STAGE_TEXT[r.stage]}</span>
                <b className="tabular-nums text-navy">{r.count}</b>
              </li>
            ))}
            <li className="flex justify-between rounded-xl bg-ivory/60 px-3 py-2.5">
              <span className="font-semibold text-chili-600">Cancelled</span>
              <b className="tabular-nums text-navy">{s.summary.ordersCancelled}</b>
            </li>
          </ul>
        </Panel>

        <Panel title="Category-wise sales" sub="Pre-GST line value from real order items.">
          {s.cats.length === 0 ? (
            <EmptyState text="No sales in this period." />
          ) : (
            <ul className="space-y-2 text-sm">
              {s.cats.map((c) => (
                <li key={c.cat} className="flex justify-between gap-2 rounded-xl bg-ivory/60 px-3 py-2.5">
                  <span className="text-navy">{CAT_LABELS[c.cat][0]}</span>
                  <span className="tabular-nums text-brown">
                    {c.qty} items · <b className="text-navy">{money(c.amount)}</b>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Most popular dishes" sub="Quantity sold in the selected period (cancelled orders excluded).">
        {s.dishes.length === 0 ? (
          <EmptyState text="No dish sales in this period." />
        ) : (
          <ol className="space-y-1.5 text-sm">
            {s.dishes.slice(0, 10).map((d, i) => (
              <li key={d.id} className="flex justify-between gap-2">
                <span className="min-w-0 truncate text-navy">
                  <b className="mr-1.5 text-brown">{i + 1}.</b>
                  {d.name}
                </span>
                <span className="shrink-0 tabular-nums text-navy">
                  <b>{d.qty}</b> · {money(d.amount)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <Panel title="Export reports (CSV)" sub="Open in Excel or Google Sheets. Amounts are the official stored totals — collected revenue uses the amount settled by the cashier.">
        <div className="flex flex-wrap gap-2">
          <Button variant="navy" onClick={billsCsv}>
            <Download className="h-4 w-4" aria-hidden /> Bills
          </Button>
          <Button variant="navy" onClick={paymentsCsv}>
            <Download className="h-4 w-4" aria-hidden /> Confirmed payments
          </Button>
          <Button variant="outline" onClick={itemSalesCsv}>
            <Download className="h-4 w-4" aria-hidden /> Item-wise sales
          </Button>
          <Button variant="outline" onClick={ordersCsv}>
            <Download className="h-4 w-4" aria-hidden /> Orders
          </Button>
        </div>
      </Panel>
    </div>
  );
}
