/**
 * RestoCafe domain types. These are the exact shapes stored in localStorage and in the Supabase `data` jsonb column,
 * so changing a field here means changing stored data: keep them backwards compatible.
 */

export type Lang = "en" | "bn";

export type Category =
  | "beverages"
  | "hot"
  | "shakes"
  | "momos"
  | "fried"
  | "vegstarters"
  | "starters"
  | "rice"
  | "vegcurry"
  | "nvcurry"
  | "roti"
  | "salad"
  | "dessert";

export interface SizeOption {
  /** Label, e.g. "Half" */
  n: string;
  /** Extra price over the base price */
  d: number;
}

/** [label, extra price] */
export type AddonOption = [string, number];

export interface MenuItem {
  id: string;
  name: string;
  cat: Category;
  price: number;
  img?: string;
  emoji: string;
  desc: string;
  veg: boolean;
  sizes?: SizeOption[];
  sizeLabel?: string;
  addons: AddonOption[];
  hint?: string;
  popular?: boolean;
  isNew?: boolean;
  featured?: boolean;
  spicy?: boolean;
  ingredients?: string[];
  prepTime?: string;
  allergens?: string[];
  rating?: number;
  ratingCount?: number;
  love?: string[];
  /** Sold out (from staff / admin overrides) */
  off?: boolean;
}

export interface CartLine {
  id: string;
  name: string;
  /** Human text of the chosen size / add-ons, e.g. "Half · Extra Ice Cream" */
  desc: string;
  note: string;
  /** Unit price incl. size and add-ons */
  unit: number;
  qty: number;
  /** Chosen size index (items with sizes). Sent to the server, which prices the line itself. */
  size?: number | null;
  /** Chosen add-on indexes */
  addons?: number[];
}

export interface Totals {
  sub: number;
  gst: number;
  cgst: number;
  sgst: number;
  total: number;
}

/**
 * Order progress = number of completed tracker steps:
 * 2 placed + confirmed (kitchen: New, or Preparing once `prepAt` is set) · 4 food ready · 5 served.
 */
export type OrderStatus = 2 | 3 | 4 | 5;

export interface Order extends Totals {
  id: string;
  billId: string;
  table: number;
  items: CartLine[];
  status: OrderStatus;
  /** ISO time each tracker step completed (index = step) */
  times: string[];
  createdAt: string;
  mobile: string | null;
  name: string;
  /** Kitchen pressed "Start preparing" */
  prepAt?: string;
  /** Set when the order is refused/cancelled. Cancelled orders are never active. */
  cancelledAt?: string;
  cancelReason?: string;
  cancelledBy?: string;
  demo?: boolean;
}

export type KitchenStage = "new" | "preparing" | "ready" | "served";

export type BillStatus = "open" | "counter" | "upi_pending" | "paid";
export type PayMethod = "Cash" | "UPI";

export interface Bill {
  id: string;
  table: number;
  mobile: string | null;
  name: string;
  status: BillStatus;
  createdAt: string;
  counterAt?: string | null;
  upiRef?: string;
  upiAmount?: number | null;
  upiAt?: string;
  payMethod?: PayMethod;
  paidAt?: string;
  /** Customer's stated intention (never proof of payment): 'counter' or 'upi' at the counter. */
  payPref?: "counter" | "upi" | null;
  payPrefAt?: string | null;
  paidTotal?: number;
  demo?: boolean;
}

/** Bill joined with its orders, merged lines and totals (computed on the device, never stored). */
export interface HydratedBill extends Bill, Totals {
  orders: Order[];
  items: CartLine[];
}

export interface Account {
  mobile: string;
  name: string;
  created: string;
  visits: number;
  redeemed?: number;
}

export interface Review {
  name: string;
  stars: number;
  text: string;
  at: number;
  /** Admin moderation: hidden reviews are excluded from every customer-facing list/average. */
  hidden?: boolean;
}

export interface Booking {
  name: string;
  mobile: string;
  date: string;
  time: string;
  guests: string;
  at: number;
  /** Admin-managed lifecycle. Absent on older rows = still "new". */
  status?: BookingStatus;
}

export type BookingStatus = "new" | "confirmed" | "completed" | "cancelled";

export interface Message {
  name: string;
  email: string;
  mobile: string;
  subject: string;
  message: string;
  at: number;
  /** Admin-managed lifecycle. Absent on older rows = still "new". */
  status?: MessageStatus;
}

export type MessageStatus = "new" | "read" | "resolved";

export interface Settings {
  upiId?: string;
  upiName?: string;
  reviewUrl?: string;
}

export interface MenuOverride {
  price?: number;
  off?: boolean;
  /** Admin badge toggles, stored alongside price/off in the same override row. */
  popular?: boolean;
  isNew?: boolean;
  featured?: boolean;
}

export type TableStatus = "vacant" | "occupied";

export interface TableState {
  n: number;
  status: TableStatus;
  /** When the current guests sat down */
  since?: string;
  /** When staff last marked "Customer left" */
  leftAt?: string;
}

/** Waiter / service call shown in the Service tab. */
export type ServiceType =
  | "waiter"
  | "water"
  | "plate"
  | "cutlery"
  | "bill"
  | "other";
export type ServiceStatus = "new" | "accepted" | "in_progress" | "completed";

export interface ServiceRequest {
  id: string;
  table: number;
  type: ServiceType;
  note: string;
  status: ServiceStatus;
  createdAt: string;
  updatedAt?: string;
  acceptedAt?: string;
  completedAt?: string;
  /** Staff member who accepted / is handling the request. */
  staff?: string;
  clientKey?: string;
}

export type Role = "admin" | "staff" | "kitchen" | "waiter";
export type AuthFlags = Partial<Record<Role, boolean>>;

export interface Prefs {
  table: number;
  lang: Lang;
}

export interface Session {
  /** The bill this phone is currently working on */
  billId: string | null;
}

export interface UpiPayee {
  vpa: string;
  name: string;
}

export interface PlaceOrderInput {
  name: string;
  mobile: string;
  method?: "counter" | "upi";
  upiRef?: string;
}

export type Result<T = undefined> =
  | { ok: true; value?: T }
  | { ok: false; error: string };
