import { useState } from "react";
import {
  AlertTriangle,
  ClipboardList,
  FileText,
  NotebookPen,
} from "lucide-react";
import type { Order } from "@/types/domain";
import Dialog from "@/components/staff/ui/Dialog";
import { kitchenStage } from "@/features/orders/kitchen";
import {
  classifyNote,
  durationLabel,
  NOTE_LABEL,
  NOTE_STYLE,
} from "@/features/kitchen/kitchenNotes";
import { pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";

export type KitchenDialog =
  | { kind: "details"; order: Order }
  | { kind: "notes"; order: Order }
  | { kind: "allergy"; order: Order }
  | { kind: "cancel"; order: Order };

interface Props {
  dialog: KitchenDialog | null;
  busy: boolean;
  onClose: () => void;
  onCancelConfirm: (order: Order, reason: string) => void;
}

/** Timeline from real backend timestamps only; missing stages are not shown. */
function OrderTimeline({ order }: { order: Order }) {
  const steps: { label: string; at?: string; from?: string }[] = [
    { label: "Order received", at: order.createdAt },
    {
      label: "Preparation started",
      at: order.prepAt,
      from: order.prepAt ? order.createdAt : undefined,
    },
    {
      label: "Food marked ready",
      at: order.status >= 4 ? order.times[3] : undefined,
      from: order.status >= 4 && order.prepAt ? order.prepAt : undefined,
    },
    {
      label: "Served (read-only)",
      at: order.status >= 5 ? order.times[4] : undefined,
      from: order.status >= 5 && order.times[3] ? order.times[3] : undefined,
    },
  ];
  const shown = steps.filter((s) => s.at);
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-brown">
        Order timeline
      </h3>
      <ol className="space-y-2.5 border-l-2 border-saffron-200 pl-4">
        {shown.map((s) => (
          <li key={s.label} className="relative">
            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-gold ring-4 ring-white" />
            <p className="text-sm font-semibold text-navy">
              {s.label}{" "}
              <span className="font-normal text-brown">
                · {timeOf(s.at)}
                {s.from && s.at ? ` · ${durationLabel(s.from, s.at)} after previous step` : ""}
              </span>
            </p>
          </li>
        ))}
        {order.cancelledAt && (
          <li className="relative">
            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-chili-600 ring-4 ring-white" />
            <p className="text-sm font-semibold text-chili-600">
              Cancelled · {timeOf(order.cancelledAt)}
              {order.cancelReason ? ` — ${order.cancelReason}` : ""}
            </p>
          </li>
        )}
      </ol>
    </div>
  );
}

