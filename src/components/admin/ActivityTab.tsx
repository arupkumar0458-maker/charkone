import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  BellRing,
  ChefHat,
  CircleCheck,
  ClipboardList,
  Info,
  Wallet,
  XCircle,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useStore } from "@/context/StoreProvider";
import { buildActivity, type ActivityKind } from "@/features/staff/activity";
import { dateOf, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import { EmptyState, FilterChips, Panel } from "./ui";

type KindFilter = "all" | "orders" | "payments" | "service" | "cancelled";

const KIND_ICON: Record<ActivityKind, { icon: LucideIcon; cls: string }> = {
  order_received: { icon: ClipboardList, cls: "bg-[#E5F1FF] text-[#2563EB]" },
  preparing: { icon: ChefHat, cls: "bg-[#FFF0D9] text-[#C66A00]" },
  ready: { icon: CircleCheck, cls: "bg-gold/25 text-navy" },
  served: { icon: CircleCheck, cls: "bg-leaf-50 text-leaf-700" },
  cancelled: { icon: XCircle, cls: "bg-chili-50 text-chili-600" },
  service_completed: { icon: BellRing, cls: "bg-[#F3ECFC] text-[#7042A0]" },
  payment: { icon: Wallet, cls: "bg-leaf-50 text-leaf-700" },
};

const KIND_GROUP: Record<ActivityKind, Exclude<KindFilter, "all">> = {
  order_received: "orders",
  preparing: "orders",
  ready: "orders",
  served: "orders",
  payment: "payments",
  service_completed: "service",
  cancelled: "cancelled",
};

/**
 * Activity is derived from real order/service/bill timestamps. The backend
 * has no audit-log table, so logins, role changes, menu edits and settings
 * changes are NOT recorded and cannot be reconstructed here.
 */
export default function ActivityTab() {
  const { orders, bills, serviceRequests } = useStore();
  const [filter, setFilter] = useState<KindFilter>("all");

  const events = useMemo(
    () => buildActivity(orders, serviceRequests, bills, 300),
    [orders, bills, serviceRequests],
  );
  const list = useMemo(
    () => events.filter((e) => filter === "all" || KIND_GROUP[e.kind] === filter),
    [events, filter],
  );

  const counts = useMemo(() => {
    const g: Record<KindFilter, number> = { all: events.length, orders: 0, payments: 0, service: 0, cancelled: 0 };
    for (const e of events) g[KIND_GROUP[e.kind]] += 1;
    return g;
  }, [events]);

  return (
    <div className="space-y-4">
      <Panel title="How this log is built" sub="Derived live from order, service-request and payment timestamps — nothing is invented.">
        <p className="flex items-start gap-2 rounded-xl bg-ivory px-3 py-2.5 text-sm text-brown">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-navy" aria-hidden />
          <span>
            The database currently has <b className="text-navy">no audit-log table</b>, so staff
            logins, menu/price changes, role changes and settings edits are not recorded anywhere
            and cannot be shown after the fact. Adding them needs a backend change first: an
            append-only <code>rc_audit_log</code> table written by the existing RPCs/triggers
            (who, what, when, related order/bill). Until then this screen shows everything that
            does have reliable timestamps: orders, kitchen progress, service completions and
            payments.
          </span>
        </p>
      </Panel>

      <FilterChips<KindFilter>
        label="Activity type"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All activity", count: counts.all },
          { value: "orders", label: "Orders", count: counts.orders },
          { value: "payments", label: "Payments", count: counts.payments },
          { value: "service", label: "Service calls", count: counts.service },
          { value: "cancelled", label: "Cancellations", count: counts.cancelled },
        ]}
      />

      <Panel title="Activity timeline" sub="Newest first. Updates automatically as the restaurant works.">
        {list.length === 0 ? (
          <EmptyState text="No activity in this view." sub="Orders, payments and service completions will appear here." />
        ) : (
          <ol className="relative space-y-3 border-l-2 border-saffron-200 pl-5">
            {list.map((e) => {
              const K = KIND_ICON[e.kind];
              return (
                <motion.li
                  key={e.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className="relative flex items-start gap-3"
                >
                  <span className={cn("absolute -left-[31px] grid h-7 w-7 place-items-center rounded-full ring-4 ring-white", K.cls)} aria-hidden>
                    <K.icon className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-navy">
                      {e.title}
                      {e.detail && <span className="font-semibold text-brown"> · {e.detail}</span>}
                      {e.table ? <span className="font-semibold text-brown"> · Table {e.table}</span> : null}
                    </p>
                    <p className="text-xs tabular-nums text-brown">
                      {dateOf(e.at)} · {timeOf(e.at)}
                      {e.orderId ? ` · Order #${e.orderId}` : ""}
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </ol>
        )}
      </Panel>
    </div>
  );
}
