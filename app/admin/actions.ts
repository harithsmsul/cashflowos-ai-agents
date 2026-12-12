'use server'

import { revalidatePath } from 'next/cache'
import { supabase } from '@/lib/supabase'
import { requireAdmin, getUserById, hashPassword, tempPassword, normEmail, validEmail } from '@/lib/auth'

// Admin-only user management. Every action re-checks that the caller is the admin
// (the proxy also blocks /admin for staff — two locks on one door).
type Result = { ok: boolean; message: string; tempPassword?: string }

export async function createUser(name: string, email: string): Promise<Result> {
  try {
    await requireAdmin()
    const cleanName = String(name ?? '').trim().slice(0, 80)
    const cleanEmail = normEmail(email)
    if (!cleanName) return { ok: false, message: 'Please enter their name.' }
    if (!validEmail(cleanEmail)) return { ok: false, message: "That doesn't look like an email address." }

    const temp = tempPassword()
    const { error } = await supabase.from('app_users').insert({
      email: cleanEmail, name: cleanName, role: 'staff', password_hash: hashPassword(temp), must_change: true,
    })
    if (error) {
      return { ok: false, message: /duplicate|unique/i.test(error.message) ? 'Someone already uses that email.' : 'Could not add them — try again.' }
    }
    revalidatePath('/admin')
    return { ok: true, message: `${cleanName} added. Give them this temporary password — it's shown only once:`, tempPassword: temp }
  } catch (e: any) {
    return { ok: false, message: e?.message || 'Something went wrong.' }
  }
}

export async function resetPassword(id: number): Promise<Result> {
  try {
    const me = await requireAdmin()
    const user = await getUserById(Number(id))
    if (!user) return { ok: false, message: 'That user no longer exists.' }
    if (user.id === me.id) return { ok: false, message: 'Change your own password in My account instead.' }

    const temp = tempPassword()
    const { error } = await supabase
      .from('app_users')
      .update({ password_hash: hashPassword(temp), must_change: true, session_version: user.session_version + 1 })
      .eq('id', user.id)
    if (error) return { ok: false, message: 'Could not reset — try again.' }
    revalidatePath('/admin')
    return { ok: true, message: `New temporary password for ${user.name || user.email} (they're logged out everywhere until they use it):`, tempPassword: temp }
  } catch (e: any) {
    return { ok: false, message: e?.message || 'Something went wrong.' }
  }
}

export async function removeUser(id: number): Promise<Result> {
  try {
    const me = await requireAdmin()
    const user = await getUserById(Number(id))
    if (!user) return { ok: false, message: 'That user no longer exists.' }
    if (user.id === me.id || user.role === 'admin') return { ok: false, message: "The admin account can't be removed." }

    const { error } = await supabase.from('app_users').delete().eq('id', user.id)
    if (error) return { ok: false, message: 'Could not remove — try again.' }
    revalidatePath('/admin')
    return { ok: true, message: `${user.name || user.email} was removed and can no longer log in.` }
  } catch (e: any) {
    return { ok: false, message: e?.message || 'Something went wrong.' }
  }
}
