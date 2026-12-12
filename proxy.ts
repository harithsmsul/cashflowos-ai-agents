import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_COOKIE, readSessionToken } from '@/lib/session'

// 🔒 The login gate. In Next 16 this file is called `proxy.ts`.
//
// Every page (except the ones in the matcher below) needs a valid, SIGNED session
// cookie that belongs to a user who still exists in app_users with the same
// session_version. Then:
//   • a user who must change their temporary password is sent to /account first;
//   • /admin is for the admin only — staff are sent back to the Dashboard.
// If Supabase isn't configured yet (half-set-up clone), we fall back to the old
// "lock on the door" behaviour so you're never locked out of your own setup.

const SB_URL = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '').replace(/\/rest\/v\d+$/i, '')
const SB_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()

function toLogin(req: NextRequest, clear = false) {
  const url = req.nextUrl.clone()
  url.pathname = '/login'
  url.search = ''
  const res = NextResponse.redirect(url)
  if (clear) res.cookies.delete(SESSION_COOKIE)
  return res
}

function to(req: NextRequest, pathname: string) {
  const url = req.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  return NextResponse.redirect(url)
}

export async function proxy(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value

  // Not wired to Supabase yet → old passcode-cookie behaviour.
  if (!SB_URL || !SB_KEY || /placeholder|YOUR-PROJECT/i.test(SB_URL)) {
    const passcode = (process.env.APP_PASSCODE ?? '').trim()
    if (!passcode || token) return NextResponse.next()
    return toLogin(req)
  }

  const claims = await readSessionToken(token)
  if (!claims) return toLogin(req, Boolean(token))

  let user: { role: string; must_change: boolean; session_version: number } | undefined
  try {
    const r = await fetch(
      `${SB_URL}/rest/v1/app_users?select=role,must_change,session_version&id=eq.${claims.uid}`,
      { headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, signal: AbortSignal.timeout(4000), cache: 'no-store' },
    )
    if (r.ok) user = (await r.json())[0]
  } catch {
    user = undefined
  }
  if (!user || user.session_version !== claims.ver) return toLogin(req, true)

  const path = req.nextUrl.pathname
  if (user.must_change && path !== '/account' && !path.startsWith('/api/logout')) return to(req, '/account')
  if ((path === '/admin' || path.startsWith('/admin/')) && user.role !== 'admin') return to(req, '/')
  return NextResponse.next()
}

// Protects every page EXCEPT:
//   • /login, /api/login      — you can't log in through a locked login page
//   • /api/telegram           — Telegram's webhook (has its own secret-header guard)
//   • /api/cron-daily         — the daily cron (has its own fail-closed Bearer guard)
//   • manifest / icons / _next / favicon — static assets the install/render needs
export const config = {
  matcher: [
    '/((?!login|api/login|api/telegram|api/cron-daily|manifest\\.webmanifest|manifest\\.json|icons|_next|favicon\\.ico).*)',
  ],
}
