import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Banknote,
  Bell,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Eye,
  LogOut,
  ReceiptText,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type {
  BillStatus,
  HydratedBill,
  KitchenStage,
  Order,
  PayMethod,
  Role,
} from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { CLOUD, useCloudStatus } from "@/services/supabase/client";
import { SITE } from "@/constants/site";
import { kitchenStage, STAGE_TEXT } from "@/features/orders/kitchen";
import { STATUS_TEXT } from "@/features/billing/billing";
import { canSeeCustomerContact, canTakePayment } from "@/features/staff/permissions";
import {
  PAY_FILTERS,
  STAGE_FILTERS,
  TABLE_TONE_CLS,
  counterStats,
  hasUpiPreference,
  readyOrders,
  sortPaidBills,
  sortUnpaidBills,
  tableOverview,
  type CounterTab,
} from "@/features/staff/counter";
import { dateTimeOf, minutesSince, money, pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import FadeContent from "@/components/FadeContent";
import Skeleton from "@/components/ui/Skeleton";
import ConnectionPill from "@/components/staff/ui/ConnectionPill";
import { KitchenClock } from "@/components/staff/kitchen/KitchenPage";
import StatCard from "@/components/staff/overview/StatCard";
import OrderDetail from "@/components/staff/orders/OrderDetail";
import CounterBillCard, { CompletedBillRow } from "./CounterBillCard";
import CounterBillModal from "./CounterBillModal";

const TABS: {
  key: CounterTab;
  label: string;
  icon: LucideIcon;
  active: string;
}[] = [
  { key: "all", label: "ALL ORDERS", icon: ClipboardList, active: "bg-navy text-white" },
  { key: "ready", label: "READY TO SERVE", icon: CheckCircle2, active: "bg-[#198B4A] text-white" },
  { key: "unpaid", label: "UNPAID BILLS", icon: ReceiptText, active: "bg-[#B42318] text-white" },
  { key: "requests", label: "PAYMENT REQUESTS", icon: Banknote, active: "bg-[#7042A0] text-white" },
  { key: "completed", label: "COMPLETED PAYMENTS", icon: CheckCheck, active: "bg-[#168447] text-white" },
];

const STAGE_CLS: Record<KitchenStage, string> = {
  new: "bg-sky-50 text-sky-600",
  preparing: "bg-amber-50 text-amber-700",
  ready: "bg-gold/25 text-navy",
  served: "bg-leaf-50 text-leaf-700",
};

const PAY_CLS: Record<BillStatus, string> = {
  open: "bg-saffron-100 text-saffron-600",
  counter: "bg-chili-50 text-chili-600",
  upi_pending: "bg-[#FFF0D9] text-[#C66A00]",
  paid: "bg-leaf-50 text-leaf-700",
};

const itemCount = (o: Order): number => o.items.reduce((n, l) => n + l.qty, 0);
const readyAtOf = (o: Order): string => o.times[3] ?? o.createdAt;

function StageBadge({ stage }: { stage: KitchenStage }) {
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold", STAGE_CLS[stage])}>
      {STAGE_TEXT[stage]}
    </span>
  );
}

function PayBadge({ bill }: { bill: HydratedBill | undefined }) {
  if (!bill)
    return (
      <span className="inline-flex rounded-full bg-ink-300/20 px-2.5 py-1 text-[11px] font-extrabold text-ink-800">
        No bill
      </span>
    );
  return (
    <span className={cn("inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold", PAY_CLS[bill.status])}>
      {STATUS_TEXT[bill.status]}
    </span>
  );
}

interface Props {
  role: Role;
}

/**
 * Counter / cashier dashboard. Reads live orders + bills from the store
 * (Supabase realtime via useShared) and confirms payments through the
 * existing settleBill action (rc_settle_bill RPC in cloud mode), which is
 * the only path that marks a bill paid. Kitchen status is read-only here.
 */
