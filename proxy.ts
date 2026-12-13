import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_COOKIE, readSessionToken } from '@/lib/session'

// 🔓/🔒 In Next 16 this file is called `proxy.ts`.
//
// The app is OPEN and view-only: anyone with the link can see every tab.
// Only the ADMIN SECTION needs a login (email + password):
//   • /admin   — admin only (staff are sent back to the Dashboard)
//   • /account — any logged-in person (change password, log out)
// Approving robot actions on the website is also admin-only (checked again in
// app/approvals/actions.ts so a hand-crafted request can't get round it).

const SB_URL = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '').replace(/\/rest\/v\d+$/i, '')
const SB_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()

function to(req: NextRequest, pathname: string, clear = false) {
  const url = req.nextUrl.clone()
  url.pathname = pathname
  url.search = ''
  const res = NextResponse.redirect(url)
  if (clear) res.cookies.delete(SESSION_COOKIE)
  return res
}

export async function proxy(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value
  if (!SB_URL || !SB_KEY) return to(req, '/')

  const claims = await readSessionToken(token)
  if (!claims) return to(req, '/login', Boolean(token))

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
  if (!user || user.session_version !== claims.ver) return to(req, '/login', true)

  const path = req.nextUrl.pathname
  if (user.must_change && path !== '/account') return to(req, '/account')
  if (path.startsWith('/admin') && user.role !== 'admin') return to(req, '/')
  return NextResponse.next()
}

// Only the admin section is gated; everything else is open.
export const config = {
  matcher: ['/admin/:path*', '/account/:path*'],
}
