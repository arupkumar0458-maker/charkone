/**
 * Cloud sync layer.
 *
 * Every shared collection (orders, bills, customers, reviews, …) is a table with the same shape:
 *   id text primary key, data jsonb, updated_at timestamptz   (see supabase/migrations)
 * The app keeps working with plain arrays / objects: `useShared` mirrors them to localStorage, loads them from Supabase,
 * keeps them live (realtime + a polling backup) and, for team screens, diffs every change and writes only changed rows.
 * Customers never write tables directly: their actions go through database functions (services/api.ts) and the
 * results are merged in with `mergeLocal`.
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import { CLOUD, emit, sb, setStatus } from "./client";

/** Shared by every table channel: tells the kitchen whether the websocket really is live. */
const markRealtime = (connected: boolean): void =>
  setStatus({ realtime: connected ? "connected" : "disconnected" });

const LOAD_LIMIT = 1500; // newest rows per table loaded on a device
const POLL_MS = 3000; // backup refresh while the live connection is down
const POLL_LIVE_MS = 15000; // backup refresh while the live connection is up (saves free-tier quota)

/* ---------------------------------------------------------------- localStorage state */
/** useState that mirrors to localStorage and syncs across tabs of the same browser. */
export function usePersisted<T>(
  key: string,
  initial: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key);
      return s ? (JSON.parse(s) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {
      /* storage full or blocked */
    }
  }, [key, v]);
  useEffect(() => {
    const h = (e: StorageEvent) => {
      if (e.key === key && e.newValue) {
        try {
          setV(JSON.parse(e.newValue) as T);
        } catch {
          /* ignore */
        }
      }
    };
    window.addEventListener("storage", h);
    return () => window.removeEventListener("storage", h);
  }, [key]);
  return [v, setV];
}

/* ---------------------------------------------------------------- sort helpers */
export const byCreated = (
  a: { createdAt?: string },
  b: { createdAt?: string },
): number => String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
export const byAt = (a: { at?: number }, b: { at?: number }): number =>
  (b.at || 0) - (a.at || 0);

/* ---------------------------------------------------------------- diff + write queue */
type Row = { id: string; data: unknown };
interface Diff {
  inserts: Row[];
  updates: Row[];
  deletes: string[];
}
type Kind = "list" | "map";

const same = (a: unknown, b: unknown): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

function toMap<V>(
  kind: Kind,
  idOf: (x: V) => string,
  v: unknown,
): Record<string, V> {
  return kind === "map"
    ? (v as Record<string, V>)
    : Object.fromEntries((v as V[]).map((i) => [idOf(i), i]));
}

function diff<V>(
  kind: Kind,
  idOf: (x: V) => string,
  prev: unknown,
  next: unknown,
): Diff {
  const p = toMap(kind, idOf, prev);
  const n = toMap(kind, idOf, next);
  const out: Diff = { inserts: [], updates: [], deletes: [] };
  for (const id of Object.keys(n)) {
    if (n[id] === undefined) continue;
    if (!(id in p)) out.inserts.push({ id, data: n[id] });
    else if (!same(p[id], n[id])) out.updates.push({ id, data: n[id] });
  }
  for (const id of Object.keys(p))
    if (!(id in n) || n[id] === undefined) out.deletes.push(id);
  return out;
}

// Rows we wrote ourselves: their realtime echo is ignored so a slow echo can never roll back a newer local change.
const own = new Map<string, number>();
const ownKey = (table: string, id: string, data: unknown) =>
  `${table}:${id}:${JSON.stringify(data)}`;
function remember(table: string, rows: Row[]): void {
  const now = Date.now();
  for (const [k, t] of own) if (t < now) own.delete(k);
  rows.forEach((r) => own.set(ownKey(table, r.id, r.data), now + 15000));
}
const peekOwn = (table: string, id: string, data: unknown): boolean =>
  own.has(ownKey(table, id, data));
function isOwnEcho(table: string, id: string, data: unknown): boolean {
  const k = ownKey(table, id, data);
  if (!own.has(k)) return false;
  own.delete(k);
  return true;
}

interface DbError {
  code?: string;
  message?: string;
  permanent?: boolean;
}
const chains: Record<string, Promise<void>> = {};
const pending: Record<string, number> = {};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs a write; retries a few times on network trouble so a weak mobile signal never silently loses a change. */
export async function withRetry<T>(job: () => Promise<T>): Promise<T> {
  const waits = [1000, 3000, 8000, 15000];
  for (let i = 0; ; i++) {
    try {
      return await job();
    } catch (err) {
      const e = err as DbError;
      const permanent =
        e &&
        (e.permanent ||
          (e.code &&
            /^(42|23|22|28|P0|PGRST)/.test(String(e.code)) &&
            e.code !== "PGRST301"));
      if (permanent || i >= waits.length) throw err;
      await sleep(waits[i]);
    }
  }
}

