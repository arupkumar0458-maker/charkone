import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCheck,
  ClipboardCheck,
  ConciergeBell,
  LogOut,
  Timer,
  UtensilsCrossed,
} from "lucide-react";
import type { Order, Role, ServiceRequest } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { CLOUD, useCloudStatus } from "@/services/supabase/client";
import { kitchenStage } from "@/features/orders/kitchen";
import {
  canSeeCustomerContact,
  canServeOrders,
} from "@/features/staff/permissions";
import { buildNotifications } from "@/features/staff/notifications";
import {
  isOpenRequest,
  SERVICE_LABEL,
} from "@/features/service/requests";
import { localDayKey } from "@/features/kitchen/kitchenNotes";
import {
  beep,
  primeAudio,
  useAudioReady,
} from "@/hooks/useStaffAlerts";
import { usePersisted } from "@/services/supabase/sync";
import { SITE } from "@/constants/site";
import { pad2 } from "@/utils/format";
import { cn } from "@/utils/cn";
import FadeContent from "@/components/FadeContent";
import Skeleton from "@/components/ui/Skeleton";
import ConnectionPill from "@/components/staff/ui/ConnectionPill";
import { KitchenClock } from "@/components/staff/kitchen/KitchenPage";
import StatCard from "@/components/staff/overview/StatCard";
import OrderDetail from "@/components/staff/orders/OrderDetail";
import ServeOrderCard from "./ServeOrderCard";
import ServeRequestCard, { isUrgentRequest } from "./ServeRequestCard";
import ServeDialogs, { type ServeDialog } from "./ServeDialogs";

type ServeTab = "ready" | "requests" | "served";

const TABS: {
  key: ServeTab;
  label: string;
  icon: typeof ConciergeBell;
  active: string;
}[] = [
  { key: "ready", label: "READY TO SERVE", icon: ConciergeBell, active: "bg-[#198B4A] text-white" },
  { key: "requests", label: "SERVICE REQUESTS", icon: Timer, active: "bg-[#7042A0] text-white" },
  { key: "served", label: "SERVED HISTORY", icon: UtensilsCrossed, active: "bg-navy text-white" },
];

const EMPTY_TEXT: Record<ServeTab, string> = {
  ready: "No orders are waiting to be served.",
  requests: "No pending service requests.",
  served: "No served orders found.",
};

const readyAtOf = (o: Order) => o.times[3] ?? o.createdAt;
const servedAtOf = (o: Order) => o.times[4] ?? o.createdAt;

interface Props {
  role: Role;
  /** Sound state owned by the Staff shell when mounted inside it; falls back to persisted state standalone. */
  sound?: boolean;
  onToggleSound?: () => void;
}

