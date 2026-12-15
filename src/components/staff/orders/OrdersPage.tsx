import { useMemo, useState } from "react";
import { Calendar, Search } from "lucide-react";
import type { KitchenStage, Role } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { kitchenStage } from "@/features/orders/kitchen";
import { canSeeCustomerContact } from "@/features/staff/permissions";
import { timeOf, pad2 } from "@/utils/format";
import { Panel, pageTitle } from "@/components/staff/ui/Panel";
import OrderDetail, { OrderStageBadge } from "./OrderDetail";

const TABS: { key: KitchenStage | "all" | "cancelled"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "new", label: "New" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "served", label: "Served" },
  { key: "cancelled", label: "Cancelled" },
];

export default function OrdersPage({ role }: { role: Role }) {
  const { orders } = useStore();
  const [tab, setTab] = useState<KitchenStage | "all" | "cancelled">("all");
  const [q, setQ] = useState("");
  const [table, setTable] = useState("all");
  const [date, setDate] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const showContact = canSeeCustomerContact(role);

  const active = orders.filter((o) => !o.cancelledAt && o.status < 5).length;
  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) {
      const k = o.cancelledAt ? "cancelled" : kitchenStage(o);
      c[k] = (c[k] || 0) + 1;
    }
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return orders.filter((o) => {
      const stage = o.cancelledAt ? "cancelled" : kitchenStage(o);
      if (tab !== "all" && stage !== tab) return false;
      if (table !== "all" && String(o.table) !== table) return false;
      if (date && !o.createdAt.startsWith(date)) return false;
      if (!query) return true;
      return (
        o.id.toLowerCase().includes(query) ||
        o.items.some((l) => l.name.toLowerCase().includes(query)) ||
        (showContact &&
          (o.name.toLowerCase().includes(query) ||
            (o.mobile ?? "").includes(query)))
      );
    });
  }, [orders, tab, table, date, q, showContact]);

  const selected = orders.find((o) => o.id === open) || null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className={pageTitle}>Order Management</h2>
        <p className="mt-1 text-sm text-brown">{active} active orders</p>
      </div>

      <Panel>
        <div className="grid gap-3 p-4 md:grid-cols-4">
          <label className="relative md:col-span-2">
            <span className="sr-only">Search orders</span>
            <Search className="absolute left-3 top-3.5 h-4 w-4 text-brown" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search order ID, dish, customer…"
              className="field !pl-9"
            />
          </label>
          <label className="relative">
            <span className="sr-only">Filter by table</span>
            <select
              value={table}
              onChange={(e) => setTable(e.target.value)}
              className="field"
            >
              <option value="all">All tables</option>
              {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  Table {pad2(n)}
                </option>
              ))}
            </select>
          </label>
          <label className="relative">
            <span className="sr-only">Filter by date</span>
            <Calendar className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-brown" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="field !pl-9"
            />
          </label>
        </div>
        <div className="scroll-hide flex gap-1 overflow-x-auto border-t border-saffron-100 px-4 py-2">
          {TABS.filter((t) => t.key !== "cancelled" || role !== "waiter").map(
            (t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-bold ${
                  tab === t.key
                    ? "bg-gold text-navy"
                    : "text-brown hover:bg-gold/15"
                }`}
              >
                {t.label}{" "}
                <span className="ml-1 text-xs opacity-70">
                  {counts[t.key] || 0}
                </span>
              </button>
            ),
          )}
        </div>
      </Panel>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((o) => (
          <article
            key={o.id}
            className={`rounded-2xl border-2 bg-white p-4 shadow-soft ${
              o.cancelledAt
                ? "border-chili-600/30"
                : kitchenStage(o) === "new"
                  ? "border-sky-200"
                  : kitchenStage(o) === "preparing"
                    ? "border-amber-200"
                    : kitchenStage(o) === "ready"
                      ? "border-leaf-600/30"
                      : "border-navy/15"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-display text-lg font-bold text-navy">
                  #{o.id}
                </p>
                <p className="text-xs text-brown">
                  Table {pad2(o.table)} · {timeOf(o.createdAt)}
                </p>
              </div>
              <OrderStageBadge order={o} />
            </div>
            {showContact && o.name && (
              <p className="mt-2 text-xs font-semibold text-brown">
                {o.name}
                {o.mobile ? ` · ${o.mobile}` : ""}
              </p>
            )}
            <ul className="mt-3 space-y-1 text-sm">
              {o.items.map((l, i) => (
                <li key={i} className="text-navy">
                  <b>{l.qty}×</b> {l.name}
                  {l.note && (
                    <span className="block pl-5 text-xs font-semibold text-violet-700">
                      Note: {l.note}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            <button
              onClick={() => setOpen(o.id)}
              className="mt-4 min-h-11 w-full rounded-xl border-2 border-navy/15 bg-ivory text-sm font-bold text-navy hover:border-gold hover:bg-gold/10"
            >
              View Details
            </button>
          </article>
        ))}
        {filtered.length === 0 && (
          <Panel className="p-10 text-center text-sm text-brown md:col-span-2 xl:col-span-3">
            No orders match these filters.
          </Panel>
        )}
      </div>

      <OrderDetail
        order={selected}
        onClose={() => setOpen(null)}
        showContact={showContact}
      />
    </div>
  );
}
