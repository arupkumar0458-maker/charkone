import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { CircleCheck, MailOpen, RotateCcw, Search } from "lucide-react";
import type { Message, MessageStatus } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { dateOf, prettyMobile, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import Button from "@/components/ui/Button";
import { EmptyState, FilterChips, Panel } from "./ui";

type StatusFilter = MessageStatus | "all";

const STATUS_CLS: Record<MessageStatus, string> = {
  new: "bg-[#FFF0D9] text-[#C66A00]",
  read: "bg-[#E5F1FF] text-[#2563EB]",
  resolved: "bg-leaf-50 text-leaf-700",
};

const statusOf = (m: Message): MessageStatus => m.status ?? "new";

export default function MessagesTab() {
  const { messages, setMessageStatus, toast } = useStore();
  const [statusF, setStatusF] = useState<StatusFilter>("all");
  const [q, setQ] = useState("");
  const [openAt, setOpenAt] = useState<number | null>(null);

  const counts = useMemo(() => {
    const c: Record<MessageStatus, number> = { new: 0, read: 0, resolved: 0 };
    for (const m of messages) c[statusOf(m)] += 1;
    return c;
  }, [messages]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return [...messages]
      .sort((a, b) => b.at - a.at)
      .filter((m) => statusF === "all" || statusOf(m) === statusF)
      .filter(
        (m) =>
          needle === "" ||
          m.name.toLowerCase().includes(needle) ||
          m.message.toLowerCase().includes(needle) ||
          m.subject.toLowerCase().includes(needle) ||
          m.mobile.includes(needle),
      );
  }, [messages, statusF, q]);

  const setStatus = (m: Message, s: MessageStatus) => {
    setMessageStatus(m.at, s);
    toast(s === "resolved" ? "Message marked resolved" : s === "read" ? "Message marked as read" : "Message reopened");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <FilterChips<StatusFilter>
          label="Message status"
          value={statusF}
          onChange={setStatusF}
          options={[
            { value: "all", label: "All", count: messages.length },
            { value: "new", label: "New", count: counts.new },
            { value: "read", label: "Read", count: counts.read },
            { value: "resolved", label: "Resolved", count: counts.resolved },
          ]}
        />
        <div className="relative min-w-52 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brown" aria-hidden />
          <input
            aria-label="Search messages"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, subject, message…"
            className="field w-full !pl-10"
          />
        </div>
      </div>

      <Panel title="Contact messages" sub="Sent from the website contact form. Status is saved here for the whole team.">
        {list.length === 0 ? (
          <EmptyState text="No messages match." sub="New contact messages will appear here automatically." />
        ) : (
          <ul className="space-y-3">
            {list.map((m) => {
              const st = statusOf(m);
              const open = openAt === m.at;
              return (
                <motion.li
                  key={m.at}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={cn(
                    "rounded-3xl border-2 bg-white p-4 shadow-soft",
                    st === "new" ? "border-gold/70" : "border-saffron-200/70",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenAt(open ? null : m.at)}
                      aria-expanded={open}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="font-bold text-navy">
                        {m.subject}
                        <span className="ml-2 text-sm font-semibold text-brown">
                          {m.name}
                          {m.mobile ? ` · ${prettyMobile(m.mobile)}` : ""}
                          {m.email ? ` · ${m.email}` : ""}
                        </span>
                      </p>
                      <p className={cn("mt-1 text-sm text-brown", !open && "line-clamp-2")}>{m.message}</p>
                      <p className="mt-1 text-xs text-brown">
                        {dateOf(new Date(m.at).toISOString())} · {timeOf(new Date(m.at).toISOString())}
                        {" · "}Tap to {open ? "collapse" : "read in full"}
                      </p>
                    </button>
                    <span className={cn("inline-flex shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold", STATUS_CLS[st])}>
                      {st === "new" ? "New" : st === "read" ? "Read" : "Resolved"}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {st === "new" && (
                      <Button variant="navy" className="min-h-10 !px-3 text-xs" onClick={() => setStatus(m, "read")}>
                        <MailOpen className="h-3.5 w-3.5" aria-hidden /> Mark read
                      </Button>
                    )}
                    {st !== "resolved" && (
                      <Button variant="success" className="min-h-10 !px-3 text-xs" onClick={() => setStatus(m, "resolved")}>
                        <CircleCheck className="h-3.5 w-3.5" aria-hidden /> Mark resolved
                      </Button>
                    )}
                    {st !== "new" && (
                      <Button variant="ghost" className="min-h-10 !px-3 text-xs" onClick={() => setStatus(m, "new")}>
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
