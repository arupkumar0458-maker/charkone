import { useMemo, useState } from "react";
import {
  Banknote,
  CalendarDays,
  ClipboardList,
  CreditCard,
  ReceiptText,
  Star,
  UserPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useStore } from "@/context/StoreProvider";
import { SITE } from "@/constants/site";
import { isUnpaid } from "@/features/billing/billing";
import { kitchenStage } from "@/features/orders/kitchen";
import { localDayKey } from "@/features/kitchen/kitchenNotes";
import { buildActivity } from "@/features/staff/activity";
import { tableState } from "@/features/tables/tables";
import { paidAmount } from "@/features/staff/counter";
import {
  averageRating,
  categoryStats,
  customRange,
  dailySeries,
  dishStats,
  lastDaysRange,
  rangeSummary,
  type DateRange,
} from "@/features/admin/analytics";
import { CAT_LABELS } from "@/constants/menu";
import { dateOf, dayKey, money, timeOf } from "@/utils/format";
import FadeContent from "@/components/FadeContent";
import StatCard from "@/components/staff/overview/StatCard";
import { BarSeries, EmptyState, Panel } from "./ui";
import { cn } from "@/utils/cn";

type Preset = "7" | "30" | "90" | "custom";

const TONES = {
  navy: { icon: "bg-[#E9ECF5] text-[#101D40]", ring: "border-navy/20", number: "text-navy" },
  gold: { icon: "bg-[#FFF0D9] text-[#C66A00]", ring: "border-[#C66A00]/25", number: "text-[#C66A00]" },
  green: { icon: "bg-[#E4F7E9] text-[#168447]", ring: "border-[#168447]/25", number: "text-[#168447]" },
  red: { icon: "bg-[#FCE8E8] text-[#B42318]", ring: "border-[#B42318]/25", number: "text-[#B42318]" },
  violet: { icon: "bg-[#F3ECFC] text-[#7042A0]", ring: "border-[#7042A0]/25", number: "text-[#7042A0]" },
  blue: { icon: "bg-[#E5F1FF] text-[#2563EB]", ring: "border-[#2563EB]/25", number: "text-[#2563EB]" },
} as const;

