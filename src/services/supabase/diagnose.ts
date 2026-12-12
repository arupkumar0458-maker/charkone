import { CLOUD, sb } from './client'

export interface CheckLine { ok: boolean; text: string }

/** Tells the owner exactly which setup step is missing (shown on team screens when something is wrong). */
export async function diagnoseCloud(): Promise<CheckLine[]> {
  const out: CheckLine[] = []
  if (!CLOUD) {
    out.push({ ok: false, text: 'Website is NOT connected to Supabase. VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are missing in this build. On Netlify add them under Site configuration → Environment variables, then Deploys → Clear cache and deploy site.' })
    return out
  }
  out.push({ ok: true, text: 'Supabase address and key are present in this build.' })
  const db = sb()
  try {
    const { error } = await db.from('rc_menu').select('id').limit(1)
    if (error) {
      if (error.code === '42P01' || /does not exist|schema cache/i.test(error.message)) out.push({ ok: false, text: 'Tables are missing. Open Supabase → SQL Editor and run the whole file supabase/setup.sql.' })
      else if (/Invalid API key|JWT/i.test(error.message)) out.push({ ok: false, text: 'The anon key is wrong. Copy the "anon public" key from Supabase → Project Settings → API (not service_role).' })
      else out.push({ ok: false, text: `Database said: ${error.message}` })
      return out
    }
    const { count } = await db.from('rc_menu').select('id', { count: 'exact', head: true })
    out.push(count ? { ok: true, text: `Tables exist; ${count} dishes in the price list.` } : { ok: false, text: 'The price list (rc_menu) is empty, so customers cannot order. Run supabase/setup.sql (or supabase/seed.sql) again.' })
  } catch {
    out.push({ ok: false, text: 'Cannot reach Supabase. Check the Project URL, internet, and that the project is not paused (Supabase dashboard → Restore).' })
    return out
  }
  const { data } = await db.auth.getSession()
  const role = data?.session?.user?.app_metadata?.role
  if (!data?.session) out.push({ ok: false, text: 'Not signed in to Supabase on this device. Lock and unlock this screen again.' })
  else if (role) out.push({ ok: true, text: `Signed in as ${role}.` })
  else out.push({ ok: false, text: 'Signed in, but this login has no team role. Check rc_role_map and that the e-mail is confirmed, run supabase/setup.sql again, then Lock and unlock.' })
  return out
}