function enqueue(table: string, job: () => Promise<void>): void {
  pending[table] = (pending[table] || 0) + 1;
  chains[table] = (chains[table] || Promise.resolve())
    .then(() => withRetry(job))
    .then(() => setStatus({ mode: "live", error: "" }))
    .catch((e: DbError) => {
      console.warn(`[cloud] ${table} write failed`, e);
      setStatus({
        mode: "error",
        error: e?.message || "Could not save to the cloud",
      });
      emit("rc:syncerror");
    })
    .finally(() => {
      pending[table] -= 1;
    });
}

async function writeRows(
  table: string,
  { inserts, updates, deletes }: Diff,
): Promise<void> {
  const db = sb();
  const upd = [...updates];
  if (inserts.length) {
    // updated_at is set by the database (trigger), never by this phone's clock
    const { error } = await db
      .from(table)
      .insert(inserts.map((r) => ({ id: r.id, data: r.data })));
    if (error) {
      if (error.code === "23505")
        upd.push(...inserts); // someone created the same id first, so update it instead
      else throw error;
    }
  }
  for (const r of upd) {
    const { data: hit, error } = await db
      .from(table)
      .update({ data: r.data })
      .eq("id", r.id)
      .select("id");
    if (error) throw error;
    if (!hit || hit.length === 0) {
      // Row missing or blocked by the security rules. A signed-in team session means the role is missing: say so loudly.
      const { data: sess } = await db.auth.getSession();
      if (sess?.session?.user?.app_metadata?.role) {
        throw Object.assign(
          new Error(
            `Not allowed to change ${table}. Run the database setup again, then lock and unlock.`,
          ),
          { permanent: true },
        );
      }
    }
  }
  if (deletes.length) {
    const { error } = await db.from(table).delete().in("id", deletes);
    if (error) throw error;
  }
}

/* ---------------------------------------------------------------- shared collection hook */
interface SharedOptions<V> {
  /** Supabase table. Without it (or in local mode) the value only lives in this browser. */
  table?: string;
  kind?: Kind;
  idOf?: (x: V) => string;
  sort?: (a: V, b: V) => number;
  /** Load / keep live only while true (e.g. staff-only tables on a customer's phone stay off). */
  enabled?: boolean;
}

type DbRow = { id: string; data: unknown; updated_at: string };
interface ChangePayload {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: Partial<DbRow>;
  old: Partial<DbRow>;
}

/**
 * Same API as useState (plus `mergeLocal`), but shared across every device when the cloud is configured.
 * kind 'list': array of objects, identified by idOf(item), kept in `sort` order.
 * kind 'map':  plain object, one row per key.
 * mergeLocal(rows, replace?): put rows the server already has (e.g. returned by a database function) into local state
 * without writing; with replace=true the local copy is replaced (used to clear cached staff data on lock).
 */
