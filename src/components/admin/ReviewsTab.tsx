import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Eye, EyeOff, Star } from "lucide-react";
import { useStore } from "@/context/StoreProvider";
import { averageRating } from "@/features/admin/analytics";
import { dateOf, timeOf } from "@/utils/format";
import { cn } from "@/utils/cn";
import Button from "@/components/ui/Button";
import { EmptyState, FilterChips, Panel } from "./ui";

type StarFilter = "all" | "5" | "4" | "3" | "2" | "1";
type VisFilter = "all" | "visible" | "hidden";

function Stars({ n }: { n: number }) {
  return (
    <span className="flex gap-0.5" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          className={cn("h-4 w-4", s <= n ? "fill-gold text-gold" : "text-saffron-300")}
          aria-hidden
        />
      ))}
    </span>
  );
}

export default function ReviewsTab() {
  const { reviews, setReviewHidden, toast } = useStore();
  const [starF, setStarF] = useState<StarFilter>("all");
  const [visF, setVisF] = useState<VisFilter>("all");

  const data = useMemo(() => {
    const vis = reviews.filter((r) => !r.hidden);
    const dist = [5, 4, 3, 2, 1].map((s) => ({
      stars: s,
      count: vis.filter((r) => r.stars === s).length,
    }));
    const max = Math.max(1, ...dist.map((d) => d.count));
    const list = [...reviews]
      .sort((a, b) => (b.at ?? 0) - (a.at ?? 0))
      .filter((r) => (starF === "all" ? true : r.stars === Number(starF)))
      .filter((r) => (visF === "all" ? true : visF === "hidden" ? r.hidden : !r.hidden));
    return {
      avg: averageRating(reviews),
      visible: vis.length,
      hidden: reviews.length - vis.length,
      dist,
      max,
      list,
    };
  }, [reviews, starF, visF]);

  const toggle = (at: number | undefined, hidden: boolean) => {
    if (at == null) return;
    setReviewHidden(at, hidden);
    toast(hidden ? "Review hidden from customers" : "Review visible again");
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Panel title="Rating overview" sub="Visible reviews only — hidden ones never reach customers.">
          <p className="flex items-end gap-2">
            <span className="font-display text-5xl font-bold tabular-nums text-navy">
              {data.visible ? data.avg.toFixed(1) : "—"}
            </span>
            <span className="pb-1.5 text-sm text-brown">
              from {data.visible} visible {data.visible === 1 ? "review" : "reviews"}
              {data.hidden > 0 && ` · ${data.hidden} hidden`}
            </span>
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {data.dist.map((d) => (
              <li key={d.stars} className="flex items-center gap-2">
                <span className="flex w-10 shrink-0 items-center gap-1 font-bold text-navy">
                  {d.stars} <Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden />
                </span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-saffron-100">
                  <motion.span
                    className="block h-full rounded-full bg-gold"
                    initial={{ width: 0 }}
                    animate={{ width: `${(d.count / data.max) * 100}%` }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                  />
                </span>
                <span className="w-8 shrink-0 text-right tabular-nums text-brown">{d.count}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-3">
          <div className="flex flex-wrap gap-3">
            <FilterChips<StarFilter>
              label="Filter by rating"
              value={starF}
              onChange={setStarF}
              options={[
                { value: "all", label: "All stars" },
                { value: "5", label: "5★" },
                { value: "4", label: "4★" },
                { value: "3", label: "3★" },
                { value: "2", label: "2★" },
                { value: "1", label: "1★" },
              ]}
            />
            <FilterChips<VisFilter>
              label="Visibility"
              value={visF}
              onChange={setVisF}
              options={[
                { value: "all", label: "All", count: reviews.length },
                { value: "visible", label: "Visible", count: data.visible },
                { value: "hidden", label: "Hidden", count: data.hidden },
              ]}
            />
          </div>

          {data.list.length === 0 ? (
            <EmptyState text="No reviews match." sub="Real customer reviews will appear here as they are submitted." />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {data.list.map((r) => (
                <motion.li
                  key={r.at}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18 }}
                  className={cn(
                    "rounded-3xl border-2 bg-white p-4 shadow-soft",
                    r.hidden ? "border-dashed border-saffron-300 opacity-75" : "border-saffron-200/70",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-bold text-navy">{r.name}</p>
                      <p className="text-xs text-brown">
                        {r.at ? `${dateOf(new Date(r.at).toISOString())} · ${timeOf(new Date(r.at).toISOString())}` : "Date unavailable"}
                      </p>
                    </div>
                    <Stars n={r.stars} />
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-navy">{r.text}</p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold",
                        r.hidden ? "bg-chili-50 text-chili-600" : "bg-leaf-50 text-leaf-700",
                      )}
                    >
                      {r.hidden ? "Hidden" : "Visible"}
                    </span>
                    {r.hidden ? (
                      <Button variant="success" className="min-h-9 !px-3 text-xs" onClick={() => toggle(r.at, false)}>
                        <Eye className="h-3.5 w-3.5" aria-hidden /> Restore
                      </Button>
                    ) : (
                      <Button variant="danger" className="min-h-9 !px-3 text-xs" onClick={() => toggle(r.at, true)}>
                        <EyeOff className="h-3.5 w-3.5" aria-hidden /> Hide
                      </Button>
                    )}
                  </div>
                </motion.li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