export default function CounterPage({ role }: Props) {
  const {
    orders,
    bills,
    tables,
    staffName,
    lock,
    settleBill,
    rejectUpi,
    toast,
  } = useStore();
  const { mode, error } = useCloudStatus();
  const [tab, setTab] = useState<CounterTab>("all");
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
  const [detailsOrder, setDetailsOrder] = useState<Order | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(Date.now());

  const [fStage, setFStage] = useState<KitchenStage | "all">("all");
  const [fTable, setFTable] = useState<string>("all");
  const [fPay, setFPay] = useState<BillStatus | "all">("all");
  const filtersDirty = fStage !== "all" || fTable !== "all" || fPay !== "all";
  const clearFilters = () => {
    setFStage("all");
    setFTable("all");
    setFPay("all");
  };

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const canTake = canTakePayment(role);
  const showName = canSeeCustomerContact(role);

  const billsById = useMemo(() => {
    const m = new Map<string, HydratedBill>();
    for (const b of bills) m.set(b.id, b);
    return m;
  }, [bills]);

  const stats = useMemo(() => counterStats(orders, bills, now), [orders, bills, now]);

  const counts: Record<CounterTab, number> = useMemo(
    () => ({
      all: orders.filter((o) => !o.cancelledAt).length,
      ready: stats.readyOrders,
      unpaid: stats.unpaidBills,
      requests: stats.paymentRequests,
      completed: bills.filter((b) => b.status === "paid").length,
    }),
    [orders, bills, stats],
  );

  const filterTables = useMemo(() => {
    const set = new Set<number>();
    for (const o of orders) set.add(o.table);
    for (const b of bills) set.add(b.table);
    return [...set].sort((a, b) => a - b);
  }, [orders, bills]);

  const allList = useMemo(() => {
    const t = fTable === "all" ? null : Number(fTable);
    return orders
      .filter((o) => !o.cancelledAt)
      .filter((o) => fStage === "all" || kitchenStage(o) === fStage)
      .filter((o) => t === null || o.table === t)
      .filter((o) => {
        if (fPay === "all") return true;
        const b = billsById.get(o.billId);
        return b?.status === fPay;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [orders, billsById, fStage, fTable, fPay]);

  const readyList = useMemo(() => readyOrders(orders), [orders]);
  const unpaidList = useMemo(() => sortUnpaidBills(bills), [bills]);
  const cashRequests = useMemo(
    () => bills.filter((b) => b.status === "counter").sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [bills],
  );
  const upiRequests = useMemo(
    () => bills.filter((b) => b.status === "upi_pending").sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [bills],
  );
  const upiPreference = useMemo(() => bills.filter(hasUpiPreference), [bills]);
  const completedList = useMemo(() => sortPaidBills(bills), [bills]);

  const tableStrip = useMemo(
    () =>
      Array.from({ length: SITE.tables }, (_, i) => i + 1).map((n) =>
        tableOverview(n, tables, bills, orders),
      ),
    [tables, bills, orders],
  );

  const selectedBill = selectedBillId
    ? (billsById.get(selectedBillId) ?? null)
    : null;

  const markBusy = (id: string, on: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  /**
   * Cashier confirms money was actually received. The store action calls
   * rc_settle_bill (staff/admin only, server-computed total, already-paid
   * bills rejected server-side) and resolves only after the backend
   * confirms. On failure nothing changes: the bill stays unpaid and any
   * payment request is preserved, so the cashier can simply retry.
   */
  const confirmPayment = async (bill: HydratedBill, method: PayMethod) => {
    if (!canTake) {
      toast("Only cashier / staff can confirm payment");
      return;
    }
    if (busyIds.has(bill.id)) return; // duplicate-click guard
    markBusy(bill.id, true);
    const result = await settleBill(bill.id, method);
    markBusy(bill.id, false);
    if (result.ok) {
      toast(`Bill ${bill.id.slice(3)} paid · ${method}`);
      setSelectedBillId(bill.id); // show the final paid bill
    } else {
      toast(result.error);
    }
  };

  const handleRejectUpi = (bill: HydratedBill) => {
    if (busyIds.has(bill.id)) return;
    rejectUpi(bill.id);
    toast("UPI not received — bill reopened");
  };

  const openBill = (bill: HydratedBill) => setSelectedBillId(bill.id);

  const jumpToTable = (n: number) => {
    setFTable(String(n));
    setTab("all");
  };

  const loading = CLOUD && mode === "connecting" && orders.length === 0 && bills.length === 0;

  const billCard = (b: HydratedBill) => (
    <CounterBillCard
      key={b.id}
      bill={b}
      canTake={canTake}
      busy={busyIds.has(b.id)}
      onView={openBill}
      onConfirm={(bill, m) => void confirmPayment(bill, m)}
      onRejectUpi={handleRejectUpi}
    />
  );

  const emptyBox = (text: string, sub: string) => (
    <div className="rounded-3xl border-2 border-dashed border-saffron-200 bg-white/60 p-12 text-center">
      <ReceiptText className="mx-auto h-10 w-10 text-saffron-400" aria-hidden />
      <p className="mt-3 font-bold text-navy">{text}</p>
      <p className="text-sm text-brown">{sub}</p>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <h2 className="font-display text-2xl font-bold text-navy md:text-3xl">
            Counter · Cashier
          </h2>
          <p className="mt-0.5 text-sm text-brown">
            {SITE.fullName} ·{" "}
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ConnectionPill />
          <KitchenClock />
          <span className="flex items-center gap-2 rounded-full bg-navy py-1 pl-1 pr-3 text-white">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gold text-xs font-extrabold text-navy">
              {(staffName.trim().charAt(0) || "C").toUpperCase()}
            </span>
            <span className="hidden max-w-28 truncate text-xs font-bold sm:block">
              {staffName || "Cashier"}
            </span>
          </span>
          <button
            onClick={lock}
            aria-label="Sign out / lock counter screen"
            className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#B42318] hover:bg-[#FCE8E8]"
          >
            <LogOut className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-2xl border-2 border-[#B42318]/30 bg-[#FCE8E8] px-4 py-3 text-sm font-semibold text-[#B42318]"
        >
          <span className="min-w-0 flex-1">Live connection problem: {error}</span>
          <button
            onClick={() => window.location.reload()}
            className="min-h-9 rounded-xl bg-[#B42318] px-4 text-xs font-bold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary cards */}
      <FadeContent immediate>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard
            index={0}
            icon={ClipboardList}
            label="Active Orders"
            value={stats.activeOrders}
            description={`${stats.readyOrders} ready to serve`}
            tone={{ icon: "bg-[#E9ECF5] text-[#101D40]", ring: "border-navy/20", number: "text-navy" }}
            onClick={() => setTab("all")}
          />
          <StatCard
            index={1}
            icon={ReceiptText}
            label="Unpaid Bills"
            value={stats.unpaidBills}
            description={`${money(stats.unpaidDue)} to collect`}
            tone={{ icon: "bg-[#FCE8E8] text-[#B42318]", ring: "border-[#B42318]/25", number: "text-[#B42318]" }}
            onClick={() => setTab("unpaid")}
          />
          <StatCard
            index={2}
            icon={Bell}
            label="Payment Requests"
            value={stats.paymentRequests}
            description="Cash at counter + UPI to verify"
            tone={{ icon: "bg-[#F3ECFC] text-[#7042A0]", ring: "border-[#7042A0]/25", number: "text-[#7042A0]" }}
            onClick={() => setTab("requests")}
          />
          <StatCard
            index={3}
            icon={Wallet}
            label="Today's Revenue"
            value={stats.revenueToday}
            format={(n) => money(n)}
            description={`${stats.paidTodayCount} ${stats.paidTodayCount === 1 ? "bill" : "bills"} paid today`}
            tone={{ icon: "bg-[#E4F7E9] text-[#168447]", ring: "border-[#168447]/25", number: "text-[#168447]" }}
            onClick={() => setTab("completed")}
          />
        </div>
      </FadeContent>

      {/* Table overview (read-only; occupancy changes live on the Tables screen) */}
      <section aria-label="Tables right now">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-extrabold uppercase tracking-wide text-navy">
            Tables right now
          </h3>
          <p className="text-xs text-brown">Tap a table to filter orders by it.</p>
        </div>
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5 lg:grid-cols-10">
          {tableStrip.map((t) => {
            const active = fTable === String(t.n);
            return (
              <li key={t.n}>
                <button
                  type="button"
                  onClick={() => jumpToTable(t.n)}
                  aria-pressed={active}
                  title={`Table ${pad2(t.n)} · ${t.label}${t.activeOrders ? ` · ${t.activeOrders} active ${t.activeOrders === 1 ? "order" : "orders"}` : ""}${t.due ? ` · ${money(t.due)} unpaid` : ""}`}
                  className={cn(
                    "flex min-h-16 w-full flex-col items-center justify-center rounded-2xl border-2 px-1 py-2 transition-transform hover:-translate-y-0.5",
                    TABLE_TONE_CLS[t.tone],
                    active && "outline outline-2 outline-offset-1 outline-navy",
                  )}
                >
                  <span className="font-display text-base font-bold leading-none tabular-nums">
                    T{pad2(t.n)}
                  </span>
                  <span className="mt-1 text-[10px] font-extrabold uppercase tracking-wide">
                    {t.tone === "unpaid" && t.due > 0 ? money(t.due) : t.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Counter views"
        className="scroll-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {TABS.map((t) => {
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={isActive}
              onClick={() => setTab(t.key)}
              className={cn(
                "relative flex min-h-12 shrink-0 items-center gap-2 rounded-2xl border-2 px-4 text-xs font-extrabold tracking-wide transition-colors",
                isActive
                  ? cn(t.active, "border-transparent")
                  : "border-saffron-200 bg-white text-brown hover:border-gold",
              )}
            >
              {isActive && (
                <motion.span
                  layoutId="counter-active-tab"
                  className="absolute inset-0 rounded-2xl bg-inherit"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden
                />
              )}
              <t.icon className="relative z-10 h-4 w-4" aria-hidden />
              <span className="relative z-10">{t.label}</span>
              <span
                className={cn(
                  "relative z-10 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px] tabular-nums",
                  isActive ? "bg-white/25" : "bg-saffron-100 text-navy",
                )}
              >
                {counts[t.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading counter">
          {[0, 1, 2].map((i) => (
            <li key={i} className="space-y-2 rounded-3xl border-2 border-saffron-100 bg-white p-4">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-11 w-full" />
            </li>
          ))}
        </ul>
      ) : tab === "all" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2" aria-label="Order filters">
            <select
              aria-label="Kitchen status"
              value={fStage}
              onChange={(e) => setFStage(e.target.value as KitchenStage | "all")}
              className="field min-h-11 !w-auto text-sm font-semibold text-navy"
            >
              {STAGE_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Table number"
              value={fTable}
              onChange={(e) => setFTable(e.target.value)}
              className="field min-h-11 !w-auto text-sm font-semibold text-navy"
            >
              <option value="all">All tables</option>
              {filterTables.map((n) => (
                <option key={n} value={String(n)}>
                  Table {pad2(n)}
                </option>
              ))}
            </select>
            <select
              aria-label="Payment status"
              value={fPay}
              onChange={(e) => setFPay(e.target.value as BillStatus | "all")}
              className="field min-h-11 !w-auto text-sm font-semibold text-navy"
            >
              {PAY_FILTERS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
            {filtersDirty && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-11 rounded-full bg-navy px-4 text-xs font-bold text-white"
              >
                Clear filters
              </button>
            )}
            <span className="ml-auto text-xs font-semibold text-brown">
              {allList.length} {allList.length === 1 ? "order" : "orders"}
            </span>
          </div>

          {allList.length === 0 ? (
            emptyBox(
              filtersDirty ? "No orders match these filters." : "No orders yet.",
              filtersDirty
                ? "Try a different table, kitchen status or payment status."
                : "Customer orders will appear here automatically.",
            )
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-3xl border-2 border-saffron-100 bg-white shadow-soft md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-sm">
                    <thead>
                      <tr className="border-b-2 border-saffron-200 bg-ivory text-left text-[11px] uppercase tracking-wide text-brown">
                        <th className="px-4 py-3 font-extrabold">Order</th>
                        <th className="px-3 py-3 font-extrabold">Table</th>
                        <th className="px-3 py-3 font-extrabold">Customer</th>
                        <th className="px-3 py-3 font-extrabold">Items</th>
                        <th className="px-3 py-3 font-extrabold">Time</th>
                        <th className="px-3 py-3 font-extrabold">Kitchen</th>
                        <th className="px-3 py-3 font-extrabold">Payment</th>
                        <th className="px-3 py-3 text-right font-extrabold">Total</th>
                        <th className="px-4 py-3 text-right font-extrabold">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allList.map((o) => {
                        const stage = kitchenStage(o);
                        const bill = billsById.get(o.billId);
                        return (
                          <tr key={o.id} className="border-b border-saffron-100 last:border-0 hover:bg-ivory/60">
                            <td className="px-4 py-3 font-bold text-navy">#{o.id}</td>
                            <td className="px-3 py-3 font-bold text-navy">{pad2(o.table)}</td>
                            <td className="max-w-40 truncate px-3 py-3 text-navy">
                              {showName && o.name ? o.name : "—"}
                            </td>
                            <td className="px-3 py-3 tabular-nums text-navy">
                              {itemCount(o)} · {o.items.length} dish{o.items.length === 1 ? "" : "es"}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-brown">{timeOf(o.createdAt)}</td>
                            <td className="px-3 py-3">
                              <StageBadge stage={stage} />
                            </td>
                            <td className="px-3 py-3">
                              <PayBadge bill={bill} />
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-right font-bold tabular-nums text-navy">
                              {money(o.total)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setDetailsOrder(o)}
                                className="inline-flex min-h-9 items-center gap-1 rounded-full bg-[#E5F1FF] px-3 text-xs font-bold text-[#2563EB] hover:brightness-95"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden /> View Details
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile / tablet cards */}
              <ul className="grid gap-3 sm:grid-cols-2 md:hidden">
                <AnimatePresence initial={false} mode="popLayout">
                  {allList.map((o) => {
                    const stage = kitchenStage(o);
                    const bill = billsById.get(o.billId);
                    return (
                      <motion.li
                        key={o.id}
                        layout
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.2, ease: "easeOut" }}
                        className="rounded-3xl border-2 border-saffron-100 bg-white p-4 shadow-soft"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-display text-lg font-bold leading-tight text-navy">
                              #{o.id} · Table {pad2(o.table)}
                            </p>
                            <p className="mt-0.5 text-xs text-brown">
                              {timeOf(o.createdAt)}
                              {showName && o.name ? ` · ${o.name}` : ""}
                            </p>
                          </div>
                          <StageBadge stage={stage} />
                        </div>
                        <p className="mt-2 truncate text-sm text-navy">
                          {o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                          <PayBadge bill={bill} />
                          <span className="font-display text-base font-bold tabular-nums text-navy">
                            {money(o.total)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDetailsOrder(o)}
                          className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl bg-[#E5F1FF] px-3 text-xs font-bold text-[#2563EB] hover:brightness-95"
                        >
                          <Eye className="h-4 w-4" aria-hidden /> View Details
                        </button>
                      </motion.li>
                    );
                  })}
                </AnimatePresence>
              </ul>
            </>
          )}
        </div>
      ) : tab === "ready" ? (
        readyList.length === 0 ? (
          emptyBox("Nothing is waiting to be served.", "Food marked ready by the kitchen appears here.")
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <AnimatePresence initial={false} mode="popLayout">
              {readyList.map((o) => {
                const bill = billsById.get(o.billId);
                const readyAt = readyAtOf(o);
                const waiting = minutesSince(readyAt, now);
                return (
                  <motion.li
                    key={o.id}
                    layout
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.22, ease: "easeOut" }}
                    className="flex flex-col rounded-3xl border-2 border-gold/60 bg-gold/[0.07] p-4 shadow-soft"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-display text-lg font-bold leading-tight text-navy">
                          #{o.id} · Table {pad2(o.table)}
                        </p>
                        {showName && o.name && (
                          <p className="mt-0.5 text-xs font-semibold text-brown">{o.name}</p>
                        )}
                      </div>
                      <StageBadge stage="ready" />
                    </div>
                    <ul className="mt-3 flex-1 space-y-1 text-sm text-navy">
                      {o.items.map((l, i) => (
                        <li key={i}>
                          <b>{l.qty}×</b> {l.name}
                          {l.desc && <span className="text-brown"> ({l.desc})</span>}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-brown">
                      <span>
                        Ready {timeOf(readyAt)} · waiting {waiting} min
                      </span>
                      <span className="inline-flex rounded-full bg-white/70 px-2 py-0.5 font-bold text-navy">
                        Not served yet
                      </span>
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <PayBadge bill={bill} />
                      <span className="font-display text-base font-bold tabular-nums text-navy">
                        {money(o.total)}
                      </span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDetailsOrder(o)}
                        className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E5F1FF] px-3 text-xs font-bold text-[#2563EB] hover:brightness-95"
                      >
                        <Eye className="h-4 w-4" aria-hidden /> Details
                      </button>
                      {bill && (
                        <button
                          type="button"
                          onClick={() => openBill(bill)}
                          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-navy px-3 text-xs font-bold text-white hover:brightness-125"
                        >
                          <ReceiptText className="h-4 w-4" aria-hidden /> View Bill
                        </button>
                      )}
                    </div>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )
      ) : tab === "unpaid" ? (
        unpaidList.length === 0 ? (
          emptyBox("Every bill is paid.", "Unpaid bills will appear here as soon as customers order.")
        ) : (
          <div className="space-y-3">
            <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-chili-50 px-4 py-3 text-chili-600">
              <b>
                {unpaidList.length} unpaid {unpaidList.length === 1 ? "bill" : "bills"}
              </b>
              <span className="font-display text-xl font-bold tabular-nums">{money(stats.unpaidDue)} to collect</span>
            </p>
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              <AnimatePresence initial={false} mode="popLayout">
                {unpaidList.map(billCard)}
              </AnimatePresence>
            </ul>
          </div>
        )
      ) : tab === "requests" ? (
        cashRequests.length === 0 && upiRequests.length === 0 && upiPreference.length === 0 ? (
          emptyBox("No payment requests right now.", "Cash-at-counter and UPI requests will appear here automatically.")
        ) : (
          <div className="space-y-6">
            {upiRequests.length > 0 && (
              <section aria-label="UPI submissions to verify">
                <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-[#C66A00]">
                  UPI submitted — verify, then confirm ({upiRequests.length})
                </h3>
                <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{upiRequests.map(billCard)}</ul>
              </section>
            )}
            {cashRequests.length > 0 && (
              <section aria-label="Cash payment requests">
                <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-chili-600">
                  Paying at the counter ({cashRequests.length})
                </h3>
                <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{cashRequests.map(billCard)}</ul>
              </section>
            )}
            {upiPreference.length > 0 && (
              <section aria-label="UPI chosen, not submitted yet">
                <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-[#7042A0]">
                  UPI chosen, nothing submitted yet ({upiPreference.length})
                </h3>
                <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{upiPreference.map(billCard)}</ul>
              </section>
            )}
          </div>
        )
      ) : completedList.length === 0 ? (
        emptyBox("No completed payments yet.", "Paid bills will stay here as the final record.")
      ) : (
        <div className="space-y-3">
          <p className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-leaf-50 px-4 py-3 text-leaf-700">
            <b>
              {completedList.length} paid {completedList.length === 1 ? "bill" : "bills"}
            </b>
            <span className="font-display text-xl font-bold tabular-nums">
              {money(completedList.reduce((a, b) => a + (b.paidTotal ?? b.total), 0))} collected
            </span>
          </p>
          <ul className="space-y-2">
            {completedList.map((b) => (
              <CompletedBillRow key={b.id} bill={b} onView={openBill} />
            ))}
          </ul>
        </div>
      )}

      <CounterBillModal
        bill={selectedBill}
        canTake={canTake}
        busy={selectedBill ? busyIds.has(selectedBill.id) : false}
        onClose={() => setSelectedBillId(null)}
        onConfirm={(bill, m) => void confirmPayment(bill, m)}
      />

      <OrderDetail order={detailsOrder} showContact={showName} onClose={() => setDetailsOrder(null)} />

      <p className="text-center text-xs text-brown">
        Last updated {dateTimeOf(new Date(now).toISOString())} · payments update automatically as
        customers order or pay.
      </p>
    </div>
  );
}
