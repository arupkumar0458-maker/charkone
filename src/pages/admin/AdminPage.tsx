import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Armchair,
  BarChart3,
  CalendarDays,
  Tags,
  ChefHat,
  ClipboardList,
  History,
  LayoutDashboard,
  LogOut,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  ReceiptText,
  Settings,
  ShieldCheck,
  Star,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import { useStore } from "@/context/StoreProvider";
import { SITE } from "@/constants/site";
import { isUnpaid } from "@/features/billing/billing";
import { kitchenStage } from "@/features/orders/kitchen";
import { usePersisted } from "@/services/supabase/sync";
import PinGate from "@/components/ui/PinGate";
import CloudPill from "@/components/ui/CloudPill";
import Button from "@/components/ui/Button";
import { cn } from "@/utils/cn";
import OverviewTab from "@/components/admin/OverviewTab";
import OrdersTab from "@/components/admin/OrdersTab";
import MenuTab from "@/components/admin/MenuTab";
import CategoriesTab from "@/components/admin/CategoriesTab";
import TablesTab from "@/components/admin/TablesTab";
import KitchenTab from "@/components/admin/KitchenTab";
import CounterTab from "@/components/admin/CounterTab";
import StaffTab from "@/components/admin/StaffTab";
import CustomersTab from "@/components/admin/CustomersTab";
import ReviewsTab from "@/components/admin/ReviewsTab";
import BookingsTab from "@/components/admin/BookingsTab";
import MessagesTab from "@/components/admin/MessagesTab";
import ReportsTab from "@/components/admin/ReportsTab";
import SettingsTab from "@/components/admin/SettingsTab";
import ActivityTab from "@/components/admin/ActivityTab";

type AdminTab =
  | "overview"
  | "orders"
  | "menu"
  | "categories"
  | "tables"
  | "kitchen"
  | "counter"
  | "staff"
  | "customers"
  | "reviews"
  | "bookings"
  | "messages"
  | "reports"
  | "settings"
  | "activity";

const NAV: { key: AdminTab; label: string; icon: LucideIcon; group: string }[] = [
  { key: "overview", label: "Overview", icon: LayoutDashboard, group: "Monitor" },
  { key: "orders", label: "Orders", icon: ClipboardList, group: "Monitor" },
  { key: "kitchen", label: "Kitchen Overview", icon: ChefHat, group: "Monitor" },
  { key: "counter", label: "Counter & Billing", icon: ReceiptText, group: "Monitor" },
  { key: "menu", label: "Menu Management", icon: UtensilsCrossed, group: "Manage" },
  { key: "categories", label: "Categories", icon: Tags, group: "Manage" },
  { key: "tables", label: "Table Management", icon: Armchair, group: "Manage" },
  { key: "staff", label: "Staff Management", icon: ShieldCheck, group: "People" },
  { key: "customers", label: "Customers", icon: Users, group: "People" },
  { key: "reviews", label: "Reviews", icon: Star, group: "People" },
  { key: "bookings", label: "Bookings", icon: CalendarDays, group: "People" },
  { key: "messages", label: "Contact Messages", icon: Mail, group: "People" },
  { key: "reports", label: "Reports & Analytics", icon: BarChart3, group: "Insights" },
  { key: "activity", label: "Activity Logs", icon: History, group: "Insights" },
  { key: "settings", label: "Restaurant Settings", icon: Settings, group: "Insights" },
];

const GROUPS = ["Monitor", "Manage", "People", "Insights"] as const;

