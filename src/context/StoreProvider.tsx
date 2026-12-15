/**
 * App state. One provider, two ways of saving:
 *   - Cloud mode (Supabase configured): customers act through checked database functions (services/api.ts);
 *     team screens edit shared tables, protected by row level security.
 *   - Local mode: everything is computed and saved in this browser, exactly like the original app.
 * Components read state and call actions with `useStore()`; toasts live in their own small context so a toast
 * does not re-render the whole app.
 */
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { MENU } from "@/constants/menu";
import { SITE } from "@/constants/site";
import { MAX_ORDER_QTY } from "@/constants/order";
import {
  ACCEPTS_ORDERS,
  hydrateBill,
  isUnpaid,
  mergeItems,
  stampInfo,
} from "@/features/billing/billing";
import { buildDemo } from "@/features/demo/seed";
import { advance } from "@/features/orders/kitchen";
import {
  canRelease,
  occupied,
  released,
  tableKey,
  tableState,
} from "@/features/tables/tables";
import { api } from "@/services/api";
import {
  cloudSignIn,
  cloudSignOut,
  currentRole,
  ensureSession,
} from "@/services/supabase/auth";
import { CLOUD, emit } from "@/services/supabase/client";
import {
  byAt,
  byCreated,
  usePersisted,
  useShared,
} from "@/services/supabase/sync";
import type {
  Account,
  AuthFlags,
  Bill,
  Booking,
  BookingStatus,
  CartLine,
  HydratedBill,
  Lang,
  MenuItem,
  MenuOverride,
  Message,
  MessageStatus,
  Order,
  PayMethod,
  PlaceOrderInput,
  Prefs,
  Result,
  Review,
  Role,
  ServiceRequest,
  ServiceType,
  Session,
  Settings,
  TableState,
  Totals,
  UpiPayee,
} from "@/types/domain";
import { dayKey, isMobile } from "@/utils/format";
import { calcTotals } from "@/utils/pricing";
import {
  cancelOrderWithReason,
  changeOrderStage,
  advanceService,
  requestService,
} from "@/features/staff/staffActions";
import { ToastProvider, useToast } from "./ToastContext";

