import {
  AlertTriangle,
  CheckCheck,
  CheckCircle2,
  ConciergeBell,
} from "lucide-react";
import type { Order, ServiceRequest, ServiceType } from "@/types/domain";
import Dialog, { type DialogAccent } from "@/components/staff/ui/Dialog";
import ClickSpark from "@/components/ClickSpark";
import {
  isOpenRequest,
  NEXT_SERVICE_ACTION,
  SERVICE_LABEL,
  SERVICE_STATUS_TEXT,
} from "@/features/service/requests";
import { pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import { REQUEST_TONE } from "./ServeRequestCard";

export type ServeDialog =
  | { kind: "serve-confirm"; order: Order }
  | { kind: "order-success"; order: Order }
  | { kind: "request"; request: ServiceRequest; urgent: boolean }
  | { kind: "request-success"; request: ServiceRequest }
  | { kind: "error"; message: string; retry?: () => void };

interface Props {
  dialog: ServeDialog | null;
  busy: boolean;
  canManage: boolean;
  onClose: () => void;
  onServeConfirm: (order: Order) => void;
  onRequestAdvance: (request: ServiceRequest) => void;
}

const TYPE_ACCENT: Record<ServiceType, DialogAccent> = {
  waiter: "blue",
  water: "blue",
  plate: "violet",
  cutlery: "violet",
  bill: "amber",
  other: "neutral",
};

const TYPE_BUTTON: Record<ServiceType, string> = {
  waiter: "bg-[#2563EB] text-white",
  water: "bg-[#2563EB] text-white",
  plate: "bg-[#7042A0] text-white",
  cutlery: "bg-[#7042A0] text-white",
  bill: "bg-[#F9A23A] text-[#101D40]",
  other: "bg-navy text-white",
};

export default function ServeDialogs({
  dialog,
  busy,
  canManage,
  onClose,
  onServeConfirm,
  onRequestAdvance,
}: Props) {
  if (!dialog) return null;

  if (dialog.kind === "error") {
    return (
      <Dialog
        open
        onClose={onClose}
        title="Action failed"
        accent="red"
        icon={<AlertTriangle className="h-5 w-5" />}
        footer={
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="min-h-11 flex-1 rounded-xl border-2 border-saffron-200 bg-white text-sm font-bold text-navy"
            >
              Close
            </button>
            {dialog.retry && (
              <button
                onClick={() => {
                  const retry = dialog.retry;
                  onClose();
                  retry?.();
                }}
                className="min-h-11 flex-1 rounded-xl bg-navy text-sm font-bold text-white"
              >
                Retry
              </button>
            )}
          </div>
        }
      >
        <p className="text-sm font-semibold text-chili-600">{dialog.message}</p>
        <p className="mt-2 text-xs text-brown">Nothing has been changed.</p>
      </Dialog>
    );
  }

  if (dialog.kind === "order-success") {
    return (
      <Dialog
        open
        onClose={onClose}
        title="Order served"
        accent="green"
        icon={<CheckCheck className="h-5 w-5" />}
        footer={
          <button
            onClick={onClose}
            className="min-h-11 w-full rounded-xl bg-[#198B4A] text-sm font-bold text-white"
          >
            Done
          </button>
        }
      >
        <p className="text-sm font-semibold text-navy">
          Order #{dialog.order.id} · Table {pad2(dialog.order.table)}
        </p>
        <p className="mt-1 text-sm text-brown">
          Marked <span className="font-bold text-[#168447]">SERVED</span> after
          the database confirmed. The bill is unchanged — payment stays with
          the cashier.
        </p>
      </Dialog>
    );
  }

  if (dialog.kind === "request-success") {
    const r = dialog.request;
    return (
      <Dialog
        open
        onClose={onClose}
        title="Request updated"
        accent="green"
        icon={<CheckCircle2 className="h-5 w-5" />}
        footer={
          <button
            onClick={onClose}
            className="min-h-11 w-full rounded-xl bg-[#198B4A] text-sm font-bold text-white"
          >
            Done
          </button>
        }
      >
        <p className="text-sm font-semibold text-navy">
          {SERVICE_LABEL[r.type]} · Table {pad2(r.table)}
        </p>
        <p className="mt-1 text-sm text-brown">
          The database confirmed the update. The customer can see the new
          status where their screen supports it.
        </p>
      </Dialog>
    );
  }

  if (dialog.kind === "request") {
    const r = dialog.request;
    const open = isOpenRequest(r);
    const nextLabel = r.status === "completed" ? "" : NEXT_SERVICE_ACTION[r.status];
    const tone = REQUEST_TONE[r.type];
    const Icon = tone.icon;
    return (
      <Dialog
        open
        onClose={onClose}
        title={`${SERVICE_LABEL[r.type]}${dialog.urgent ? " — Urgent" : ""}`}
        accent={dialog.urgent ? "red" : TYPE_ACCENT[r.type]}
        icon={dialog.urgent ? <AlertTriangle className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
        footer={
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="min-h-11 flex-1 rounded-xl border-2 border-saffron-200 bg-white text-sm font-bold text-navy"
            >
              Close
            </button>
            {open && canManage && (
              <ClickSpark
                className="flex-1"
                sparkColor={tone.spark}
                sparkRadius={16}
                sparkSize={7}
              >
                <button
                  onClick={() => onRequestAdvance(r)}
                  disabled={busy}
                  className={cn(
                    "min-h-11 w-full rounded-xl text-sm font-extrabold disabled:opacity-60",
                    TYPE_BUTTON[r.type],
                  )}
                >
                  {busy ? "Please wait…" : nextLabel}
                </button>
              </ClickSpark>
            )}
          </div>
        }
      >
        <p className="font-display text-lg font-bold text-navy">
          Table {pad2(r.table)} · #{r.id}
        </p>
        <p className="mt-1 text-sm text-brown">
          Requested {timeOf(r.createdAt)} · Status:{" "}
          <span className="font-bold text-navy">
            {SERVICE_STATUS_TEXT[r.status]}
          </span>
          {r.staff ? ` · With ${r.staff}` : ""}
          {r.completedAt ? ` · Completed ${timeOf(r.completedAt)}` : ""}
        </p>
        {r.type === "bill" && (
          <p className="mt-3 rounded-xl bg-[#FFF0D9] px-3 py-2 text-sm font-bold text-[#7A4A00]">
            Customer has requested the bill. Acknowledging here does not create
            or change the bill — the cashier handles payment.
          </p>
        )}
        {r.note ? (
          <p className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-ivory/70 px-3 py-2.5 text-[15px] font-semibold leading-relaxed text-navy">
            {r.note}
          </p>
        ) : (
          <p className="mt-3 text-sm text-brown">No message from the customer.</p>
        )}
      </Dialog>
    );
  }

  const order = dialog.order;
  return (
    <Dialog
      open
      onClose={onClose}
      title="Mark order served?"
      accent="navy"
      icon={<ConciergeBell className="h-5 w-5" />}
      footer={
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="min-h-11 flex-1 rounded-xl border-2 border-saffron-200 bg-white text-sm font-bold text-navy"
          >
            Cancel
          </button>
          <ClickSpark
            className="flex-1"
            sparkColor="#101D40"
            sparkRadius={16}
            sparkSize={7}
          >
            <button
              onClick={() => onServeConfirm(order)}
              disabled={busy}
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-navy text-sm font-extrabold text-white disabled:opacity-60"
            >
              <CheckCheck className="h-4 w-4" aria-hidden />
              {busy ? "Please wait…" : "Confirm Served"}
            </button>
          </ClickSpark>
        </div>
      }
    >
      <p className="text-sm text-brown">
        Have you delivered all items in this order to the customer?
      </p>
      <p className="mt-3 font-display text-lg font-bold text-navy">
        #{order.id} · Table {pad2(order.table)}
      </p>
      <ul className="mt-2 space-y-1 text-sm">
        {order.items.map((l, i) => (
          <li key={i} className="text-navy">
            <b>{l.qty}×</b> {l.name}
            {l.desc && <span className="text-brown"> · {l.desc}</span>}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs font-semibold text-brown">
        The whole order is served together. This does not mark the bill paid.
      </p>
    </Dialog>
  );
}
