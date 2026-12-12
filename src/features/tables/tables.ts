import { isUnpaid } from '@/features/billing/billing'
import type { Bill, TableState } from '@/types/domain'

/**
 * Table occupancy is separate from payment.
 * A table becomes free only when every bill on it is fully paid AND staff mark "Customer left".
 * The database enforces the same rule (rc_guard_table), so it holds on every device.
 */
export const tableKey = (n: number): string => String(n)

export function tableState(n: number, tables: Record<string, TableState>): TableState {
  return tables[tableKey(n)] ?? { n, status: 'vacant' }
}

export function unpaidBillsAt<B extends Bill>(n: number, bills: B[]): B[] {
  return bills.filter((b) => b.table === n && isUnpaid(b))
}

export function canRelease(n: number, bills: Bill[]): boolean {
  return unpaidBillsAt(n, bills).length === 0
}

export const occupied = (n: number, now: string): TableState => ({ n, status: 'occupied', since: now })
export const released = (t: TableState, now: string): TableState => ({ n: t.n, status: 'vacant', leftAt: now })
