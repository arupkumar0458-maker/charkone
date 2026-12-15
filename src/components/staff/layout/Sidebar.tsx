import { motion } from "motion/react";
import { PanelLeftClose, PanelLeftOpen, LogOut } from "lucide-react";
import { cn } from "@/utils/cn";
import { NAV_ICON } from "./navItems";
import { TAB_LABEL, type StaffTab } from "@/features/staff/permissions";

export interface NavCounts {
  orders?: number;
  kitchen?: number;
  service?: number;
  bills?: number;
  notifications?: number;
}

interface Props {
  tabs: StaffTab[];
  active: StaffTab;
  onSelect: (tab: StaffTab) => void;
  collapsed: boolean;
  onToggle: () => void;
  counts: NavCounts;
  onLogout: () => void;
  mobile?: boolean;
}

function NavButton({
  tab,
  active,
  collapsed,
  count,
  onSelect,
}: {
  tab: StaffTab;
  active: boolean;
  collapsed: boolean;
  count?: number;
  onSelect: (tab: StaffTab) => void;
}) {
  const Icon = NAV_ICON[tab];
  return (
    <button
      onClick={() => onSelect(tab)}
      aria-current={active ? "page" : undefined}
      title={collapsed ? TAB_LABEL[tab] : undefined}
      className={cn(
        "group relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
        active
          ? "bg-gold text-navy"
          : "text-navy/75 hover:bg-gold/20 hover:text-navy",
        collapsed && "justify-center px-0",
      )}
    >
      {active && (
        <motion.span
          layoutId="staff-active-nav"
          className="absolute inset-0 rounded-xl bg-gold"
          transition={{ type: "spring", stiffness: 400, damping: 32 }}
        />
      )}
      <Icon className="relative z-10 h-5 w-5 shrink-0" aria-hidden />
      {!collapsed && (
        <span className="relative z-10 truncate">{TAB_LABEL[tab]}</span>
      )}
      {!!count && count > 0 && (
        <span
          className={cn(
            "relative z-10 ml-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold",
            active ? "bg-navy text-white" : "bg-chili-600 text-white",
            collapsed &&
              "absolute -right-0.5 -top-0.5 ml-0 h-4 min-w-4 text-[10px]",
          )}
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );
}

export default function Sidebar({
  tabs,
  active,
  onSelect,
  collapsed,
  onToggle,
  counts,
  onLogout,
  mobile = false,
}: Props) {
  const countFor = (tab: StaffTab): number | undefined => {
    if (tab === "orders") return counts.orders;
    if (tab === "kitchen") return counts.kitchen;
    if (tab === "service") return counts.service;
    if (tab === "bills") return counts.bills;
    if (tab === "notifications") return counts.notifications;
    return undefined;
  };
  const narrow = collapsed && !mobile;

  return (
    <aside
      className={cn(
        "flex h-full flex-col border-r border-saffron-200/70 bg-ivory transition-[width] duration-200",
        mobile ? "w-72" : collapsed ? "w-[76px]" : "w-64",
      )}
    >
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-saffron-200/70 px-3">
        <img
          src="/images/logo.png"
          alt="RestoCafe"
          className="h-9 w-auto shrink-0"
        />
        {!narrow && (
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-bold text-navy">
              RestoCafe
            </p>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-brown">
              Staff Panel
            </p>
          </div>
        )}
      </div>

      <nav
        aria-label="Staff navigation"
        className="flex-1 space-y-1 overflow-y-auto p-2"
      >
        {tabs.map((tab) => (
          <NavButton
            key={tab}
            tab={tab}
            active={active === tab}
            collapsed={narrow}
            count={countFor(tab)}
            onSelect={onSelect}
          />
        ))}
      </nav>

      <div className="space-y-1 border-t border-saffron-200/70 p-2">
        <button
          onClick={onLogout}
          className={cn(
            "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-chili-600 hover:bg-chili-50",
            narrow && "justify-center px-0",
          )}
        >
          <LogOut className="h-5 w-5 shrink-0" aria-hidden />
          {!narrow && <span>Lock / Sign out</span>}
        </button>
        {!mobile && (
          <button
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={cn(
              "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-brown hover:bg-gold/20",
              collapsed && "justify-center px-0",
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-5 w-5" aria-hidden />
            ) : (
              <PanelLeftClose className="h-5 w-5" aria-hidden />
            )}
            {!collapsed && <span>Collapse</span>}
          </button>
        )}
      </div>
    </aside>
  );
}
