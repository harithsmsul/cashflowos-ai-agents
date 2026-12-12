'use server'

import { supabase } from '@/lib/supabase'
import {
  requireUser, getUserWithHash, verifyPassword, hashPassword, setSessionCookie, MIN_PASSWORD,
} from '@/lib/auth'

// Change your own password. Needs the current one (or the temporary one the admin
// gave you). Bumps session_version so any other device is logged out, then issues
// a fresh cookie for this device.
export async function changePassword(current: string, next: string): Promise<{ ok: boolean; message: string }> {
  try {
    const me = await requireUser()
    if (typeof next !== 'string' || next.length < MIN_PASSWORD) {
      return { ok: false, message: `Your new password needs at least ${MIN_PASSWORD} characters.` }
    }
    if (next === current) return { ok: false, message: 'Pick a new password that is different from the old one.' }
    const full = await getUserWithHash(me.email)
    if (!full || !verifyPassword(String(current ?? ''), full.password_hash)) {
      return { ok: false, message: "Your current password isn't right." }
    }
    const newVer = full.session_version + 1
    const { error } = await supabase
      .from('app_users')
      .update({ password_hash: hashPassword(next), must_change: false, session_version: newVer })
      .eq('id', me.id)
    if (error) return { ok: false, message: 'Could not save — try again.' }
    await setSessionCookie({ id: me.id, session_version: newVer })
    return { ok: true, message: 'Password changed ✅' }
  } catch (e: any) {
    return { ok: false, message: e?.message || 'Something went wrong.' }
  }
}