export default function OverviewTab() {
  const { orders, bills, accounts, reviews, tables, menu, serviceRequests } = useStore();
  const [preset, setPreset] = useState<Preset>("30");
  const [fromDate, setFromDate] = useState(() => dayKey(new Date(Date.now() - 29 * 86400000)));
  const [toDate, setToDate] = useState(() => dayKey());

  const range: DateRange = useMemo(
    () =>
      preset === "custom"
        ? customRange(fromDate || dayKey(), toDate || dayKey())
        : lastDaysRange(Number(preset)),
    [preset, fromDate, toDate],
  );

  const s = useMemo(() => {
    const todayKey = dayKey();
    const todayOrders = orders.filter((o) => localDayKey(o.createdAt) === todayKey);
    const paidToday = bills.filter(
      (b) => b.status === "paid" && b.paidAt && localDayKey(b.paidAt) === todayKey,
    );
    const revenueToday = paidToday.reduce((a, b) => a + paidAmount(b), 0);
    const unpaid = bills.filter(isUnpaid);
    const activeTables = Array.from({ length: SITE.tables }, (_, i) => i + 1).filter(
      (n) => tableState(n, tables).status === "occupied",
    ).length;
    const pending = orders.filter((o) => !o.cancelledAt && o.status < 5);
    const visReviews = reviews.filter((r) => !r.hidden);
    const series = dailySeries(bills, orders, range);
    const summary = rangeSummary(bills, orders, range);
    const dishes = dishStats(orders, menu, range);
    const cats = categoryStats(dishes);
    const activity = buildActivity(orders, serviceRequests, bills, 8);
    const newCustomers = Object.values(accounts)
      .sort((a, b) => b.created.localeCompare(a.created))
      .slice(0, 3);
    const recentReviews = [...visReviews].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, 3);
    const recentPayments = bills
      .filter((b) => b.status === "paid" && b.paidAt)
      .sort((a, b) => (b.paidAt as string).localeCompare(a.paidAt as string))
      .slice(0, 4);
    return {
      todayOrders: todayOrders.length,
      todayCancelled: todayOrders.filter((o) => o.cancelledAt).length,
      revenueToday,
      paidTodayCount: paidToday.length,
      unpaidCount: unpaid.length,
      unpaidDue: unpaid.reduce((a, b) => a + b.total, 0),
      activeTables,
      pendingCount: pending.length,
      readyCount: pending.filter((o) => kitchenStage(o) === "ready").length,
      customerCount: Object.keys(accounts).length,
      avgOrderValue: paidToday.length ? revenueToday / paidToday.length : 0,
      rating: averageRating(reviews),
      ratingCount: visReviews.length,
      series,
      summary,
      topDishes: dishes.slice(0, 5),
      leastDishes: [...dishes].filter((d) => d.qty > 0).sort((a, b) => a.qty - b.qty).slice(0, 5),
      unsoldCount: menu.length - dishes.length,
      cats: cats.slice(0, 6),
      activity,
      newCustomers,
      recentReviews,
      recentPayments,
      recentOrders: [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4),
    };
  }, [orders, bills, accounts, reviews, tables, menu, serviceRequests, range]);

  const stat = (
    icon: LucideIcon,
    label: string,
    value: number,
    desc: string,
    tone: keyof typeof TONES,
    index: number,
    format?: (n: number) => string,
  ) => (
    <StatCard key={label} index={index} icon={icon} label={label} value={value} description={desc} tone={TONES[tone]} format={format} />
  );

  const maxCat = Math.max(1, ...s.cats.map((c) => c.amount));

  return (
    <div className="space-y-4">
      <FadeContent immediate>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stat(ClipboardList, "Today's Orders", s.todayOrders, s.todayCancelled ? `${s.todayCancelled} cancelled today` : "Placed today", "navy", 0)}
          {stat(
            Wallet,
            "Today's Revenue",
            s.revenueToday,
            `${s.paidTodayCount} ${s.paidTodayCount === 1 ? "bill" : "bills"} paid today`,
            "green",
            1,
            (n) => money(n),
          )}
          {stat(CalendarDays, "Active Tables", s.activeTables, `of ${SITE.tables} tables occupied`, "gold", 2)}
          {stat(Banknote, "Pending Orders", s.pendingCount, `${s.readyCount} ready to serve`, "blue", 3)}
          {stat(ReceiptText, "Unpaid Bills", s.unpaidCount, `${money(s.unpaidDue)} outstanding`, "red", 4)}
          {stat(Users, "Total Customers", s.customerCount, "Registered profiles", "violet", 5)}
          {stat(
            CreditCard,
            "Average Order Value",
            Math.round(s.avgOrderValue),
            "Per paid bill today",
            "navy",
            6,
            (n) => money(n),
          )}
          {stat(
            Star,
            "Average Rating",
            Math.round(s.rating * 10) / 10,
            `${s.ratingCount} visible ${s.ratingCount === 1 ? "review" : "reviews"}`,
            "gold",
            7,
            (n) => (s.ratingCount ? (n / 10).toFixed(1) : "—"),
          )}
        </div>
      </FadeContent>

      {/* Period analytics */}
      <Panel
        title="Revenue analytics"
        sub="Collected revenue only — a bill counts on the day the cashier confirmed payment (paidAt). Unpaid bills are never counted as revenue."
        right={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Analytics period"
              value={preset}
              onChange={(e) => setPreset(e.target.value as Preset)}
              className="field min-h-10 !w-auto text-xs font-semibold text-navy"
            >
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
              <option value="custom">Custom range</option>
            </select>
            {preset === "custom" && (
              <>
                <input
                  type="date"
                  aria-label="From date"
                  value={fromDate}
                  max={toDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="field min-h-10 !w-auto text-xs font-semibold text-navy"
                />
                <input
                  type="date"
                  aria-label="To date"
                  value={toDate}
                  min={fromDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="field min-h-10 !w-auto text-xs font-semibold text-navy"
                />
              </>
            )}
          </div>
        }
      >
        <div className="mb-1 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span className="text-brown">
            Collected <b className="font-display text-lg tabular-nums text-leaf-700">{money(s.summary.revenue)}</b>
          </span>
          <span className="text-brown tabular-nums">
            {s.summary.paidBills} paid · Cash {money(s.summary.cash)} · UPI {money(s.summary.upi)}
          </span>
          <span className="text-brown tabular-nums">{s.summary.ordersTotal} orders in period</span>
        </div>
        <BarSeries
          points={s.series.map((p) => ({ label: p.label, value: p.revenue, tip: `${money(p.revenue)} · ${p.paidBills} paid` }))}
          format={money}
          color="bg-gold"
        />
        <p className="mt-3 text-xs font-bold uppercase tracking-wide text-brown">Orders per day</p>
        <BarSeries
          points={s.series.map((p) => ({ label: p.label, value: p.orders, tip: `${p.orders} orders` }))}
          format={(n) => String(n)}
          color="bg-navy"
          height={72}
        />
      </Panel>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Order analytics" sub="By order creation date in the selected period.">
          <dl className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
            {[
              ["Total", s.summary.ordersTotal],
              ["Served", s.summary.ordersServed],
              ["Cancelled", s.summary.ordersCancelled],
              ["Pending", s.summary.ordersPending],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-ivory px-2 py-3">
                <dd className="font-display text-2xl font-bold tabular-nums text-navy">{v}</dd>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-brown">{k}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm text-brown tabular-nums">
            Gross value of non-cancelled orders: <b className="text-navy">{money(s.summary.grossOrderValue)}</b>{" "}
            (before GST adjustments on merged bills; collected revenue above is the official figure).
          </p>
          <p className="mt-2 text-sm text-brown">
            Order types: <b className="text-navy">100% dine-in</b> — RestoCafe orders come from table QR
            codes; the system has no takeaway/delivery order type.
          </p>
        </Panel>

        <Panel title="Popular dishes" sub="Quantity sold in the selected period, cancelled orders excluded.">
          {s.topDishes.length === 0 ? (
            <EmptyState text="No dish sales in this period." sub="Sales appear here after customers order." />
          ) : (
            <ol className="space-y-2 text-sm">
              {s.topDishes.map((d, i) => (
                <li key={d.id} className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-navy">
                    <b className="mr-1.5 text-brown">{i + 1}.</b>
                    {d.name}
                    <span className="ml-1.5 text-xs text-brown">{CAT_LABELS[d.cat][0]}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-navy">
                    <b>{d.qty}</b> sold · {money(d.amount)}
                  </span>
                </li>
              ))}
            </ol>
          )}
          {s.leastDishes.length > 0 && (
            <p className="mt-3 border-t border-dashed border-saffron-200 pt-2 text-xs text-brown">
              Least ordered (sold &gt; 0):{" "}
              {s.leastDishes.map((d) => `${d.name} (${d.qty})`).join(" · ")}
              {s.unsoldCount > 0 && ` · ${s.unsoldCount} menu ${s.unsoldCount === 1 ? "item" : "items"} not ordered at all in this period.`}
            </p>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel title="Category sales" sub="Pre-GST line value by menu category, selected period.">
          {s.cats.length === 0 ? (
            <EmptyState text="No category sales in this period." />
          ) : (
            <ul className="space-y-2.5 text-sm">
              {s.cats.map((c) => (
                <li key={c.cat}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-navy">{CAT_LABELS[c.cat][0]}</span>
                    <span className="tabular-nums text-brown">
                      {c.qty} items · <b className="text-navy">{money(c.amount)}</b>
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-saffron-100">
                    <div className="h-full rounded-full" style={{ width: `${Math.max(3, (c.amount / maxCat) * 100)}%`, background: "#101D40" }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Recent activity" sub="Derived live from order, payment and service timestamps.">
          {s.activity.length === 0 ? (
            <EmptyState text="No activity yet." sub="New orders and payments will appear here automatically." />
          ) : (
            <ul className="space-y-2 text-sm">
              {s.activity.map((a) => (
                <li key={a.id} className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 truncate text-navy">
                    <b>{a.title}</b>
                    {a.detail ? <span className="text-brown"> · {a.detail}</span> : null}
                    {a.table ? <span className="text-brown"> · Table {a.table}</span> : null}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-brown">
                    {dateOf(a.at)} {timeOf(a.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Panel title="Recent payments" className="h-full">
          {s.recentPayments.length === 0 ? (
            <p className="text-sm text-brown">No payments confirmed yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {s.recentPayments.map((b) => (
                <li key={b.id} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate text-navy">
                    Bill {b.id.slice(3)} · T{b.table} · {b.payMethod ?? "—"}
                  </span>
                  <b className="shrink-0 tabular-nums text-leaf-700">{money(paidAmount(b))}</b>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Recent orders" className="h-full">
          {s.recentOrders.length === 0 ? (
            <p className="text-sm text-brown">No orders yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {s.recentOrders.map((o) => (
                <li key={o.id} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate text-navy">
                    #{o.id} · T{o.table}
                    <span className="text-brown"> · {o.cancelledAt ? "Cancelled" : kitchenStage(o)}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-navy">{money(o.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="New customers & reviews" className="h-full">
          <ul className="space-y-2 text-sm">
            {s.newCustomers.map((a) => (
              <li key={a.mobile} className="flex items-start gap-2">
                <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-brown" aria-hidden />
                <span className="min-w-0 truncate text-navy">
                  {a.name} <span className="text-xs text-brown">registered {dateOf(a.created)}</span>
                </span>
              </li>
            ))}
            {s.recentReviews.map((r) => (
              <li key={r.at} className={cn("flex items-start gap-2 border-t border-dashed border-saffron-200 pt-2")}>
                <Star className="mt-0.5 h-4 w-4 shrink-0 fill-gold text-gold" aria-hidden />
                <span className="min-w-0 text-navy">
                  <span className="block truncate">
                    {r.name} · {r.stars}★
                  </span>
                  <span className="block truncate text-xs text-brown">{r.text}</span>
                </span>
              </li>
            ))}
            {s.newCustomers.length === 0 && s.recentReviews.length === 0 && (
              <li className="text-brown">No new customers or reviews yet.</li>
            )}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
