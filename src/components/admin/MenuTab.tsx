import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { Search } from "lucide-react";
import type { Category } from "@/types/domain";
import { useStore } from "@/context/StoreProvider";
import { CAT_LABELS, CATEGORIES } from "@/constants/menu";
import { cn } from "@/utils/cn";
import Field from "@/components/ui/Field";
import Switch from "@/components/ui/Switch";
import { Panel } from "./ui";

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs font-semibold text-navy">
      {label}
      <Switch checked={checked} onChange={onChange} label={label} />
    </label>
  );
}

/**
 * Live menu controls backed by rc_menu_overrides (the existing system):
 * price (admin-only in the database), availability/sold-out (kitchen+),
 * and Popular / Bestseller / New badges. Dish names, photos, descriptions,
 * sizes and categories themselves live in the printed-menu data
 * (src/constants/menu.ts) and are refreshed into Supabase by seed.sql —
 * there is no backend table for creating dishes, so none is faked here.
 */
export default function MenuTab() {
  const { menu, setOverride, toast } = useStore();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "all">("all");
  const [onlyOff, setOnlyOff] = useState(false);

  const stats = useMemo(
    () => ({
      total: menu.length,
      off: menu.filter((m) => m.off).length,
      popular: menu.filter((m) => m.popular).length,
      bestseller: menu.filter((m) => m.featured).length,
    }),
    [menu],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return menu.filter(
      (m) =>
        (cat === "all" || m.cat === cat) &&
        (!onlyOff || m.off) &&
        (needle === "" || m.name.toLowerCase().includes(needle)),
    );
  }, [menu, q, cat, onlyOff]);

  const commitPrice = (id: string, name: string, raw: string) => {
    const v = Math.max(0, Number(raw) || 0);
    setOverride(id, { price: v });
    toast(`${name} price set to ₹${v}`);
  };

  return (
    <div className="space-y-4">
      <Panel
        title="Digital menu"
        sub={`${stats.total} dishes · ${stats.off} sold out · ${stats.popular} popular · ${stats.bestseller} bestsellers. Changes apply to the customer menu immediately.`}
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brown" aria-hidden />
            <input
              aria-label="Search dishes"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search dishes…"
              className="field w-full !pl-10"
            />
          </div>
          <Field
            as="select"
            label="Category"
            value={cat}
            onChange={(e) => setCat(e.target.value as Category | "all")}
            className="sm:w-48"
          >
            <option value="all">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CAT_LABELS[c][0]}
              </option>
            ))}
          </Field>
          <label className="flex min-h-11 items-center gap-2 pb-1 text-sm font-semibold text-navy">
            <input
              type="checkbox"
              checked={onlyOff}
              onChange={(e) => setOnlyOff(e.target.checked)}
              className="h-5 w-5 accent-[#B42318]"
            />
            Sold out only
          </label>
        </div>
        <p className="mt-3 rounded-xl bg-ivory px-3 py-2 text-xs text-brown">
          Prices, availability and badges are managed here. Dish names, photos, descriptions and
          categories come from the printed-menu data in code and sync to Supabase via seed — ask a
          developer to add a new dish there; it will then appear here automatically.
        </p>
      </Panel>

      {list.length === 0 ? (
        <Panel title="Dishes">
          <p className="py-8 text-center text-sm text-brown">No dishes match these filters.</p>
        </Panel>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {list.map((m, i) => (
            <motion.li
              key={m.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: Math.min(i, 8) * 0.02 }}
              className={cn(
                "rounded-3xl border-2 bg-white p-4 shadow-soft",
                m.off ? "border-chili-600/25 opacity-80" : "border-saffron-200/70",
              )}
            >
              <div className="flex items-start gap-3">
                {m.img ? (
                  <img src={m.img} alt="" className="h-14 w-14 shrink-0 rounded-2xl object-cover" />
                ) : (
                  <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-saffron-100 text-2xl" aria-hidden>
                    {m.emoji ?? "🍽️"}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-navy">{m.name}</p>
                  <p className="text-xs text-brown">
                    {CAT_LABELS[m.cat][0]}
                    {m.off ? " · Sold out" : ""}
                  </p>
                  {m.desc && <p className="mt-0.5 line-clamp-2 text-xs text-brown">{m.desc}</p>}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-[110px_1fr] items-end gap-3">
                <Field
                  key={`${m.id}-${m.price}`}
                  label="Price (₹)"
                  type="number"
                  min="0"
                  inputMode="numeric"
                  defaultValue={m.price}
                  onBlur={(e) => {
                    const v = Math.max(0, Number(e.target.value) || 0);
                    if (v !== m.price) commitPrice(m.id, m.name, String(v));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  }}
                />
                <div className="space-y-1.5 pb-1">
                  <ToggleRow
                    label="Available"
                    checked={!m.off}
                    onChange={(v) => {
                      setOverride(m.id, { off: !v });
                      toast(v ? `${m.name} is available again` : `${m.name} marked sold out`);
                    }}
                  />
                </div>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-dashed border-saffron-200 pt-3">
                <ToggleRow label="Popular" checked={!!m.popular} onChange={(v) => setOverride(m.id, { popular: v })} />
                <ToggleRow label="Bestseller" checked={!!m.featured} onChange={(v) => setOverride(m.id, { featured: v })} />
                <ToggleRow label="New" checked={!!m.isNew} onChange={(v) => setOverride(m.id, { isNew: v })} />
              </div>
            </motion.li>
          ))}
        </ul>
      )}
    </div>
  );
}
