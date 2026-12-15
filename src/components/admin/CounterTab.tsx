import CounterPage from "@/components/staff/counter/CounterPage";

/**
 * Admin view of the cashier counter: the exact same live Counter screen the
 * cashier uses (active/unpaid bills, payment requests, confirmations,
 * completed payments, today's revenue). Payment confirmation stays behind
 * the existing staff/admin-only backend rules.
 */
export default function CounterTab() {
  return <CounterPage role="admin" />;
}