function KitchenItems({ order }: { order: Order }) {
  return (
    <ul className="space-y-2">
      {order.items.map((l, i) => {
        const kind = l.note.trim() ? classifyNote(l.note) : null;
        return (
          <li
            key={i}
            className="rounded-xl border border-saffron-100 bg-ivory/60 p-3"
          >
            <p className="text-sm font-bold text-navy">
              <span className="text-saffron-600">{l.qty}×</span> {l.name}
            </p>
            {l.desc && <p className="text-xs text-brown">{l.desc}</p>}
            {l.note && kind && (
              <p
                className={cn(
                  "mt-1.5 whitespace-pre-wrap break-words rounded-lg px-2 py-1.5 text-[13px] font-semibold leading-relaxed",
                  NOTE_STYLE[kind].box,
                )}
              >
                {NOTE_LABEL[kind]}: {l.note}
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function CancelDialog({
  order,
  busy,
  onClose,
  onConfirm,
}: {
  order: Order;
  busy: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <Dialog
      open
      onClose={onClose}
      title="Cancel this order?"
      accent="red"
      icon={<AlertTriangle className="h-5 w-5" />}
      footer={
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="min-h-11 flex-1 rounded-xl border-2 border-saffron-200 bg-white text-sm font-bold text-navy"
          >
            Keep order
          </button>
          <button
            onClick={() => reason.trim() && onConfirm(reason)}
            disabled={busy || !reason.trim()}
            className="min-h-11 flex-1 rounded-xl bg-[#B42318] text-sm font-bold text-white disabled:opacity-50"
          >
            {busy ? "Cancelling…" : "Cancel Order"}
          </button>
        </div>
      }
    >
      <p className="text-sm text-brown">
        Cancellation is a significant action. The order is kept for audit
        history and will not be sent to the kitchen.
      </p>
      <p className="mt-2 text-sm font-bold text-navy">
        #{order.id} · Table {pad2(order.table)}
      </p>
      <label className="mt-4 block">
        <span className="mb-1 block text-sm font-bold text-navy">Reason</span>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={200}
          rows={3}
          className="field"
          placeholder="e.g. Customer changed their mind, item unavailable…"
        />
      </label>
    </Dialog>
  );
}

export default function KitchenDialogs({
  dialog,
  busy,
  onClose,
  onCancelConfirm,
}: Props) {
  if (!dialog) return null;

  if (dialog.kind === "details") {
    const stage = dialog.order.cancelledAt
      ? "cancelled"
      : kitchenStage(dialog.order);
    return (
      <Dialog
        open
        onClose={onClose}
        title={`Order #${dialog.order.id}`}
        accent={
          stage === "new"
            ? "blue"
            : stage === "preparing"
              ? "amber"
              : stage === "ready"
                ? "green"
                : stage === "cancelled"
                  ? "red"
                  : "navy"
        }
        icon={<ClipboardList className="h-5 w-5" />}
        wide
      >
        <p className="mb-3 text-sm font-bold text-brown">
          TABLE {pad2(dialog.order.table)} · Received{" "}
          {timeOf(dialog.order.createdAt)} ·{" "}
          {dialog.order.items.reduce((n, l) => n + l.qty, 0)} items
        </p>
        <KitchenItems order={dialog.order} />
        <div className="mt-5">
          <OrderTimeline order={dialog.order} />
        </div>
      </Dialog>
    );
  }

  if (dialog.kind === "notes" || dialog.kind === "allergy") {
    const allergyNotes = dialog.order.items.filter(
      (l) => l.note.trim() && classifyNote(l.note) === "allergy",
    );
    const otherNotes = dialog.order.items.filter(
      (l) => l.note.trim() && classifyNote(l.note) !== "allergy",
    );
    const isAllergy = dialog.kind === "allergy";
    return (
      <Dialog
        open
        onClose={onClose}
        title={isAllergy ? "Allergy Warning" : "Special Instructions"}
        accent={isAllergy ? "red" : "violet"}
        icon={
          isAllergy ? (
            <AlertTriangle className="h-5 w-5" />
          ) : (
            <NotebookPen className="h-5 w-5" />
          )
        }
        wide
      >
        <p className="mb-3 text-sm font-bold text-brown">
          #{dialog.order.id} · TABLE {pad2(dialog.order.table)}
        </p>
        {allergyNotes.length > 0 && (
          <div className="mb-3 rounded-2xl border-2 border-[#B42318]/40 bg-[#FCE8E8] p-3">
            <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#B42318]">
              <AlertTriangle className="h-4 w-4" aria-hidden /> Allergy
              warning — exactly as the customer wrote it
            </p>
            <ul className="mt-2 space-y-2">
              {allergyNotes.map((l, i) => (
                <li
                  key={i}
                  className="rounded-xl bg-white/70 p-3 text-[#B42318]"
                >
                  <p className="text-sm font-bold">
                    {l.qty}× {l.name}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap break-words text-[15px] font-bold leading-relaxed">
                    {l.note}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!isAllergy &&
          (otherNotes.length === 0 ? (
            <p className="text-sm text-brown">
              {allergyNotes.length
                ? "No other special instructions for this order."
                : "No special instructions for this order."}
            </p>
          ) : (
            <ul className="space-y-2">
              {otherNotes.map((l, i) => {
                const kind = classifyNote(l.note);
                return (
                  <li
                    key={i}
                    className={cn(
                      "rounded-xl border p-3",
                      NOTE_STYLE[kind].box,
                    )}
                  >
                    <p className="text-sm font-bold text-navy">
                      {l.qty}× {l.name}
                    </p>
                    <p className="mt-0.5 text-[11px] font-extrabold uppercase tracking-wide opacity-80">
                      {NOTE_LABEL[kind]}
                    </p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-[15px] font-semibold leading-relaxed">
                      {l.note}
                    </p>
                  </li>
                );
              })}
            </ul>
          ))}
        {isAllergy && allergyNotes.length === 0 && (
          <p className="text-sm text-brown">
            No allergy note was written for this order.
          </p>
        )}
        <p className="mt-3 flex items-center gap-1 text-xs text-brown">
          <FileText className="h-3.5 w-3.5" aria-hidden /> Original customer
          instructions are shown word for word.
        </p>
      </Dialog>
    );
  }

  if (dialog.kind === "cancel") {
    return (
      <CancelDialog
        order={dialog.order}
        busy={busy}
        onClose={onClose}
        onConfirm={(reason) => onCancelConfirm(dialog.order, reason)}
      />
    );
  }

  return null;
}
