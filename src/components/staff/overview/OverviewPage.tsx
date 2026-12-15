import { useMemo } from "react";
import {
  AlertTriangle,
  Armchair,
  ArrowRight,
  Bell,
  ChefHat,
  ClipboardList,
  Clock,
  ConciergeBell,
  CookingPot,
  PackageCheck,
  ReceiptText,
  Utensils,
} from "lucide-react";
import type { Role } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { kitchenStage } from "@/features/orders/kitchen";
import { isOpenRequest } from "@/features/service/requests";
import { buildActivity, urgentOrders } from "@/features/staff/activity";
import { timeOf, pad2, dateOf } from "@/utils/format";
import { Panel, PanelHeader, pageTitle } from "@/components/staff/ui/Panel";
import StatCard, { type StatTone } from "./StatCard";
import type { StaffTab } from "@/features/staff/permissions";

const TONES: Record<string, StatTone> = {
  blue: {
    icon: "bg-sky-50 text-sky-600",
    ring: "border-sky-100",
    number: "text-sky-600",
  },
  amber: {
    icon: "bg-amber-50 text-amber-700",
    ring: "border-amber-100",
    number: "text-amber-700",
  },
  green: {
    icon: "bg-leaf-50 text-leaf-600",
    ring: "border-leaf-50",
    number: "text-leaf-600",
  },
  navy: {
    icon: "bg-navy/10 text-navy",
    ring: "border-saffron-200",
    number: "text-navy",
  },
  violet: {
    icon: "bg-violet-50 text-violet-700",
    ring: "border-violet-100",
    number: "text-violet-700",
  },
};

interface Props {
  role: Role;
  name: string;
  onNavigate: (tab: StaffTab) => void;
}

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
};

const OP_MESSAGE: Record<Role, string> = {
  admin: "Here is what is happening across the restaurant right now.",
  staff:
    "Keep orders moving and payments confirmed. Here is today at a glance.",
  kitchen:
    "Focus on new tickets and food waiting on the pass. Keep the line moving.",
  waiter: "Watch ready dishes and service requests. Guests are waiting on you.",
};

