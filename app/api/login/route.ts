import { NextResponse } from 'next/server'
import crypto from 'crypto'
import { supabase, supabaseConfigured } from '@/lib/supabase'
import {
  countUsers, getUserWithHash, hashPassword, verifyPassword, setSessionCookie,
  normEmail, validEmail, MIN_PASSWORD,
} from '@/lib/auth'

// 🔒 Login + first-time setup.
//   GET  → { needsSetup } — true while no user exists yet.
//   POST { mode:'login', email, password }                → signs you in.
//   POST { mode:'setup', passcode, name, email, password } → ONLY when no user
//        exists: proves you own the app with the old APP_PASSCODE and creates the
//        first (admin) account. After that the passcode no longer opens anything.

export const runtime = 'nodejs'

const DUMMY_HASH = hashPassword(crypto.randomUUID()) // equalises timing for unknown emails

function sameSecret(a: string, b: string): boolean {
  const x = crypto.createHash('sha256').update(a).digest()
  const y = crypto.createHash('sha256').update(b).digest()
  return crypto.timingSafeEqual(x, y)
}

const fail = (reason: string, status = 400) => NextResponse.json({ ok: false, reason }, { status })

export async function GET() {
  if (!supabaseConfigured) return NextResponse.json({ needsSetup: false, configured: false })
  try {
    return NextResponse.json({ needsSetup: (await countUsers()) === 0, configured: true })
  } catch {
    return NextResponse.json({ needsSetup: false, configured: true, error: 'users_table_missing' })
  }
}

export async function POST(req: Request) {
  if (!supabaseConfigured) return fail('not_configured', 503)
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return fail('bad_request')

  const email = normEmail(body.email)
  const password = typeof body.password === 'string' ? body.password : ''

  // ---- first-time setup: create the admin ----
  if (body.mode === 'setup') {
    const passcode = (process.env.APP_PASSCODE ?? '').trim()
    let users: number
    try { users = await countUsers() } catch { return fail('users_table_missing', 500) }
    if (users > 0) return fail('already_set_up', 409)
    if (!passcode || !sameSecret(String(body.passcode ?? '').trim(), passcode)) return fail('wrong_passcode', 401)
    const name = String(body.name ?? '').trim().slice(0, 80)
    if (!name) return fail('name_required')
    if (!validEmail(email)) return fail('bad_email')
    if (password.length < MIN_PASSWORD) return fail('short_password')

    const { data, error } = await supabase
      .from('app_users')
      .insert({ email, name, role: 'admin', password_hash: hashPassword(password), must_change: false, last_login_at: new Date().toISOString() })
      .select('id, session_version')
      .single()
    if (error || !data) return fail('could_not_create', 500)
    await setSessionCookie(data)
    return NextResponse.json({ ok: true })
  }

  // ---- normal login ----
  if (!email || !password) return fail('missing_fields')
  const user = await getUserWithHash(email)
  const ok = verifyPassword(password, user?.password_hash ?? DUMMY_HASH) && Boolean(user)
  if (!ok || !user) return fail('wrong_login', 401)

  await supabase.from('app_users').update({ last_login_at: new Date().toISOString() }).eq('id', user.id)
  await setSessionCookie(user)
  return NextResponse.json({ ok: true, mustChange: user.must_change })
}
