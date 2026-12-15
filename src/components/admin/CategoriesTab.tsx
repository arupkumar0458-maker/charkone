import { useMemo } from "react";
import { motion } from "motion/react";
import { useStore } from "@/context/StoreProvider";
import { CAT, CAT_LABELS, CATEGORIES } from "@/constants/menu";
import { money } from "@/utils/format";
import { Panel } from "./ui";

/**
 * Categories are part of the printed-menu data (src/constants/menu.ts) and
 * have no database table of their own, so they are shown read-only with
 * live dish counts. Renaming/adding/reordering a category is a code +
 * seed change, not something this screen can fake.
 */
export default function CategoriesTab() {
  const { menu } = useStore();

  const rows = useMemo(
    () =>
      CATEGORIES.map((c) => {
        const items = menu.filter((m) => m.cat === c);
        return {
          cat: c,
          items: items.length,
          off: items.filter((m) => m.off).length,
          popular: items.filter((m) => m.popular || m.featured).length,
          avg: items.length ? items.reduce((a, m) => a + m.price, 0) / items.length : 0,
        };
      }),
    [menu],
  );

  return (
    <div className="space-y-4">
      <Panel
        title="Menu categories"
        sub={`${CATEGORIES.length} categories · ${menu.length} dishes total. Counts update live when dishes are marked sold out.`}
      >
        <p className="rounded-xl bg-ivory px-3 py-2 text-xs text-brown" role="note">
          Category names, images and order are defined with the printed menu in code
          (`src/constants/menu.ts`) and synced to Supabase by seed. There is no categories table
          in the backend yet, so create/rename/reorder is not offered here rather than faked.
        </p>
      </Panel>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((r, i) => (
          <motion.li
            key={r.cat}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: Math.min(i, 8) * 0.03 }}
            className="rounded-3xl border-2 border-saffron-200/70 bg-white p-4 shadow-soft"
          >
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-saffron-100 text-2xl" aria-hidden>
                {CAT[r.cat].emoji}
              </span>
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-bold text-navy">{CAT_LABELS[r.cat][0]}</p>
                <p className="truncate text-xs text-brown">{CAT[r.cat].desc}</p>
              </div>
            </div>
            <dl className="mt-3 grid grid-cols-4 gap-2 border-t border-dashed border-saffron-200 pt-3 text-center">
              <div>
                <dd className="font-display text-lg font-bold tabular-nums text-navy">{r.items}</dd>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-brown">Dishes</dt>
              </div>
              <div>
                <dd className="font-display text-lg font-bold tabular-nums text-navy">{r.popular}</dd>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-brown">Badged</dt>
              </div>
              <div>
                <dd className="font-display text-lg font-bold tabular-nums text-chili-600">{r.off}</dd>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-brown">Sold out</dt>
              </div>
              <div>
                <dd className="font-display text-lg font-bold tabular-nums text-navy">{r.avg ? money(Math.round(r.avg)) : "—"}</dd>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-brown">Avg price</dt>
              </div>
            </dl>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}
