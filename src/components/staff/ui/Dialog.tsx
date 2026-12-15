import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/utils/cn";

export type DialogAccent =
  | "blue"
  | "amber"
  | "green"
  | "navy"
  | "violet"
  | "red"
  | "neutral";

const ACCENT: Record<
  DialogAccent,
  { bar: string; icon: string; title: string }
> = {
  blue: {
    bar: "bg-sky-600",
    icon: "bg-sky-50 text-sky-600",
    title: "text-sky-600",
  },
  amber: {
    bar: "bg-amber-500",
    icon: "bg-amber-50 text-amber-700",
    title: "text-amber-700",
  },
  green: {
    bar: "bg-leaf-600",
    icon: "bg-leaf-50 text-leaf-600",
    title: "text-leaf-700",
  },
  navy: {
    bar: "bg-navy",
    icon: "bg-navy/10 text-navy",
    title: "text-navy",
  },
  violet: {
    bar: "bg-violet-500",
    icon: "bg-violet-50 text-violet-700",
    title: "text-violet-700",
  },
  red: {
    bar: "bg-chili-600",
    icon: "bg-chili-50 text-chili-600",
    title: "text-chili-600",
  },
  neutral: {
    bar: "bg-ink-300",
    icon: "bg-ink-300/20 text-ink-800",
    title: "text-navy",
  },
};

interface Props {
  open: boolean;
  onClose: () => void;
  title: string;
  accent?: DialogAccent;
  icon?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}

/** Staff dialog: bottom sheet on phones, centered dialog on larger screens. */
export default function Dialog({
  open,
  onClose,
  title,
  accent = "neutral",
  icon,
  children,
  footer,
  wide = false,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const a = ACCENT[accent];

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus?.();
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <div
            className="absolute inset-0 bg-navy/60 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={ref}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cn(
              "relative max-h-[92vh] w-full overflow-hidden rounded-t-3xl bg-white shadow-lift sm:rounded-3xl",
              wide ? "max-w-2xl" : "max-w-md",
            )}
            initial={
              reduced ? { opacity: 0 } : { y: 60, opacity: 0, scale: 0.97 }
            }
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { y: 40, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
          >
            <div className={cn("h-1.5 w-full", a.bar)} aria-hidden />
            <div className="flex items-start gap-3 px-5 pb-3 pt-4">
              {icon && (
                <span
                  className={cn(
                    "grid h-11 w-11 shrink-0 place-items-center rounded-2xl",
                    a.icon,
                  )}
                >
                  {icon}
                </span>
              )}
              <h2 className={cn("flex-1 text-xl font-bold", a.title)}>
                {title}
              </h2>
              <button
                onClick={onClose}
                aria-label="Close"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-brown hover:bg-saffron-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[calc(92vh-160px)] overflow-y-auto px-5 pb-5">
              {children}
            </div>
            {footer && (
              <div className="border-t border-saffron-100 bg-ivory/70 px-5 py-4">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
