import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  BellOff,
  ChefHat,
  CheckCircle2,
  ClipboardList,
  Clock,
  LogOut,
  Timer,
  UtensilsCrossed,
  Wifi,
  WifiOff,
} from "lucide-react";
import type { KitchenStage, Order, Role } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { CLOUD, useCloudStatus } from "@/services/supabase/client";
import { kitchenStage } from "@/features/orders/kitchen";
import { canCancelOrders } from "@/features/staff/permissions";
import { buildNotifications } from "@/features/staff/notifications";
import {
  beep,
  primeAudio,
  useAudioReady,
  useStaffAlerts,
} from "@/hooks/useStaffAlerts";
import { usePersisted } from "@/services/supabase/sync";
import { SITE } from "@/constants/site";
import { minutesSince, pad2 } from "@/utils/format";
import { cn } from "@/utils/cn";
import FadeContent from "@/components/FadeContent";
import Skeleton from "@/components/ui/Skeleton";
import StatCard from "@/components/staff/overview/StatCard";
import KitchenOrderCard from "./KitchenOrderCard";
import KitchenDialogs, { type KitchenDialog } from "./KitchenDialogs";

/** Long-waiting threshold already used across the Staff Panel (features/staff/activity.ts). */
const LONG_WAIT_MIN = 15;

const isLongWaiting = (o: Order, now: number) =>
  !o.cancelledAt &&
  (kitchenStage(o) === "new" || kitchenStage(o) === "preparing") &&
  minutesSince(o.createdAt, now) >= LONG_WAIT_MIN;

const TABS: {
  key: KitchenStage;
  label: string;
  icon: typeof ClipboardList;
  active: string;
}[] = [
  { key: "new", label: "NEW ORDERS", icon: ClipboardList, active: "bg-[#2563EB] text-white" },
  { key: "preparing", label: "PREPARING", icon: ChefHat, active: "bg-[#F9A23A] text-[#101D40]" },
  { key: "ready", label: "READY TO SERVE", icon: CheckCircle2, active: "bg-[#198B4A] text-white" },
  { key: "served", label: "SERVED HISTORY", icon: UtensilsCrossed, active: "bg-navy text-white" },
];

const EMPTY_TEXT: Record<KitchenStage, string> = {
  new: "All caught up! No new orders.",
  preparing: "No orders are being prepared.",
  ready: "No orders are waiting for service.",
  served: "No served orders found.",
};

/** Live clock with its own 1s ticker so the order grid only re-renders on the slower elapsed tick. */
export function KitchenClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold tabular-nums text-navy">
      <Clock className="h-3.5 w-3.5" aria-hidden />
      {now.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      })}
    </span>
  );
}

interface Props {
  role: Role;
  /** Sound state owned by the Staff shell when mounted inside it; falls back to persisted state standalone. */
  sound?: boolean;
  onToggleSound?: () => void;
}

