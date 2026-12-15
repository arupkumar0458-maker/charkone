import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ChefHat, CheckCircle2, ClipboardList, Timer } from "lucide-react";
import type { KitchenStage, Order } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { kitchenStage, STAGE_TEXT } from "@/features/orders/kitchen";
import { fmtMins, kitchenTimings } from "@/features/admin/analytics";
import { minutesSince, money, pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import FadeContent from "@/components/FadeContent";
import StatCard from "@/components/staff/overview/StatCard";
import OrderDetail from "@/components/staff/orders/OrderDetail";
import { EmptyState, Panel } from "./ui";

const STAGE_CLS: Record<KitchenStage, string> = {
  new: "bg-sky-50 text-sky-600",
  preparing: "bg-amber-50 text-amber-700",
  ready: "bg-gold/25 text-navy",
  served: "bg-leaf-50 text-leaf-700",
};

/** Read-only kitchen monitor. Progression itself stays on the Kitchen screen (one-click workflow unchanged). */
export default function KitchenTab() {
  const { orders } = useStore();
  const [selected, setSelected] = useState<Order | null>(null);
  const [now] = useState(() => Date.now());

  const data = useMemo(() => {
    const byStage: Record<KitchenStage, Order[]> = { new: [], preparing: [], ready: [], served: [] };
    for (const o of orders) {
      if (!o.cancelledAt) byStage[kitchenStage(o)].push(o);
    }
    const active = [...byStage.new, ...byStage.preparing, ...byStage.ready].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    const delayed = active.filter((o) => minutesSince(o.createdAt, now) >= 15);
    return {
      byStage,
      active,
      delayed,
      timings: kitchenTimings(orders),
      servedRecent: [...byStage.served].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8),
    };
  }, [orders, now]);

  const timings = [
    { icon: ClipboardList, label: "Placed → Started", value: fmtMins(data.timings.avgToPrep), desc: "Avg. wait before kitchen starts" },
    { icon: ChefHat, label: "Preparing Time", value: fmtMins(data.timings.avgPrep), desc: "Avg. start → ready" },
    { icon: CheckCircle2, label: "Ready → Served", value: fmtMins(data.timings.avgReadyToServed), desc: "Avg. handover to table" },
  ];

  const row = (o: Order) => {
    const stage = kitchenStage(o);
    return (
      <motion.li key={o.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
        <button
          type="button"
          onClick={() => setSelected(o)}
          className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl border border-saffron-100 bg-ivory/40 px-3.5 py-2.5 text-left transition hover:border-gold"
        >
          <span className="font-bold text-navy">
            #{o.id} · T{pad2(o.table)}
          </span>
          <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-extrabold", STAGE_CLS[stage])}>
            {STAGE_TEXT[stage]}
          </span>
          <span className="min-w-0 flex-1 truncate text-sm text-brown">
            {o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}
          </span>
          <span className="shrink-0 text-xs tabular-nums text-brown">
            {timeOf(o.createdAt)} · {minutesSince(o.createdAt, now)} min · {money(o.total)}
          </span>
        </button>
      </motion.li>
    );
  };

  return (
    <div className="space-y-4">
      <FadeContent immediate>
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatCard index={0} icon={ClipboardList} label="New Orders" value={data.byStage.new.length} description="Not started yet" tone={{ icon: "bg-[#E5F1FF] text-[#2563EB]", ring: "border-[#2563EB]/25", number: "text-[#2563EB]" }} />
          <StatCard index={1} icon={ChefHat} label="Preparing" value={data.byStage.preparing.length} description="In the kitchen now" tone={{ icon: "bg-[#FFF0D9] text-[#C66A00]", ring: "border-[#C66A00]/25", number: "text-[#C66A00]" }} />
          <StatCard index={2} icon={CheckCircle2} label="Ready to Serve" value={data.byStage.ready.length} description="Waiting for the waiter" tone={{ icon: "bg-[#E4F7E9] text-[#168447]", ring: "border-[#168447]/25", number: "text-[#168447]" }} />
          <StatCard index={3} icon={Timer} label="Waiting 15+ min" value={data.delayed.length} description={data.delayed.length ? "Needs attention" : "No delays right now"} tone={{ icon: "bg-[#FCE8E8] text-[#B42318]", ring: "border-[#B42318]/25", number: "text-[#B42318]" }} />
        </div>
      </FadeContent>

      <Panel title="Kitchen performance" sub={`Averages from real timestamps on ${data.timings.sample} served orders. Delays are only shown when timestamps exist.`}>
        <div className="grid gap-3 sm:grid-cols-3">
          {timings.map((t) => (
            <div key={t.label} className="rounded-2xl bg-ivory px-4 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-brown">
                <t.icon className="h-3.5 w-3.5" aria-hidden /> {t.label}
              </p>
              <p className="mt-1 font-display text-2xl font-bold tabular-nums text-navy">{t.value}</p>
              <p className="text-xs text-brown">{t.desc}</p>
            </div>
          ))}
        </div>
      </Panel>

      <Panel
        title="Live queue"
        sub="Oldest first. Tap any order for full details. Status changes happen on the Kitchen screen — this view only monitors."
      >
        {data.active.length === 0 ? (
          <EmptyState text="Kitchen is clear." sub="New orders will appear here the moment customers place them." />
        ) : (
          <ul className="space-y-2">{data.active.map(row)}</ul>
        )}
      </Panel>

      {data.delayed.length > 0 && (
        <Panel title={`Delayed (15+ min) — ${data.delayed.length}`} sub="Active orders waiting at least 15 minutes since they were placed.">
          <ul className="space-y-2">{data.delayed.map(row)}</ul>
        </Panel>
      )}

      <Panel title="Recently served" sub="Latest completed kitchen orders.">
        {data.servedRecent.length === 0 ? (
          <p className="text-sm text-brown">Nothing served yet.</p>
        ) : (
          <ul className="space-y-2">{data.servedRecent.map(row)}</ul>
        )}
      </Panel>

      <OrderDetail order={selected} showContact onClose={() => setSelected(null)} />
    </div>
  );
}
