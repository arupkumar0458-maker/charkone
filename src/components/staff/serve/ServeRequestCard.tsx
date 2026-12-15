import { motion } from "motion/react";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  Clock,
  ConciergeBell,
  Eye,
  GlassWater,
  MessageCircle,
  ReceiptText,
  Utensils,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import type { ServiceRequest, ServiceType } from "@/types/domain";
import {
  isOpenRequest,
  NEXT_SERVICE_ACTION,
  SERVICE_LABEL,
  SERVICE_STATUS_TEXT,
} from "@/features/service/requests";
import { minutesSince, pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";

/** Long-waiting threshold already used across the Staff Panel (features/staff/activity.ts). */
export const REQUEST_URGENT_MIN = 15;

export const isUrgentRequest = (r: ServiceRequest, now: number): boolean =>
  isOpenRequest(r) && minutesSince(r.createdAt, now) >= REQUEST_URGENT_MIN;

export const REQUEST_TONE: Record<
  ServiceType,
  { icon: LucideIcon; chip: string; button: string; spark: string }
> = {
  waiter: {
    icon: ConciergeBell,
    chip: "bg-[#E5F1FF] text-[#2563EB]",
    button: "bg-[#2563EB] text-white",
    spark: "#2563EB",
  },
  water: {
    icon: GlassWater,
    chip: "bg-[#E5F1FF] text-[#2563EB]",
    button: "bg-[#2563EB] text-white",
    spark: "#2563EB",
  },
  plate: {
    icon: UtensilsCrossed,
    chip: "bg-[#F3ECFC] text-[#7042A0]",
    button: "bg-[#7042A0] text-white",
    spark: "#7042A0",
  },
  cutlery: {
    icon: Utensils,
    chip: "bg-[#F3ECFC] text-[#7042A0]",
    button: "bg-[#7042A0] text-white",
    spark: "#7042A0",
  },
  bill: {
    icon: ReceiptText,
    chip: "bg-[#FFF0D9] text-[#7A4A00]",
    button: "bg-[#F9A23A] text-[#101D40]",
    spark: "#F9A23A",
  },
  other: {
    icon: MessageCircle,
    chip: "bg-saffron-100 text-brown",
    button: "bg-navy text-white",
    spark: "#101D40",
  },
};

function waitTone(mins: number): string {
  if (mins >= REQUEST_URGENT_MIN) return "bg-[#FCE8E8] text-[#B42318]";
  if (mins >= 12) return "bg-[#FFF0D9] text-[#C66A00]";
  return "bg-white/70 text-brown";
}

interface Props {
  request: ServiceRequest;
  now: number;
  busy?: boolean;
  canManage: boolean;
  onAdvance: () => void;
  onView: () => void;
}

export default function ServeRequestCard({
  request,
  now,
  busy,
  canManage,
  onAdvance,
  onView,
}: Props) {
  const tone = REQUEST_TONE[request.type];
  const Icon = tone.icon;
  const open = isOpenRequest(request);
  const urgent = isUrgentRequest(request, now);
  const waitingMins = minutesSince(request.createdAt, now);

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={cn(
        "flex flex-col rounded-2xl border-2 p-4 shadow-soft",
        urgent
          ? "border-[#B42318]/45 bg-[#FCE8E8]/60"
          : open
            ? "border-saffron-200 bg-white"
            : "border-navy/10 bg-navy/[0.03] opacity-75",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", tone.chip)}>
            <Icon className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-display text-base font-bold leading-tight text-navy">
              {SERVICE_LABEL[request.type]}
            </p>
            <p className="text-xs font-bold text-brown">
              TABLE {pad2(request.table)} · #{request.id}
            </p>
          </div>
        </div>
        {urgent ? (
          <span className="flex items-center gap-1 rounded-full bg-[#B42318] px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-white">
            <AlertTriangle className="h-3 w-3" aria-hidden /> URGENT
          </span>
        ) : (
          <span
            className={cn(
              "rounded-full px-2.5 py-1 text-[11px] font-extrabold tracking-wide",
              open ? "bg-saffron-100 text-chai-700" : "bg-[#E4F7E9] text-[#168447]",
            )}
          >
            {SERVICE_STATUS_TEXT[request.status].toUpperCase()}
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="flex items-center gap-1 text-brown">
          <Clock className="h-3.5 w-3.5" aria-hidden /> {timeOf(request.createdAt)}
        </span>
        {open ? (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold tabular-nums",
              waitTone(waitingMins),
            )}
          >
            Waiting {waitingMins} min
          </span>
        ) : (
          request.completedAt && (
            <span className="font-semibold text-[#168447]">
              Completed {timeOf(request.completedAt)}
            </span>
          )
        )}
        {open && request.staff && (
          <span className="font-semibold text-brown">With {request.staff}</span>
        )}
      </div>

      {request.note ? (
        <p className="mt-3 flex-1 whitespace-pre-wrap break-words rounded-xl bg-ivory/70 px-3 py-2 text-sm font-semibold leading-relaxed text-navy">
          {request.note}
        </p>
      ) : (
        <p className="mt-3 flex-1 text-sm text-brown">
          {request.type === "bill"
            ? "Customer has requested the bill."
            : "No message from the customer."}
        </p>
      )}

      <div className="mt-4 flex gap-2">
        {open && canManage && request.status !== "completed" && (
          <button
            onClick={onAdvance}
            disabled={busy}
            aria-label={`${NEXT_SERVICE_ACTION[request.status]} — ${SERVICE_LABEL[request.type]} for table ${pad2(request.table)}`}
            className={cn(
              "flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition hover:brightness-105 active:scale-[0.98] disabled:opacity-60",
              tone.button,
            )}
          >
            {request.status === "in_progress" ? (
              <CheckCheck className="h-4 w-4" aria-hidden />
            ) : (
              <Bell className="h-4 w-4" aria-hidden />
            )}
            {NEXT_SERVICE_ACTION[request.status]}
          </button>
        )}
        <button
          onClick={onView}
          aria-label={`View details for request ${request.id}`}
          className={cn(
            "flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-[#E5F1FF] px-3 text-xs font-bold text-[#2563EB] transition hover:brightness-95",
            open && canManage ? "" : "flex-1",
          )}
        >
          <Eye className="h-4 w-4" aria-hidden /> Details
        </button>
      </div>
    </motion.li>
  );
}
