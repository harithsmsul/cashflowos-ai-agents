import { NextResponse, type NextRequest } from 'next/server'

// 🔓 Open, view-only app. In Next 16 this file is called `proxy.ts`.
//
// There is no login any more: anyone with the link can open every tab and see
// the numbers. The website itself cannot change anything (approving robot
// actions is switched off on the web), so all changes happen through the
// owner's Telegram bot.
//
// The old login, account and admin pages (and the login API) are switched off
// by sending them back to the Dashboard.

export function proxy(req: NextRequest) {
  const url = req.nextUrl.clone()
  url.pathname = '/'
  url.search = ''
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ['/login/:path*', '/account/:path*', '/admin/:path*', '/api/login/:path*'],
}
