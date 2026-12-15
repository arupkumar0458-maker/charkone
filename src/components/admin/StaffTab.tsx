import { useState } from "react";
import { ChefHat, ConciergeBell, KeyRound, ReceiptText, ShieldCheck, UserCog } from "lucide-react";
import type { Role } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { currentStaffRole } from "@/features/staff/permissions";
import Button from "@/components/ui/Button";
import Field from "@/components/ui/Field";
import { Panel } from "./ui";
import { cn } from "@/utils/cn";

const FALLBACKS: Record<Role, string> = {
  admin: "admin@restocafe.app",
  staff: "staff@restocafe.app",
  kitchen: "kitchen@restocafe.app",
  waiter: "waiter@restocafe.app",
};

const emailOf = (role: Role): string =>
  (import.meta.env[`VITE_${role.toUpperCase()}_EMAIL` as string] as string | undefined) || FALLBACKS[role];

const ROLES: {
  role: Role;
  title: string;
  icon: typeof ShieldCheck;
  access: string;
  desc: string;
}[] = [
  {
    role: "admin",
    title: "Admin",
    icon: ShieldCheck,
    access: "Full access",
    desc: "Dashboard, menu prices, customers, reviews, reports and settings. Can also work every staff screen.",
  },
  {
    role: "staff",
    title: "Staff / Cashier",
    icon: ReceiptText,
    access: "Counter + all staff screens",
    desc: "Counter billing and payment confirmation, kitchen, serving, tables and stock — everything except admin-only areas.",
  },
  {
    role: "kitchen",
    title: "Kitchen",
    icon: ChefHat,
    access: "Kitchen screen only",
    desc: "Kitchen display and stock. Can mark items sold out on the menu.",
  },
  {
    role: "waiter",
    title: "Waiter",
    icon: ConciergeBell,
    access: "Serve + Tables screens",
    desc: "Marks orders served and handles service calls and table seating.",
  },
];

/**
 * Staff accounts are Supabase Auth users whose role comes from the
 * rc_role_map table (assigned at sign-up, unreadable by the website on
 * purpose). This screen shows the configured account for each role; it
 * cannot create users, change roles or deactivate accounts — that needs
 * the Supabase dashboard / service-role backend, never the browser.
 */
export default function StaffTab() {
  const { auth, staffName, setStaffName, toast } = useStore();
  const currentRole = currentStaffRole(auth);
  const [deviceName, setDeviceName] = useState(staffName);

  return (
    <div className="space-y-4">
      <Panel
        title="Staff accounts & roles"
        sub="One signed-in account per role, protected by Supabase Auth and database policies — not by anything typed into this page."
        right={
          currentRole && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-50 px-3 py-1.5 text-xs font-bold text-leaf-700">
              <KeyRound className="h-3.5 w-3.5" aria-hidden /> This device: {currentRole}
            </span>
          )
        }
      >
        <ul className="grid gap-3 md:grid-cols-2">
          {ROLES.map((r) => {
            const isCurrent = currentRole === r.role;
            return (
              <li
                key={r.role}
                className={cn(
                  "rounded-3xl border-2 p-4",
                  isCurrent ? "border-leaf-600/40 bg-leaf-50/50" : "border-saffron-200/70 bg-white",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-navy text-gold" aria-hidden>
                      <r.icon className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="font-bold text-navy">
                        {r.title}
                        {isCurrent && <span className="ml-2 rounded-full bg-leaf-600 px-2 py-0.5 text-[10px] font-extrabold text-white">YOU</span>}
                      </p>
                      <p className="text-xs text-brown">{emailOf(r.role)}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-ivory px-2.5 py-1 text-[11px] font-extrabold text-navy">{r.access}</span>
                </div>
                <p className="mt-2 text-sm text-brown">{r.desc}</p>
                <p className="mt-2 text-xs font-semibold text-brown">
                  Account status: <span className="text-leaf-700">Active</span> · Role enforced by Supabase
                  (rc_role_map + row-level security)
                </p>
              </li>
            );
          })}
        </ul>

        <div className="mt-4 rounded-2xl border border-dashed border-saffron-300 bg-ivory/60 p-4 text-sm text-brown">
          <p className="flex items-center gap-2 font-bold text-navy">
            <UserCog className="h-4 w-4" aria-hidden /> Adding or changing staff
          </p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Create the user in Supabase → Authentication → Users (email + password).</li>
            <li>Set their role in the `rc_role_map` table (admin / staff / kitchen / waiter) — the database copies it to the account automatically.</li>
            <li>To deactivate someone, delete/suspend that Auth user; never just hide a button in the app.</li>
          </ol>
          <p className="mt-2 text-xs">
            These steps stay out of the browser by design: role changes must never be possible from
            the website, where anyone signed in as a lower role could escalate themselves. No staff
            passwords are stored or shown anywhere in this app.
          </p>
        </div>
      </Panel>

      <Panel title="This device's display name" sub="Shown on service calls this device completes and in staff headers.">
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setStaffName(deviceName.trim());
            toast(deviceName.trim() ? `Display name set to ${deviceName.trim()}` : "Display name cleared");
          }}
        >
          <Field label="Name on this device" value={deviceName} onChange={(e) => setDeviceName(e.target.value)} placeholder="e.g. Rina (counter)" className="min-w-56 flex-1 sm:max-w-sm" />
          <Button type="submit" variant="navy">
            Save name
          </Button>
        </form>
      </Panel>
    </div>
  );
}
