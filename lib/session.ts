// 🔒 Session cookie helpers — shared by proxy.ts and the server code.
// Uses Web Crypto only (no Node imports) so it runs in any runtime.
//
// Cookie value = "<userId>.<sessionVersion>.<expiresUnix>.<sig>", where sig is
// HMAC-SHA256 over the first three parts. The signing secret is DERIVED from your
// Supabase service key, so there is no extra env var to paste — and nobody can
// forge a cookie without that key. Bumping a user's session_version (password
// reset / removal) instantly invalidates every cookie they hold.

export const SESSION_COOKIE = 'cfo_session'
export const SESSION_DAYS = 30

export type SessionClaims = { uid: number; ver: number; exp: number }

const enc = new TextEncoder()

function b64url(bytes: ArrayBuffer): string {
  let s = ''
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function hmacKey(): Promise<CryptoKey | null> {
  const base = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim()
  if (!base) return null
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`cfo-session-v1:${base}`))
  return crypto.subtle.importKey('raw', raw, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
}

async function sign(payload: string): Promise<string | null> {
  const key = await hmacKey()
  if (!key) return null
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(payload)))
}

// Constant-time string compare (both are base64url of 32-byte MACs).
function sameString(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function makeSessionToken(uid: number, ver: number): Promise<string | null> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_DAYS * 86400
  const payload = `${uid}.${ver}.${exp}`
  const sig = await sign(payload)
  return sig ? `${payload}.${sig}` : null
}

// Checks signature + expiry only. Callers must ALSO check the user still exists
// and that `ver` matches their current session_version.
export async function readSessionToken(token: string | undefined | null): Promise<SessionClaims | null> {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 4) return null
  const [u, v, e, sig] = parts
  const uid = Number(u), ver = Number(v), exp = Number(e)
  if (!Number.isInteger(uid) || !Number.isInteger(ver) || !Number.isInteger(exp)) return null
  if (exp < Math.floor(Date.now() / 1000)) return null
  const expected = await sign(`${u}.${v}.${e}`)
  if (!expected || !sameString(expected, sig)) return null
  return { uid, ver, exp }
}