export function useShared<V>(
  key: string,
  initial: V[],
  opts: SharedOptions<V> & { kind?: "list" },
): [V[], Dispatch<SetStateAction<V[]>>, (rows: V[], replace?: boolean) => void];
export function useShared<V>(
  key: string,
  initial: Record<string, V>,
  opts: SharedOptions<V> & { kind: "map" },
): [
  Record<string, V>,
  Dispatch<SetStateAction<Record<string, V>>>,
  (rows: Record<string, V>, replace?: boolean) => void,
];
export function useShared<V>(
  key: string,
  initial: V[] | Record<string, V>,
  {
    table,
    kind = "list",
    idOf = (x: V) => (x as { id: string }).id,
    sort,
    enabled = true,
  }: SharedOptions<V>,
) {
  type S = V[] | Record<string, V>;
  const [v, setLocal] = usePersisted<S>(key, initial);
  const ref = useRef<S>(v);
  ref.current = v;
  const cloud = CLOUD && Boolean(table) && enabled;
  const idRef = useRef(idOf);
  idRef.current = idOf;
  const sortRef = useRef(sort);
  sortRef.current = sort;

  const setV = useCallback(
    (upd: SetStateAction<S>) => {
      const prev = ref.current;
      const next = typeof upd === "function" ? (upd as (p: S) => S)(prev) : upd;
      if (next === prev) return;
      ref.current = next;
      setLocal(next);
      if (!cloud || !table) return;
      const d = diff(kind, idRef.current, prev, next);
      if (!d.inserts.length && !d.updates.length && !d.deletes.length) return;
      remember(table, [...d.inserts, ...d.updates]);
      enqueue(table, () => writeRows(table, d));
    },
    [cloud, kind, table, setLocal],
  );

  /** Upsert rows into local state only (no cloud write). */
  const mergeLocal = useCallback(
    (rows: S, replace = false) => {
      const cur = ref.current;
      let next: S;
      if (replace) next = rows;
      else if (kind === "map")
        next = {
          ...(cur as Record<string, V>),
          ...(rows as Record<string, V>),
        };
      else {
        const incoming = rows as V[];
        const ids = new Set(incoming.map((x) => idRef.current(x)));
        next = [
          ...incoming,
          ...(cur as V[]).filter((x) => !ids.has(idRef.current(x))),
        ];
        if (sortRef.current) next = [...next].sort(sortRef.current);
      }
      if (same(next, cur)) return;
      ref.current = next;
      setLocal(next);
    },
    [kind, setLocal],
  );

  useEffect(() => {
    if (!cloud || !table) return undefined;
    const db = sb();
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let live = false;
    let lastPoll = 0;
    const apply = (fn: (cur: S) => S) => {
      const n = fn(ref.current);
      if (n === ref.current) return;
      ref.current = n;
      setLocal(n);
    };
    const fromRows = (rows: DbRow[]): S =>
      kind === "map"
        ? Object.fromEntries(rows.map((r) => [r.id, r.data as V]))
        : rows.map((r) => r.data as V).sort(sortRef.current || (() => 0));

    /** Put one changed row into the current list / map (shared by realtime and polling). */
    const upsertOne = (id: string, d: V) =>
      apply((cur) => {
        if (kind === "map") {
          const m = cur as Record<string, V>;
          return same(m[id], d) ? cur : { ...m, [id]: d };
        }
        const list = cur as V[];
        const i = list.findIndex((x) => idRef.current(x) === id);
        if (i >= 0 && same(list[i], d)) return cur;
        const rest =
          i >= 0 ? list.map((x, k) => (k === i ? d : x)) : [d, ...list];
        return sortRef.current ? [...rest].sort(sortRef.current) : rest;
      });
    const removeOne = (id: string) =>
      apply((cur) => {
        if (kind === "map") {
          const m = cur as Record<string, V>;
          return id in m
            ? Object.fromEntries(Object.entries(m).filter(([k]) => k !== id))
            : cur;
        }
        const list = cur as V[];
        return list.some((x) => idRef.current(x) === id)
          ? list.filter((x) => idRef.current(x) !== id)
          : cur;
      });

    let lastTs = "";
    const newest = (rows: DbRow[]) =>
      rows.reduce(
        (m, r) => (r.updated_at && r.updated_at > m ? r.updated_at : m),
        lastTs,
      );

    const load = async () => {
      if ((pending[table] || 0) > 0) {
        clearTimeout(timer);
        timer = setTimeout(load, 800);
        return;
      } // let our own writes land first
      const { data, error } = await db
        .from(table)
        .select("id,data,updated_at")
        .order("updated_at", { ascending: false })
        .limit(LOAD_LIMIT);
      if (!alive) return;
      if (error) {
        setStatus({ mode: "error", error: error.message });
        return;
      }
      const rows = data as DbRow[];
      lastTs = newest(rows);
      const fresh = fromRows(rows);
      apply((cur) => (same(cur, fresh) ? cur : fresh));
      setStatus({ mode: "live", error: "" });
    };

    /** Cheap backup for realtime: fetch only rows changed since the last one. Works even if the websocket sleeps. */
    const poll = async () => {
      if (!alive || document.hidden || (pending[table] || 0) > 0 || !lastTs)
        return;
      if (live && Date.now() - lastPoll < POLL_LIVE_MS) return;
      lastPoll = Date.now();
      const { data, error } = await db
        .from(table)
        .select("id,data,updated_at")
        .gte("updated_at", lastTs)
        .order("updated_at", { ascending: true })
        .limit(500);
      if (!alive) return;
      if (error) {
        setStatus({ mode: "error", error: error.message });
        return;
      }
      setStatus({ mode: "live", error: "" });
      const rows = data as DbRow[];
      if (!rows.length) return;
      lastTs = newest(rows);
      for (const r of rows)
        if (!peekOwn(table, r.id, r.data)) upsertOne(r.id, r.data as V);
    };

    const onChange = (p: ChangePayload) => {
      if (p.eventType === "DELETE") {
        if (p.old?.id) removeOne(p.old.id);
        return;
      }
      const { id, data } = p.new;
      if (!id || isOwnEcho(table, id, data)) return;
      upsertOne(id, data as V);
    };

    const onOffline = () => markRealtime(false);
    window.addEventListener("offline", onOffline);
    const channel = db
      .channel(`rc-${table}`)
      .on(
        "postgres_changes" as never,
        { event: "*", schema: "public", table },
        onChange,
      )
      .subscribe((s: string) => {
        live = s === "SUBSCRIBED";
        markRealtime(live);
        if (live) load();
      });
    load();
    window.addEventListener("rc:auth", load); // rows appear once this phone / staff member is signed in
    window.addEventListener("online", load);
    const onVisible = () => {
      if (!document.hidden) load();
    };
    document.addEventListener("visibilitychange", onVisible);
    const pollTimer = setInterval(poll, POLL_MS);
    const fullTimer = setInterval(() => {
      if (!document.hidden) load();
    }, 60000); // also catches deletions
    return () => {
      alive = false;
      clearTimeout(timer);
      clearInterval(pollTimer);
      clearInterval(fullTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("rc:auth", load);
      window.removeEventListener("online", load);
      window.removeEventListener("offline", onOffline);
      db.removeChannel(channel);
    };
  }, [cloud, table, kind, setLocal]);

  return [v, setV, mergeLocal];
}
