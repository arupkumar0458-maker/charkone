import { useState } from "react";
import { Banknote, Printer, ReceiptText, Smartphone } from "lucide-react";
import type { HydratedBill, PayMethod } from "@/types/domain";
import { SITE } from "@/constants/site";
import { STATUS_TEXT } from "@/features/billing/billing";
import { dateOf, money, pad2, prettyMobile, timeOf } from "@/utils/format";
import Dialog from "@/components/staff/ui/Dialog";
import Button from "@/components/ui/Button";
import { cn } from "@/utils/cn";

const esc = (s: string): string =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

const gstPct = Math.round(SITE.gstRate * 100);
const halfPct = gstPct / 2;

/**
 * Print-friendly invoice in its own document. The app-wide print CSS hides
 * #root, so printing the page itself would come out blank; a dedicated
 * window with only the bill always prints cleanly.
 */
export function printBill(b: HydratedBill): void {
  const rows = b.items
    .map(
      (l) =>
        `<tr><td>${esc(l.name)}${l.desc ? `<br><span class="muted">${esc(l.desc)}</span>` : ""}</td><td class="r">${l.qty}</td><td class="r">${money(l.unit)}</td><td class="r">${money(l.unit * l.qty)}</td></tr>`,
    )
    .join("");
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Bill ${esc(b.id)}</title>
<style>
  @page { size: A4; margin: 12mm; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #101D40; margin: 0; }
  .sheet { max-width: 420px; margin: 0 auto; }
  .head { text-align: center; border-bottom: 3px double #FFC629; padding-bottom: 10px; }
  .head img { height: 44px; }
  .head h1 { font-size: 20px; margin: 6px 0 2px; }
  .muted { color: #766B5D; font-size: 11px; }
  dl { display: grid; grid-template-columns: 1fr auto; gap: 3px 12px; font-size: 13px; margin: 12px 0; }
  dt { color: #766B5D; } dd { margin: 0; font-weight: bold; text-align: right; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { padding: 6px 4px; border-bottom: 1px solid #F1E3B8; text-align: left; }
  .r { text-align: right; white-space: nowrap; }
  .totals { margin-top: 10px; font-size: 13px; }
  .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
  .grand { font-size: 17px; font-weight: bold; border-top: 2px solid #101D40; margin-top: 6px; padding-top: 8px !important; }
  .status { text-align: center; font-weight: bold; letter-spacing: .04em; margin: 14px 0 4px; }
  .foot { text-align: center; color: #766B5D; font-size: 12px; margin-top: 10px; }
</style></head><body><div class="sheet">
  <div class="head">
    <img src="${window.location.origin}/images/logo.png" alt="">
    <h1>${esc(SITE.fullName)}</h1>
    <div class="muted">${esc(SITE.city)} · ${esc(SITE.phone)}</div>
    <div class="muted">${esc(SITE.tagline)}</div>
  </div>
  <dl>
    <dt>Bill no.</dt><dd>${esc(b.id)}</dd>
    <dt>Table</dt><dd>${pad2(b.table)}</dd>
    ${b.name ? `<dt>Customer</dt><dd>${esc(b.name)}${b.mobile ? ` · ${esc(prettyMobile(b.mobile))}` : ""}</dd>` : ""}
    <dt>Opened</dt><dd>${dateOf(b.createdAt)} · ${timeOf(b.createdAt)}</dd>
    <dt>Orders</dt><dd>${b.orders.map((o) => `#${esc(o.id)}`).join(", ")}</dd>
  </dl>
  <table><thead><tr><th>Item</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
  <div class="totals">
    <div><span>Subtotal</span><span>${money(b.sub)}</span></div>
    <div><span>CGST (${halfPct}%)</span><span>${money(b.cgst)}</span></div>
    <div><span>SGST (${halfPct}%)</span><span>${money(b.sgst)}</span></div>
    <div class="grand"><span>Grand Total</span><span>${money(b.total)}</span></div>
  </div>
  <p class="status">${b.status === "paid" ? `PAID by ${esc(b.payMethod ?? "")} · ${dateOf(b.paidAt || b.createdAt)} ${timeOf(b.paidAt)}` : esc(STATUS_TEXT[b.status]).toUpperCase()}</p>
  <p class="foot">Thank you for visiting ${esc(SITE.fullName)}!</p>
</div></body></html>`;

  const w = window.open("", "_blank", "width=520,height=720");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  w.focus();
  // Let the logo/paint settle before opening the print dialog.
  w.setTimeout(() => {
    w.print();
    w.close();
  }, 250);
}

interface Props {
  bill: HydratedBill | null;
  canTake: boolean;
  busy: boolean;
  onClose: () => void;
  onConfirm: (bill: HydratedBill, method: PayMethod) => void;
}

const STATUS_CLS: Record<HydratedBill["status"], string> = {
  open: "bg-saffron-100 text-saffron-600",
  counter: "bg-chili-50 text-chili-600",
  upi_pending: "bg-[#FFF0D9] text-[#C66A00]",
  paid: "bg-leaf-50 text-leaf-600",
};

/** Cashier invoice: restaurant header, bill info, itemized table, GST split, payment state. */
export default function CounterBillModal({ bill, canTake, busy, onClose, onConfirm }: Props) {
  const [submitting, setSubmitting] = useState(false);
  if (!bill) return null;
  const b = bill;
  const paid = b.status === "paid";
  const confirming = busy || submitting;
  /** Local duplicate-click guard for callers that don't track busy themselves. */
  const confirm = async (method: PayMethod) => {
    if (confirming) return;
    setSubmitting(true);
    try {
      await onConfirm(b, method);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Bill ${b.id.slice(3)}`}
      accent={paid ? "green" : b.status === "upi_pending" ? "amber" : "navy"}
      icon={<ReceiptText className="h-5 w-5" />}
      wide
      footer={
        <div className="flex flex-wrap gap-2">
          {paid ? (
            <span className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-leaf-50 px-4 text-sm font-extrabold text-leaf-700">
              Paid{b.payMethod ? ` · ${b.payMethod}` : ""} · {money(b.paidTotal ?? b.total)}
            </span>
          ) : canTake ? (
            <>
              <Button
                variant="success"
                className="min-h-12 flex-1"
                loading={confirming}
                disabled={confirming}
                onClick={() => void confirm("Cash")}
              >
                <Banknote className="h-4 w-4" aria-hidden /> Confirm Cash Received
              </Button>
              <Button
                variant="navy"
                className="min-h-12 flex-1"
                loading={confirming}
                disabled={confirming}
                onClick={() => void confirm("UPI")}
              >
                <Smartphone className="h-4 w-4" aria-hidden /> Confirm UPI Received
              </Button>
            </>
          ) : (
            <span className="inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-saffron-100 px-4 text-sm font-bold text-saffron-600">
              Cashier access required to confirm payment
            </span>
          )}
          <Button variant="outline" className="min-h-12 flex-1 sm:flex-none sm:px-6" onClick={() => printBill(b)}>
            <Printer className="h-4 w-4" aria-hidden /> Print Bill
          </Button>
        </div>
      }
    >
      <div className="rounded-2xl border border-dashed border-saffron-400 bg-white p-4 sm:p-5">
        <div className="border-b-2 border-double border-gold pb-3 text-center">
          <img src="/images/logo.png" alt={SITE.fullName} className="mx-auto h-12 w-auto" />
          <p className="mt-1 font-display text-lg font-bold text-navy">{SITE.fullName}</p>
          <p className="text-xs text-brown">
            {SITE.city} · {SITE.phone}
          </p>
          <p className="text-xs text-brown">{SITE.hours}</p>
        </div>

        <dl className="my-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
          <dt className="text-brown">Bill no.</dt>
          <dd className="text-right font-bold text-navy">{b.id}</dd>
          <dt className="text-brown">Table</dt>
          <dd className="text-right font-bold text-navy">{pad2(b.table)}</dd>
          <dt className="text-brown">Customer</dt>
          <dd className="text-right font-bold text-navy">
            {b.name ? `${b.name}${b.mobile ? ` · ${prettyMobile(b.mobile)}` : ""}` : "Walk-in"}
          </dd>
          <dt className="text-brown">Opened</dt>
          <dd className="text-right font-bold text-navy">
            {dateOf(b.createdAt)} · {timeOf(b.createdAt)}
          </dd>
          <dt className="text-brown">Orders</dt>
          <dd className="text-right font-bold text-navy">
            {b.orders.map((o) => `#${o.id}`).join(", ") || "—"}
          </dd>
          <dt className="text-brown">Payment status</dt>
          <dd className="text-right">
            <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold", STATUS_CLS[b.status])}>
              {STATUS_TEXT[b.status]}
            </span>
          </dd>
          {paid && (
            <>
              <dt className="text-brown">Paid by</dt>
              <dd className="text-right font-bold text-leaf-700">
                {b.payMethod} · {dateOf(b.paidAt || b.createdAt)} {timeOf(b.paidAt)}
              </dd>
            </>
          )}
          {b.status === "upi_pending" && (
            <>
              <dt className="text-brown">UPI claimed</dt>
              <dd className="text-right font-bold text-navy">
                {money(b.upiAmount ?? b.total)}
                {b.upiRef ? ` · ref ${b.upiRef}` : ""}
              </dd>
            </>
          )}
        </dl>

        {b.status === "upi_pending" && (
          <p className="mb-3 rounded-xl border border-dashed border-[#C66A00]/40 bg-[#FFF0D9] px-3 py-2 text-xs font-semibold text-[#7A4A00]">
            The customer says this UPI payment was made. A submission is not proof — check your UPI
            app for {money(b.upiAmount ?? b.total)} before confirming receipt.
          </p>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-80 text-sm">
            <thead>
              <tr className="border-y border-saffron-200 text-left text-[11px] uppercase tracking-wide text-brown">
                <th className="py-2 pr-2 font-bold">Item</th>
                <th className="px-2 py-2 text-right font-bold">Qty</th>
                <th className="px-2 py-2 text-right font-bold">Price</th>
                <th className="py-2 pl-2 text-right font-bold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {b.items.map((l, i) => (
                <tr key={i} className="border-b border-saffron-100 align-top">
                  <td className="py-2 pr-2 font-semibold text-navy">
                    {l.name}
                    {l.desc && <span className="block text-xs font-normal text-brown">{l.desc}</span>}
                    {l.note && <span className="block text-xs font-normal text-brown">“{l.note}”</span>}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-navy">{l.qty}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-navy">{money(l.unit)}</td>
                  <td className="whitespace-nowrap py-2 pl-2 text-right font-bold tabular-nums text-navy">
                    {money(l.unit * l.qty)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-3 space-y-1 text-sm">
          <p className="flex justify-between">
            <span className="text-brown">Subtotal</span>
            <b className="tabular-nums text-navy">{money(b.sub)}</b>
          </p>
          <p className="flex justify-between">
            <span className="text-brown">CGST ({halfPct}%)</span>
            <b className="tabular-nums text-navy">{money(b.cgst)}</b>
          </p>
          <p className="flex justify-between">
            <span className="text-brown">SGST ({halfPct}%)</span>
            <b className="tabular-nums text-navy">{money(b.sgst)}</b>
          </p>
          <p className="flex items-center justify-between rounded-xl bg-gold/25 px-3 py-2.5 text-base font-extrabold text-navy">
            <span>Grand Total</span>
            <span className="font-display tabular-nums">{money(b.total)}</span>
          </p>
        </div>

        <p className="mt-3 text-center text-xs text-brown">
          {paid
            ? `PAID by ${b.payMethod} · ${dateOf(b.paidAt || b.createdAt)} ${timeOf(b.paidAt)}`
            : STATUS_TEXT[b.status]}
          {" · "}Thank you for visiting {SITE.fullName}!
        </p>
      </div>
    </Dialog>
  );
}
