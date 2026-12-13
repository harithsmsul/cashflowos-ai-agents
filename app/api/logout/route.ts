import { NextResponse } from 'next/server'
import { SESSION_COOKIE } from '@/lib/session'

// Sign out: drop the session cookie and go back to the (open) Dashboard.
export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL("/", req.url), 303)
  res.cookies.delete(SESSION_COOKIE)
  return res
}
