# Put RestoCafe online with Netlify (free), step by step

Do these **after** the Supabase setup (`SUPABASE_SETUP.md`). Total time: about 20 minutes.

## What you need
- The project running on your PC (`npm install`, `npm run dev` works).
- A free GitHub account (github.com) and a free Netlify account (netlify.com, sign up with GitHub).
- Your Supabase **Project URL** and **anon public key**.
- Your real UPI ID.

## Step 1: Check the build on your PC
In the VS Code terminal (inside the `restocafe` folder):
```
npm run build
npm run preview
```
Open the address shown. If the site opens, the build is fine. Stop it with `Ctrl + C`.

## Step 2: Upload the project to GitHub
1. On github.com click **New repository**, name it `restocafe`, choose **Private**, click **Create**.
2. In the VS Code terminal run (replace `YOURNAME`):
```
git init
git add .
git commit -m "RestoCafe"
git branch -M main
git remote add origin https://github.com/YOURNAME/restocafe.git
git push -u origin main
```
The `.gitignore` file keeps your `.env` and `node_modules` out of GitHub.

## Step 3: Create the site on Netlify
1. Netlify dashboard, **Add new project**, **Import an existing project**, **GitHub**, choose `restocafe`.
2. The build settings are filled in automatically from `netlify.toml` (build command `npm run build`, publish folder `dist`). Do not change them.
3. **Before you click Deploy**, open **Environment variables** and add these (name, then value):

| Name | Value |
|---|---|
| `VITE_SUPABASE_URL` | your Supabase Project URL |
| `VITE_SUPABASE_ANON_KEY` | your Supabase anon public key |
| `VITE_STAFF_EMAIL` | `staff@restocafe.app` |
| `VITE_ADMIN_EMAIL` | `admin@restocafe.app` |
| `VITE_KITCHEN_EMAIL` | `kitchen@restocafe.app` |
| `VITE_WAITER_EMAIL` | `waiter@restocafe.app` |
| `VITE_UPI_ID` | your real UPI ID, e.g. `yourcafe@bank` |

**Do not add the staff PIN or admin password here.** They live only in Supabase (the passwords of the four users). Anything starting with `VITE_` becomes public.

4. Click **Deploy**. After 1 to 2 minutes you get an address like `https://something-123.netlify.app`.

Changing a variable later does nothing until you rebuild: **Deploys, Trigger deploy, Clear cache and deploy site**.

## Step 4: Choose a nicer address (optional)
**Site configuration, Change project name** gives you `restocafe-barasat.netlify.app`.
For your own domain (for example `restocafe.in`, about ₹600 to ₹900 a year from a registrar such as BigRock or GoDaddy): **Domain management, Add a domain**, then follow Netlify's DNS steps. HTTPS is switched on automatically.

## Step 5: Check it on real phones
1. Open the live address on your phone: the menu loads, and you can add a dish to the cart.
2. Open `/staff` on a second phone, log in with your staff PIN. You should see the green **Live** pill.
3. Order from phone 1 (UPI or Pay at Counter). The order must appear on phone 2 within a second or two.
4. Open `/admin`, log in with your admin password, **Settings**: confirm your UPI ID, and paste your Google review link if you have one.

## Step 6: Print the table QR codes (only after step 5 works)
1. On the **live** address open `/admin`, go to **Tables**. The box "Website address used in the QR codes" must show your live address (`https://...`). If it shows `localhost`, you opened admin on your PC: open the live address instead.
2. Click **Print QR codes** (Save as PDF if you want), cut and place one on each table. Scan one with your phone to test.

## Step 7: Updating the site later
Change the code, then in the terminal:
```
git add .
git commit -m "update"
git push
```
Netlify rebuilds by itself. Each push that deploys to production uses a few free credits (see below), so push in batches, not after every tiny change.

## Free plan, honestly
- Netlify's free plan gives **300 credits a month** as a hard limit. At the time of writing a successful production deploy costs about 15 credits and bandwidth about 20 credits per GB, so 20 deploys would use the whole month. Check netlify.com/pricing for the current numbers.
- A single café's traffic is small, but the dish photos are the heavy part. If you ever run out of credits, the site pauses until next month. Then move the same project to Cloudflare Pages (free, the same build command `npm run build` and folder `dist`) or upgrade Netlify.
- Netlify's free plan allows commercial use. (Vercel's free Hobby plan does not.)
- Supabase free projects pause after a week of no use. A café that opens every day will not hit this.

## If something goes wrong
| Problem | Fix |
|---|---|
| Opening `/staff` or `/t/5` directly shows "Page not found" | `public/_redirects` is missing from the repo. It must contain `/*  /index.html  200` |
| Staff screen shows a red box "Orders ... may NOT reach this screen" | It lists the exact missing step. Follow it, then reload |
| Pill shows **This device only** | The two Supabase variables are missing or you did not redeploy after adding them |
| Staff PIN or admin password is rejected | The Supabase user password must be `rc-<role>-<PIN>` (`rc-staff-`, `rc-admin-`, `rc-kitchen-`, `rc-waiter-`), the user must be confirmed, and `supabase/setup.sql` must have been run |
| Pill shows **Sync problem** | Run `supabase/setup.sql` again, and check the Supabase project is not paused |
| QR code opens `localhost` | You printed it from your PC. Redo step 6 from the live address |
| Build fails on Netlify | Open the deploy log. Send me the last 20 lines and I will fix it |