/** Which screens each role unlocks. */
const GRANTS: Record<Role, AuthFlags> = {
  admin: { admin: true, staff: true, kitchen: true, waiter: true },
  staff: { staff: true, kitchen: true, waiter: true },
  kitchen: { kitchen: true },
  waiter: { waiter: true },
};
const NO_AUTH: AuthFlags = {
  admin: false,
  staff: false,
  kitchen: false,
  waiter: false,
};
const errText = (e: unknown): string => {
  if (e instanceof Error) return e.message;
  if (e && typeof e === "object") {
    const error = e as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      code?: unknown;
    };
    const message = [error.message, error.details, error.hint]
      .filter(
        (part): part is string =>
          typeof part === "string" && part.trim().length > 0,
      )
      .join(" · ");
    if (message) {
      if (error.code === "PGRST202" && /rc_settle_bill/i.test(message)) {
        return "Cashier payment function is missing in Supabase. Apply supabase/migrations/0003_cart_sessions.sql, then retry.";
      }
      return message;
    }
  }
  return "Something went wrong. Please try again.";
};
const ok = <T,>(value?: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export interface StoreState extends Prefs {
  cart: CartLine[];
  favs: string[];
  orders: Order[];
  bills: HydratedBill[];
  myBill: HydratedBill | null;
  upi: UpiPayee;
  reviewUrl: string;
  accounts: Record<string, Account>;
  /** Profile shown on the Account page for the signed-in mobile (cloud: only after a paid bill from this phone). */
  myAccount: Account | null;
  user: string | null;
  reviews: (Omit<Review, "at"> & { at?: number })[];
  bookings: Booking[];
  messages: Message[];
  overrides: Record<string, MenuOverride>;
  tables: Record<string, TableState>;
  /** Waiter / service calls (real backend rows in cloud mode). */
  serviceRequests: ServiceRequest[];
  /** Display name of the signed-in staff member on this device. */
  staffName: string;
  menu: MenuItem[];
  totals: Totals;
  cartCount: number;
  auth: AuthFlags;
}

export interface StoreActions {
  setLang: (lang: Lang) => void;
  setTable: (table: number) => void;
  toast: (msg: string) => void;
  toggleFav: (id: string) => void;
  addToCart: (line: CartLine) => void;
  changeQty: (i: number, d: number) => void;
  removeLine: (i: number) => void;
  /** Edit one line's kitchen instruction; merges into an identical line if one exists. */
  setLineNote: (i: number, note: string) => void;
  /** Customer sends the cart to the kitchen. Resolves to the new order id. */
  placeOrder: (input: PlaceOrderInput) => Promise<Result<string>>;
  /** Kitchen / waiter: New → Preparing → Ready → Served. */
  advanceOrder: (id: string) => void;
  /** Authoritative stage change. Resolves only after the database confirms (or local state updates). */
  setOrderStage: (
    id: string,
    stage: "preparing" | "ready" | "served",
  ) => Promise<Result>;
  /** Cancel with reason (kitchen / staff / admin). Never deletes the order. */
  cancelOrder: (id: string, reason: string) => Promise<Result>;
  /** Waiter / staff: move a service request one step forward. */
  advanceServiceRequest: (id: string) => Promise<Result>;
  /** Customer: create a service call (idempotent). */
  createServiceRequest: (
    type: ServiceType,
    note?: string,
  ) => Promise<Result<ServiceRequest>>;
  setStaffName: (name: string) => void;
  requestCounter: (billId: string) => Promise<Result>;
  cancelPayRequest: (billId: string) => Promise<Result>;
  submitUpi: (billId: string, ref: string) => Promise<Result>;
  /** Record how the customer intends to pay at the counter. Never marks the bill paid. */
  setPayPreference: (billId: string, pref: "counter" | "upi") => Promise<Result>;
  rejectUpi: (billId: string) => void;
  settleBill: (billId: string, method: PayMethod) => Promise<Result>;
  redeemStamp: (mobile: string) => void;
  attachCustomer: (
    billId: string,
    c: { name: string; mobile: string },
  ) => Result;
  /** Local (demo) mode only: makes a code shown on screen. */
  requestLogin: (mobile: string) => Result<string>;
  login: (mobile: string, name?: string) => void;
  logout: () => void;
  renameAccount: (mobile: string, name: string) => Promise<boolean>;
  addReview: (r: Omit<Review, "at">) => Promise<Result>;
  addBooking: (b: Omit<Booking, "at">) => Promise<Result>;
  addMessage: (m: Omit<Message, "at">) => Promise<Result>;
  setOverride: (id: string, patch: MenuOverride) => void;
  /** Admin moderation (cloud writes are RLS-checked to staff): hide/restore a customer review. */
  setReviewHidden: (at: number, hidden: boolean) => void;
  /** Admin inbox: mark a contact message new/read/resolved. */
  setMessageStatus: (at: number, status: MessageStatus) => void;
  /** Admin bookings: move a booking new/confirmed/completed/cancelled. */
  setBookingStatus: (at: number, status: BookingStatus) => void;
  saveSettings: (patch: Settings) => void;
  /** Guests sat down without ordering on a phone (walk-in). */
  seatTable: (n: number) => void;
  /** "Customer left": frees the table, only when every bill on it is paid. */
  releaseTable: (n: number) => Result;
  unlock: (role: Role, secret: string) => Promise<boolean>;
  lock: () => void;
  seedDemo: () => void;
  clearAll: () => Promise<void>;
}

export type Store = StoreState & StoreActions;

const Ctx = createContext<Store | null>(null);
export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}

function readAuth(): AuthFlags {
  try {
    return (
      (JSON.parse(
        sessionStorage.getItem("rc2.auth") || "null",
      ) as AuthFlags | null) || {}
    );
  } catch {
    return {};
  }
}

