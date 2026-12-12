/**
 * Sign-in.
 * - Customers: an anonymous Supabase session per phone (no name, e-mail or password). The database lets each phone see
 *   only its own bills and orders.
 * - Team: one e-mail login per role. The PIN / password typed on the lock screen is checked by Supabase, never by this code.
 */
import type { Role } from '@/types/domain'
import { CLOUD, emit, sb, supabase } from './client'

const EMAIL: Record<Role, string> = {
  admin: import.meta.env.VITE_ADMIN_EMAIL || 'admin@restocafe.app',
  staff: import.meta.env.VITE_STAFF_EMAIL || 'staff@restocafe.app',
  kitchen: import.meta.env.VITE_KITCHEN_EMAIL || 'kitchen@restocafe.app',
  waiter: import.meta.env.VITE_WAITER_EMAIL || 'waiter@restocafe.app',
}

/** Supabase password for a role = "rc-<role>-<PIN>". Create the users with exactly these passwords (see SUPABASE_SETUP.md). */
const cloudPassword = (role: Role, secret: string): string => `rc-${role}-${secret}`

export type SignInResult = { ok: true; role: Role } | { ok: false; error: string; network?: boolean }

const isRole = (r: unknown): r is Role => r === 'admin' || r === 'staff' || r === 'kitchen' || r === 'waiter'

export async function cloudSignIn(role: Role, secret: string): Promise<SignInResult> {
  try {
    const { data, error } = await sb().auth.signInWithPassword({ email: EMAIL[role], password: cloudPassword(role, secret) })
    if (error) return { ok: false, error: error.message, network: !/invalid|credentials/i.test(error.message) }
    const granted = data.user?.app_metadata?.role
    emit('rc:auth')
    if (!isRole(granted)) return { ok: false, error: 'This login has no role yet. Run the database setup again.' }
    return { ok: true, role: granted }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error', network: true }
  }
}

/** The role of the current Supabase session ('' for customers / nobody). */
export async function currentRole(): Promise<Role | ''> {
  if (!supabase) return ''
  const { data } = await supabase.auth.getSession()
  const r = data.session?.user?.app_metadata?.role
  return isRole(r) ? r : ''
}

let customerPromise: Promise<boolean> | null = null
/** Makes sure this phone has a session (anonymous customer, or a team login). Safe to call many times. */
export function ensureSession(): Promise<boolean> {
  if (!supabase) return Promise.resolve(false)
  const client = supabase
  customerPromise ??= (async () => {
    const { data } = await client.auth.getSession()
    if (data.session) return true
    const { error } = await client.auth.signInAnonymously()
    if (error) {
      console.warn('[auth] anonymous sign-in failed', error.message)
      return false
    }
    emit('rc:auth')
    return true
  })().finally(() => { customerPromise = null })
  return customerPromise
}

/** Ends a team session and returns the phone to a customer session. */
export async function cloudSignOut(): Promise<void> {
  if (!CLOUD) return
  await sb().auth.signOut()
  emit('rc:auth')
  await ensureSession()
}

if (supabase) supabase.auth.onAuthStateChange(() => emit('rc:auth'))