export default function KitchenPage({ role, sound: soundProp, onToggleSound }: Props) {
  const { orders, bills, serviceRequests, staffName, lock, setOrderStage, cancelOrder, toast } =
    useStore();
  const { mode, realtime, error } = useCloudStatus();
  const [tab, setTab] = useState<KitchenStage>("new");
  const [dialog, setDialog] = useState<KitchenDialog | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(Date.now());

  const [persistedSound, setPersistedSound] = usePersisted("rc2.sound", false);
  const sound = soundProp ?? persistedSound;
  const audioReady = useAudioReady(sound);
  const seenRef = useRef<Set<string> | null>(null);
  if (seenRef.current === null) seenRef.current = new Set(orders.map((o) => o.id));
  const freshIds = useRef(new Set<string>());

  // The Staff shell already runs these alerts when it owns the sound state; only alert here standalone.
  useStaffAlerts({ orders, bills, enabled: sound && !onToggleSound, toast });

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const seen = seenRef.current!;
    for (const o of orders) {
      if (!seen.has(o.id)) {
        seen.add(o.id);
        if (!o.cancelledAt && kitchenStage(o) === "new") {
          freshIds.current.add(o.id);
          setTimeout(() => freshIds.current.delete(o.id), 12000);
        }
      }
    }
  }, [orders]);

  const toggleSound = () => {
    if (onToggleSound) return onToggleSound();
    if (!sound) {
      primeAudio();
      toast("Sound alerts on");
    }
    setPersistedSound(!sound);
  };

  const counts = useMemo(() => {
    const c: Record<KitchenStage, number> = { new: 0, preparing: 0, ready: 0, served: 0 };
    for (const o of orders) {
      if (!o.cancelledAt) c[kitchenStage(o)] += 1;
    }
    return c;
  }, [orders]);

  const longWaitingCount = useMemo(
    () => orders.filter((o) => isLongWaiting(o, now)).length,
    [orders, now],
  );
  const activeCount = counts.new + counts.preparing + counts.ready;

  const kitchenAlerts = useMemo(
    () =>
      buildNotifications(orders, serviceRequests, bills).filter(
        (n) =>
          n.category === "new_order" ||
          n.category === "order_update" ||
          n.category === "food_ready",
      ).length,
    [orders, serviceRequests, bills],
  );

  const list = useMemo(() => {
    const filtered = orders.filter(
      (o) => !o.cancelledAt && kitchenStage(o) === tab,
    );
    // FIFO for live tickets (oldest first); newest first for history.
    return filtered.sort((a, b) =>
      tab === "served"
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt),
    );
  }, [orders, tab]);

  const canCancel = canCancelOrders(role);
  const canKitchen = role === "admin" || role === "staff" || role === "kitchen";

  /** One-click progression: optimistic local move, server confirmation, toast only — no popup. */
  const runStage = async (order: (typeof orders)[number], stage: "preparing" | "ready") => {
    if (busyIds.has(order.id)) return;
    setBusyIds((prev) => new Set(prev).add(order.id));
    const result = await setOrderStage(order.id, stage);
    setBusyIds((prev) => {
      const next = new Set(prev);
      next.delete(order.id);
      return next;
    });
    if (result.ok) {
      if (sound && audioReady) beep(1);
      toast(
        stage === "preparing"
          ? `Preparing · #${order.id} · Table ${pad2(order.table)}`
          : `Ready to serve · #${order.id} · Table ${pad2(order.table)}`,
      );
    } else {
      toast(result.error);
    }
  };

  const runCancel = async (order: (typeof orders)[number], reason: string) => {
    if (busy) return;
    setBusy(true);
    const result = await cancelOrder(order.id, reason);
    setBusy(false);
    setDialog(null);
    if (result.ok) {
      toast(`Order cancelled · #${order.id} · Table ${pad2(order.table)}`);
    } else {
      toast(result.error);
    }
  };

  const conn = !CLOUD
    ? {
        label: "Local mode",
        cls: "bg-saffron-100 text-chai-700",
        Icon: Wifi,
        hint: "Running on this device only. Connect Supabase for live kitchen updates.",
      }
    : realtime === "connected"
      ? {
          label: "Connected",
          cls: "bg-[#E4F7E9] text-[#168447]",
          Icon: Wifi,
          hint: "Live — new orders appear automatically.",
        }
      : realtime === "connecting"
        ? {
            label: "Reconnecting",
            cls: "bg-[#FFF0D9] text-[#C66A00]",
            Icon: Wifi,
            hint: "Connection interrupted. Orders refresh automatically when it returns.",
          }
        : {
            label: "Offline",
            cls: "bg-[#FCE8E8] text-[#B42318]",
            Icon: WifiOff,
            hint: error || "Live connection is down. Check the internet connection.",
          };

  const loading = CLOUD && mode === "connecting" && orders.length === 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <h2 className="font-display text-2xl font-bold text-navy md:text-3xl">
            Kitchen Display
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
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold",
              conn.cls,
            )}
            title={conn.hint}
            aria-label={`Realtime connection: ${conn.label}`}
          >
            <conn.Icon className="h-3.5 w-3.5" aria-hidden /> {conn.label}
          </span>
          <KitchenClock />
          <button
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Mute new order sound" : "Enable new order sound"}
            title={sound ? "Sound on — tap to mute" : "Sound off — tap to enable"}
            className={cn(
              "grid h-9 w-9 place-items-center rounded-full transition",
              sound ? "bg-[#198B4A] text-white" : "bg-white text-navy hover:bg-saffron-100",
            )}
          >
            {sound ? <Bell className="h-4 w-4" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />}
          </button>
          <button
            onClick={() => {
              if (counts.new > 0) setTab("new");
              else toast(`${kitchenAlerts} kitchen alert${kitchenAlerts === 1 ? "" : "s"}`);
            }}
            aria-label={`Kitchen alerts, ${kitchenAlerts}`}
            className="relative grid h-9 w-9 place-items-center rounded-full bg-white text-navy hover:bg-saffron-100"
          >
            <Bell className="h-4 w-4" aria-hidden />
            {kitchenAlerts > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#B42318] px-1 text-[10px] font-bold text-white">
                {kitchenAlerts > 99 ? "99+" : kitchenAlerts}
              </span>
            )}
          </button>
          <span className="flex items-center gap-2 rounded-full bg-navy py-1 pl-1 pr-3 text-white">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gold text-xs font-extrabold text-navy">
              {(staffName.trim().charAt(0) || "K").toUpperCase()}
            </span>
            <span className="hidden max-w-28 truncate text-xs font-bold sm:block">
              {staffName || "Kitchen"}
            </span>
          </span>
          <button
            onClick={lock}
            aria-label="Sign out / lock kitchen"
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
          <span className="min-w-0 flex-1">
            Live connection problem: {error}
          </span>
          <button
            onClick={() => window.location.reload()}
            className="min-h-9 rounded-xl bg-[#B42318] px-4 text-xs font-bold text-white"
          >
            Retry
          </button>
        </div>
      )}

      {/* Statistics */}
      <FadeContent immediate>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatCard
            index={0}
            icon={ClipboardList}
            label="New Orders"
            value={counts.new}
            description="Waiting to be started"
            tone={{ icon: "bg-[#E5F1FF] text-[#2563EB]", ring: "border-[#2563EB]/25", number: "text-[#2563EB]" }}
            onClick={() => setTab("new")}
          />
          <StatCard
            index={1}
            icon={ChefHat}
            label="Preparing Orders"
            value={counts.preparing}
            description="Currently in the kitchen"
            tone={{ icon: "bg-[#FFF0D9] text-[#C66A00]", ring: "border-[#C66A00]/25", number: "text-[#C66A00]" }}
            onClick={() => setTab("preparing")}
          />
          <StatCard
            index={2}
            icon={CheckCircle2}
            label="Ready Orders"
            value={counts.ready}
            description="Waiting for the waiter"
            tone={{ icon: "bg-[#E4F7E9] text-[#168447]", ring: "border-[#168447]/25", number: "text-[#168447]" }}
            onClick={() => setTab("ready")}
          />
          <StatCard
            index={3}
            icon={Timer}
            label="Total Active Orders"
            value={activeCount}
            description="New + preparing + ready"
            tone={{ icon: "bg-[#E9ECF5] text-[#101D40]", ring: "border-navy/20", number: "text-navy" }}
          />
          <StatCard
            index={4}
            icon={Clock}
            label="Long Waiting Orders"
            value={longWaitingCount}
            description={`Waiting ${LONG_WAIT_MIN}+ min`}
            tone={{ icon: "bg-[#FCE8E8] text-[#B42318]", ring: "border-[#B42318]/25", number: "text-[#B42318]" }}
          />
        </div>
      </FadeContent>

      {/* Status tabs */}
      <div
        role="tablist"
        aria-label="Kitchen order status"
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
                  layoutId="kitchen-active-tab"
                  className="absolute inset-0 rounded-2xl bg-inherit"
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  aria-hidden
                />
              )}
              <t.icon className="relative z-10 h-4 w-4" aria-hidden />
              <span className="relative z-10">{t.label}</span>
              <span
                className={cn(
                  "relative z-10 grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[11px]",
                  isActive ? "bg-white/25" : "bg-saffron-100 text-navy",
                )}
              >
                {counts[t.key]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Order grid */}
      {loading ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-label="Loading kitchen orders">
          {[0, 1, 2].map((i) => (
            <li key={i} className="space-y-2 rounded-2xl border-2 border-saffron-100 bg-white p-4">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-11 w-full" />
            </li>
          ))}
        </ul>
      ) : list.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-saffron-200 bg-white/60 p-12 text-center">
          <ChefHat className="mx-auto h-10 w-10 text-saffron-400" aria-hidden />
          <p className="mt-3 font-bold text-navy">{EMPTY_TEXT[tab]}</p>
          <p className="text-sm text-brown">New tickets will appear automatically.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          <AnimatePresence initial={false} mode="popLayout">
            {list.map((o) => (
              <KitchenOrderCard
                key={o.id}
                order={o}
                now={now}
                isFresh={freshIds.current.has(o.id)}
                busy={busyIds.has(o.id)}
                canStart={canKitchen}
                canReady={canKitchen}
                canCancel={canCancel}
                onStart={() => void runStage(o, "preparing")}
                onReady={() => void runStage(o, "ready")}
                onCancel={() => setDialog({ kind: "cancel", order: o })}
                onView={() => setDialog({ kind: "details", order: o })}
                onNotes={() => setDialog({ kind: "notes", order: o })}
                onAllergy={() => setDialog({ kind: "allergy", order: o })}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}

      <KitchenDialogs
        dialog={dialog}
        busy={busy}
        onClose={() => setDialog(null)}
        onCancelConfirm={(order, reason) => void runCancel(order, reason)}
      />
    </div>
  );
}
