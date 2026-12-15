import { useState, type FormEvent } from "react";
import { motion } from "motion/react";
import { Banknote, Gift, ReceiptText, Smartphone, User } from "lucide-react";
import type { HydratedBill, PayMethod } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { STAMPS_FOR_REWARD, STATUS_TEXT, STATUS_TONE, stampInfo } from "@/features/billing/billing";
import { paidAmount } from "@/features/staff/counter";
import { dateOf, minutesSince, money, pad2, prettyMobile, timeOf } from "@/utils/format";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { cn } from "@/utils/cn";

interface CardProps {
  bill: HydratedBill;
  canTake: boolean;
  busy: boolean;
  onView: (bill: HydratedBill) => void;
  onConfirm: (bill: HydratedBill, method: PayMethod) => void;
  onRejectUpi: (bill: HydratedBill) => void;
}

function AttachForm({ bill, onDone }: { bill: HydratedBill; onDone: () => void }) {
  const { attachCustomer, toast } = useStore();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [err, setErr] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = attachCustomer(bill.id, { name, mobile });
    if (!r.ok) return setErr(r.error);
    toast("Customer profile saved");
    onDone();
  };
  return (
    <form onSubmit={submit} noValidate className="mt-3 space-y-3 border-t border-dashed border-saffron-300 pt-3">
      <p className="text-xs text-chai-500">
        Walk-in customer. Enter name and mobile to create their profile; this bill and its history
        will be saved to it.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Mobile" inputMode="numeric" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))} />
        <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {err && (
        <p role="alert" className="text-sm font-semibold text-chili-600">
          {err}
        </p>
      )}
      <Button type="submit" variant="navy" className="w-full">
        Save customer
      </Button>
    </form>
  );
}

/**
 * One unpaid bill at the counter: items, GST split, total and the safe
 * payment-confirmation actions. Confirmation is disabled while a previous
 * confirm for this bill is still in flight (parent owns busyIds).
 */
