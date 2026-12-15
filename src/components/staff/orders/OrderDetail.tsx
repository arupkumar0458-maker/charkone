import type { Order } from "@/types/domain";
import { Clock, User } from "lucide-react";
import Dialog from "@/components/staff/ui/Dialog";
import { kitchenStage } from "@/features/orders/kitchen";
import { timeOf, pad2, money } from "@/utils/format";

export function OrderStageBadge({ order }: { order: Order }) {
  if (order.cancelledAt) {
    return (
      <span className="rounded-full bg-chili-50 px-2.5 py-1 text-xs font-bold text-chili-600">
        Cancelled
      </span>
    );
  }
  const stage = kitchenStage(order);
  const map = {
    new: "bg-sky-50 text-sky-600",
    preparing: "bg-amber-50 text-amber-700",
    ready: "bg-leaf-50 text-leaf-600",
    served: "bg-navy text-white",
  } as const;
  const text = {
    new: "New",
    preparing: "Preparing",
    ready: "Ready",
    served: "Served",
  } as const;
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold ${map[stage]}`}
    >
      {text[stage]}
    </span>
  );
}

export function OrderItems({ order }: { order: Order }) {
  return (
    <ul className="space-y-2">
      {order.items.map((l, i) => (
        <li
          key={i}
          className="rounded-xl border border-saffron-100 bg-ivory/60 p-3"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-bold text-navy">
              <span className="text-saffron-600">{l.qty}×</span> {l.name}
            </p>
            <span className="text-sm font-semibold text-navy">
              {money(l.unit * l.qty)}
            </span>
          </div>
          {l.desc && <p className="text-xs text-brown">{l.desc}</p>}
          {l.note && (
            <p className="mt-1 rounded-lg bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700">
              Note: {l.note}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

interface Props {
  order: Order | null;
  onClose: () => void;
  showContact: boolean;
}

export default function OrderDetail({ order, onClose, showContact }: Props) {
  if (!order) return null;
  const timeline = [
    { label: "Order received", at: order.createdAt },
    { label: "Preparing started", at: order.prepAt },
    { label: "Food ready", at: order.status >= 4 ? order.times[3] : undefined },
    { label: "Served", at: order.status >= 5 ? order.times[4] : undefined },
    { label: "Cancelled", at: order.cancelledAt },
  ].filter((t) => t.at);

  return (
    <Dialog
      open={!!order}
      onClose={onClose}
      title={`Order #${order.id}`}
      accent={
        order.cancelledAt
          ? "red"
          : kitchenStage(order) === "new"
            ? "blue"
            : kitchenStage(order) === "preparing"
              ? "amber"
              : kitchenStage(order) === "ready"
                ? "green"
                : "navy"
      }
      wide
      footer={
        <div className="flex items-center justify-between text-sm">
          <span className="font-semibold text-brown">Total</span>
          <span className="font-display text-xl font-bold text-navy">
            {money(order.total)}
          </span>
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <OrderStageBadge order={order} />
        <span className="rounded-full bg-navy/5 px-3 py-1 text-xs font-bold text-navy">
          Table {pad2(order.table)}
        </span>
        <span className="flex items-center gap-1 text-xs text-brown">
          <Clock className="h-3.5 w-3.5" /> {timeOf(order.createdAt)}
        </span>
        {showContact && order.name && (
          <span className="flex items-center gap-1 text-xs text-brown">
            <User className="h-3.5 w-3.5" /> {order.name}{" "}
            {order.mobile ? `· ${order.mobile}` : ""}
          </span>
        )}
      </div>

      <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-brown">
        Items
      </h3>
      <OrderItems order={order} />

      {order.cancelReason && (
        <p className="mt-3 rounded-xl bg-chili-50 p-3 text-sm font-semibold text-chili-600">
          Cancellation reason: {order.cancelReason}
          {order.cancelledBy ? ` · ${order.cancelledBy}` : ""}
        </p>
      )}

      <h3 className="mb-2 mt-5 text-sm font-bold uppercase tracking-wide text-brown">
        Timeline
      </h3>
      <ol className="space-y-2 border-l-2 border-saffron-200 pl-4">
        {timeline.map((t) => (
          <li key={t.label} className="relative">
            <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-gold ring-4 ring-white" />
            <p className="text-sm font-semibold text-navy">{t.label}</p>
            <p className="text-xs text-brown">{timeOf(t.at)}</p>
          </li>
        ))}
      </ol>
    </Dialog>
  );
}
