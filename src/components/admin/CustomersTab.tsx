import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ReceiptText, Search } from "lucide-react";
import type { HydratedBill } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { STATUS_TEXT } from "@/features/billing/billing";
import { dateOf, dateTimeOf, money, pad2, prettyMobile } from "@/utils/format";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import Dialog from "@/components/staff/ui/Dialog";
import CounterBillModal from "@/components/staff/counter/CounterBillModal";
import { EmptyState, Panel } from "./ui";

export default function CustomersTab() {
  const { accounts, bills, orders, renameAccount, settleBill, toast } = useStore();
  const [q, setQ] = useState("");
  const [selMobile, setSelMobile] = useState<string | null>(null);
  const [billId, setBillId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(accounts)
      .map((a) => {
        const mine = bills.filter((b) => b.mobile === a.mobile);
        const myOrders = orders.filter((o) => o.mobile === a.mobile);
        const paid = mine.filter((b) => b.status === "paid");
        return {
          ...a,
          billCount: mine.length,
          orderCount: myOrders.length,
          spent: paid.reduce((t, b) => t + (b.paidTotal ?? b.total), 0),
          visits: a.visits,
          lastOrder: [...myOrders].sort((x, y) => y.createdAt.localeCompare(x.createdAt))[0]?.createdAt,
          mine: [...mine].sort((x, y) => y.createdAt.localeCompare(x.createdAt)),
        };
      })
      .filter((a) => needle === "" || a.name.toLowerCase().includes(needle) || a.mobile.includes(needle))
      .sort((a, b) => b.spent - a.spent);
  }, [accounts, bills, orders, q]);

  const sel = list.find((a) => a.mobile === selMobile) ?? null;
  const selectedBill: HydratedBill | null = billId ? (bills.find((b) => b.id === billId) ?? null) : null;

  const openCustomer = (mobile: string, name: string) => {
    setSelMobile(mobile);
    setNameDraft(name);
  };

  const saveName = async () => {
    if (!sel || saving) return;
    setSaving(true);
    const ok = await renameAccount(sel.mobile, nameDraft);
    setSaving(false);
    toast(ok ? "Customer name updated" : "Could not update the name");
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Customers"
        sub={`${Object.keys(accounts).length} registered profiles — one per mobile number, created when a customer orders or the counter adds them. Bills and spending below come from real records.`}
        right={
          <div className="relative min-w-52">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brown" aria-hidden />
            <input
              aria-label="Search customers"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name or mobile…"
              className="field w-full !pl-10"
            />
          </div>
        }
      >
        {list.length === 0 ? (
          <EmptyState
            text={q ? "No customers match." : "No customer profiles yet."}
            sub="Profiles are created automatically when customers order with a name and number."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b-2 border-saffron-200 text-left text-[11px] uppercase tracking-wide text-brown">
                  <th className="py-2 pr-3 font-extrabold">Customer</th>
                  <th className="px-3 py-2 font-extrabold">Registered</th>
                  <th className="px-3 py-2 text-right font-extrabold">Paid visits</th>
                  <th className="px-3 py-2 text-right font-extrabold">Orders</th>
                  <th className="px-3 py-2 text-right font-extrabold">Spent</th>
                  <th className="px-3 py-2 font-extrabold">Last order</th>
                  <th className="py-2 pl-3 text-right font-extrabold">Action</th>
                </tr>
              </thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.mobile} className="border-b border-saffron-100 last:border-0 hover:bg-ivory/60">
                    <td className="py-2.5 pr-3">
                      <b className="text-navy">{a.name}</b>
                      <span className="block text-xs text-brown">{prettyMobile(a.mobile)}</span>
                    </td>
                    <td className="px-3 py-2.5 text-brown">{dateOf(a.created)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-navy">{a.visits}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-navy">{a.orderCount}</td>
                    <td className="px-3 py-2.5 text-right font-bold tabular-nums text-leaf-700">{money(a.spent)}</td>
                    <td className="px-3 py-2.5 text-brown">{a.lastOrder ? dateOf(a.lastOrder) : "—"}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <Button variant="outline" className="min-h-9 !px-3 text-xs" onClick={() => openCustomer(a.mobile, a.name)}>
                        History
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Dialog
        open={!!sel}
        onClose={() => setSelMobile(null)}
        title={sel ? sel.name : "Customer"}
        accent="navy"
        wide
        footer={
          sel ? (
            <div className="flex flex-wrap gap-2">
              <div className="min-w-48 flex-1">
                <Field label="Customer name" value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} />
              </div>
              <Button variant="navy" className="min-h-11 self-end" loading={saving} disabled={saving || nameDraft.trim() === sel.name} onClick={() => void saveName()}>
                Save name
              </Button>
            </div>
          ) : undefined
        }
      >
        {sel && (
          <div className="space-y-3">
            <p className="text-sm text-brown">
              {prettyMobile(sel.mobile)} · registered {dateOf(sel.created)} · {sel.visits} paid{" "}
              {sel.visits === 1 ? "visit" : "visits"} · {sel.orderCount}{" "}
              {sel.orderCount === 1 ? "order" : "orders"} · spent{" "}
              <b className="text-leaf-700">{money(sel.spent)}</b>
              {sel.lastOrder && <> · last order {dateTimeOf(sel.lastOrder)}</>}
            </p>
            {sel.mine.length === 0 ? (
              <p className="text-sm text-brown">No bills yet.</p>
            ) : (
              <ul className="space-y-2">
                {sel.mine.map((b) => (
                  <motion.li
                    key={b.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between gap-2 rounded-xl bg-ivory/60 px-3 py-2.5 text-sm"
                  >
                    <span className="min-w-0 truncate text-navy">
                      Bill {b.id.slice(3)} · Table {pad2(b.table)} · {dateOf(b.createdAt)}
                      <span className="block text-xs text-brown">
                        {STATUS_TEXT[b.status]}
                        {b.status === "paid" && b.payMethod ? ` · ${b.payMethod}` : ""}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2">
                      <b className="tabular-nums">{money(b.total)}</b>
                      <Button variant="ghost" className="min-h-9 !px-2 text-xs" onClick={() => setBillId(b.id)}>
                        <ReceiptText className="h-3.5 w-3.5" aria-hidden /> Bill
                      </Button>
                    </span>
                  </motion.li>
                ))}
              </ul>
            )}
          </div>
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
