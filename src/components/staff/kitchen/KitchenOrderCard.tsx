import { motion } from "motion/react";
import {
  AlertTriangle,
  ChefHat,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Hourglass,
  NotebookPen,
  XCircle,
} from "lucide-react";
import type { KitchenStage, Order } from "@/types/domain";
import { kitchenStage } from "@/features/orders/kitchen";
import { classifyNote, NOTE_LABEL, NOTE_STYLE } from "@/features/kitchen/kitchenNotes";
import { minutesSince, pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import ClickSpark from "@/components/ClickSpark";

export interface KitchenOrderCardProps {
  order: Order;
  isFresh?: boolean;
  canStart: boolean;
  canReady: boolean;
  canCancel: boolean;
  onStart: () => void;
  onReady: () => void;
  onCancel: () => void;
  onView: () => void;
  onNotes: () => void;
  onAllergy: () => void;
  busy?: boolean;
  now: number;
}

const STAGE_STYLE: Record<
  KitchenStage,
  { card: string; badge: string; label: string }
> = {
  new: {
    card: "border-[#2563EB]/25 bg-[#E5F1FF]/50",
    badge: "bg-[#2563EB] text-white",
    label: "NEW ORDER",
  },
  preparing: {
    card: "border-[#F9A23A]/50 bg-[#FFF0D9]/60",
    badge: "bg-[#F9A23A] text-navy",
    label: "PREPARING",
  },
  ready: {
    card: "border-[#198B4A]/35 bg-[#E4F7E9]/70",
    badge: "bg-[#198B4A] text-white",
    label: "READY TO SERVE",
  },
  served: {
    card: "border-navy/15 bg-navy/[0.04]",
    badge: "bg-navy text-white",
    label: "SERVED",
  },
};

const CANCELLED_STYLE = {
  card: "border-chili-600/30 bg-chili-50/60",
  badge: "bg-chili-600 text-white",
  label: "CANCELLED",
};

/** Neutral → amber → red as the wait grows (thresholds match the existing kitchen cards). */
function waitTone(mins: number): string {
  if (mins >= 20) return "bg-[#FCE8E8] text-[#B42318]";
  if (mins >= 12) return "bg-[#FFF0D9] text-[#C66A00]";
  return "bg-white/70 text-brown";
}

function Elapsed({
  label,
  fromIso,
  now,
}: {
  label: string;
  fromIso: string;
  now: number;
}) {
  const mins = minutesSince(fromIso, now);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold tabular-nums",
        waitTone(mins),
      )}
      title={`${label} since ${timeOf(fromIso)}`}
    >
      <Hourglass className="h-3 w-3" aria-hidden /> {label}: {mins} min
    </span>
  );
}

