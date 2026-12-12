# RestoCafe cloud backend (Supabase): setup in about 15 minutes

With the backend on, every phone shares the same live data: orders reach the kitchen, waiter and counter instantly, the cashier's "Paid"
shows on the customer's phone, and menu / UPI changes reach everyone. Without it the app still works, but only inside one browser
(the "This device only" pill).

Cost: **₹0** on the Supabase free plan (see "Free plan notes").

## 1. Create the project
1. Sign up at supabase.com and click **New project**. Pick the region **Mumbai (ap-south-1)** and save the database password somewhere safe (never in the code).
2. Wait until the project is ready.

## 2. Create the tables, security rules and price list (one paste)
1. Open **SQL Editor → New query**, paste the whole file `supabase/setup.sql`, click **Run**.
2. It is safe to run again later. It keeps your existing orders, bills and customers.
   (`setup.sql` = `migrations/0001` + `migrations/0002` + `seed.sql`. If you change the menu in `src/constants/menu.ts`, run `npm run db:setup` and paste the new file.)

## 3. Switch on customer sign-in (required)
Customers order without an account. Their phone gets a private anonymous session, which is how the database keeps one customer from seeing another's bills.
- **Authentication → Sign In / Providers**: make sure **Allow new users to sign up** is **ON** and **Anonymous sign-ins** is **ON**.
- Under **Email**, keep **Confirm email** ON. Team roles are only given to *confirmed* emails, so a stranger cannot sign up as `admin@…`.

## 4. Create the four team logins
**Authentication → Users → Add user → Create new user**, tick **Auto Confirm User**:

| Email | Password | Who |
|---|---|---|
| `admin@restocafe.app` | `rc-admin-` + your admin password (12+ characters) | Owner: everything |
| `staff@restocafe.app` | `rc-staff-` + a PIN of 6+ characters | Counter staff: kitchen, waiter, tables, counter, stock |
| `kitchen@restocafe.app` | `rc-kitchen-` + a PIN | Kitchen screen `/kitchen` |
| `waiter@restocafe.app` | `rc-waiter-` + a PIN | Waiter screen `/waiter` |

On the website you type only the part after the prefix. Do not use `1234` or `admin123`.
**Never put a PIN or password in `.env` or in Netlify variables.** Anything starting with `VITE_` is public. Change a PIN later by editing that user's password in Supabase (keep the prefix).
If you create the users *after* running the SQL it still works; roles are given automatically. If something looks wrong, run `setup.sql` again.

## 5. Connect the website
1. **Project Settings → API**: copy the **Project URL** and the **anon public** key.
2. Copy `.env.example` to `.env.local`, fill in `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_UPI_ID`. On Netlify add the same under *Environment variables* and redeploy (DEPLOY_NETLIFY.md).
3. **Never use the `service_role` key anywhere in this project.**
4. The team screens show a green **Live** pill when the cloud is connected. If not, a red box on the screen says exactly what is missing.

## 6. Test with two phones
1. Phone A: scan a table QR, order, choose UPI or Pay at Counter.
2. Phone B: `/kitchen`: the order is under **New** → *Start preparing* → *Mark food ready*.
3. Phone C: `/waiter`: *Mark served*. `/staff` → Counter: confirm the payment. `/staff` → Tables: *Customer left · free table*.

## What the database enforces (not just the app)
- **Prices and totals are calculated by the database** from its own price list. A tampered phone cannot send a cheaper price or total.
- Customers can place orders and ask to pay, but can **never mark a bill paid**, and can read **only their own** orders and bills.
- Order and bill numbers come from the database, and a retry never creates a double order.
- Kitchen and waiter can change only order status and times. Only the admin changes prices, the UPI ID, and deletes data.
- A paid bill is locked. **A table becomes free only when every bill on it is paid** (and staff confirm the guests left). Payment alone never frees a table.
- Names, mobiles, bookings and messages are visible to staff only.

## Known limits (honest list)
- There is no SMS OTP (it needs a paid SMS provider). In cloud mode the profile page simply saves name + number on that phone, and the order history shows after the first paid bill. Add real OTP before you grow.
- Payments are confirmed by the cashier checking the UPI app. Automatic confirmation needs a payment gateway.
- Anonymous sign-ins can be abused by bots. Supabase rate-limits them; if you see junk, enable CAPTCHA (Authentication → Attack Protection).
- Each phone loads the newest 1,500 rows per table. Archive old orders yearly (Admin → CSV export, then clear).

## Free plan notes
- Free projects are **paused after 1 week without activity**. A café open daily will not hit this; after a long closure click *Restore* in the dashboard.
- Backups are paid-only: export `rc_bills` and `rc_orders` as CSV monthly (*Table editor → Export*).
- Free limits: 500 MB database, 2 GB egress / month, 200 realtime connections. Enough for one café; check Supabase's pricing page for current numbers.
- Host on Netlify or Cloudflare Pages (free, commercial use allowed). Vercel Hobby is non-commercial only.
