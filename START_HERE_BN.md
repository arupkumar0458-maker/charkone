# Order laptop e na ashle: 6 ta step (ekbar korlei hoy)

Order mobile theke laptop-er Staff screen e ashe **Supabase backend** diye. Netlify sudhu website dekhay, order save kore na.
Staff page-er upore lal box ashle sheta nijei bole dibe ki baki ache.

1. **Supabase** e New project (region: Mumbai). Project ready hole **SQL Editor -> New query**, `supabase/setup.sql` er puro file paste kore **Run**.
2. **Authentication -> Users -> Add user** (Auto Confirm User tick):
   - `admin@restocafe.app` / password `rc-admin-AMARPASSWORD`
   - `staff@restocafe.app` / password `rc-staff-482915` (482915 = apnar staff PIN, 6+ ghor)
   - `kitchen@restocafe.app` / password `rc-kitchen-PIN` ar `waiter@restocafe.app` / password `rc-waiter-PIN`
3. SQL Editor e abar `setup.sql` Run korun (user toiri howar pore, jate role set hoy). Authentication -> Sign In / Providers e **Allow new users to sign up** ar **Anonymous sign-ins** duto-i **ON** rakhun (customer-der order er jonno dorkar).
4. **Project Settings -> API** theke **Project URL** ar **anon public** key copy korun (service_role noy).
5. **Netlify -> Site configuration -> Environment variables** e dao: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_STAFF_EMAIL`, `VITE_ADMIN_EMAIL`, `VITE_KITCHEN_EMAIL`, `VITE_WAITER_EMAIL`, `VITE_UPI_ID`.
   Tarpor **Deploys -> Trigger deploy -> Clear cache and deploy site**. (Variable dile abar deploy na korle kaj kore na.)
6. Laptop e `/staff` kholo, PIN dao (482915), **Sound off** button e click kore **Sound on** koro. Green **Live** pill dekhte hobe.
   Mobile theke order dao: laptop e 3-bar beep + notification ashbe.

Laptop e sound er jonno: page reload korle browser sound block kore, tai ekbar page e kothao click korte hoy. Click na korle upore holud box dekhabe.
