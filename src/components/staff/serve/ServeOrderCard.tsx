import { motion } from "motion/react";
import { AlertTriangle, CheckCheck, Clock, Eye, FileText } from "lucide-react";
import type { Order } from "@/types/domain";
import { kitchenStage } from "@/features/orders/kitchen";
import { classifyNote, NOTE_STYLE } from "@/features/kitchen/kitchenNotes";
import { minutesSince, pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import ClickSpark from "@/components/ClickSpark";

export interface ServeOrderCardProps {
  order: Order;
  now: number;
  busy?: boolean;
  canServe: boolean;
  showName?: boolean;
  onServe: () => void;
  onView: () => void;
}

function waitTone(mins: number): string {
  if (mins >= 20) return "bg-[#FCE8E8] text-[#B42318]";
  if (mins >= 12) return "bg-[#FFF0D9] text-[#C66A00]";
  return "bg-white/70 text-brown";
}

export default function ServeOrderCard({
  order,
  now,
  busy,
  canServe,
  showName,
  onServe,
  onView,
}: ServeOrderCardProps) {
  const stage = kitchenStage(order);
  const served = stage === "served";
  const readyAt = order.times[3];
  const servedAt = order.times[4];
  const hasAllergy = order.items.some(
    (l) => l.note.trim() && classifyNote(l.note) === "allergy",
  );
  const itemCount = order.items.reduce((n, l) => n + l.qty, 0);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={cn(
        "flex flex-col rounded-2xl border-2 p-4 shadow-soft",
        served
          ? "border-navy/15 bg-navy/[0.04]"
          : "border-[#198B4A]/35 bg-[#E4F7E9]/70",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-display text-lg font-bold leading-tight text-navy">
            #{order.id}
          </p>
          <p className="text-sm font-bold text-brown">TABLE {pad2(order.table)}</p>
          {showName && order.name && (
            <p className="mt-0.5 text-xs font-semibold text-brown">{order.name}</p>
          )}
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-wide",
            served ? "bg-navy text-white" : "bg-[#198B4A] text-white",
          )}
        >
          {served ? "SERVED" : "READY TO SERVE"}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        {readyAt && (
          <span className="flex items-center gap-1 text-brown">
            <Clock className="h-3.5 w-3.5" aria-hidden /> Ready{" "}
            {timeOf(readyAt)}
          </span>
        )}
        {!served && readyAt && (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold tabular-nums",
              waitTone(minutesSince(readyAt, now)),
            )}
            title="Waiting since the kitchen marked this ready"
          >
            Waiting {minutesSince(readyAt, now)} min
          </span>
        )}
        {served && servedAt && (
          <span className="font-semibold text-brown">
            Served {timeOf(servedAt)}
          </span>
        )}
        <span className="font-semibold text-brown">
          {itemCount} item{itemCount === 1 ? "" : "s"} · {order.items.length} dish-type
          {order.items.length === 1 ? "" : "s"}
        </span>
      </div>

      {hasAllergy && !served && (
        <p className="mt-2 flex items-center gap-2 rounded-xl border-2 border-[#B42318]/40 bg-[#FCE8E8] px-3 py-2 text-xs font-extrabold text-[#B42318]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
          Allergy note on this order — check View Details before serving
        </p>
      )}

      <ul className="mt-3 flex-1 space-y-1.5">
        {order.items.map((l, i) => {
          const kind = l.note.trim() ? classifyNote(l.note) : null;
          return (
            <li key={i} className="text-[15px] leading-snug text-navy">
              <span className="font-extrabold">{l.qty} ×</span>{" "}
              <span className="font-semibold">{l.name}</span>
              {l.desc && <span className="block pl-5 text-xs text-brown">{l.desc}</span>}
              {l.note && kind && (
                <span
                  className={cn(
                    "mt-1 inline-flex max-w-full items-start gap-1 rounded-lg px-2 py-1 text-xs font-semibold",
                    NOTE_STYLE[kind].chip,
                  )}
                >
                  <FileText className="mt-0.5 h-3 w-3 shrink-0" aria-hidden />
                  <span className="whitespace-pre-wrap break-words">{l.note}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {!served && order.items.length > 1 && (
        <p className="mt-2 text-xs font-semibold text-brown">
          The whole order is served together.
        </p>
      )}

      <div className="mt-4 space-y-2">
        {!served && canServe && (
          <ClickSpark className="w-full" sparkColor="#101D40" sparkRadius={18} sparkSize={7}>
            <motion.button
              onClick={onServe}
              disabled={busy}
              whileTap={{ scale: 0.98 }}
              aria-label={`Mark order ${order.id} served`}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy px-4 text-sm font-extrabold text-white shadow-[0_2px_10px_rgba(16,29,64,0.35)] transition hover:brightness-110 disabled:opacity-60"
            >
              <CheckCheck className="h-5 w-5" aria-hidden /> MARK SERVED
            </motion.button>
          </ClickSpark>
        )}
        <button
          onClick={onView}
          aria-label={`View details for order ${order.id}`}
          className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#E5F1FF] px-2 text-xs font-bold text-[#2563EB] transition hover:brightness-95"
        >
          <Eye className="h-4 w-4" aria-hidden /> View Details
        </button>
      </div>
    </motion.li>
  );
}
