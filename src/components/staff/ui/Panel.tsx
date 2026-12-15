import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

export const panel =
  "rounded-2xl border border-saffron-200/80 bg-white shadow-[0_1px_2px_rgba(16,29,64,0.04),0_8px_24px_-12px_rgba(16,29,64,0.12)]";

export function Panel({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <section className={cn(panel, className)}>{children}</section>;
}

export function PanelHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-saffron-100 px-5 py-4">
      <div>
        <h2 className="font-display text-lg font-bold text-navy">{title}</h2>
        {subtitle && <p className="text-xs text-brown">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export const pageTitle =
  "font-display text-2xl font-bold text-navy md:text-3xl";
export const muted = "text-brown";
