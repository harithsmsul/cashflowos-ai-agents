import { NextResponse } from 'next/server'
import { SESSION_COOKIE } from '@/lib/session'

// Sign out: drop the session cookie and go back to the login screen.
export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL('/login', req.url), 303)
  res.cookies.delete(SESSION_COOKIE)
  return res
}
