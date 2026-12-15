import { useState } from "react";
import { AlertTriangle, Building2, Percent, QrCode, SlidersHorizontal, UtensilsCrossed } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useStore } from "@/context/StoreProvider";
import { SITE } from "@/constants/site";
import { CLOUD } from "@/services/supabase/client";
import { prettyMobile } from "@/utils/format";
import Button from "@/components/ui/Button";
import CloudPill from "@/components/ui/CloudPill";
import Field from "@/components/ui/Field";
import { Panel } from "./ui";

function InfoRow({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-saffron-100 py-2 last:border-0">
      <dt className="text-sm font-semibold text-brown">{label}</dt>
      <dd className="text-right text-sm font-bold text-navy">
        {value}
        {note && <span className="block text-xs font-normal text-brown">{note}</span>}
      </dd>
    </div>
  );
}

function GroupHead({ icon: Icon, title, sub }: { icon: LucideIcon; title: string; sub: string }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-navy text-gold" aria-hidden>
        <Icon className="h-4.5 w-4.5" />
      </span>
      <div>
        <h3 className="font-display text-base font-bold leading-tight text-navy">{title}</h3>
        <p className="text-xs text-brown">{sub}</p>
      </div>
    </div>
  );
}

export default function SettingsTab() {
  const { seedDemo, clearAll, toast, upi, reviewUrl, saveSettings } = useStore();
  const [vpa, setVpa] = useState(upi.vpa);
  const [pn, setPn] = useState(upi.name);
  const [rv, setRv] = useState(reviewUrl);
  const gstPct = Math.round(SITE.gstRate * 100);

  const saveUpi = () => {
    if (!/^[\w.-]+@[\w.-]+$/.test(vpa.trim())) return toast("Enter a valid UPI ID like name@bank");
    saveSettings({ upiId: vpa.trim(), upiName: pn.trim() || SITE.upiName });
    toast("UPI details saved");
  };

  const saveReview = () => {
    const v = rv.trim();
    if (v && !/^https:\/\/\S+$/.test(v)) return toast("The link must start with https://");
    saveSettings({ reviewUrl: v });
    toast(v ? "Review link saved" : "Review link removed");
  };

  return (
    <div className="space-y-4">
      <Panel title="">
        <GroupHead icon={Building2} title="Restaurant information" sub="From the restaurant configuration (src/constants/site.ts). Changing these needs a code update + rebuild so the website, bills and database stay in sync." />
        <dl>
          <InfoRow label="Restaurant name" value={SITE.fullName} />
          <InfoRow label="Short name" value={SITE.name} />
          <InfoRow label="Tagline" value={SITE.tagline} />
          <InfoRow label="City" value={SITE.city} />
          <InfoRow label="Phone" value={prettyMobile(SITE.phone.replace(/\D/g, "")) || SITE.phone} />
          <InfoRow label="Email" value={SITE.email} />
          <InfoRow label="Opening hours" value={SITE.hours} />
          <InfoRow label="Tables" value={String(SITE.tables)} note="QR codes for every table are managed in the Tables section." />
        </dl>
        <p className="mt-2 flex items-start gap-2 rounded-xl bg-ivory px-3 py-2 text-xs text-brown">
          <img src="/images/logo.png" alt="" className="h-8 w-auto shrink-0" />
          The logo above is the restaurant logo used on bills and printouts (public/images/logo.png).
          Replace that file (keeping the name) and every bill updates — no secret keys or credentials
          are ever shown in this dashboard.
        </p>
      </Panel>

      <Panel title="">
        <GroupHead icon={Percent} title="Tax & billing" sub="GST is applied by the database when bills are placed and settled, so it cannot be changed from this page alone." />
        <dl>
          <InfoRow label="GST rate" value={`${gstPct}% (${gstPct / 2}% CGST + ${gstPct / 2}% SGST)`} note="Configured in SITE.gstRate and mirrored in the database totals functions. Change both together." />
          <InfoRow label="Currency" value="₹ INR" />
          <InfoRow label="Bill rule" value="One active bill per table" note="Additional orders merge into the same bill until it is paid." />
          <InfoRow label="Payment confirmation" value="Cashier / Admin only" note="Customer UPI submissions never mark a bill paid by themselves." />
        </dl>
      </Panel>

      <Panel title="">
        <GroupHead icon={UtensilsCrossed} title="Menu controls" sub="Live menu settings that the existing backend supports." />
        <p className="text-sm text-brown">
          Dish prices, sold-out availability and Popular / Bestseller / New badges are managed in
          the <b className="text-navy">Menu</b> section and apply to the customer menu immediately.
          Dish names, photos, sizes and categories are part of the printed-menu data in code,
          synced to Supabase by seed.
        </p>
      </Panel>

      <Panel title="">
        <GroupHead icon={QrCode} title="UPI payment details" sub="Customers pay the bill to this UPI ID. Use the café's real UPI ID before going live." />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="UPI ID" value={vpa} onChange={(e) => setVpa(e.target.value.trim())} placeholder="name@bank" />
          <Field label="Payee name" value={pn} onChange={(e) => setPn(e.target.value)} />
        </div>
        <Button variant="navy" className="mt-3" onClick={saveUpi}>
          Save UPI details
        </Button>
      </Panel>

      <Panel title="">
        <GroupHead icon={SlidersHorizontal} title="Customer & review settings" sub="Shown on the customer website after payment." />
        <Field label="Google review link" value={rv} onChange={(e) => setRv(e.target.value.trim())} placeholder="https://g.page/r/…/review" hint="Paid customers see a “Rate us on Google” button and the link is added to the WhatsApp bill. Leave empty to hide it." />
        <Button variant="navy" className="mt-3" onClick={saveReview}>
          Save review link
        </Button>
        <p className="mt-3 text-xs text-brown">
          Notification sounds are a per-device preference on the staff screens (bell button in the
          staff header) — there is no central notification setting in the backend.
        </p>
      </Panel>

      <Panel title="Data" sub="Live connection proof and demo/clear tools.">
        <div className="flex flex-wrap items-center gap-2">
          <CloudPill />
          {!CLOUD && (
            <Button variant="navy" onClick={() => { seedDemo(); toast("Demo data loaded"); }}>
              Load demo data (local only)
            </Button>
          )}
          <Button
            variant="danger"
            onClick={() => {
              if (
                window.confirm(
                  CLOUD
                    ? "Delete ALL orders, customers, reviews and messages for everyone (cloud)? This cannot be undone."
                    : "Delete all orders, customers, reviews and messages on this device?",
                )
              ) {
                void clearAll().then(() => toast("Everything cleared"));
              }
            }}
          >
            Clear all data
          </Button>
        </div>
        <p className="mt-2 flex items-start gap-2 text-xs text-brown">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-chili-600" aria-hidden />
          Clearing data cannot be undone. In cloud mode it runs the admin-only database function and
          requires an Admin sign-in.
        </p>
      </Panel>
    </div>
  );
}
