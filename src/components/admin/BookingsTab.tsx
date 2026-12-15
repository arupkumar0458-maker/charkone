import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { CalendarCheck2, CalendarX2, CircleCheck, RotateCcw, Users } from "lucide-react";
import type { Booking, BookingStatus } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { dateOf, prettyMobile, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import Button from "@/components/ui/Button";
import { EmptyState, FilterChips, Panel } from "./ui";

type WhenFilter = "all" | "upcoming" | "past";
type StatusFilter = BookingStatus | "all";

const STATUS_CLS: Record<BookingStatus, string> = {
  new: "bg-[#FFF0D9] text-[#C66A00]",
  confirmed: "bg-[#E5F1FF] text-[#2563EB]",
  completed: "bg-leaf-50 text-leaf-700",
  cancelled: "bg-chili-50 text-chili-600",
};

const STATUS_LABEL: Record<BookingStatus, string> = {
  new: "New request",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

const statusOf = (b: Booking): BookingStatus => b.status ?? "new";
const isUpcoming = (b: Booking): boolean => {
  const when = new Date(`${b.date}T${b.time || "00:00"}`).getTime();
  return Number.isFinite(when) && when >= Date.now() - 3600000;
};
const refOf = (b: Booking): string => `BK${b.at.toString(36).toUpperCase()}`;

export default function BookingsTab() {
  const { bookings, setBookingStatus, toast } = useStore();
  const [whenF, setWhenF] = useState<WhenFilter>("all");
  const [statusF, setStatusF] = useState<StatusFilter>("all");

  const counts = useMemo(() => {
    const c: Record<BookingStatus, number> = { new: 0, confirmed: 0, completed: 0, cancelled: 0 };
    for (const b of bookings) c[statusOf(b)] += 1;
    return c;
  }, [bookings]);

  const list = useMemo(
    () =>
      [...bookings]
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
        .filter((b) => (whenF === "all" ? true : whenF === "upcoming" ? isUpcoming(b) : !isUpcoming(b)))
        .filter((b) => statusF === "all" || statusOf(b) === statusF),
    [bookings, whenF, statusF],
  );

  const setStatus = (b: Booking, s: BookingStatus) => {
    setBookingStatus(b.at, s);
    toast(`Booking ${refOf(b)} marked ${STATUS_LABEL[s].toLowerCase()}`);
  };

  return (
    <div className="space-y-4">
      <FilterChips<WhenFilter>
        label="Booking date"
        value={whenF}
        onChange={setWhenF}
        options={[
          { value: "all", label: "All dates", count: bookings.length },
          { value: "upcoming", label: "Upcoming" },
          { value: "past", label: "Past" },
        ]}
      />
      <FilterChips<StatusFilter>
        label="Booking status"
        value={statusF}
        onChange={setStatusF}
        options={[
          { value: "all", label: "All statuses" },
          { value: "new", label: "New", count: counts.new },
          { value: "confirmed", label: "Confirmed", count: counts.confirmed },
          { value: "completed", label: "Completed", count: counts.completed },
          { value: "cancelled", label: "Cancelled", count: counts.cancelled },
        ]}
      />

      <Panel title="Table bookings" sub="Requests customers sent from the website. Status is managed here and saved for the whole team.">
        {list.length === 0 ? (
          <EmptyState text="No bookings match." sub="New booking requests will appear here automatically." />
        ) : (
          <ul className="space-y-3">
            {list.map((b) => {
              const st = statusOf(b);
              return (
                <motion.li
                  key={b.at}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className="rounded-3xl border-2 border-saffron-200/70 bg-white p-4 shadow-soft"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-navy">
                        {refOf(b)} · {b.name}
                        <span className="ml-2 text-sm font-semibold text-brown">{prettyMobile(b.mobile)}</span>
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-brown">
                        <span>
                          {b.date ? dateOf(b.date) : "Date not set"} · {b.time || "time not set"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" aria-hidden /> {b.guests} guests
                        </span>
                        <span className="text-xs">
                          requested {dateOf(new Date(b.at).toISOString())} {timeOf(new Date(b.at).toISOString())}
                        </span>
                      </p>
                    </div>
                    <span className={cn("inline-flex rounded-full px-3 py-1 text-[11px] font-extrabold", STATUS_CLS[st])}>
                      {STATUS_LABEL[st]}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {st !== "confirmed" && st !== "completed" && (
                      <Button variant="success" className="min-h-10 !px-3 text-xs" onClick={() => setStatus(b, "confirmed")}>
                        <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden /> Confirm
                      </Button>
                    )}
                    {st !== "completed" && (
                      <Button variant="navy" className="min-h-10 !px-3 text-xs" onClick={() => setStatus(b, "completed")}>
                        <CircleCheck className="h-3.5 w-3.5" aria-hidden /> Mark completed
                      </Button>
                    )}
                    {st !== "cancelled" && (
                      <Button variant="danger" className="min-h-10 !px-3 text-xs" onClick={() => setStatus(b, "cancelled")}>
                        <CalendarX2 className="h-3.5 w-3.5" aria-hidden /> Cancel
                      </Button>
                    )}
                    {st !== "new" && (
                      <Button variant="ghost" className="min-h-10 !px-3 text-xs" onClick={() => setStatus(b, "new")}>
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reopen
                      </Button>
                    )}
                  </div>
                </motion.li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