export default function Admin() {
  const { auth, unlock, lock, orders, bills, messages, bookings } = useStore();
  const [tab, setTab] = useState<AdminTab>("overview");
  const [collapsed, setCollapsed] = usePersisted("rc2.adminSidebar", false);

  const badges = useMemo<Partial<Record<AdminTab, number>>>(() => {
    const fresh = orders.filter((o) => !o.cancelledAt && kitchenStage(o) === "new").length;
    const requests = bills.filter((b) => b.status === "counter" || b.status === "upi_pending").length;
    const newMessages = messages.filter((m) => (m.status ?? "new") === "new").length;
    const newBookings = bookings.filter((b) => (b.status ?? "new") === "new").length;
    return {
      orders: fresh,
      counter: requests,
      messages: newMessages,
      bookings: newBookings,
      unpaid: bills.filter(isUnpaid).length,
    };
  }, [orders, bills, messages, bookings]);

  if (!auth.admin) {
    return (
      <PinGate
        title="Admin login"
        hint={SITE.showDemoHints ? `Owner access only. Demo password: ${SITE.adminPass}` : "Owner access only."}
        label="Admin password"
        onSubmit={(v) => unlock("admin", v)}
      />
    );
  }

  const activeItem = NAV.find((n) => n.key === tab) ?? NAV[0];

  const navButton = (item: (typeof NAV)[number], iconOnly: boolean) => {
    const active = tab === item.key;
    const badge = badges[item.key];
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => setTab(item.key)}
        aria-current={active ? "page" : undefined}
        title={iconOnly ? item.label : undefined}
        className={cn(
          "relative flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-bold transition-colors",
          active ? "bg-navy text-white shadow-soft" : "text-brown hover:bg-saffron-100 hover:text-navy",
          iconOnly && "justify-center px-0",
        )}
      >
        {active && (
          <motion.span
            layoutId="admin-active-nav"
            className="absolute inset-0 rounded-2xl bg-inherit"
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            aria-hidden
          />
        )}
        <item.icon className="relative z-10 h-5 w-5 shrink-0" aria-hidden />
        {!iconOnly && <span className="relative z-10 min-w-0 flex-1 truncate text-left">{item.label}</span>}
        {!!badge && (
          <span
            className={cn(
              "relative z-10 grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-extrabold tabular-nums",
              active ? "bg-gold text-navy" : "bg-[#B42318] text-white",
            )}
          >
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex min-w-0 items-center gap-3">
          <img src="/images/logo.png" alt="RestoCafe" className="h-10 w-auto shrink-0" />
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold leading-tight text-navy md:text-3xl">
              Admin Dashboard
            </h1>
            <p className="truncate text-xs text-brown" aria-label="Breadcrumb">
              RestoCafe · Admin · <span className="font-bold text-navy">{activeItem.label}</span>
            </p>
          </div>
        </div>
        <CloudPill />
        <Button variant="outline" onClick={lock}>
          <LogOut className="h-4 w-4" aria-hidden /> Lock
        </Button>
      </div>

      {/* Mobile / tablet nav: horizontally scrollable pills */}
      <nav aria-label="Admin sections" className="scroll-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden">
        {NAV.map((item) => {
          const active = tab === item.key;
          const badge = badges[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 px-3.5 text-xs font-extrabold",
                active ? "border-transparent bg-navy text-white" : "border-saffron-200 bg-white text-brown",
              )}
            >
              <item.icon className="h-4 w-4" aria-hidden />
              {item.label}
              {!!badge && (
                <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] tabular-nums", active ? "bg-gold text-navy" : "bg-[#B42318] text-white")}>
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="items-start gap-5 lg:grid lg:grid-cols-[auto_minmax(0,1fr)]">
        {/* Desktop sidebar */}
        <aside
          aria-label="Admin navigation"
          className={cn(
            "sticky top-5 hidden max-h-[calc(100vh-2.5rem)] flex-col rounded-3xl border-2 border-saffron-200/70 bg-white p-3 shadow-soft lg:flex",
            collapsed ? "w-[84px]" : "w-64",
          )}
        >
          <nav className="scrollable-content min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
            {GROUPS.map((g) => (
              <div key={g}>
                {!collapsed && (
                  <p className="px-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-brown">
                    {g}
                  </p>
                )}
                <div className="space-y-1">
                  {NAV.filter((n) => n.group === g).map((item) => navButton(item, collapsed))}
                </div>
              </div>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-pressed={collapsed}
            className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-2xl border-2 border-saffron-200 text-xs font-bold text-brown transition-colors hover:border-gold hover:text-navy"
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" aria-hidden /> : <PanelLeftClose className="h-4 w-4" aria-hidden />}
            {!collapsed && (collapsed ? "Expand" : "Collapse")}
          </button>
        </aside>

        {/* Content */}
        <div className="min-w-0 pt-4 lg:pt-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
            >
              {tab === "overview" && <OverviewTab />}
              {tab === "orders" && <OrdersTab />}
              {tab === "menu" && <MenuTab />}
              {tab === "categories" && <CategoriesTab />}
              {tab === "tables" && <TablesTab />}
              {tab === "kitchen" && <KitchenTab />}
              {tab === "counter" && <CounterTab />}
              {tab === "staff" && <StaffTab />}
              {tab === "customers" && <CustomersTab />}
              {tab === "reviews" && <ReviewsTab />}
              {tab === "bookings" && <BookingsTab />}
              {tab === "messages" && <MessagesTab />}
              {tab === "reports" && <ReportsTab />}
              {tab === "settings" && <SettingsTab />}
              {tab === "activity" && <ActivityTab />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