export default function OverviewPage({ role, name, onNavigate }: Props) {
  const { orders, tables, serviceRequests, bills } = useStore();

  const stats = useMemo(() => {
    const active = orders.filter((o) => !o.cancelledAt && o.status < 5);
    const stageOf = (s: string) =>
      active.filter((o) => kitchenStage(o) === s).length;
    const openRequests = serviceRequests.filter(isOpenRequest).length;
    const occupied = Object.values(tables).filter(
      (t) => t.status === "occupied",
    ).length;
    const servedToday = orders.filter(
      (o) =>
        o.status === 5 &&
        dateOf(o.times[4] || o.createdAt) === dateOf(new Date().toISOString()),
    ).length;
    return {
      new: stageOf("new"),
      preparing: stageOf("preparing"),
      ready: stageOf("ready"),
      servedToday,
      occupied,
      openRequests,
      activeOrders: active.length,
    };
  }, [orders, tables, serviceRequests]);

  const cards = useMemo(() => {
    const all = [
      {
        key: "new",
        icon: ClipboardList,
        label: "New Orders",
        value: stats.new,
        description: "Waiting to be started",
        tone: TONES.blue,
        tab: "kitchen" as StaffTab,
        roles: ["admin", "staff", "kitchen"],
      },
      {
        key: "preparing",
        icon: CookingPot,
        label: "Preparing Orders",
        value: stats.preparing,
        description: "Currently in the kitchen",
        tone: TONES.amber,
        tab: "kitchen" as StaffTab,
        roles: ["admin", "staff", "kitchen"],
      },
      {
        key: "ready",
        icon: PackageCheck,
        label: "Ready Orders",
        value: stats.ready,
        description: "Waiting for pickup",
        tone: TONES.green,
        tab: "kitchen" as StaffTab,
        roles: ["admin", "staff", "kitchen", "waiter"],
      },
      {
        key: "served",
        icon: Utensils,
        label: "Served Orders",
        value: stats.servedToday,
        description: "Completed today",
        tone: TONES.navy,
        tab: "orders" as StaffTab,
        roles: ["admin", "staff", "waiter"],
      },
      {
        key: "tables",
        icon: Armchair,
        label: "Active Tables",
        value: stats.occupied,
        description: "Currently occupied",
        tone: TONES.violet,
        tab: "tables" as StaffTab,
        roles: ["admin", "staff", "waiter"],
      },
      {
        key: "requests",
        icon: ConciergeBell,
        label: "Pending Requests",
        value: stats.openRequests,
        description: "Guests need attention",
        tone: TONES.amber,
        tab: "service" as StaffTab,
        roles: ["admin", "staff", "waiter"],
      },
    ];
    return all.filter((c) => c.roles.includes(role));
  }, [stats, role]);

  const recentOrders = useMemo(
    () => orders.filter((o) => !o.cancelledAt).slice(0, 6),
    [orders],
  );
  const urgent = useMemo(() => urgentOrders(orders).slice(0, 6), [orders]);
  const activity = useMemo(
    () => buildActivity(orders, serviceRequests, bills, 8),
    [orders, serviceRequests, bills],
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className={pageTitle}>
            {greeting()}, {name || "there"}
          </h2>
          <p className="mt-1 text-sm text-brown">{OP_MESSAGE[role]}</p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-saffron-200 bg-white px-4 py-2.5 text-sm">
          <Clock className="h-4 w-4 text-saffron-600" />
          <span className="font-semibold text-navy">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "short",
            })}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {cards.map((c, i) => (
          <StatCard
            key={c.key}
            icon={c.icon}
            label={c.label}
            value={c.value}
            description={c.description}
            tone={c.tone}
            index={i}
            onClick={() => onNavigate(c.tab)}
          />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Panel className="xl:col-span-2">
          <PanelHeader
            title="Recent Orders"
            subtitle={`${stats.activeOrders} active orders`}
            action={
              <button
                onClick={() => onNavigate("orders")}
                className="flex items-center gap-1 text-sm font-bold text-saffron-600 hover:underline"
              >
                View all <ArrowRight className="h-4 w-4" />
              </button>
            }
          />
          <ul className="divide-y divide-saffron-100">
            {recentOrders.length === 0 && (
              <li className="p-8 text-center text-sm text-brown">
                No orders yet.
              </li>
            )}
            {recentOrders.map((o) => {
              const stage = kitchenStage(o);
              return (
                <li
                  key={o.id}
                  className="flex flex-wrap items-center gap-3 px-5 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-navy">
                      #{o.id}{" "}
                      <span className="font-normal text-brown">
                        · Table {pad2(o.table)}
                      </span>
                    </p>
                    <p className="truncate text-xs text-brown">
                      {o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-brown">
                    {timeOf(o.createdAt)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      stage === "new"
                        ? "bg-sky-50 text-sky-600"
                        : stage === "preparing"
                          ? "bg-amber-50 text-amber-700"
                          : stage === "ready"
                            ? "bg-leaf-50 text-leaf-600"
                            : "bg-ink-300/20 text-ink-800"
                    }`}
                  >
                    {stage === "new"
                      ? "New"
                      : stage === "preparing"
                        ? "Preparing"
                        : stage === "ready"
                          ? "Ready"
                          : "Served"}
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel>
          <PanelHeader title="Quick Actions" subtitle="Jump to your work" />
          <div className="grid grid-cols-2 gap-2 p-4">
            {[
              {
                label: "Open Kitchen",
                icon: ChefHat,
                tab: "kitchen" as StaffTab,
              },
              {
                label: "View Orders",
                icon: ClipboardList,
                tab: "orders" as StaffTab,
              },
              {
                label: "View Tables",
                icon: Armchair,
                tab: "tables" as StaffTab,
              },
              {
                label: "Pending Tasks",
                icon: Bell,
                tab: "service" as StaffTab,
              },
              {
                label: "Menu & Stock",
                icon: Utensils,
                tab: "menu" as StaffTab,
              },
              {
                label: "Payments",
                icon: ReceiptText,
                tab: "bills" as StaffTab,
              },
            ].map((a) => (
              <button
                key={a.label}
                onClick={() => onNavigate(a.tab)}
                className="flex min-h-20 flex-col items-start justify-between rounded-2xl border border-saffron-200 bg-ivory p-3 text-left transition-colors hover:border-gold hover:bg-gold/10"
              >
                <a.icon className="h-5 w-5 text-navy" aria-hidden />
                <span className="text-sm font-bold text-navy">{a.label}</span>
              </button>
            ))}
          </div>
        </Panel>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Urgent Tasks"
            subtitle="Based on real waiting times"
          />
          <ul className="divide-y divide-saffron-100">
            {urgent.length === 0 && (
              <li className="p-8 text-center text-sm text-brown">
                Nothing urgent. Service is on track.
              </li>
            )}
            {urgent.map((o) => (
              <li key={o.id} className="flex items-center gap-3 px-5 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-chili-50 text-chili-600">
                  <AlertTriangle className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-navy">
                    {kitchenStage(o) === "ready"
                      ? "Ready, waiting for pickup"
                      : "Waiting too long"}
                  </p>
                  <p className="text-xs text-brown">
                    #{o.id} · Table {pad2(o.table)} · {o.items.length} lines
                  </p>
                </div>
                <span className="text-xs font-bold text-chili-600">
                  {Math.max(
                    0,
                    Math.round(
                      (Date.now() - new Date(o.createdAt).getTime()) / 60000,
                    ),
                  )}{" "}
                  min
                </span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel>
          <PanelHeader
            title="Recent Activity"
            subtitle="Latest operational events"
          />
          <ul className="divide-y divide-saffron-100">
            {activity.length === 0 && (
              <li className="p-8 text-center text-sm text-brown">
                No activity yet.
              </li>
            )}
            {activity.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-5 py-3">
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-gold"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-navy">{e.title}</p>
                  <p className="truncate text-xs text-brown">
                    {e.detail}
                    {e.table ? ` · Table ${pad2(e.table)}` : ""}
                  </p>
                </div>
                <span className="text-xs text-brown">{timeOf(e.at)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
