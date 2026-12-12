# What changed in this version

**Look and feel:** unchanged (same colours, fonts, spacing, animations, desktop layout). Only the header was tightened below 1024 px to stop sideways scrolling at 320 px and 768-820 px.

## Added
- Kitchen board `/kitchen` (New / Preparing / Ready), waiter board `/waiter` (Mark served), Tables board (occupancy kept separate from payment).
- Database migration `0002`: row-level security per customer and per role, server-side pricing (`rc_place_order`), idempotent orders, counters, guard triggers.
- Anonymous per-phone sessions for customers (no passwords, no SMS cost).
- Error boundary, lazy-loaded pages, split bundles, TypeScript (strict), ESLint, `@/` imports.

## Fixed
- Header horizontal overflow (39 px at 320 px, 139 px at 768-820 px).
- react-router vulnerability (npm audit: 0 vulnerabilities now).
- Customers could read other customers' names, mobiles and bills; client-sent prices were trusted; a paid bill could free a table.
- Fake on-screen OTP removed in live mode.

## Deleted (and why it was safe)
- `public/images/logo-mark.png`: not referenced by any source file, `index.html`, `manifest.webmanifest` or `sw.js` (searched the whole project).
- `react-router-dom` dependency: replaced by `react-router` v7 (same API).
- `supabase/schema.sql`: moved unchanged to `supabase/migrations/0001_initial_schema.sql`.
No other file was deleted. Images were already well compressed (only 3 would shrink by 15%, ~20 KB), so they were left alone. `package-lock.json` is kept; `node_modules` and `dist` are not committed.

## Tests actually run
- 63 database security/workflow checks against PostgreSQL (pass), including the real `seed.sql`; `setup.sql` applied twice (pass).
- 16-step browser flow in local mode: order, kitchen start/ready, waiter served, counter payment, table stays occupied until released (pass).
- Overflow check: 13 pages x 14 widths, none. Screenshot comparison with the original: desktop identical.
- NOT tested: a real Supabase project (no access from here). Follow `SUPABASE_SETUP.md` and run the two-phone test in section 6 before opening.
