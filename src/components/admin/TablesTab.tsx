import { useMemo, useState } from "react";
import QRCode from "qrcode";
import { Download, Eye, History, Printer, QrCode, ReceiptText } from "lucide-react";
import type { HydratedBill } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { SITE } from "@/constants/site";
import { isUnpaid, STATUS_TEXT } from "@/features/billing/billing";
import { tableOverview, TABLE_TONE_CLS } from "@/features/staff/counter";
import { dateOf, money, pad2, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import QRImage from "@/components/ui/QRImage";
import Dialog from "@/components/staff/ui/Dialog";
import CounterBillModal from "@/components/staff/counter/CounterBillModal";
import { Panel } from "./ui";

const esc = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

function download(name: string, url: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function downloadQrPng(text: string, n: number) {
  const url = await QRCode.toDataURL(text, { margin: 2, width: 640, color: { dark: "#0F1B3D", light: "#ffffff" } });
  download(`restocafe-table-${n}-qr.png`, url);
}

function printQr(text: string, n: number) {
  const w = window.open("", "_blank", "width=420,height=560");
  if (!w) return;
  w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Table ${n} QR</title>
<style>body{font-family:Georgia,serif;text-align:center;color:#101D40;margin:24px}img{width:260px;height:260px}.t{font-size:28px;font-weight:bold;margin-top:10px}.s{color:#766B5D;font-size:13px;margin-top:4px}</style>
</head><body><div class="t">${esc(SITE.fullName)}</div><div class="s">Scan to open the menu · Table ${pad2(n)}</div>
<img id="q" alt="QR code for table ${n}"><div class="t">Table ${pad2(n)}</div><div class="s">${esc(text)}</div></body></html>`);
  w.document.close();
  QRCode.toDataURL(text, { margin: 1, width: 520, color: { dark: "#0F1B3D", light: "#ffffff" } }).then((url) => {
    const img = w.document.getElementById("q") as HTMLImageElement | null;
    if (img) img.src = url;
    w.setTimeout(() => {
      w.print();
      w.close();
    }, 200);
  });
}

export default function TablesTab() {
  const { tables, bills, orders, toast, settleBill } = useStore();
  const [base, setBase] = useState(typeof window !== "undefined" ? window.location.origin : "");
  const [newN, setNewN] = useState("");
  const [extra, setExtra] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem("rc2.adminExtraTables");
      const arr = raw ? (JSON.parse(raw) as number[]) : [];
      return Array.isArray(arr) ? arr.filter((n) => Number.isInteger(n) && n > 0) : [];
    } catch {
      return [];
    }
  });
  const [qrFor, setQrFor] = useState<number | null>(null);
  const [historyFor, setHistoryFor] = useState<number | null>(null);
  const [billId, setBillId] = useState<string | null>(null);

  const clean = base.trim().replace(/\/$/, "");
  const urlFor = (n: number) => `${clean || "https://your-restaurant-domain"}${clean ? "" : ""}/t/${n}`;

  const tableNumbers = useMemo(() => {
    const set = new Set<number>(extra);
    for (let n = 1; n <= SITE.tables; n++) set.add(n);
    for (const o of orders) set.add(o.table);
    for (const b of bills) set.add(b.table);
    return [...set].sort((a, b) => a - b);
  }, [extra, orders, bills]);

  const addTable = () => {
    const n = Number(newN);
    if (!Number.isInteger(n) || n < 1 || n > 999) {
      toast("Enter a table number between 1 and 999");
      return;
    }
    if (tableNumbers.includes(n)) {
      toast(`Table ${pad2(n)} already exists`);
      setQrFor(n);
      return;
    }
    const next = [...extra, n].sort((a, b) => a - b);
    setExtra(next);
    try {
      localStorage.setItem("rc2.adminExtraTables", JSON.stringify(next));
    } catch {
      /* ignore */
    }
    setNewN("");
    toast(`QR ready for Table ${pad2(n)}. It works for ordering as soon as it is printed.`);
    setQrFor(n);
  };

  const activeBillFor = (n: number): HydratedBill | undefined =>
    bills.find((b) => b.table === n && isUnpaid(b));

  const selectedBill = billId ? (bills.find((b) => b.id === billId) ?? null) : null;
  const historyOrders = historyFor === null ? [] : orders.filter((o) => o.table === historyFor);

  return (
    <div className="space-y-4">
      <Panel
        title="Restaurant tables & QR codes"
        sub={`${tableNumbers.length} tables. Each QR opens the menu already seated at its own table — numbers can never be reassigned from here.`}
        right={
          <div className="flex flex-wrap items-end gap-2">
            <Field
              label="New table no."
              inputMode="numeric"
              value={newN}
              onChange={(e) => setNewN(e.target.value.replace(/\D/g, ""))}
              placeholder="21"
              className="w-28"
            />
            <Button variant="navy" onClick={addTable}>
              <QrCode className="h-4 w-4" aria-hidden /> Add &amp; QR
            </Button>
          </div>
        }
      >
        <div className="mb-3 max-w-md">
          <Field
            label="Website address used in the QR codes"
            value={base}
            onChange={(e) => setBase(e.target.value)}
            hint="Use your live domain (https://…) before printing. Every QR already on the tables keeps working."
          />
        </div>
        <p className="rounded-xl bg-ivory px-3 py-2 text-xs text-brown" role="note">
          A new table number works for customer ordering immediately once its QR is printed. To also
          list it on the staff Tables board, increase the table count in `SITE.tables`
          (src/constants/site.ts). Tables cannot be freed or renumbered here while a bill or order
          is active — the database blocks that on purpose.
        </p>
      </Panel>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {tableNumbers.map((n) => {
          const ov = tableOverview(n, tables, bills, orders);
          const bill = activeBillFor(n);
          const active = orders.filter((o) => o.table === n && !o.cancelledAt && o.status < 5);
          return (
            <li key={n} className="rounded-3xl border-2 border-saffron-200/70 bg-white p-4 shadow-soft">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-xl font-bold text-navy">Table {pad2(n)}</p>
                  <p className="text-xs text-brown">
                    {active.length} active {active.length === 1 ? "order" : "orders"}
                    {bill ? ` · Bill ${bill.id.slice(3)} ${STATUS_TEXT[bill.status]}` : ""}
                  </p>
                </div>
                <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-[11px] font-extrabold", TABLE_TONE_CLS[ov.tone])}>
                  {ov.label}
                </span>
              </div>

              {bill && (
                <p className="mt-2 flex items-center justify-between rounded-xl bg-chili-50 px-3 py-2 text-sm">
                  <span className="font-semibold text-chili-600">
                    {bill.status === "paid" ? "Paid" : "Unpaid"} bill
                  </span>
                  <b className="tabular-nums text-navy">{money(bill.total)}</b>
                </p>
              )}
              {active.length > 0 && (
                <p className="mt-1.5 truncate text-xs text-brown">
                  Latest: #{active[active.length - 1].id} · {active[active.length - 1].items.map((l) => `${l.qty}× ${l.name}`).join(", ")}
                </p>
              )}

              <QRImage text={urlFor(n)} className="mx-auto mt-3 w-full max-w-[150px] [&>svg]:h-auto [&>svg]:w-full" label={`QR code for table ${n}`} />

              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" className="min-h-10 flex-1 !px-2 text-xs" onClick={() => setQrFor(n)}>
                  <Eye className="h-3.5 w-3.5" aria-hidden /> QR
                </Button>
                {bill && (
                  <Button variant="navy" className="min-h-10 flex-1 !px-2 text-xs" onClick={() => setBillId(bill.id)}>
                    <ReceiptText className="h-3.5 w-3.5" aria-hidden /> Bill · {money(bill.total)}
                  </Button>
                )}
                <Button variant="ghost" className="min-h-10 flex-1 !px-2 text-xs" onClick={() => setHistoryFor(n)}>
                  <History className="h-3.5 w-3.5" aria-hidden /> History
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={qrFor !== null}
        onClose={() => setQrFor(null)}
        title={qrFor !== null ? `Table ${pad2(qrFor)} QR code` : "QR code"}
        accent="navy"
        footer={
          qrFor !== null ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="navy" className="min-h-11 flex-1" onClick={() => void downloadQrPng(urlFor(qrFor), qrFor)}>
                <Download className="h-4 w-4" aria-hidden /> Download PNG
              </Button>
              <Button variant="outline" className="min-h-11 flex-1" onClick={() => printQr(urlFor(qrFor), qrFor)}>
                <Printer className="h-4 w-4" aria-hidden /> Print
              </Button>
            </div>
          ) : undefined
        }
      >
        {qrFor !== null && (
          <div className="text-center">
            <QRImage text={urlFor(qrFor)} className="mx-auto w-full max-w-[260px] [&>svg]:h-auto [&>svg]:w-full" label={`QR code for table ${qrFor}`} />
            <p className="mt-2 font-display text-2xl font-bold text-navy">Table {pad2(qrFor)}</p>
            <p className="break-all text-xs text-brown">{urlFor(qrFor)}</p>
            <p className="mt-1 text-xs text-brown">Scan to open the menu for this table.</p>
          </div>
        )}
      </Dialog>

      <Dialog
        open={historyFor !== null}
        onClose={() => setHistoryFor(null)}
        title={historyFor !== null ? `Table ${pad2(historyFor)} history` : "History"}
        accent="navy"
        wide
      >
        {historyOrders.length === 0 ? (
          <p className="py-6 text-center text-sm text-brown">No orders on this table yet.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {[...historyOrders]
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
              .map((o) => (
                <li key={o.id} className="flex items-baseline justify-between gap-2 rounded-xl bg-ivory/60 px-3 py-2">
                  <span className="min-w-0 truncate text-navy">
                    <b>#{o.id}</b> · {dateOf(o.createdAt)} {timeOf(o.createdAt)}
                    <span className="block truncate text-xs text-brown">
                      {o.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}
                      {o.cancelledAt ? " · Cancelled" : ""}
                    </span>
                  </span>
                  <b className="shrink-0 tabular-nums text-navy">{money(o.total)}</b>
                </li>
              ))}
          </ul>
        )}
      </Dialog>

      <CounterBillModal
        bill={selectedBill}
        canTake
        busy={false}
        onClose={() => setBillId(null)}
        onConfirm={async (bill, method) => {
          const r = await settleBill(bill.id, method);
          toast(r.ok ? `Bill ${bill.id.slice(3)} paid · ${method}` : r.error);
        }}
      />
    </div>
  );
}