export default function CounterBillCard({ bill: b, canTake, busy, onView, onConfirm, onRejectUpi }: CardProps) {
  const { accounts, redeemStamp, toast } = useStore();
  const acc = b.mobile ? accounts[b.mobile] : undefined;
  const st = acc ? stampInfo(acc) : null;
  const [attach, setAttach] = useState(false);
  const [method, setMethod] = useState<PayMethod>(b.payPref === "upi" ? "UPI" : "Cash");

  const hot = b.status === "counter" || b.status === "upi_pending";

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className={cn(
        "flex flex-col rounded-3xl border-2 bg-white p-4 shadow-soft sm:p-5",
        hot ? "border-gold ring-2 ring-gold/40" : "border-saffron-200",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-display text-xl font-bold text-navy">
            Table {pad2(b.table)}
            <span className="ml-2 text-sm font-semibold text-brown">Bill {b.id.slice(3)}</span>
          </p>
          <p className="mt-0.5 text-xs text-brown">
            {b.orders.length} {b.orders.length === 1 ? "order" : "orders"} · since {timeOf(b.createdAt)} (
            {minutesSince(b.createdAt)} min)
          </p>
        </div>
        <Badge tone={STATUS_TONE[b.status]}>{STATUS_TEXT[b.status]}</Badge>
      </div>

      <p className="mt-2 text-xs text-brown">
        Orders: {b.orders.map((o) => `#${o.id}`).join(", ") || "—"}
      </p>

      {b.mobile ? (
        <p className="mt-2 flex items-center gap-2 rounded-xl bg-ivory px-3 py-2 text-sm text-navy">
          <User className="h-4 w-4 shrink-0 text-brown" aria-hidden />
          <b className="truncate">{b.name}</b>
          <span className="shrink-0 text-brown">{prettyMobile(b.mobile)}</span>
        </p>
      ) : (
        <p className="mt-2 text-sm text-brown">Walk-in (no name / number)</p>
      )}

      {st && b.mobile &&
        (st.ready ? (
          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-leaf-50 p-2 text-xs font-bold text-leaf-700">
            <span className="flex items-center gap-1.5">
              <Gift className="h-4 w-4" aria-hidden /> Stamp card full: free chai due
            </span>
            <Button
              variant="success"
              className="min-h-9 shrink-0 px-3 py-1 text-xs"
              onClick={() => {
                redeemStamp(b.mobile as string);
                toast("Free chai marked as given");
              }}
            >
              Free chai given
            </Button>
          </div>
        ) : (
          <p className="mt-1 text-xs text-brown">
            Stamp card {st.stamps}/{STAMPS_FOR_REWARD}
          </p>
        ))}

      <ul className="scrollable-content my-3 max-h-44 space-y-1 overflow-y-auto pr-1 text-sm">
        {b.items.map((l, i) => (
          <li key={i} className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 text-navy">
              <b>{l.qty}×</b> {l.name}
              {l.desc && <span className="text-brown"> ({l.desc})</span>}
            </span>
            <span className="shrink-0 tabular-nums text-navy">{money(l.unit * l.qty)}</span>
          </li>
        ))}
      </ul>

      <div className="space-y-1 border-t border-dashed border-saffron-300 pt-2 text-sm">
        <p className="flex justify-between">
          <span className="text-brown">Subtotal</span>
          <span className="tabular-nums text-navy">{money(b.sub)}</span>
        </p>
        <p className="flex justify-between">
          <span className="text-brown">GST</span>
          <span className="tabular-nums text-navy">{money(b.gst)}</span>
        </p>
        <p className="flex items-center justify-between text-lg font-bold">
          <span className="text-navy">Grand Total</span>
          <span className="font-display tabular-nums text-leaf-700">{money(b.total)}</span>
        </p>
      </div>

      {b.status === "upi_pending" && (
        <p className="mt-3 rounded-xl border border-dashed border-[#C66A00]/40 bg-[#FFF0D9] p-3 text-xs font-semibold text-[#7A4A00]">
          Customer says they paid <b>{money(b.upiAmount ?? b.total)}</b> by UPI
          {b.upiRef ? ` · ref ${b.upiRef}` : ""} at {timeOf(b.upiAt)}.
          <span className="mt-1 block font-bold">
            A UPI submission is not proof of payment — verify it in your UPI app first.
          </span>
        </p>
      )}
      {b.status === "counter" && (
        <p className="mt-3 rounded-xl bg-chili-50 p-3 text-xs font-semibold text-chili-600">
          Customer is coming to pay at the counter{ b.counterAt ? ` · since ${timeOf(b.counterAt)}` : ""}.
          Verify the amount on the bill, then confirm receipt.
        </p>
      )}
      {b.status === "open" && b.payPref === "upi" && (
        <p className="mt-3 rounded-xl bg-[#F3ECFC] p-3 text-xs font-semibold text-[#7042A0]">
          Customer chose UPI payment but has not submitted a UPI reference yet.
        </p>
      )}

      <div className="mt-4 space-y-2">
        {canTake ? (
          b.status === "upi_pending" ? (
            <div className="flex gap-2">
              <Button
                variant="success"
                className="min-h-12 flex-1"
                loading={busy}
                disabled={busy}
                onClick={() => onConfirm(b, "UPI")}
              >
                <Smartphone className="h-4 w-4" aria-hidden />
                {busy ? "Confirming…" : "Confirm UPI Received"}
              </Button>
              <Button variant="danger" className="min-h-12 flex-1" disabled={busy} onClick={() => onRejectUpi(b)}>
                Not received
              </Button>
            </div>
          ) : b.status === "counter" ? (
            <div className="flex gap-2">
              <Button
                variant="success"
                className="min-h-12 flex-1"
                loading={busy}
                disabled={busy}
                onClick={() => onConfirm(b, "Cash")}
              >
                <Banknote className="h-4 w-4" aria-hidden />
                {busy ? "Confirming…" : "Confirm Cash Received"}
              </Button>
              <Button
                variant="navy"
                className="min-h-12 flex-1"
                loading={busy}
                disabled={busy}
                onClick={() => onConfirm(b, "UPI")}
              >
                <Smartphone className="h-4 w-4" aria-hidden /> UPI Received
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              <div className="grid shrink-0 grid-cols-2 rounded-full border-2 border-saffron-200 bg-white p-1" role="group" aria-label="Payment received as">
                {(["Cash", "UPI"] as PayMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={method === m}
                    onClick={() => setMethod(m)}
                    disabled={busy}
                    className={cn(
                      "min-h-10 rounded-full px-3 text-xs font-extrabold transition-colors",
                      method === m ? "bg-leaf-600 text-white" : "text-brown hover:text-navy",
                    )}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <Button
                variant="success"
                className="min-h-12 flex-1"
                loading={busy}
                disabled={busy}
                onClick={() => onConfirm(b, method)}
              >
                {busy ? "Confirming…" : "Received · Close Bill"}
              </Button>
            </div>
          )
        ) : (
          <p className="rounded-xl bg-saffron-100 px-3 py-2 text-center text-xs font-bold text-saffron-600">
            Only cashier / staff can confirm payment.
          </p>
        )}

        <div className="flex gap-2">
          <Button variant="outline" className="min-h-11 flex-1" onClick={() => onView(b)}>
            <ReceiptText className="h-4 w-4" aria-hidden /> View Bill
          </Button>
          {!b.mobile && !attach && (
            <Button variant="outline" className="min-h-11 flex-1" onClick={() => setAttach(true)}>
              Add customer
            </Button>
          )}
        </div>
      </div>

      {attach && !b.mobile && <AttachForm bill={b} onDone={() => setAttach(false)} />}
    </motion.li>
  );
}

/** Read-only row for a settled bill in Completed Payments. */
export function CompletedBillRow({
  bill: b,
  onView,
}: {
  bill: HydratedBill;
  onView: (bill: HydratedBill) => void;
}) {
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="flex flex-wrap items-center gap-3 rounded-2xl border border-leaf-600/20 bg-white px-4 py-3 shadow-soft"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-leaf-50 text-leaf-700" aria-hidden>
        {b.payMethod === "UPI" ? <Smartphone className="h-5 w-5" /> : <Banknote className="h-5 w-5" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-navy">
          Bill {b.id.slice(3)} · Table {pad2(b.table)} · {money(paidAmount(b))}
        </p>
        <p className="truncate text-xs text-brown">
          {b.name || "Walk-in"} · {b.payMethod ?? "—"} · {dateOf(b.paidAt || b.createdAt)} {timeOf(b.paidAt)}
          {" · "}
          {b.orders.length} {b.orders.length === 1 ? "order" : "orders"}
        </p>
      </div>
      <Badge tone="green">PAID</Badge>
      <Button variant="ghost" className="min-h-10 shrink-0 px-3" onClick={() => onView(b)}>
        <ReceiptText className="h-4 w-4" aria-hidden /> View Bill
      </Button>
    </motion.li>
  );
}
