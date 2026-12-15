import type {
  Order,
  Result,
  ServiceRequest,
  ServiceStatus,
  ServiceType,
} from "@/types/domain";
import { api } from "@/services/api";
import { CLOUD } from "@/services/supabase/client";
import { advance, kitchenStage } from "@/features/orders/kitchen";
import {
  isOpenRequest,
  localServiceId,
  nextServiceStatus,
} from "@/features/service/requests";
import { dayKey } from "@/utils/format";

/** Missing Staff Panel RPCs (migration 0004 not applied yet) get setup instructions, not a raw cache error. */
const missingRpcMessage = (msg: string, code: unknown): string | null => {
  const rpc = /rc_(order_stage|cancel_order|set_service_request|create_service_request)/i.exec(
    msg,
  )?.[1];
  if (!rpc) return null;
  if (code === "PGRST202" || /could not find the function/i.test(msg)) {
    return `Kitchen functions are not installed in Supabase yet. In the Supabase SQL Editor, run the full file supabase/migrations/0004_staff_panel.sql, wait about a minute, then retry. (Missing function: rc_${rpc})`;
  }
  return null;
};

export const errMessage = (e: unknown): string => {
  if (e && typeof e === "object") {
    const error = e as {
      message?: unknown;
      details?: unknown;
      hint?: unknown;
      code?: unknown;
    };
    const msg = [error.message, error.details, error.hint]
      .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
      .join(" · ");
    const mapped = missingRpcMessage(msg, error.code);
    if (mapped) return mapped;
    if (msg) return msg;
  }
  if (e instanceof Error) {
    const mapped = missingRpcMessage(e.message, undefined);
    if (mapped) return mapped;
    return e.message;
  }
  return "Something went wrong. Please try again.";
};

const ok = <T>(value?: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export interface StaffActionDeps {
  orders: Order[];
  serviceRequests: ServiceRequest[];
  setOrders: (updater: (orders: Order[]) => Order[]) => void;
  mergeOrders: (orders: Order[]) => void;
  setServiceRequests: (
    updater: (requests: ServiceRequest[]) => ServiceRequest[],
  ) => void;
  mergeServiceRequests: (requests: ServiceRequest[]) => void;
  staffName: string;
}

/**
 * Kitchen stage change with optimistic UI: the local order moves to the new
 * stage immediately, then the server response reconciles it. If the backend
 * rejects the change, the previous local order is restored.
 */
export async function changeOrderStage(
  deps: Pick<StaffActionDeps, "orders" | "setOrders" | "mergeOrders">,
  id: string,
  stage: "preparing" | "ready" | "served",
): Promise<Result> {
  const current = deps.orders.find((o) => o.id === id);
  // In cloud mode a stale local list must not block the server call;
  // in local mode there is no server to fall back on.
  if (!CLOUD && !current) return fail("Order not found");
  if (CLOUD) {
    let previous: Order | undefined;
    let optimistic: Order | undefined;
    deps.setOrders((os) => {
      const cur = os.find((o) => o.id === id);
      if (!cur) return os;
      previous = cur;
      const next = advance(cur);
      if (next === cur || kitchenStage(next) !== stage) return os;
      optimistic = next;
      return os.map((o) => (o.id === id ? next : o));
    });
    try {
      deps.mergeOrders([await api.orderStage(id, stage)]);
      return ok();
    } catch (e) {
      if (previous && optimistic) {
        const restore = previous;
        const applied = optimistic;
        deps.setOrders((os) =>
          os.map((o) => (o.id === id && o === applied ? restore : o)),
        );
      }
      return fail(errMessage(e));
    }
  }
  const next = advance(current as Order);
  if (next === current) return fail("This order cannot move to that stage");
  deps.setOrders((os) => os.map((o) => (o.id === id ? next : o)));
  return ok();
}

/** Cancel with a reason; the order is kept for audit history. */
export async function cancelOrderWithReason(
  deps: Pick<
    StaffActionDeps,
    "orders" | "setOrders" | "mergeOrders" | "staffName"
  >,
  id: string,
  reason: string,
): Promise<Result> {
  const trimmed = reason.trim();
  if (!trimmed) return fail("Please enter a cancellation reason");
  if (!deps.orders.some((o) => o.id === id)) return fail("Order not found");
  if (CLOUD) {
    try {
      deps.mergeOrders([await api.cancelOrder(id, trimmed, deps.staffName)]);
      return ok();
    } catch (e) {
      return fail(errMessage(e));
    }
  }
  const now = new Date().toISOString();
  deps.setOrders((os) =>
    os.map((o) =>
      o.id === id
        ? {
            ...o,
            cancelledAt: now,
            cancelReason: trimmed,
            cancelledBy: deps.staffName,
          }
        : o,
    ),
  );
  return ok();
}

/** Move a service request one step forward (idempotent under realtime). */
export async function advanceService(
  deps: Pick<
    StaffActionDeps,
    | "serviceRequests"
    | "setServiceRequests"
    | "mergeServiceRequests"
    | "staffName"
  >,
  id: string,
): Promise<Result> {
  const current = deps.serviceRequests.find((r) => r.id === id);
  if (!current) return fail("Request not found");
  const next = nextServiceStatus(current);
  if (!next) return fail("This request is already completed");
  if (CLOUD) {
    try {
      deps.mergeServiceRequests([
        await api.setServiceRequest(id, next, deps.staffName, current.status),
      ]);
      return ok();
    } catch (e) {
      return fail(errMessage(e));
    }
  }
  const now = new Date().toISOString();
  deps.setServiceRequests((rs) =>
    rs.map((r) =>
      r.id === id
        ? {
            ...r,
            status: next,
            updatedAt: now,
            staff: next === "accepted" ? deps.staffName || r.staff : r.staff,
            acceptedAt: next === "accepted" ? now : r.acceptedAt,
            completedAt: next === "completed" ? now : r.completedAt,
          }
        : r,
    ),
  );
  return ok();
}

/** Customer service call. The database dedupes repeated taps; local mode mirrors that. */
export async function requestService(
  deps: Pick<
    StaffActionDeps,
    "serviceRequests" | "setServiceRequests" | "mergeServiceRequests"
  >,
  table: number,
  type: ServiceType,
  note = "",
): Promise<Result<ServiceRequest>> {
  if (CLOUD) {
    try {
      const created = await api.createServiceRequest({
        table,
        type,
        note,
        clientKey: crypto.randomUUID(),
      });
      deps.mergeServiceRequests([created]);
      return ok(created);
    } catch (e) {
      return fail(errMessage(e));
    }
  }
  const open = deps.serviceRequests.find(
    (r) => r.table === table && r.type === type && isOpenRequest(r),
  );
  if (open) return ok(open);
  const now = new Date().toISOString();
  const day = dayKey();
  const n =
    deps.serviceRequests.filter((r) => r.id.startsWith(`SR${day}`)).length + 1;
  const created: ServiceRequest = {
    id: localServiceId(day, n),
    table,
    type,
    note,
    status: "new",
    createdAt: now,
    updatedAt: now,
    clientKey: crypto.randomUUID(),
  };
  deps.setServiceRequests((rs) => [created, ...rs]);
  return ok(created);
}

export type { ServiceStatus };
