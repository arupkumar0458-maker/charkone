import type { ReactNode } from "react";
import { motion } from "motion/react";
import { cn } from "@/utils/cn";

export const adminCard =
  "rounded-3xl border-2 border-saffron-200/70 bg-white p-4 shadow-soft sm:p-5";

export function Panel({
  title,
  sub,
  right,
  children,
  className,
}: {
  title: string;
  sub?: string;
  right?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      className={cn(adminCard, className)}
      aria-label={title}
    >
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold text-navy">{title}</h3>
          {sub && <p className="mt-0.5 text-xs text-brown">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </motion.section>
  );
}

export function EmptyState({ text, sub }: { text: string; sub?: string }) {
  return (
    <div className="rounded-2xl border-2 border-dashed border-saffron-200 bg-ivory/50 px-4 py-8 text-center">
      <p className="font-bold text-navy">{text}</p>
      {sub && <p className="mt-1 text-sm text-brown">{sub}</p>}
    </div>
  );
}

export const chipBase =
  "inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 text-xs font-extrabold transition-colors";
export const chipOn = "border-transparent bg-navy text-white";
export const chipOff = "border-saffron-200 bg-white text-brown hover:border-gold";

export function FilterChips<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="scroll-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(chipBase, value === o.value ? chipOn : chipOff)}
        >
          {o.label}
          {o.count !== undefined && (
            <span
              className={cn(
                "grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] tabular-nums",
                value === o.value ? "bg-white/25" : "bg-saffron-100 text-navy",
              )}
            >
              {o.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Simple animated vertical bar chart from real daily points. */
export function BarSeries({
  points,
  format,
  color = "bg-gold",
  height = 120,
}: {
  points: { label: string; value: number; tip: string }[];
  format: (v: number) => string;
  color?: string;
  height?: number;
}) {
  const max = Math.max(1, ...points.map((p) => p.value));
  const step = Math.max(1, Math.ceil(points.length / 8));
  if (!points.length || points.every((p) => p.value === 0)) {
    return <p className="py-6 text-center text-sm text-brown">No data in this period yet.</p>;
  }
  return (
    <div>
      <div className="flex items-end gap-1" style={{ height }} role="img" aria-label="Bar chart">
        {points.map((p, i) => (
          <motion.div
            key={`${p.label}-${i}`}
            className={cn("min-w-1 flex-1 rounded-t-md", color)}
            initial={{ height: 2 }}
            animate={{ height: `${Math.max(2, (p.value / max) * 100)}%` }}
            transition={{ duration: 0.5, delay: i * 0.015, ease: "easeOut" }}
            title={`${p.label}: ${p.tip}`}
          />
        ))}
      </div>
      <div className="mt-1.5 flex gap-1 text-[10px] text-brown">
        {points.map((p, i) => (
          <span key={i} className="flex-1 text-center tabular-nums">
            {i % step === 0 ? p.label : ""}
          </span>
        ))}
      </div>
      <p className="sr-only">
        Top value {format(max)}.
      </p>
    </div>
  );
}