export default function KitchenOrderCard({
  order,
  isFresh,
  canStart,
  canReady,
  canCancel,
  onStart,
  onReady,
  onCancel,
  onView,
  onNotes,
  onAllergy,
  busy,
  now,
}: KitchenOrderCardProps) {
  const stage = kitchenStage(order);
  const style = order.cancelledAt ? CANCELLED_STYLE : STAGE_STYLE[stage];
  const hasNotes = order.items.some((l) => l.note.trim());
  const hasAllergy = order.items.some(
    (l) => l.note.trim() && classifyNote(l.note) === "allergy",
  );
  const itemCount = order.items.reduce((n, l) => n + l.qty, 0);
  const readyAt = order.status >= 4 ? order.times[3] : undefined;

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={cn(
        "relative flex flex-col rounded-2xl border-2 p-4 shadow-soft",
        style.card,
        stage === "served" && "opacity-80",
      )}
    >
      {isFresh && stage === "new" && !order.cancelledAt && (
        <span
          className="absolute -right-1.5 -top-1.5 flex h-4 w-4"
          aria-label="New order arrived"
        >
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#2563EB] opacity-60" />
          <span className="relative inline-flex h-4 w-4 rounded-full bg-[#2563EB]" />
        </span>
      )}

      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-lg font-bold leading-tight text-navy">
            #{order.id}
          </p>
          <p className="text-sm font-bold text-brown">
            TABLE {pad2(order.table)}
          </p>
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-wide",
            style.badge,
          )}
        >
          {style.label}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="flex items-center gap-1 text-brown">
          <Clock className="h-3.5 w-3.5" aria-hidden /> {timeOf(order.createdAt)}
        </span>
        <span className="font-semibold text-brown">
          {itemCount} item{itemCount === 1 ? "" : "s"}
        </span>
        <Elapsed label="Waiting" fromIso={order.createdAt} now={now} />
        {stage === "preparing" && order.prepAt && (
          <Elapsed label="Preparing" fromIso={order.prepAt} now={now} />
        )}
        {stage === "ready" && readyAt && (
          <Elapsed label="On the pass" fromIso={readyAt} now={now} />
        )}
      </div>

      {hasAllergy && !order.cancelledAt && (
        <button
          onClick={onAllergy}
          className="mt-2 flex min-h-10 w-full items-center gap-2 rounded-xl border-2 border-[#B42318]/40 bg-[#FCE8E8] px-3 text-left text-xs font-extrabold text-[#B42318]"
          aria-label="View allergy warning"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
          ALLERGY WARNING — tap to read the customer's exact note
        </button>
      )}

      <ul className="mt-3 flex-1 space-y-1.5">
        {order.items.map((l, i) => {
          const kind = l.note.trim() ? classifyNote(l.note) : null;
          return (
            <li key={i} className="text-[15px] leading-snug text-navy">
              <span className="font-extrabold">{l.qty} ×</span>{" "}
              <span className="font-semibold">{l.name}</span>
              {l.desc && (
                <span className="block pl-5 text-xs text-brown">{l.desc}</span>
              )}
              {l.note && kind && (
                <span
                  className={cn(
                    "mt-1 inline-flex max-w-full items-start gap-1 rounded-lg px-2 py-1 text-xs font-semibold",
                    NOTE_STYLE[kind].chip,
                  )}
                  title={NOTE_LABEL[kind]}
                >
                  <FileText className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                  <span className="whitespace-pre-wrap break-words">
                    {l.note}
                  </span>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {order.cancelReason && (
        <p className="mt-2 rounded-xl bg-chili-50 px-3 py-2 text-xs font-semibold text-chili-600">
          {order.cancelReason}
          {order.cancelledBy ? ` · ${order.cancelledBy}` : ""}
        </p>
      )}

      {stage === "served" && !order.cancelledAt && (
        <ul className="mt-3 space-y-0.5 text-xs font-semibold text-brown">
          <li>Received {timeOf(order.createdAt)}</li>
          {order.prepAt && <li>Preparing since {timeOf(order.prepAt)}</li>}
          {readyAt && <li>Ready {timeOf(readyAt)}</li>}
          {order.times[4] && <li>Served {timeOf(order.times[4])}</li>}
        </ul>
      )}

      {!order.cancelledAt && stage !== "served" && (
        <div className="mt-4 space-y-2">
          {stage === "new" && canStart && (
            <ClickSpark className="w-full" sparkColor="#F9A23A" sparkRadius={18} sparkSize={7}>
              <button
                onClick={onStart}
                disabled={busy}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F9A23A] px-4 text-sm font-extrabold text-[#101D40] shadow-[0_2px_10px_rgba(249,162,58,0.45)] transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60"
              >
                <ChefHat className="h-5 w-5" aria-hidden /> START PREPARING
              </button>
            </ClickSpark>
          )}
          {stage === "preparing" && canReady && (
            <ClickSpark className="w-full" sparkColor="#198B4A" sparkRadius={18} sparkSize={7}>
              <motion.button
                onClick={onReady}
                disabled={busy}
                whileTap={{ scale: 0.98 }}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#198B4A] px-4 text-sm font-extrabold text-white shadow-[0_2px_10px_rgba(25,139,74,0.4)] transition hover:brightness-105 disabled:opacity-60"
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden /> MARK FOOD READY
              </motion.button>
            </ClickSpark>
          )}
          {stage === "ready" && (
            <p className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#198B4A]/10 p-2 text-center text-xs font-bold text-[#168447]">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Ready on the
              pass · waiter will serve
            </p>
          )}
          <div className="flex gap-2">
            <button
              onClick={onView}
              aria-label={`View details for order ${order.id}`}
              className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E5F1FF] px-2 text-xs font-bold text-[#2563EB] transition hover:brightness-95"
            >
              <Eye className="h-4 w-4" aria-hidden /> View Details
            </button>
            {hasNotes && (
              <button
                onClick={onNotes}
                aria-label={`Special notes for order ${order.id}`}
                className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F3ECFC] px-2 text-xs font-bold text-[#7042A0] transition hover:brightness-95"
              >
                <NotebookPen className="h-4 w-4" aria-hidden /> Special Notes
              </button>
            )}
            {canCancel && (
              <button
                onClick={onCancel}
                aria-label={`Cancel order ${order.id}`}
                className="flex min-h-10 items-center justify-center gap-1 rounded-xl bg-[#FCE8E8] px-2.5 text-[#B42318] transition hover:brightness-95"
              >
                <XCircle className="h-4 w-4" aria-hidden />
                <span className="hidden text-xs font-bold sm:inline">Cancel</span>
              </button>
            )}
          </div>
        </div>
      )}

      {stage === "served" && !order.cancelledAt && (
        <div className="mt-4 flex gap-2">
          <button
            onClick={onView}
            aria-label={`View details for order ${order.id}`}
            className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E5F1FF] px-2 text-xs font-bold text-[#2563EB] transition hover:brightness-95"
          >
            <Eye className="h-4 w-4" aria-hidden /> View Details
          </button>
          {hasNotes && (
            <button
              onClick={onNotes}
              aria-label={`Special notes for order ${order.id}`}
              className="flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#F3ECFC] px-2 text-xs font-bold text-[#7042A0] transition hover:brightness-95"
            >
              <NotebookPen className="h-4 w-4" aria-hidden /> Special Notes
            </button>
          )}
        </div>
      )}

      {order.cancelledAt && (
        <p className="mt-3 flex items-center gap-1.5 text-xs font-bold text-chili-600">
          <AlertTriangle className="h-4 w-4" aria-hidden /> Not sent to the kitchen
        </p>
      )}
    </motion.li>
  );
}