export default function ServePage({ role, sound: soundProp, onToggleSound }: Props) {
  const {
    orders,
    bills,
    serviceRequests,
    staffName,
    lock,
    setOrderStage,
    advanceServiceRequest,
    toast,
  } = useStore();
  const { mode, error } = useCloudStatus();
  const [tab, setTab] = useState<ServeTab>("ready");
  const [dialog, setDialog] = useState<ServeDialog | null>(null);
  const [detailsOrder, setDetailsOrder] = useState<Order | null>(null);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [now, setNow] = useState(Date.now());

  const [persistedSound, setPersistedSound] = usePersisted("rc2.sound", false);
  const sound = soundProp ?? persistedSound;
  const audioReady = useAudioReady(sound);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  const toggleSound = () => {
    if (onToggleSound) return onToggleSound();
    if (!sound) {
      primeAudio();
      toast("Sound alerts on");
    }
    setPersistedSound(!sound);
  };

  // Toast + optional beep when the kitchen marks an order ready or a customer
  // sends a request. Seen-sets are seeded with what is already on screen, so
  // opening the page never replays old events.
  const seenReadyRef = useRef<Set<string> | null>(null);
  if (seenReadyRef.current === null) {
    seenReadyRef.current = new Set(
      orders.filter((o) => !o.cancelledAt && kitchenStage(o) === "ready").map((o) => o.id),
    );
  }
  const seenReqRef = useRef<Set<string> | null>(null);
  if (seenReqRef.current === null) {
    seenReqRef.current = new Set(
      serviceRequests.filter(isOpenRequest).map((r) => r.id),
    );
  }
  useEffect(() => {
    const seenReady = seenReadyRef.current!;
    for (const o of orders) {
      if (o.cancelledAt || kitchenStage(o) !== "ready" || seenReady.has(o.id)) continue;
      seenReady.add(o.id);
      toast(`Food ready · Table ${pad2(o.table)} · #${o.id}`);
      if (sound && audioReady) beep(1);
    }
    const seenReq = seenReqRef.current!;
    for (const r of serviceRequests) {
      if (!isOpenRequest(r) || seenReq.has(r.id)) continue;
      seenReq.add(r.id);
      toast(`${SERVICE_LABEL[r.type]} · Table ${pad2(r.table)}`);
      if (sound && audioReady) beep(1);
    }
  }, [orders, serviceRequests, sound, audioReady, toast]);

  const todayKey = localDayKey(new Date(now).toISOString());

  const stats = useMemo(() => {
    const ready = orders.filter(
      (o) => !o.cancelledAt && kitchenStage(o) === "ready",
    ).length;
    const servedToday = orders.filter(
      (o) =>
        !o.cancelledAt &&
        kitchenStage(o) === "served" &&
        localDayKey(servedAtOf(o)) === todayKey,
    ).length;
    const pending = serviceRequests.filter(isOpenRequest).length;
    const urgent = serviceRequests.filter((r) => isUrgentRequest(r, now)).length;
    const completedToday = serviceRequests.filter(
      (r) =>
        r.status === "completed" &&
        r.completedAt &&
        localDayKey(r.completedAt) === todayKey,
    ).length;
    return { ready, servedToday, pending, urgent, completedToday };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, serviceRequests, now]);

  const counts: Record<ServeTab, number> = useMemo(
    () => ({
      ready: stats.ready,
      requests: stats.pending,
      served: orders.filter(
        (o) => !o.cancelledAt && kitchenStage(o) === "served",
      ).length,
    }),
    [stats, orders],
  );

  const readyList = useMemo(
    () =>
      orders
        .filter((o) => !o.cancelledAt && kitchenStage(o) === "ready")
        .sort((a, b) => readyAtOf(a).localeCompare(readyAtOf(b))),
    [orders],
  );

  const servedList = useMemo(
    () =>
      orders
        .filter((o) => !o.cancelledAt && kitchenStage(o) === "served")
        .sort((a, b) => servedAtOf(b).localeCompare(servedAtOf(a))),
    [orders],
  );

  const openRequests = useMemo(
    () =>
      serviceRequests
        .filter(isOpenRequest)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [serviceRequests],
  );
  const completedRequests = useMemo(
    () =>
      serviceRequests
        .filter((r) => r.status === "completed")
        .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "")),
    [serviceRequests],
  );

  const waiterAlerts = useMemo(
    () =>
      buildNotifications(orders, serviceRequests, bills).filter(
        (n) => n.category === "food_ready" || n.category === "waiter_request",
      ).length,
    [orders, serviceRequests, bills],
  );

  const canServe = canServeOrders(role);
  const showName = canSeeCustomerContact(role);

  const markBusy = (id: string, on: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  /** One-click served: optimistic removal, server confirmation, toast only — no popup. */
  const runServe = async (order: Order) => {
    if (busyIds.has(order.id)) return;
    markBusy(order.id, true);
    const result = await setOrderStage(order.id, "served");
    markBusy(order.id, false);
    setDialog(null);
    if (result.ok) {
      if (sound && audioReady) beep(1);
      toast(`Served · #${order.id} · Table ${pad2(order.table)}`);
    } else {
      toast(result.error);
    }
  };

  const runRequestAdvance = async (request: ServiceRequest) => {
    if (busyIds.has(request.id)) return;
    markBusy(request.id, true);
    const result = await advanceServiceRequest(request.id);
    markBusy(request.id, false);
    setDialog(null);
    if (result.ok) {
      if (sound && audioReady) beep(1);
      toast(`${SERVICE_LABEL[request.type]} · Table ${pad2(request.table)}`);
    } else {
      toast(result.error);
    }
  };

  const loading = CLOUD && mode === "connecting" && orders.length === 0;

  const dialogBusy =
    dialog?.kind === "serve-confirm"
      ? busyIds.has(dialog.order.id)
      : dialog?.kind === "request"
        ? busyIds.has(dialog.request.id)
        : false;

  const renderRequestCard = (r: ServiceRequest) => (
    <ServeRequestCard
      key={r.id}
      request={r}
      now={now}
      busy={busyIds.has(r.id)}
      canManage={canServe}
      onAdvance={() => void runRequestAdvance(r)}
      onView={() =>
        setDialog({ kind: "request", request: r, urgent: isUrgentRequest(r, now) })
      }
    />
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto min-w-0">
          <h2 className="font-display text-2xl font-bold text-navy md:text-3xl">
            Serve &amp; Waiter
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
          <button
            onClick={toggleSound}
            aria-pressed={sound}
            aria-label={sound ? "Mute ready and request sounds" : "Enable ready and request sounds"}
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
              if (stats.ready > 0) setTab("ready");
              else if (stats.pending > 0) setTab("requests");
              else toast("No ready orders or pending requests");
            }}
            aria-label={`Waiter alerts, ${waiterAlerts}`}
            className="relative grid h-9 w-9 place-items-center rounded-full bg-white text-navy hover:bg-saffron-100"
          >
            <Bell className="h-4 w-4" aria-hidden />
            {waiterAlerts > 0 && (
              <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-[#B42318] px-1 text-[10px] font-bold text-white">
                {waiterAlerts > 99 ? "99+" : waiterAlerts}
              </span>
            )}
          </button>
          <span className="flex items-center gap-2 rounded-full bg-navy py-1 pl-1 pr-3 text-white">
            <span className="grid h-7 w-7 place-items-center rounded-full bg-gold text-xs font-extrabold text-navy">
              {(staffName.trim().charAt(0) || "W").toUpperCase()}
            </span>
            <span className="hidden max-w-28 truncate text-xs font-bold sm:block">
              {staffName || "Waiter"}
            </span>
          </span>
          <button
            onClick={lock}
            aria-label="Sign out / lock serve screen"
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

      {/* Statistics */}
      <FadeContent immediate>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
          <StatCard
            index={0}
            icon={ConciergeBell}
            label="Ready to Serve"
            value={stats.ready}
            description="From the kitchen pass"
            tone={{ icon: "bg-[#E4F7E9] text-[#168447]", ring: "border-[#168447]/25", number: "text-[#168447]" }}
            onClick={() => setTab("ready")}
          />
          <StatCard
            index={1}
            icon={CheckCheck}
            label="Served Today"
            value={stats.servedToday}
            description="Delivered to tables"
            tone={{ icon: "bg-[#E9ECF5] text-[#101D40]", ring: "border-navy/20", number: "text-navy" }}
            onClick={() => setTab("served")}
          />
          <StatCard
            index={2}
            icon={Timer}
            label="Pending Service Requests"
            value={stats.pending}
            description="Waiting for a waiter"
            tone={{ icon: "bg-[#F3ECFC] text-[#7042A0]", ring: "border-[#7042A0]/25", number: "text-[#7042A0]" }}
            onClick={() => setTab("requests")}
          />
          <StatCard
            index={3}
            icon={AlertTriangle}
            label="Urgent Requests"
            value={stats.urgent}
            description={`Waiting ${15}+ min`}
            tone={{ icon: "bg-[#FCE8E8] text-[#B42318]", ring: "border-[#B42318]/25", number: "text-[#B42318]" }}
            onClick={() => setTab("requests")}
          />
          <StatCard
            index={4}
            icon={ClipboardCheck}
            label="Requests Completed Today"
            value={stats.completedToday}
            description="Finished customer requests"
            tone={{ icon: "bg-[#E5F1FF] text-[#2563EB]", ring: "border-[#2563EB]/25", number: "text-[#2563EB]" }}
            onClick={() => setTab("requests")}
          />
        </div>
      </FadeContent>

      {/* Status tabs */}
      <div
        role="tablist"
        aria-label="Serve status"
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
                  layoutId="serve-active-tab"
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
              {t.key === "requests" && stats.urgent > 0 && (
                <span className="relative z-10 grid h-6 min-w-6 place-items-center rounded-full bg-[#B42318] px-1.5 text-[11px] text-white" title={`${stats.urgent} urgent`}>
                  {stats.urgent}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Content */}
      {loading ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" aria-label="Loading serve orders">
          {[0, 1, 2].map((i) => (
            <li key={i} className="space-y-2 rounded-2xl border-2 border-saffron-100 bg-white p-4">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-11 w-full" />
            </li>
          ))}
        </ul>
      ) : tab === "requests" ? (
        <div className="space-y-6">
          {openRequests.length === 0 ? (
            <div className="rounded-3xl border-2 border-dashed border-saffron-200 bg-white/60 p-12 text-center">
              <ConciergeBell className="mx-auto h-10 w-10 text-saffron-400" aria-hidden />
              <p className="mt-3 font-bold text-navy">{EMPTY_TEXT.requests}</p>
              <p className="text-sm text-brown">Customer requests will appear automatically.</p>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              <AnimatePresence initial={false} mode="popLayout">
                {openRequests.map(renderRequestCard)}
              </AnimatePresence>
            </ul>
          )}
          {completedRequests.length > 0 && (
            <section aria-label="Completed service requests">
              <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-brown">
                Completed requests ({completedRequests.length})
              </h3>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {completedRequests.map(renderRequestCard)}
              </ul>
            </section>
          )}
        </div>
      ) : tab === "ready" ? (
        readyList.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-saffron-200 bg-white/60 p-12 text-center">
            <ConciergeBell className="mx-auto h-10 w-10 text-saffron-400" aria-hidden />
            <p className="mt-3 font-bold text-navy">{EMPTY_TEXT.ready}</p>
            <p className="text-sm text-brown">Food marked ready by the kitchen appears here.</p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <AnimatePresence initial={false} mode="popLayout">
              {readyList.map((o) => (
                <ServeOrderCard
                  key={o.id}
                  order={o}
                  now={now}
                  busy={busyIds.has(o.id)}
                  canServe={canServe}
                  showName={showName}
                  onServe={() => setDialog({ kind: "serve-confirm", order: o })}
                  onView={() => setDetailsOrder(o)}
                />
              ))}
            </AnimatePresence>
          </ul>
        )
      ) : servedList.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-saffron-200 bg-white/60 p-12 text-center">
          <CheckCheck className="mx-auto h-10 w-10 text-saffron-400" aria-hidden />
          <p className="mt-3 font-bold text-navy">{EMPTY_TEXT.served}</p>
          <p className="text-sm text-brown">Served orders stay here as read-only history.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          <AnimatePresence initial={false} mode="popLayout">
            {servedList.map((o) => (
              <ServeOrderCard
                key={o.id}
                order={o}
                now={now}
                busy={busyIds.has(o.id)}
                canServe={canServe}
                showName={showName}
                onServe={() => setDialog({ kind: "serve-confirm", order: o })}
                onView={() => setDetailsOrder(o)}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}

      <ServeDialogs
        dialog={dialog}
        busy={dialogBusy}
        canManage={canServe}
        onClose={() => setDialog(null)}
        onServeConfirm={(order) => void runServe(order)}
        onRequestAdvance={(request) => void runRequestAdvance(request)}
      />

      <OrderDetail
        order={detailsOrder}
        showContact={showName}
        onClose={() => setDetailsOrder(null)}
      />
    </div>
  );
}
