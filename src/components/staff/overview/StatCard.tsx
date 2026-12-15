import { motion } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/utils/cn";
import CountUp from "@/components/staff/ui/CountUp";

export interface StatTone {
  icon: string;
  ring: string;
  number: string;
}

interface Props {
  icon: LucideIcon;
  label: string;
  value: number;
  description: string;
  tone: StatTone;
  index: number;
  onClick?: () => void;
  /** Formats the animated value (e.g. money). Defaults to the plain number. */
  format?: (n: number) => string;
}

export default function StatCard({
  icon: Icon,
  label,
  value,
  description,
  tone,
  index,
  onClick,
  format,
}: Props) {
  const content = (
    <>
      <span
        className={cn(
          "grid h-11 w-11 place-items-center rounded-2xl",
          tone.icon,
        )}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
      <CountUp
        value={value}
        format={format}
        className={cn(
          "mt-3 font-display text-3xl font-bold tabular-nums",
          tone.number,
        )}
      />
      <p className="mt-1 text-sm font-bold text-navy">{label}</p>
      <p className="text-xs text-brown">{description}</p>
    </>
  );
  const cls = cn(
    "rounded-2xl border bg-white p-4 text-left shadow-soft transition-shadow hover:shadow-lift",
    tone.ring,
    onClick && "cursor-pointer",
  );
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05, duration: 0.25, ease: "easeOut" }}
      whileHover={{ y: -3 }}
    >
      {onClick ? (
        <button onClick={onClick} className={cn(cls, "block w-full")}>
          {content}
        </button>
      ) : (
        <div className={cls}>{content}</div>
      )}
    </motion.div>
  );
}
