import 'server-only'
import crypto from 'crypto'
import { cookies } from 'next/headers'
import { supabase, supabaseConfigured } from '@/lib/supabase'
import { SESSION_COOKIE, SESSION_DAYS, makeSessionToken, readSessionToken } from '@/lib/session'

// 🔒 Personal logins for the web app.
// Roles: 'admin' (the owner — full control + the Admin tab) and 'staff'
// (read-only: sees every tab, can't approve or change anything).

export type Role = 'admin' | 'staff'
export type AppUser = {
  id: number
  email: string
  name: string
  role: Role
  must_change: boolean
  session_version: number
  created_at: string
  last_login_at: string | null
}

const USER_COLS = 'id, email, name, role, must_change, session_version, created_at, last_login_at'
export const MIN_PASSWORD = 8

export const normEmail = (s: unknown) => String(s ?? '').trim().toLowerCase()
export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 200

// ---- passwords: scrypt with a random salt, stored as "scrypt$salt$hash" ----
export function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16)
  const hash = crypto.scryptSync(pw, salt, 64)
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`
}

export function verifyPassword(pw: string, stored: string): boolean {
  const [algo, saltB64, hashB64] = (stored || '').split('$')
  if (algo !== 'scrypt' || !saltB64 || !hashB64) return false
  const expected = Buffer.from(hashB64, 'base64')
  const got = crypto.scryptSync(pw, Buffer.from(saltB64, 'base64'), expected.length)
  return crypto.timingSafeEqual(got, expected)
}

// A readable temporary password, e.g. "Kite-4827-Mango".
export function tempPassword(): string {
  const words = ['Kite', 'Mango', 'River', 'Tiger', 'Cloud', 'Pepper', 'Lotus', 'Harbor', 'Comet', 'Durian', 'Orchid', 'Falcon']
  const w = () => words[crypto.randomInt(words.length)]
  return `${w()}-${crypto.randomInt(1000, 10000)}-${w()}`
}

// ---- users ----
export async function countUsers(): Promise<number> {
  if (!supabaseConfigured) return 0
  const { count, error } = await supabase.from('app_users').select('id', { count: 'exact', head: true })
  if (error) throw new Error(`app_users unavailable: ${error.message}`)
  return count ?? 0
}

export async function getUserById(id: number): Promise<AppUser | null> {
  const { data } = await supabase.from('app_users').select(USER_COLS).eq('id', id).maybeSingle()
  return (data as AppUser) ?? null
}

export async function getUserWithHash(email: string): Promise<(AppUser & { password_hash: string }) | null> {
  const { data } = await supabase.from('app_users').select(`${USER_COLS}, password_hash`).eq('email', email).maybeSingle()
  return (data as any) ?? null
}

export async function listUsers(): Promise<AppUser[]> {
  const { data } = await supabase.from('app_users').select(USER_COLS).order('created_at', { ascending: true })
  return (data as AppUser[]) ?? []
}

// ---- sessions ----
export async function setSessionCookie(user: Pick<AppUser, 'id' | 'session_version'>): Promise<boolean> {
  const token = await makeSessionToken(user.id, user.session_version)
  if (!token) return false
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_DAYS * 86400,
  })
  return true
}

export async function clearSessionCookie() {
  const jar = await cookies()
  jar.delete(SESSION_COOKIE)
}

// The logged-in user, or null. Re-checks the database every time so a removed
// user or a reset password takes effect immediately.
export async function getCurrentUser(): Promise<AppUser | null> {
  if (!supabaseConfigured) return null
  const jar = await cookies()
  const claims = await readSessionToken(jar.get(SESSION_COOKIE)?.value)
  if (!claims) return null
  const user = await getUserById(claims.uid)
  if (!user || user.session_version !== claims.ver) return null
  return user
}

export async function requireUser(): Promise<AppUser> {
  const u = await getCurrentUser()
  if (!u) throw new Error('Not logged in.')
  return u
}

export async function requireAdmin(): Promise<AppUser> {
  const u = await requireUser()
  if (u.role !== 'admin') throw new Error('Only the admin can do that.')
  return u
}
