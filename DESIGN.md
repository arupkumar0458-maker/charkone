# RestoCafe · Design System & Architecture

## 1. Project analysis
Existing prototype (single-file HTML) covers three audiences on one site:
- **Customer** (phone, via table QR, no login): Home, Menu, Item customise, Cart, Checkout, Order tracking, About, Reviews, Contact, optional Account.
- **Staff** (kitchen tablet / cashier): live orders, billing (name + mobile creates a customer account), sold-out switches.
- **Admin** (owner): dashboard, orders, customers, menu prices, table QR codes, settings.
Real café photos (lawn, dining, night lights, logo wall, signboard, food) are used everywhere. No AI imagery.

## 2. Design direction: "Evening at the Chai Garden"
The café is an open-air, string-lit, bunting-covered Kolkata garden with a yellow-and-navy signboard.
The UI should feel like that: warm, lit-from-within, human.
- **Palette** (from the signboard): saffron `#FFC72C` (action), ink navy `#0F1B3D` (structure, text), cream `#FFF6D8` (canvas), leaf green (money, success), chili red (alerts).
- **Typography**: Fraunces (warm display serif) for headings and prices, Inter for UI text, Hind Siliguri for Bangla, Kaushan Script only for the logo wordmark.
- **Shape**: large radii (16–28px), soft warm shadows, one "pressed button" shadow for primary actions, alpona strip as the only ornament.
- **Photography first**: photos carry the brand; UI chrome stays quiet.
- **Mobile first**: customers use phones at the table. Bottom tab bar on mobile, top nav on desktop. 44px minimum touch targets.

## 3. Tokens
See `tailwind.config.js`: colors (saffron, ink, cream, chai, leaf, chili, sky), fonts, radii, shadows (`soft`, `lift`, `press`), keyframes (`shimmer`, `ring`).
Spacing uses Tailwind's 4px scale; sections use `py-8 md:py-12`, cards `p-4 md:p-5`.

## 4. Motion (Motion for React, `motion/react`)
- One spring for UI: `{ type: 'spring', stiffness: 380, damping: 30 }`.
- Page enter: 8px rise + fade (220ms). Lists: `AnimatePresence` + `layout` so removing a cart line closes the gap smoothly.
- Micro-interactions: `whileTap` scale on buttons, animated tab pill via `layoutId`, count badge pop, checkmark draw on order success, bar-chart grow in admin.
- `MotionConfig reducedMotion="user"`: all transforms are disabled for people who ask for less motion.

## 5. Accessibility
Skip link, landmarks, visible focus ring on every control, `aria-live` toasts, dialog with focus on open + Esc to close, switches with `role="switch"`, form labels, 4.5:1 text contrast (navy on cream/saffron), icons never the only signal (always text or `aria-label`).

## 6. Component architecture
```
src/
  constants/  site.ts  menu.ts  reviews.ts  i18n.ts  motion.ts   (moved from data/ and lib/; see README for the full layout)
  utils/ context/ services/ features/ hooks/   (moved from lib/)
  components/
    ui/       Button  Badge  Switch  Sheet  Toaster  Skeleton  Tabs  Field  Qty  Reveal  QRImage  PinGate  Stars
    layout/   Layout  Header  BottomNav  Footer  PageBanner  TableSheet
    menu/     MenuCard  CategoryBar  CartDock
    order/    OrderTracker  BillView  Summary
  pages/      Home Menu Item Cart Checkout Confirmed About Reviews Contact Account TableRedirect NotFound
    staff/    Staff.jsx
    admin/    Admin.jsx
```
Routing: `react-router-dom` BrowserRouter. QR codes point to `/t/:n` which stores the table and redirects to `/menu` (no login). Staff and Admin are lazy-loaded.

## 7. About 21st.dev and UI/UX Pro Max
These were not reachable while building (no network / no tool access), so nothing was copied from them.
The primitives in `components/ui` follow the same shadcn-style pattern 21st.dev components use (variant props, `cn()` merging, Radix-like a11y), so any 21st.dev component can be dropped in:
- `Sheet` ← 21st.dev "drawer / dialog"
- `Tabs` ← "segmented control / tabs"
- `Switch` ← "toggle"
- `Toaster` ← "toast / sonner"
- hero and gallery sections ← "hero", "bento gallery"
Run `npx shadcn@latest add "<21st.dev component url>"` after adding shadcn config if you want to swap them.

## 8. Data layer
Everything is stored in `localStorage` through one provider (`store.jsx`) with a narrow API (`placeOrder`, `advanceOrder`, `billOrder`, `login` ...).
Cross-tab sync uses the `storage` event, so a Kitchen tab updates when a customer tab orders (same browser only).
To go live, replace the body of those functions with Supabase/Firebase calls. Components do not change.
Staff PIN and admin password are client-side demo gates (`VITE_STAFF_PIN`, `VITE_ADMIN_PASS`), not real security.
