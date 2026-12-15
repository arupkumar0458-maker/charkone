import {
  Bell,
  ClipboardList,
  ChefHat,
  History,
  LayoutGrid,
  Settings,
  ConciergeBell,
  UtensilsCrossed,
  ReceiptText,
  type LucideIcon,
} from "lucide-react";
import type { StaffTab } from "@/features/staff/permissions";

export const NAV_ICON: Record<StaffTab, LucideIcon> = {
  overview: LayoutGrid,
  orders: ClipboardList,
  kitchen: ChefHat,
  tables: UtensilsCrossed,
  service: ConciergeBell,
  menu: UtensilsCrossed,
  bills: ReceiptText,
  notifications: Bell,
  activity: History,
  settings: Settings,
};
