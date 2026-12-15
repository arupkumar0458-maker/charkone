import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Settings,
  User,
  Wifi,
  WifiOff,
} from "lucide-react";
import { cn } from "@/utils/cn";
import { useCloudStatus } from "@/services/supabase/client";
import { CLOUD } from "@/services/supabase/client";
import {
  ROLE_LABEL,
  TAB_LABEL,
  type StaffTab,
} from "@/features/staff/permissions";
import type { Role } from "@/types/domain";

function useNow(): Date {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

interface Props {
  tab: StaffTab;
  role: Role;
  name: string;
  unread: number;
  onOpenMenu: () => void;
  onNavigate: (tab: StaffTab) => void;
  onLogout: () => void;
}

export default function TopBar({
  tab,
  role,
  name,
  unread,
  onOpenMenu,
  onNavigate,
  onLogout,
}: Props) {
  const now = useNow();
  const { realtime, error } = useCloudStatus();
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const connection = !CLOUD
    ? { label: "Local mode", cls: "bg-saffron-100 text-chai-700", Icon: Wifi }
    : realtime === "connected"
      ? { label: "Live", cls: "bg-leaf-50 text-leaf-600", Icon: Wifi }
      : realtime === "connecting"
        ? {
            label: "Connecting",
            cls: "bg-saffron-100 text-chai-700",
            Icon: Wifi,
          }
        : {
            label: "Offline",
            cls: "bg-chili-50 text-chili-600",
            Icon: WifiOff,
          };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-saffron-200/70 bg-ivory/95 px-4 backdrop-blur md:px-6">
      <button
        onClick={onOpenMenu}
        aria-label="Open navigation"
        className="grid h-11 w-11 place-items-center rounded-xl text-navy hover:bg-gold/20 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>
      <div className="min-w-0">
        <h1 className="truncate font-display text-lg font-bold text-navy md:text-xl">
          {TAB_LABEL[tab]}
        </h1>
        <p className="hidden text-xs text-brown sm:block">
          {now.toLocaleDateString("en-IN", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span
          title={error || undefined}
          className={cn(
            "hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold sm:inline-flex",
            connection.cls,
          )}
        >
          <connection.Icon className="h-3.5 w-3.5" aria-hidden />
          {connection.label}
        </span>
        <time className="hidden rounded-full bg-white px-3 py-1.5 text-sm font-bold tabular-nums text-navy md:block">
          {now.toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            hour12: true,
          })}
        </time>

        <button
          onClick={() => onNavigate("notifications")}
          aria-label={`Notifications, ${unread} unread`}
          className="relative grid h-11 w-11 place-items-center rounded-xl text-navy hover:bg-gold/20"
        >
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-chili-600 px-1 text-[10px] font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-haspopup="menu"
            className="flex min-h-11 items-center gap-2 rounded-xl px-2 hover:bg-gold/20"
          >
            <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-sm font-bold text-gold">
              {name.trim().charAt(0).toUpperCase() || "S"}
            </span>
            <span className="hidden text-left md:block">
              <span className="block max-w-32 truncate text-sm font-bold text-navy">
                {name || "Staff"}
              </span>
              <span className="block text-[11px] text-brown">
                {ROLE_LABEL[role]}
              </span>
            </span>
            <ChevronDown className="hidden h-4 w-4 text-brown md:block" />
          </button>
          <AnimatePresence>
            {open && (
              <motion.div
                role="menu"
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.98 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-14 w-56 overflow-hidden rounded-2xl border border-saffron-200 bg-white py-1 shadow-lift"
              >
                <button
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onNavigate("settings");
                  }}
                  className="flex min-h-11 w-full items-center gap-2 px-4 text-sm font-semibold text-navy hover:bg-saffron-50"
                >
                  <User className="h-4 w-4" /> Profile & settings
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onNavigate("notifications");
                  }}
                  className="flex min-h-11 w-full items-center gap-2 px-4 text-sm font-semibold text-navy hover:bg-saffron-50"
                >
                  <Bell className="h-4 w-4" /> Notifications
                </button>
                <button
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onNavigate("settings");
                  }}
                  className="flex min-h-11 w-full items-center gap-2 px-4 text-sm font-semibold text-navy hover:bg-saffron-50"
                >
                  <Settings className="h-4 w-4" /> Preferences
                </button>
                <div className="my-1 h-px bg-saffron-100" />
                <button
                  role="menuitem"
                  onClick={() => {
                    setOpen(false);
                    onLogout();
                  }}
                  className="flex min-h-11 w-full items-center gap-2 px-4 text-sm font-semibold text-chili-600 hover:bg-chili-50"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
