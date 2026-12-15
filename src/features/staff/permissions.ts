import type { AuthFlags, Role } from "@/types/domain";

export type StaffTab =
  | "overview"
  | "orders"
  | "kitchen"
  | "tables"
  | "service"
  | "menu"
  | "bills"
  | "notifications"
  | "activity"
  | "settings";

export interface StaffIdentity {
  role: Role;
  roleName: string;
  name: string;
  tabs: StaffTab[];
}

const ALL_TABS: StaffTab[] = [
  "overview",
  "orders",
  "kitchen",
  "tables",
  "service",
  "menu",
  "bills",
  "notifications",
  "activity",
  "settings",
];

/**
 * What each role can see in the Staff Panel. This is UI navigation only — every write is still
 * authorized by Supabase RLS / RPC. No fake permissions.
 */
const TABS_BY_ROLE: Record<Role, StaffTab[]> = {
  admin: ALL_TABS,
  staff: [
    "overview",
    "orders",
    "kitchen",
    "tables",
    "service",
    "menu",
    "bills",
    "notifications",
    "activity",
    "settings",
  ],
  kitchen: ["overview", "kitchen", "orders", "notifications", "activity"],
  waiter: [
    "overview",
    "service",
    "tables",
    "orders",
    "notifications",
    "activity",
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  staff: "Cashier / Staff",
  kitchen: "Kitchen",
  waiter: "Waiter",
};

export const TAB_LABEL: Record<StaffTab, string> = {
  overview: "Overview",
  orders: "Orders",
  kitchen: "Kitchen",
  tables: "Tables",
  service: "Waiter / Service",
  menu: "Menu & Stock",
  bills: "Bills / Payments",
  notifications: "Notifications",
  activity: "Activity History",
  settings: "Settings",
};

/** The role the signed-in flags actually grant (highest). */
export function currentStaffRole(auth: AuthFlags): Role | null {
  if (auth.admin) return "admin";
  if (auth.staff) return "staff";
  if (auth.kitchen) return "kitchen";
  if (auth.waiter) return "waiter";
  return null;
}

export function tabsForRole(role: Role): StaffTab[] {
  return TABS_BY_ROLE[role];
}

export function canAccessTab(role: Role, tab: StaffTab): boolean {
  return TABS_BY_ROLE[role].includes(tab);
}

export const canManageStock = (role: Role): boolean =>
  role === "admin" || role === "staff" || role === "kitchen";
export const canEditMenuPrices = (role: Role): boolean => role === "admin";
export const canTakePayment = (role: Role): boolean =>
  role === "admin" || role === "staff";
export const canCancelOrders = (role: Role): boolean =>
  role === "admin" || role === "staff" || role === "kitchen";
export const canSeeCustomerContact = (role: Role): boolean =>
  role === "admin" || role === "staff";
export const canSeatTables = (role: Role): boolean =>
  role === "admin" || role === "staff" || role === "waiter";
export const canServeOrders = (role: Role): boolean =>
  role === "admin" || role === "staff" || role === "waiter";