function StoreInner({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [auth, setAuthState] = useState<AuthFlags>(readAuth);
  const team = !!(auth.admin || auth.staff || auth.kitchen || auth.waiter);
  const cashier = !!(auth.admin || auth.staff);

  const [prefs, setPrefs] = usePersisted<Prefs>("rc2.prefs", {
    table: 5,
    lang: "en",
  });
  const [cart, setCart] = usePersisted<CartLine[]>("rc2.cart", []);
  const [favs, setFavs] = usePersisted<string[]>("rc2.favs", []);
  const [user, setUser] = usePersisted<string | null>("rc2.user", null);
  const [session, setSession] = usePersisted<Session>("rc2.session", {
    billId: null,
  }); // this phone's current bill
  const [orders, setOrders, mergeOrders] = useShared<Order>("rc2.orders", [], {
    table: "rc_orders",
    sort: byCreated,
  });
  const [rawBills, setBills, mergeBills] = useShared<Bill>("rc2.bills", [], {
    table: "rc_bills",
    sort: byCreated,
  });
  const [accounts, setAccounts, mergeAccounts] = useShared<Account>(
    "rc2.accounts",
    {},
    { table: "rc_accounts", kind: "map", enabled: cashier },
  );
  const [settings, setSettings] = useShared<string>(
    "rc2.settings",
    {},
    { table: "rc_settings", kind: "map" },
  );
  const [reviews, setReviews, mergeReviews] = useShared<Review>(
    "rc2.reviews",
    [],
    { table: "rc_reviews", idOf: (x) => String(x.at), sort: byAt },
  );
  const [bookings, setBookings, mergeBookings] = useShared<Booking>(
    "rc2.bookings",
    [],
    {
      table: "rc_bookings",
      idOf: (x) => String(x.at),
      sort: byAt,
      enabled: cashier,
    },
  );
  const [messages, setMessages, mergeMessages] = useShared<Message>(
    "rc2.messages",
    [],
    {
      table: "rc_messages",
      idOf: (x) => String(x.at),
      sort: byAt,
      enabled: cashier,
    },
  );
  const [overrides, setOverrides] = useShared<MenuOverride>(
    "rc2.menuov",
    {},
    { table: "rc_menu_overrides", kind: "map" },
  );
  const [tables, setTables, mergeTables] = useShared<TableState>(
    "rc2.tables",
    {},
    { table: "rc_tables", kind: "map", enabled: team },
  );
  const [serviceRequests, setServiceRequests, mergeServiceRequests] =
    useShared<ServiceRequest>("rc2.service", [], {
      table: "rc_service_requests",
      sort: byCreated,
      enabled: team,
    });
  const [staffName, setStaffNameState] = usePersisted<string>(
    "rc2.staffName",
    "",
  );
  const [cloudAccount, setCloudAccount] = useState<Account | null>(null);
  // Cloud: names typed on this phone before the first paid bill (the server profile appears after that).
  const [localNames, setLocalNames] = usePersisted<Record<string, string>>(
    "rc2.names",
    {},
  );

  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const billsRef = useRef(rawBills);
  billsRef.current = rawBills;
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const cartRef = useRef(cart);
  cartRef.current = cart;
  const placeKeyRef = useRef<{ fp: string; key: string } | null>(null);

  // Cloud: a team session must not outlive the unlocked screen; everyone else gets an anonymous customer session.
  useEffect(() => {
    if (!CLOUD) return;
    void (async () => {
      const role = await currentRole();
      if (role && !Object.values(readAuth()).some(Boolean))
        await cloudSignOut();
      else await ensureSession();
    })();
  }, []);

  useEffect(() => {
    document.documentElement.lang = prefs.lang === "bn" ? "bn" : "en";
  }, [prefs.lang]);

  const menu = useMemo(
    () =>
      MENU.map((m) => ({
        ...m,
        price: overrides[m.id]?.price ?? m.price,
        off: !!overrides[m.id]?.off,
        popular: overrides[m.id]?.popular ?? m.popular,
        isNew: overrides[m.id]?.isNew ?? m.isNew,
        featured: overrides[m.id]?.featured ?? m.featured,
      })),
    [overrides],
  );
  const totals = useMemo(() => calcTotals(cart), [cart]);
  // Badge represents dish types, regardless of portions or option variants.
  const cartCount = new Set(cart.map((l) => l.id)).size;
  const bills = useMemo(
    () => rawBills.map((b) => hydrateBill(b, orders)),
    [rawBills, orders],
  );
  const hydratedRef = useRef(bills);
  hydratedRef.current = bills;
  const reviewUrl = settings.reviewUrl || "";
  const upi = useMemo<UpiPayee>(
    () => ({
      vpa: settings.upiId || SITE.upiId,
      name: settings.upiName || SITE.upiName,
    }),
    [settings],
  );

  /** The bill this phone is currently working on: its own session bill, else the logged-in customer's unpaid bill. */
  const myBill = useMemo(() => {
    const s = bills.find((b) => b.id === session.billId);
    if (s && (isUnpaid(s) || !user || s.mobile === user || !s.mobile)) return s;
    return (
      (user && bills.find((b) => b.mobile === user && isUnpaid(b))) || s || null
    );
  }, [bills, session.billId, user]);

  // Cloud: the customer's own profile (stamp card) once they have paid a bill from this phone.
  const paidMine = bills.filter(
    (b) => b.status === "paid" && b.mobile === user,
  ).length;
  useEffect(() => {
    if (!CLOUD || !user || team) {
      setCloudAccount(null);
      return;
    }
    let alive = true;
    api
      .myAccount(user)
      .then((a) => {
        if (alive) setCloudAccount(a);
      })
      .catch(() => {
        /* offline: keep what we have */
      });
    return () => {
      alive = false;
    };
  }, [user, paidMine, team]);

  const myAccount = useMemo<Account | null>(() => {
    if (!user) return null;
    const known = CLOUD && !cashier ? cloudAccount : accounts[user];
    if (known) return known;
    const mine = bills
      .filter((b) => b.mobile === user)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return {
      mobile: user,
      name: mine.find((b) => b.name)?.name || localNames[user] || "Guest",
      created: mine[0]?.createdAt || new Date().toISOString(),
      visits: 0,
    };
  }, [user, cloudAccount, accounts, bills, cashier, localNames]);

  const actions = useMemo<Omit<StoreActions, "toast">>(() => {
    const setAuth = (next: AuthFlags) => {
      try {
        sessionStorage.setItem("rc2.auth", JSON.stringify(next));
      } catch {
        /* ignore */
      }
      setAuthState(next);
    };
    const upsertAccount = (mobile: string, name: string, iso: string) =>
      setAccounts((a) => {
        const cur = a[mobile] || { mobile, name, created: iso, visits: 0 };
        return { ...a, [mobile]: { ...cur, name: name || cur.name } };
      });
    const patchBill = (id: string, fn: (b: Bill) => Bill) =>
      setBills((bs) => {
        const n = bs.map((b) => (b.id === id ? fn(b) : b));
        billsRef.current = n;
        return n;
      });
    const occupy = (n: number, iso: string) =>
      setTables((t) =>
        tableState(n, t).status === "occupied"
          ? t
          : { ...t, [tableKey(n)]: occupied(n, iso) },
      );

    /** Customer bill action: database function in cloud mode, local change otherwise. */
    const billAction = async (
      billId: string,
      cloud: () => Promise<Bill>,
      local: (b: Bill) => Bill,
    ): Promise<Result> => {
      if (!CLOUD) {
        patchBill(billId, local);
        return ok();
      }
      try {
        mergeBills([await cloud()]);
        return ok();
      } catch (e) {
        const m = errText(e);
        toast(m);
        return fail(m);
      }
    };

    /** Local mode: the same rules as rc_place_order in the database. */
    const placeLocal = ({
      name,
      mobile,
      method = "counter",
      upiRef = "",
    }: PlaceOrderInput): string => {
      const nowIso = new Date().toISOString();
      const day = dayKey();
      const nm = (name || "").trim();
      const m = mobile && isMobile(mobile) ? mobile : null;
      const lines = cartRef.current;
      const t = calcTotals(lines);
      const table = prefs.table;

      let bill: Bill | null = null;
      if (m)
        bill =
          billsRef.current.find(
            (b) =>
              ACCEPTS_ORDERS.includes(b.status) &&
              b.mobile === m &&
              b.table === table,
          ) || null;
      if (!bill) {
        const sb = billsRef.current.find(
          (b) =>
            b.id === sessionRef.current.billId &&
            ACCEPTS_ORDERS.includes(b.status),
        );
        if (sb && sb.table === table && (!m || !sb.mobile || sb.mobile === m))
          bill = sb;
      }
      let billId: string;
      if (bill) {
        billId = bill.id;
        patchBill(billId, (b) => ({
          ...b,
          table,
          status: "open",
          mobile: b.mobile || m,
          name: b.name || nm,
        }));
      } else {
        const bn =
          billsRef.current.filter(
            (b) => b.id.startsWith("RCB" + day) && !b.demo,
          ).length + 1;
        billId = `RCB${day}${String(bn).padStart(3, "0")}`;
        const nb: Bill = {
          id: billId,
          table,
          mobile: m,
          name: nm,
          status: "open",
          createdAt: nowIso,
        };
        billsRef.current = [nb, ...billsRef.current];
        setBills(billsRef.current);
      }

      const n =
        ordersRef.current.filter(
          (o) =>
            o.id.startsWith("RC" + day) && !o.id.startsWith("RCB") && !o.demo,
        ).length + 1;
      const order: Order = {
        id: `RC${day}${String(n).padStart(3, "0")}`,
        billId,
        table,
        items: lines.map((l) => ({ ...l })),
        ...t,
        status: 2,
        times: [nowIso, nowIso],
        createdAt: nowIso,
        mobile: m,
        name: nm,
      };
      ordersRef.current = [order, ...ordersRef.current];
      setOrders(ordersRef.current);
      // Payment is chosen before the order is confirmed. The whole running bill (all orders so far) is what gets paid.
      const billTotal = calcTotals(
        mergeItems(ordersRef.current.filter((o) => o.billId === billId)),
      ).total;
      if (method === "upi")
        patchBill(billId, (b) => ({
          ...b,
          status: "upi_pending",
          upiRef: (upiRef || "").trim(),
          upiAmount: billTotal,
          upiAt: nowIso,
          counterAt: null,
        }));
      else
        patchBill(billId, (b) => ({
          ...b,
          status: "counter",
          counterAt: nowIso,
        }));
      if (m && nm) upsertAccount(m, nm, nowIso);
      occupy(table, nowIso);
      setSession({ billId });
      if (m && nm) setUser(m); // profile is created and this phone is signed in
      setCart([]);
      return order.id;
    };

    const placeCloud = async ({
      name,
      mobile,
      method = "counter",
      upiRef = "",
    }: PlaceOrderInput): Promise<string> => {
      const fp = [
        prefs.table,
        ...cartRef.current.map((l) =>
          [l.id, l.desc, l.note, l.qty, l.unit, l.size ?? "", (l.addons ?? []).join("+")].join(":"),
        ),
      ].join("|");
      if (!placeKeyRef.current || placeKeyRef.current.fp !== fp)
        placeKeyRef.current = { fp, key: crypto.randomUUID() };
      const res = await api.placeOrder({
        table: prefs.table,
        lines: cartRef.current,
        name: (name || "").trim(),
        mobile: mobile && isMobile(mobile) ? mobile : null,
        method,
        upiRef: (upiRef || "").trim(),
        clientKey: placeKeyRef.current.key,
      });
      mergeOrders([res.order]);
      mergeBills([res.bill]);
      setSession({ billId: res.bill.id });
      if (res.order.mobile && res.order.name) setUser(res.order.mobile);
      placeKeyRef.current = null;
      setCart([]);
      return res.order.id;
    };

    return {
      setLang: (lang) => setPrefs((p) => ({ ...p, lang })),
      setTable: (table) => setPrefs((p) => ({ ...p, table })),
      toggleFav: (id) =>
        setFavs((f) =>
          f.includes(id) ? f.filter((x) => x !== id) : [...f, id],
        ),
      addToCart: (line) =>
        setCart((c) => {
          const i = c.findIndex(
            (l) =>
              l.id === line.id && l.desc === line.desc && l.note === line.note,
          );
          if (i < 0)
            return [...c, { ...line, qty: Math.min(MAX_ORDER_QTY, line.qty) }];
          return c.map((l, k) =>
            k === i
              ? { ...l, qty: Math.min(MAX_ORDER_QTY, l.qty + line.qty) }
              : l,
          );
        }),
      changeQty: (i, d) =>
        setCart((c) =>
          c.flatMap((l, k) =>
            k !== i
              ? [l]
              : l.qty + d < 1
                ? []
                : [{ ...l, qty: Math.min(MAX_ORDER_QTY, l.qty + d) }],
          ),
        ),
      removeLine: (i) => setCart((c) => c.filter((_, k) => k !== i)),
      setLineNote: (i, note) =>
        setCart((c) => {
          const line = c[i];
          if (!line) return c;
          const trimmed = note.trim();
          if (trimmed === line.note) return c;
          const j = c.findIndex(
            (l, k) =>
              k !== i && l.id === line.id && l.desc === line.desc && l.note === trimmed,
          );
          if (j < 0)
            return c.map((l, k) => (k === i ? { ...l, note: trimmed } : l));
          return c.flatMap((l, k) =>
            k === i
              ? []
              : k === j
                ? [{ ...l, qty: Math.min(MAX_ORDER_QTY, l.qty + line.qty) }]
                : [l],
          );
        }),

      placeOrder: async (input) => {
        if (!cartRef.current.length) return fail("Your cart is empty");
        if (!CLOUD) return ok(placeLocal(input));
        try {
          return ok(await placeCloud(input));
        } catch (e) {
          return fail(errText(e));
        }
      },

      advanceOrder: (id) =>
        setOrders((os) => os.map((o) => (o.id === id ? advance(o) : o))),

      setOrderStage: (id, stage) =>
        changeOrderStage({ orders, setOrders, mergeOrders }, id, stage),

      cancelOrder: (id, reason) =>
        cancelOrderWithReason(
          { orders, setOrders, mergeOrders, staffName },
          id,
          reason,
        ),

      advanceServiceRequest: (id) =>
        advanceService(
          {
            serviceRequests,
            setServiceRequests,
            mergeServiceRequests,
            staffName,
          },
          id,
        ),

      createServiceRequest: (type, note) =>
        requestService(
          { serviceRequests, setServiceRequests, mergeServiceRequests },
          prefs.table,
          type,
          note,
        ),

      setStaffName: (name) => setStaffNameState(name.trim().slice(0, 60)),

      /** Customer: "I'll pay at the counter". The counter screen highlights this bill. */
      requestCounter: (billId) =>
        billAction(
          billId,
          () => api.requestCounter(billId),
          (b) =>
            b.status === "open"
              ? { ...b, status: "counter", counterAt: new Date().toISOString() }
              : b,
        ),
      cancelPayRequest: (billId) =>
        billAction(
          billId,
          () => api.cancelPayRequest(billId),
          (b) =>
            b.status === "counter"
              ? { ...b, status: "open", counterAt: null }
              : b,
        ),
      /** Customer: "I paid by UPI". Locks the bill until the cashier confirms the money arrived. */
      submitUpi: (billId, ref) => {
        const total =
          hydratedRef.current.find((x) => x.id === billId)?.total ?? 0;
        return billAction(
          billId,
          () => api.submitUpi(billId, ref),
          (b) =>
            ACCEPTS_ORDERS.includes(b.status)
              ? {
                  ...b,
                  status: "upi_pending",
                  upiRef: (ref || "").trim(),
                  upiAmount: total,
                  upiAt: new Date().toISOString(),
                }
              : b,
        );
      },
      /** Customer: how they intend to pay at the counter. Preference only — the bill stays unpaid until the cashier settles it. */
      setPayPreference: (billId, pref) => {
        const now = new Date().toISOString();
        return billAction(
          billId,
          () => api.setPayPreference(billId, pref),
          (b) => {
            if (b.status === "paid" || b.status === "upi_pending") return b;
            return pref === "counter"
              ? { ...b, status: "counter" as const, counterAt: now, payPref: "counter" as const, payPrefAt: now }
              : { ...b, status: "open" as const, counterAt: null, payPref: "upi" as const, payPrefAt: now };
          },
        );
      },
      /** Cashier: the UPI money did not arrive. */
      rejectUpi: (billId) =>
        patchBill(billId, (b) =>
          b.status === "upi_pending"
            ? { ...b, status: "open", upiRef: "", upiAmount: null }
            : b,
        ),

      /** Cashier: closes the bill as paid (Cash or UPI). Counts one visit. The table stays occupied until "Customer left". */
      settleBill: async (billId, method) => {
        const b = hydratedRef.current.find((x) => x.id === billId);
        if (!b || b.status === "paid")
          return fail("This bill is already closed");
        const iso = new Date().toISOString();
        if (CLOUD) {
          try {
            mergeBills([await api.settleBill(billId, method)]);
          } catch (e) {
            return fail(errText(e));
          }
        } else {
          patchBill(billId, (x) => ({
            ...x,
            status: "paid",
            payMethod: method,
            paidAt: iso,
            paidTotal: b.total,
          }));
        }
        const mob = b.mobile;
        if (mob)
          setAccounts((a) =>
            a[mob]
              ? { ...a, [mob]: { ...a[mob], visits: a[mob].visits + 1 } }
              : a,
          );
        return ok();
      },

      /** Cashier: the customer collected the free chai from a full stamp card. */
      redeemStamp: (mobile) =>
        setAccounts((a) =>
          a[mobile] && stampInfo(a[mobile]).ready
            ? {
                ...a,
                [mobile]: {
                  ...a[mobile],
                  redeemed: (a[mobile].redeemed || 0) + 1,
                },
              }
            : a,
        ),

      /** Cashier: attach a name + mobile to a walk-in bill. Creates the customer profile. */
      attachCustomer: (billId, { name, mobile }) => {
        const nm = (name || "").trim();
        if (!isMobile(mobile || ""))
          return fail("Enter a valid 10-digit mobile number");
        if (!nm) return fail("Enter the customer name");
        patchBill(billId, (b) => ({ ...b, mobile, name: nm }));
        setOrders((os) =>
          os.map((o) => (o.billId === billId ? { ...o, mobile, name: nm } : o)),
        );
        upsertAccount(mobile, nm, new Date().toISOString());
        return ok();
      },

      requestLogin: (mobile) => {
        if (!isMobile(mobile))
          return fail("Enter a valid 10-digit mobile number");
        return ok(String(1000 + Math.floor(Math.random() * 9000)));
      },
      login: (mobile, name) => {
        if (name && !CLOUD)
          upsertAccount(mobile, name, new Date().toISOString());
        if (name && CLOUD) setLocalNames((m) => ({ ...m, [mobile]: name }));
        setUser(mobile);
      },
      logout: () => {
        setUser(null);
        setSession({ billId: null });
      },
      renameAccount: async (mobile, name) => {
        const nm = name.trim();
        if (!nm) return false;
        if (CLOUD && !cashier) {
          try {
            setCloudAccount(await api.renameAccount(mobile, nm));
            return true;
          } catch (e) {
            toast(errText(e));
            return false;
          }
        }
        setAccounts((a) =>
          a[mobile] ? { ...a, [mobile]: { ...a[mobile], name: nm } } : a,
        );
        return true;
      },

      addReview: async (r) => {
        if (!CLOUD) {
          setReviews((x) => [{ ...r, at: Date.now() }, ...x]);
          return ok();
        }
        try {
          mergeReviews([await api.addReview(r)]);
          return ok();
        } catch (e) {
          return fail(errText(e));
        }
      },
      addBooking: async (b) => {
        if (!CLOUD) {
          setBookings((x) => [{ ...b, at: Date.now() }, ...x]);
          return ok();
        }
        try {
          await api.addBooking(b);
          return ok();
        } catch (e) {
          return fail(errText(e));
        }
      },
      addMessage: async (m) => {
        if (!CLOUD) {
          setMessages((x) => [{ ...m, at: Date.now() }, ...x]);
          return ok();
        }
        try {
          await api.addMessage(m);
          return ok();
        } catch (e) {
          return fail(errText(e));
        }
      },
      setOverride: (id, patch) =>
        setOverrides((o) => ({ ...o, [id]: { ...o[id], ...patch } })),
      setReviewHidden: (at, hidden) =>
        setReviews((xs) => xs.map((r) => (r.at === at ? { ...r, hidden } : r))),
      setMessageStatus: (at, status) =>
        setMessages((xs) => xs.map((m) => (m.at === at ? { ...m, status } : m))),
      setBookingStatus: (at, status) =>
        setBookings((xs) => xs.map((b) => (b.at === at ? { ...b, status } : b))),
      saveSettings: (patch) =>
        setSettings((s) => ({
          ...s,
          ...(Object.fromEntries(
            Object.entries(patch).filter(([, v]) => v !== undefined),
          ) as Record<string, string>),
        })),

      seatTable: (n) => occupy(n, new Date().toISOString()),
      releaseTable: (n) => {
        if (!canRelease(n, billsRef.current))
          return fail(
            `Table ${n} still has an unpaid bill. Close the bill first.`,
          );
        setTables((t) => ({
          ...t,
          [tableKey(n)]: released(tableState(n, t), new Date().toISOString()),
        }));
        return ok();
      },

      unlock: async (role, secret) => {
        if (CLOUD) {
          // The database checks the password, so no PIN or password is stored in the website code.
          const r = await cloudSignIn(role, secret);
          if (r.ok) {
            setAuth(GRANTS[r.role]);
            return true;
          }
          if (r.network)
            toast(
              "Could not reach the server. Check the internet and try again.",
            );
          else if (!/invalid|credentials/i.test(r.error)) toast(r.error);
          return false;
        }
        const good =
          role === "admin"
            ? secret === SITE.adminPass
            : secret === SITE.staffPin;
        if (good) setAuth(GRANTS[role]);
        return good;
      },
      lock: () => {
        // One session per device: locking any team screen locks them all.
        setAuth(NO_AUTH);
        if (CLOUD) {
          // Do not leave customer names / numbers cached on a shared device.
          mergeAccounts({}, true);
          mergeBookings([], true);
          mergeMessages([], true);
          mergeTables({}, true);
          void cloudSignOut();
        }
      },

      seedDemo: () => {
        if (CLOUD) {
          toast(
            "Demo data is for local testing only. It is disabled when the cloud is on.",
          );
          return;
        }
        if (ordersRef.current.some((o) => o.demo)) return;
        const demo = buildDemo(MENU);
        setOrders((os) => [...os, ...demo.orders]);
        setBills((bs) => [...demo.bills, ...bs]);
        setAccounts((a) => ({ ...demo.accounts, ...a }));
        setTables((t) => {
          const next = { ...t };
          demo.bills.forEach((b) => {
            if (b.status !== "paid")
              next[tableKey(b.table)] = occupied(b.table, b.createdAt);
          });
          return next;
        });
      },
      clearAll: async () => {
        setCart([]);
        setUser(null);
        setSession({ billId: null });
        if (CLOUD) {
          try {
            await api.clearAll();
            emit("rc:auth");
          } catch (e) {
            toast(errText(e));
          }
          return;
        }
        setOrders([]);
        setBills([]);
        setAccounts({});
        setReviews([]);
        setBookings([]);
        setMessages([]);
        setOverrides({});
        setTables({});
      },
    };
  }, [
    prefs.table,
    cashier,
    toast,
    setPrefs,
    setCart,
    setFavs,
    setOrders,
    setBills,
    setAccounts,
    setUser,
    setSession,
    setSettings,
    setReviews,
    setBookings,
    setMessages,
    setOverrides,
    setTables,
    setLocalNames,
    mergeOrders,
    mergeBills,
    mergeReviews,
    mergeAccounts,
    mergeBookings,
    mergeMessages,
    mergeTables,
  ]);

  const allReviews = useMemo(() => reviews, [reviews]);

  const value = useMemo<Store>(
    () => ({
      ...prefs,
      cart,
      favs,
      orders,
      bills,
      myBill,
      upi,
      reviewUrl,
      accounts,
      myAccount,
      user,
      reviews: allReviews,
      bookings,
      messages,
      overrides,
      tables,
      serviceRequests,
      staffName,
      menu,
      totals,
      cartCount,
      auth,
      toast,
      ...actions,
    }),
    [
      prefs,
      cart,
      favs,
      orders,
      bills,
      myBill,
      upi,
      reviewUrl,
      accounts,
      myAccount,
      user,
      allReviews,
      bookings,
      messages,
      overrides,
      tables,
      serviceRequests,
      staffName,
      menu,
      totals,
      cartCount,
      auth,
      toast,
      actions,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <StoreInner>{children}</StoreInner>
    </ToastProvider>
  );
}

export { useToast };
